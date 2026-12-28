// Decir quién es quién: une los jugadores de un partido con las personas de un equipo guardado.
import { applyPairs, person, proposePairs, sortedPeople, unlink, updateCaps } from './squad.js';
import { listMatches, saveMatch, saveTeam } from './store.js';
import { cap } from './parts.js';
import { esc, icon, sheet, toast } from './ui.js';

export function pairSheet(team, m, i, done) {
  const pairs = proposePairs(team, m, i);
  const linked = m.teams[i].ref === team.id;
  const s = sheet({
    title: `Quién es quién en ${team.name}`,
    render: () => `<p class="hint">A la izquierda, el gorro y el nombre en el partido. A la derecha, la persona del equipo a la que se suman sus datos.</p>
      ${pairs.length ? `<ul class="pairs">${pairs.map(({ player, choice }, n) => `<li><span>${cap(i, player.cap)}${esc(player.name || 'Sin nombre')}</span>
        <select data-n="${n}" aria-label="Quién es el gorro ${player.cap}"><option value="">Sin asignar</option><option value="new" ${choice === 'new' ? 'selected' : ''}>Jugador nuevo</option>${sortedPeople(team).map((p) => `<option value="${p.id}" ${choice === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></li>`).join('')}</ul>`
        : '<p>En este partido no hay nombres ni acciones de este equipo todavía.</p>'}
      <div class="row">${linked ? '<button type="button" class="danger" data-act="unlink">Quitar del equipo</button>' : ''}<span class="grow"></span>
        <button type="button" class="primary" data-act="ok">${icon('check')}Confirmar</button></div>`,
    change: (el) => { if (el.dataset.n) pairs[el.dataset.n].choice = el.value; },
    act: (name) => {
      if (name === 'unlink') unlink(m.teams[i]);
      else {
        const ids = pairs.map((x) => x.choice).filter((c) => c && c !== 'new');
        const twice = ids.find((c, k) => ids.indexOf(c) !== k);
        if (twice) { toast(`${person(team, twice).name} está elegido dos veces.`); return; }
        applyPairs(team, m, i, pairs);
        if (!saveTeam(team)) return;
      }
      if (!saveMatch(m)) return;
      updateCaps(team, listMatches(), m);
      saveTeam(team);
      s.close();
      done();
    },
  });
}

/** Corrige el nombre en el equipo y en todos sus partidos. `open` es el partido que está en pantalla. */
export function renamePerson(team, id, name, open = null) {
  person(team, id).name = name;
  saveTeam(team);
  for (const saved of listMatches()) {
    const m = open?.id === saved.id ? open : saved;
    let changed = false;
    for (const t of m.teams) for (const p of t.players) if (p.ref === id) { p.name = name; changed = true; }
    if (changed) saveMatch(m);
  }
}
