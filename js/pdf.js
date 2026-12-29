// Escribe un PDF a partir de unas páginas ya maquetadas en HTML: texto de verdad y dibujos nítidos,
// sin librerías ni internet. Entiende lo que usan los informes (css/report.css): fondos, bordes,
// textos, imágenes y SVG con line, rect, circle, text y path (M L H V Z C, mayúsculas o minúsculas).

const FONTS = ['Barlow-400', 'Barlow-500', 'Barlow-600', 'Oxanium-600', 'Oxanium-700', 'Oxanium-800'];
const PAGE = [595.276, 841.89]; // A4 en puntos
const n = (v) => String(Math.round(v * 1000) / 1000);
const hex4 = (v) => v.toString(16).padStart(4, '0');

/* ---------- Tipografías ---------- */

/** Lee de un .ttf lo justo para escribir con él: medidas y qué dibujo toca a cada letra. */
export function readFont(buffer) {
  const v = new DataView(buffer);
  const t = {};
  for (let i = 0; i < v.getUint16(4); i++) {
    const at = 12 + i * 16;
    t[String.fromCharCode(...new Uint8Array(buffer, at, 4))] = v.getUint32(at + 8);
  }
  const em = v.getUint16(t.head + 18);
  const k = 1000 / em;
  const wide = v.getUint16(t.hhea + 34);
  const count = v.getUint16(t.maxp + 4);
  const width = (g) => Math.round(v.getUint16(t.hmtx + 4 * Math.min(g, wide - 1)) * k);
  const map = new Map();
  for (let i = 0; i < v.getUint16(t.cmap + 2); i++) {
    const at = t.cmap + v.getUint32(t.cmap + 8 + i * 8);
    if (v.getUint16(at) !== 4) continue;
    const x2 = v.getUint16(at + 6);
    for (let s = 0; s < x2; s += 2) {
      const end = v.getUint16(at + 14 + s);
      const start = v.getUint16(at + 16 + x2 + s);
      const delta = v.getUint16(at + 16 + 2 * x2 + s);
      const ro = at + 16 + 3 * x2 + s;
      const off = v.getUint16(ro);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        let g = off ? v.getUint16(ro + off + 2 * (c - start)) : c;
        if (g || !off) g = (g + delta) & 0xffff;
        if (g) map.set(c, g);
      }
    }
  }
  return {
    bytes: new Uint8Array(buffer), map, count, width,
    ascent: v.getInt16(t.hhea + 4) * k, descent: v.getInt16(t.hhea + 6) * k,
    box: [36, 38, 40, 42].map((o) => Math.round(v.getInt16(t.head + o) * k)),
  };
}

// Letras que no se pueden separar de su trazo quitando el acento.
const PLAIN = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd', Ħ: 'H', ħ: 'h', ı: 'i' };
/** Dibujos de un texto. Lo que no tenga la tipografía sale sin acento o, si no hay otra, como «?». */
export function glyphs(font, text) {
  const out = [];
  for (const ch of text) {
    let g = font.map.get(ch.codePointAt(0));
    let c = ch;
    if (!g) { c = PLAIN[ch] || ch.normalize('NFD')[0]; g = font.map.get(c.codePointAt(0)); }
    if (!g) { if (/\p{M}|\p{Extended_Pictographic}|\u200d/u.test(ch)) continue; c = '?'; g = font.map.get(63); }
    out.push([g, c]);
  }
  return out;
}

/* ---------- Fichero ---------- */

const bytesOf = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
async function deflate(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}
const utf16 = (s) => `<FEFF${[...Array(s.length).keys()].map((i) => hex4(s.charCodeAt(i))).join('')}>`;

/** Monta el fichero. pages: [texto con las órdenes de dibujo]; fonts: { clave: { font, used } }; images: [{ bytes, w, h }]. */
export async function buildPdf({ pages, fonts, images, title }) {
  const objects = [];
  const add = (body = null) => { objects.push(body); return objects.length; };
  const stream = async (bytes, dict = '', packed = false) => {
    const z = packed ? null : await deflate(bytes);
    const data = z || bytes;
    return [`<< ${dict} ${z ? '/Filter /FlateDecode ' : ''}/Length ${data.length} >>\nstream\n`, data, '\nendstream'];
  };
  const catalog = add();
  const tree = add();
  const fontRefs = [];
  let i = 0;
  for (const [key, { font, used }] of Object.entries(fonts)) {
    const name = `WASP${'ABCDEF'[FONTS.indexOf(key)]}+${key}`;
    const file = add(await stream(font.bytes, `/Length1 ${font.bytes.length}`));
    const desc = add(`<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [${font.box.join(' ')}] /ItalicAngle 0 /Ascent ${Math.round(font.ascent)} /Descent ${Math.round(font.descent)} /CapHeight 700 /StemV 90 /FontFile2 ${file} 0 R >>`);
    const list = [...used].sort((a, b) => a[0] - b[0]);
    const cid = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${desc} 0 R /CIDToGIDMap /Identity /DW 500 /W [${list.map(([g]) => `${g} [${font.width(g)}]`).join(' ')}] >>`);
    const rows = [];
    for (let a = 0; a < list.length; a += 100) {
      const part = list.slice(a, a + 100);
      rows.push(`${part.length} beginbfchar\n${part.map(([g, c]) => `<${hex4(g)}> <${[...Array(c.length).keys()].map((x) => hex4(c.charCodeAt(x))).join('')}>`).join('\n')}\nendbfchar`);
    }
    const uni = add(await stream(bytesOf(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${rows.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`)));
    const font0 = add(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${uni} 0 R >>`);
    fontRefs.push(`/F${i++} ${font0} 0 R`);
  }
  const imgRefs = [];
  for (const [x, im] of images.entries()) imgRefs.push(`/I${x} ${add(await stream(im.bytes, `/Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, true))} 0 R`);
  const alphas = [...Array(21).keys()].map((a) => `/A${a} << /ca ${a / 20} /CA ${a / 20} >>`).join(' ');
  const res = add(`<< /Font << ${fontRefs.join(' ')} >> /XObject << ${imgRefs.join(' ')} >> /ExtGState << ${alphas} >> >>`);
  const kids = [];
  for (const p of pages) {
    const content = add(await stream(bytesOf(p)));
    kids.push(add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${PAGE.join(' ')}] /Resources ${res} 0 R /Contents ${content} 0 R >>`));
  }
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R /Lang (es-ES) /ViewerPreferences << /DisplayDocTitle true >> >>`;
  objects[tree - 1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] >>`;
  const info = add(`<< /Title ${utf16(title)} /Producer (WASP) >>`);

  const parts = [];
  let size = 0;
  const put = (x) => { const b = typeof x === 'string' ? bytesOf(x) : x; parts.push(b); size += b.length; };
  put('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n');
  const at = objects.map((body, k) => {
    const start = size;
    put(`${k + 1} 0 obj\n`);
    for (const x of Array.isArray(body) ? body : [body]) put(x);
    put('\nendobj\n');
    return start;
  });
  const xref = size;
  put(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

/* ---------- De la página al papel ---------- */

const color = (s) => {
  const m = /rgba?\(([^)]+)\)/.exec(s);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(/[\s,/]+/).map(Number);
  return a ? { rgb: [r, g, b].map((v) => n(v / 255)).join(' '), a } : null;
};

/** Trazos de un `d` de SVG como [orden, puntos...], todo en coordenadas absolutas. */
export function parsePath(d) {
  const out = [];
  let x = 0, y = 0, sx = 0, sy = 0;
  for (const [, c, args] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const v = (args.match(/-?(?:\d+\.?\d*|\.\d+)/g) || []).map(Number);
    const rel = c === c.toLowerCase();
    const C = c.toUpperCase();
    if (C === 'Z') { out.push(['Z']); x = sx; y = sy; continue; }
    const step = { M: 2, L: 2, H: 1, V: 1, C: 6 }[C];
    if (!step) throw new Error(`Trazo sin preparar para el PDF: ${c}`);
    for (let i = 0; i < v.length; i += step) {
      const a = v.slice(i, i + step);
      if (C === 'H') x = a[0] + (rel ? x : 0);
      else if (C === 'V') y = a[0] + (rel ? y : 0);
      else {
        const p = a.map((q, k) => q + (rel ? (k % 2 ? y : x) : 0));
        if (C === 'C') out.push(['C', ...p]);
        [x, y] = p.slice(-2);
      }
      if (C === 'M' && !i) { sx = x; sy = y; out.push(['M', x, y]); } else if (C !== 'C') out.push(['L', x, y]);
    }
  }
  return out;
}
const K = 0.5523;
const circle = (x, y, r) => [['M', x + r, y], ['C', x + r, y + K * r, x + K * r, y + r, x, y + r], ['C', x - K * r, y + r, x - r, y + K * r, x - r, y], ['C', x - r, y - K * r, x - K * r, y - r, x, y - r], ['C', x + K * r, y - r, x + r, y - K * r, x + r, y], ['Z']];
const box = (x, y, w, h) => [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
function roundBox(x, y, w, h, [a, b, c, d]) {
  const o = [['M', x + a, y], ['L', x + w - b, y]];
  if (b) o.push(['C', x + w - b + K * b, y, x + w, y + b - K * b, x + w, y + b]);
  o.push(['L', x + w, y + h - c]);
  if (c) o.push(['C', x + w, y + h - c + K * c, x + w - c + K * c, y + h, x + w - c, y + h]);
  o.push(['L', x + d, y + h]);
  if (d) o.push(['C', x + d - K * d, y + h, x, y + h - d + K * d, x, y + h - d]);
  o.push(['L', x, y + a]);
  if (a) o.push(['C', x, y + a - K * a, x + a - K * a, y, x + a, y]);
  return [...o, ['Z']];
}
const SHAPES = {
  hex: (r) => [['M', r.left + r.width / 2, r.top], ['L', r.right, r.top + r.height / 4], ['L', r.right, r.top + (3 * r.height) / 4], ['L', r.left + r.width / 2, r.bottom], ['L', r.left, r.top + (3 * r.height) / 4], ['L', r.left, r.top + r.height / 4], ['Z']],
  cut: (r, c = 15) => [['M', r.left + c, r.top], ['L', r.right, r.top], ['L', r.right, r.bottom - c], ['L', r.right - c, r.bottom], ['L', r.left, r.bottom], ['L', r.left, r.top + c], ['Z']],
};

/** Convierte en PDF cada elemento de `sheets` (páginas A4 en pantalla). Avisa con `onPage(hechas)` al acabar cada una. */
export async function pdfFrom(sheets, title, onPage = () => {}) {
  const all = Object.fromEntries(await Promise.all(FONTS.map(async (key) => {
    const res = await fetch(`fonts/${key.toLowerCase()}.ttf`);
    if (!res.ok) throw new Error(`Falta la tipografía ${key}`);
    return [key, { font: readFont(await res.arrayBuffer()), used: new Map() }];
  })));
  const images = [];
  const known = new Map();
  const win = sheets[0].ownerDocument.defaultView;

  // El PDF no guarda transparencias de imagen aquí: se pinta sobre el color que lleva detrás.
  async function image(el, back) {
    const id = `${el.src} ${back}`;
    if (known.has(id)) return known.get(id);
    const c = document.createElement('canvas');
    c.width = Math.min(500, el.naturalWidth);
    c.height = Math.round((c.width * el.naturalHeight) / el.naturalWidth);
    const g = c.getContext('2d');
    g.fillStyle = back;
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(el, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.93));
    images.push({ bytes: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height });
    known.set(id, images.length - 1);
    return images.length - 1;
  }

  async function page(sheet) {
    const base = sheet.getBoundingClientRect();
    const k = PAGE[0] / base.width;
    const X = (x) => n((x - base.left) * k);
    const Y = (y) => n(PAGE[1] - (y - base.top) * k);
    const out = [];
    const trace = (cmds, map = (x, y) => [x, y]) => cmds.map(([c, ...p]) => {
      if (c === 'Z') return 'h';
      const q = [];
      for (let i = 0; i < p.length; i += 2) { const [x, y] = map(p[i], p[i + 1]); q.push(X(x), Y(y)); }
      return `${q.join(' ')} ${{ M: 'm', L: 'l', C: 'c' }[c]}`;
    }).join('\n');
    const alpha = (a) => `/A${Math.round(Math.min(1, a) * 20)} gs`;
    const fill = (cmds, c) => { if (c) out.push(`q ${alpha(c.a)} ${c.rgb} rg\n${trace(cmds)}\nf Q`); };
    const fontOf = (cs) => {
      const w = Number(cs.fontWeight);
      const ox = cs.fontFamily.includes('Oxanium');
      return ox ? `Oxanium-${w >= 800 ? 800 : w >= 700 ? 700 : 600}` : `Barlow-${w >= 600 ? 600 : w >= 500 ? 500 : 400}`;
    };
    /** Escribe un texto. m = [a, b, c, d] orienta la línea; lo normal es derecha. */
    const write = (text, key, size, c, x, y, m = [1, 0, 0, 1], wide = 0) => {
      const f = all[key];
      const gs = glyphs(f.font, text);
      if (!gs.length || !c) return;
      gs.forEach(([g, ch]) => f.used.set(g, ch));
      // Algunos navegadores redondean el ancho de las letras: se ajusta a lo que ocupa en pantalla.
      const real = (gs.reduce((a, [g]) => a + f.font.width(g), 0) * size) / 1000;
      const z = wide && Math.abs(wide / real - 1) < 0.12 ? (100 * wide) / real : 100;
      out.push(`q ${alpha(c.a)} ${c.rgb} rg BT ${n(z)} Tz /F${FONTS.indexOf(key)} ${n(size * k)} Tf ${m.map(n).join(' ')} ${X(x)} ${Y(y)} Tm <${gs.map(([g]) => hex4(g)).join('')}> Tj ET Q`);
    };

    function textNode(node, cs) {
      const range = node.ownerDocument.createRange();
      const key = fontOf(cs);
      const { font } = all[key];
      const size = parseFloat(cs.fontSize);
      const c = color(cs.color);
      const upper = cs.textTransform === 'uppercase';
      // Palabra a palabra: así cada una cae donde la puso el navegador.
      for (const w of node.data.matchAll(/[^\s\u00a0]+/g)) {
        range.setStart(node, w.index);
        range.setEnd(node, w.index + w[0].length);
        const rects = range.getClientRects();
        if (!rects.length) continue;
        const draw = (text, r) => write(upper ? text.toUpperCase() : text, key, size, c, r.left, r.top + (r.height * font.ascent) / (font.ascent - font.descent), undefined, r.width);
        if (rects.length === 1) { draw(w[0], rects[0]); continue; }
        // Palabra partida en dos líneas: letra a letra.
        for (let i = 0; i < w[0].length; i++) {
          range.setStart(node, w.index + i);
          range.setEnd(node, w.index + i + 1);
          const r = range.getClientRects()[0];
          if (r) draw(w[0][i], r);
        }
      }
    }

    function svg(el, op) {
      const cs = win.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const o = op * Number(cs.opacity);
      const num = (a) => el[a].baseVal.value;
      const t = el.localName;
      if (t === 'title' || t === 'defs') return;
      if (t === 'text') {
        if (!el.textContent.trim()) return;
        const c = color(cs.fill);
        const m = el.getScreenCTM();
        const s = Math.hypot(m.a, m.b);
        const p = new DOMPoint(el.getStartPositionOfChar(0).x, el.getStartPositionOfChar(0).y).matrixTransform(m);
        if (c) write(el.textContent, fontOf(cs), parseFloat(cs.fontSize) * s, { ...c, a: c.a * o * Number(cs.fillOpacity) }, p.x, p.y, [m.a / s, -m.b / s, -m.c / s, m.d / s]);
        return;
      }
      const cmds = {
        line: () => [['M', num('x1'), num('y1')], ['L', num('x2'), num('y2')]],
        rect: () => box(num('x'), num('y'), num('width'), num('height')),
        circle: () => circle(num('cx'), num('cy'), num('r')),
        path: () => parsePath(el.getAttribute('d')),
      }[t]?.();
      if (!cmds) { for (const ch of el.children) svg(ch, o); return; }
      const f = t === 'line' ? null : color(cs.fill);
      const st = color(cs.stroke);
      const w = parseFloat(cs.strokeWidth);
      const m = el.getScreenCTM();
      const s = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * k;
      const shape = trace(cmds, (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
      if (f && f.a * Number(cs.fillOpacity)) out.push(`q ${alpha(f.a * o * Number(cs.fillOpacity))} ${f.rgb} rg\n${shape}\nf Q`);
      if (st && w) {
        const dash = cs.strokeDasharray === 'none' ? '' : `[${cs.strokeDasharray.split(/[\s,]+/).map((v) => n(parseFloat(v) * s)).join(' ')}] 0 d `;
        out.push(`q ${alpha(st.a * o * Number(cs.strokeOpacity))} ${st.rgb} RG ${n(w * s)} w ${cs.strokeLinecap === 'round' ? 1 : 0} J ${cs.strokeLinejoin === 'round' ? 1 : 0} j ${dash}\n${shape}\nS Q`);
      }
    }

    async function visit(el, back) {
      const cs = win.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const r = el.getBoundingClientRect();
      const bg = color(cs.backgroundColor);
      if (parseFloat(cs.outlineWidth) && cs.outlineStyle === 'solid') { const w = parseFloat(cs.outlineWidth); fill(box(r.left - w, r.top - w, r.width + 2 * w, r.height + 2 * w), color(cs.outlineColor)); }
      if (bg && r.width && r.height) {
        const radius = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => Math.min(parseFloat(v) || 0, r.width / 2, r.height));
        fill(SHAPES[el.dataset.shape]?.(r) || (radius.some(Boolean) ? roundBox(r.left, r.top, r.width, r.height, radius) : box(r.left, r.top, r.width, r.height)), bg);
      }
      for (const [side, f] of [['Top', (w) => box(r.left, r.top, r.width, w)], ['Bottom', (w) => box(r.left, r.bottom - w, r.width, w)], ['Left', (w) => box(r.left, r.top, w, r.height)], ['Right', (w) => box(r.right - w, r.top, w, r.height)]]) {
        const w = parseFloat(cs[`border${side}Width`]);
        if (w && cs[`border${side}Style`] === 'solid') fill(f(w), color(cs[`border${side}Color`]));
      }
      const under = bg ? cs.backgroundColor : back;
      if (el.localName === 'img') {
        const id = await image(el, under);
        out.push(`q ${n(r.width * k)} 0 0 ${n(r.height * k)} ${X(r.left)} ${Y(r.bottom)} cm /I${id} Do Q`);
        return;
      }
      if (el.localName === 'svg') { svg(el, 1); return; }
      for (const ch of el.childNodes) {
        if (ch.nodeType === 3) textNode(ch, cs);
        else if (ch.nodeType === 1) await visit(ch, under);
      }
    }
    await visit(sheet, '#fff');
    return out.join('\n');
  }

  const pages = [];
  for (const s of sheets) { pages.push(await page(s)); await onPage(pages.length); }
  return buildPdf({ pages, fonts: all, images, title });
}
