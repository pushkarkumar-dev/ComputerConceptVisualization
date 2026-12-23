/* Sliders, choices and presets: the same for Break it and for a mission. A knob is one of
     { kind: 'dial', id, name, value, list | min + max + step, show(v) }
     { kind: 'pick', id, name, value, options: [[value, words], ...] }
     { kind: 'try', name, what, set: { id: value, ... } }     a preset: pressed while all its values are set
     { kind: 'do', id, name, what }                           something that happens once
     { kind: 'text', id, name, value }                        something to type
     { kind: 'turns', id, name, value: [..], options: [..] }   a row of buttons: a press puts the next option there
     { kind: 'hidden', id, value }                            only a preset changes it
   with an optional head: the title above it. */
import { esc, rich } from './store.js';

const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

export function createBoard({ knobs, dials = null, pane, lead = '', change, press = () => {} }) {
  const start = Object.fromEntries(knobs.filter((k) => 'value' in k).map((k) => [k.id, k.value])), views = []; let v = { ...start };
  let loose = [];      // choices that somebody's own input has replaced: nothing is marked until they choose again
  const fire = (id, at) => { if (id === '*' || loose.includes(id)) loose = []; sync(); change(v, { id, at }); };

  function dial(k) {
    const n = k.list ? k.list.length - 1 : Math.round((k.max - k.min) / k.step), val = (p) => (k.list ? k.list[p] : +(k.min + p * k.step).toFixed(6)), pos = (x) => (k.list ? k.list.reduce((b, y, i) => (Math.abs(y - x) < Math.abs(k.list[b] - x) ? i : b), 0) : Math.round((x - k.min) / k.step)), show = k.show || String;
    const el = h(`<label class="dial"><span>${esc(k.name)} <b></b></span><span class="track"><input type="range" min="0" max="${n}" step="1" aria-label="${esc(k.name)}" /></span></label>`), r = el.querySelector('input');
    r.oninput = () => { v[k.id] = val(+r.value); fire(k.id, r.value / n); }; views.push(() => { const p = pos(v[k.id]), t = show(v[k.id]); if (+r.value !== p) r.value = p; r.style.setProperty('--p', p / n * 100 + '%'); r.setAttribute('aria-valuetext', t); el.querySelector('b').textContent = t; }); const all = Array.from({ length: Math.min(n, 400) + 1 }, (_, p) => String(show(val(p)))); el.dataset.widest = all.reduce((a, b) => (b.length > a.length ? b : a), ''); return el;
  }
  /* Under the picture there is little room. When one name and its longest value do not fit next to each other, the values of all sliders
     stand under their names. This is measured once for every width of the window, so nothing jumps while somebody plays */
  let width = 0, wide = 0; const cut = (el) => { const s = el.firstElementChild, b = s.lastElementChild, was = b.textContent; b.textContent = el.dataset.widest; const c = s.scrollWidth > s.clientWidth + 1; b.textContent = was; return c; };
  function stack() { if (!dials.clientWidth) return; if (innerWidth !== wide) { wide = innerWidth; dials.removeAttribute('data-tall'); } if (!dials.hasAttribute('data-tall') && [...dials.children].some(cut)) dials.dataset.tall = ''; }
  function pick(k) {
    const el = h(`<div class="either" role="group" aria-label="${esc(k.name)}">${k.options.map(([, t]) => `<button type="button" aria-pressed="false">${esc(t)}</button>`).join('')}</div>`);
    [...el.children].forEach((b, i) => { b.onclick = () => { v[k.id] = k.options[i][0]; fire(k.id, i / k.options.length); }; }); views.push(() => [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', String(v[k.id] === k.options[i][0] && !loose.includes(k.id))))); return el;
  }
  function text(k) { const el = h(`<label class="typed">${esc(k.name)}<textarea rows="3" spellcheck="false" autocomplete="off"></textarea></label>`), t = el.querySelector('textarea'); t.oninput = () => { v[k.id] = t.value; change(v, { id: k.id, at: .3 }); }; views.push(() => { if (t.value !== v[k.id]) t.value = v[k.id]; }); return el; }
  function turns(k) {
    const el = h(`<div class="either turns" role="group" aria-label="${esc(k.name)}">${k.value.map(() => '<button type="button"></button>').join('')}</div>`);
    [...el.children].forEach((b, i) => { b.onclick = () => { const l = [...v[k.id]]; l[i] = k.options[(k.options.indexOf(l[i]) + 1) % k.options.length]; v[k.id] = l; fire(k.id, i / l.length); }; }); views.push(() => [...el.children].forEach((b, i) => { b.textContent = v[k.id][i]; b.setAttribute('aria-label', `Turn ${i + 1}: ${v[k.id][i]}. Press to change it`); })); return el;
  }
  const same = (set) => Object.keys(set).every((x) => v[x] === set[x] && !loose.includes(x));
  function button(k) {
    const el = h(`<button type="button"${k.kind === 'try' ? ' aria-pressed="false"' : ''}><b>${esc(k.name)}</b>${k.what ? `<span>${esc(k.what)}</span>` : ''}</button>`);
    if (k.kind === 'do') el.onclick = () => press(k.id); else { el.onclick = () => { v = same(k.set) ? { ...start } : { ...start, ...k.set }; fire('*', .8); }; views.push(() => el.setAttribute('aria-pressed', String(same(k.set)))); } return el;
  }

  pane.replaceChildren(); if (lead) pane.append(h(`<p class="lead">${rich(lead)}</p>`)); let row = null;
  for (const k of knobs) {
    if (k.kind === 'hidden') continue; if (k.kind === 'text') { pane.append(text(k)); row = null; continue; }
    if (k.kind === 'dial') { (dials || pane).append(dial(k)); continue; } if (k.head || k.kind === 'pick' || k.kind === 'turns') { pane.append(h(`<h2>${esc(k.head || k.name)}</h2>`)); row = null; }
    if (k.kind === 'pick' || k.kind === 'turns') { pane.append(k.kind === 'pick' ? pick(k) : turns(k)); row = null; if (k.what) pane.append(h(`<p class="hint">${esc(k.what)}</p>`)); } else { if (!row) { row = h('<div class="tries"></div>'); pane.append(row); } row.append(button(k)); }
  }
  if (dials) { dials.dataset.n = dials.children.length; new ResizeObserver(() => { if (dials.clientWidth !== width) { width = dials.clientWidth; requestAnimationFrame(stack); } }).observe(dials); }
  function sync() { views.forEach((f) => f()); } sync();
  return { get values() { return { ...v }; }, sync, reset() { v = { ...start }; loose = []; sync(); }, set(x) { v = { ...v, ...x }; sync(); }, loose(ids) { loose = ids; sync(); }, put(id, x) { v[id] = x; fire(id, .6); } };
}
