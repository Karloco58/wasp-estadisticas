// Libro de Excel escrito a mano: un .xlsx es un zip con ficheros XML. Sin librerías ni internet.

const enc = new TextEncoder();
const xml = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

const TABLE = Uint32Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
export const crc32 = (b) => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

/** Zip sin comprimir: [[nombre, texto]] -> bytes. */
export function zip(files) {
  const parts = [];
  const central = [];
  let at = 0;
  const put = (list, f) => { const b = new Uint8Array(f.reduce((a, [size]) => a + size, 0)); const v = new DataView(b.buffer); let o = 0; for (const [size, x] of f) { if (size === 2) v.setUint16(o, x, true); else v.setUint32(o, x, true); o += size; } list.push(b); return b.length; };
  for (const [name, text] of files) {
    const nm = enc.encode(name);
    const data = enc.encode(text);
    const common = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc32(data)], [4, data.length], [4, data.length], [2, nm.length], [2, 0]];
    put(central, [[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]);
    central.push(nm);
    at += put(parts, [[4, 0x04034b50], ...common]) + nm.length + data.length;
    parts.push(nm, data);
  }
  const size = central.reduce((a, b) => a + b.length, 0);
  const end = [];
  put(end, [[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]]);
  return new Blob([...parts, ...central, ...end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const col = (i) => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
// Estilos: 0 normal, 1 cabecera, 2 total, 3 título, 4 nota, 5 porcentaje, 6 un decimal, 7 fecha, 8 porcentaje total.
const STYLES = `${HEAD}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="d/m/yyyy"/><numFmt numFmtId="165" formatCode="0.0"/></numFmts>
<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF00806D"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF48646E"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF06151C"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3EDF0"/></patternFill></fill></fills>
<borders count="2"><border/><border><left/><right/><top/><bottom style="thin"><color rgb="FFCBDBE0"/></bottom></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="9" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/><xf applyNumberFormat="1" numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"><alignment horizontal="left"/></xf><xf numFmtId="9" fontId="2" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const day = (ms) => { const d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + 25569; };

/**
 * sheets: [{ name, title, note, head: [títulos], widths, rows, total }]. En cada casilla: texto, número,
 * null (vacía), { pct: 0-1 }, { avg: número } o { date: ms }.
 */
export function workbook(sheets) {
  const cell = (v, c, r, total) => {
    const at = `r="${col(c)}${r}"`;
    if (v === null || v === undefined || v === '') return `<c ${at} s="${total ? 2 : 0}"/>`;
    if (typeof v === 'object') return 'pct' in v ? `<c ${at} s="${total ? 8 : 5}"><v>${v.pct}</v></c>` : 'avg' in v ? `<c ${at} s="${total ? 2 : 6}"><v>${v.avg}</v></c>` : `<c ${at} s="7"><v>${day(v.date)}</v></c>`;
    return typeof v === 'number' ? `<c ${at} s="${total ? 2 : 0}"><v>${v}</v></c>` : text(v, at, total ? 2 : 0);
  };
  const text = (v, at, s) => `<c ${at} s="${s}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  const FIRST = 4; // fila de la cabecera
  const body = (s) => {
    const last = FIRST + s.rows.length;
    const rows = s.rows.map((row, i) => `<row r="${FIRST + 1 + i}">${row.map((v, c) => cell(v, c, FIRST + 1 + i)).join('')}</row>`).join('');
    return `${HEAD}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="${s.freeze}" ySplit="${FIRST}" topLeftCell="${col(s.freeze)}${FIRST + 1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>
<cols>${s.head.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${s.widths[i] ?? 11}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1" ht="24" customHeight="1">${text(s.title, 'r="A1"', 3)}</row><row r="2">${text(s.note, 'r="A2"', 4)}</row><row r="${FIRST}" ht="34" customHeight="1">${s.head.map((h, c) => text(h, `r="${col(c)}${FIRST}"`, 1)).join('')}</row>${rows}${s.total ? `<row r="${last + 1}">${s.total.map((v, c) => cell(v, c, last + 1, true)).join('')}</row>` : ''}</sheetData>${s.rows.length ? `<autoFilter ref="A${FIRST}:${col(s.head.length - 1)}${last}"/>` : ''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  };
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return zip([
    ['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, body(s)]),
  ]);
}
