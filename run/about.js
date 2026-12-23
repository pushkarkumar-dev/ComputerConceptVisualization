/* The about page: one concept runs next to the words, the way it does in a tile of the front page (run/wall.js). */
import { createPen } from './pen.js';
import { SCENES, ORDER } from './scenes.js';

const pic = document.getElementById('pic'), tile = document.getElementById('tile'), calm = matchMedia('(prefers-reduced-motion: reduce)');
document.getElementById('all').textContent = `See all ${ORDER.length} concepts`;
const pen = createPen(pic, { mini: true }); let scene = null, on = false, asked = 0, last = 0;
const paint = (dt) => { if (!scene || !pen.w) return; pen.begin(dt, calm.matches); scene.draw(pen); pen.end(); };
/* runs only while it can be seen, and stands still for somebody who wants less motion */
const next = () => { if (!asked && on && scene && !calm.matches) asked = requestAnimationFrame(loop); };
function loop(now) { asked = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); if (dt >= .012) { last = now; scene.tick(dt); paint(dt); } next(); }
new IntersectionObserver(([e]) => { on = e.isIntersecting; next(); }).observe(tile);
new ResizeObserver(() => { if (pen.fit()) { pen.jump(); paint(0); } }).observe(pic);
calm.addEventListener('change', next);
/* the picture grows into the stage of the concept (view transitions, run.css) */
tile.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || calm.matches) return; pic.style.viewTransitionName = 'stage'; setTimeout(() => { pic.style.viewTransitionName = ''; }, 1500); });
addEventListener('pageshow', (e) => { if (e.persisted) pic.style.viewTransitionName = ''; });

const font = document.fonts?.load ? Promise.race([document.fonts.load('600 18px Archivo'), new Promise((r) => setTimeout(r, 1200))]) : null;
Promise.all([SCENES['raft-consensus'](), font]).then(([m]) => { const s = m.default.create({ mini: true }); for (let k = 0; k < 120; k++) s.tick(1 / 30); scene = s; if (pen.fit()) paint(0); next(); window.__ready = true; });
