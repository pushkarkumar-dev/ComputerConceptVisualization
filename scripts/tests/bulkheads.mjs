/* Bulkheads: Erlang's formula against the ship, and random ships whose every place is checked. */
import { Ship, PLACES, erlang, ROOM } from '../../run/sims/ship.js';
import scene from '../../run/scenes/bulkheads.js';
import { dice } from '../../run/pen.js';

const fact = (n) => (n < 2 ? 1 : n * fact(n - 1)), byhand = (a, n) => (a ** n / fact(n)) / Array.from({ length: n + 1 }, (_, i) => a ** i / fact(i)).reduce((x, y) => x + y, 0), four = (n) => Math.round(n * 1e4) / 1e4;
/* a call is only refused when every place it may use is taken, or when B has all that it may hold */
class Watch extends Ship { constructor(o) { super(o); this.wrong = 0; } refuse(k) { const last = this.t; if (this.watch && !(this.limit && k === 1) && this.places(k).some((i) => !this.at[i])) this.wrong++; super.refuse(k); this.since = last; } }
function wild(runs) {
  const r = dice(12); let bad = 0; for (let n = 0; n < runs; n++) {
    const limit = n % 3 === 2 ? 4 + Math.floor(r() * 16) : 0, room = n % 3 === 1 ? 1 + Math.floor(r() * 20) : 0, s = new Watch({ rate: [5 + r() * 60, 20, 5 + r() * 40], time: [.1, r() < .7 ? 30 : .1, .05 + r() * .6], room, limit, wait: r() < .5 ? r() * 4 : 0, timeout: r() < .4 ? .2 + r() : Infinity, seed: n + 1 }); s.watch = 1;
    for (let z = 0; z < 60; z++) { s.run(.12); const inside = s.at.filter(Boolean); if (s.at.some((c, i) => c && c.i !== i) || new Set(inside).size !== inside.length || inside.length > PLACES) bad++; if (room && s.at.some((c, i) => c && !ROOM(c.k, room).includes(i))) bad++; if (limit && s.held(1) > limit) bad++; if (inside.some((c) => c.end < s.t - 1e-9)) bad++; [0, 1, 2].forEach((k) => { const q = s.sum[k]; if (q.came !== q.ok + q.no + q.late + inside.filter((c) => c.k === k).length) bad++; }); } bad += s.wrong;
  } return bad;
}
const refused = (o, secs) => { const s = new Ship(o).to(secs); return s.sum[0].no / s.sum[0].came; };
/* places in use on average, looked at every hundredth of a second */
function average(o, k) { const s = new Ship(o).to(5); let n = 0; for (let i = 0; i < 6000; i++) n += s.run(.01).held(k); return n / 6000; }

export default () => {
  const t = [], M = scene.create({ ring() {} }).mission, near = (a, b, by) => Math.abs(a - b) < by;
  t.push(["Erlang's formula, written out", [[2, 2], [2, 4], [2, 8], [30, 20]].map(([a, n]) => four(erlang(a, n))), [[2, 2], [2, 4], [2, 8], [30, 20]].map(([a, n]) => four(byhand(a, n)))], ['2 places for an average of 2: exactly 4 of 10 refused', erlang(2, 2), .4]);
  t.push(['the ship counts the same: 2 places', near(refused({ room: 2 }, 300), .4, .025), true], ['4 places', near(refused({ room: 4 }, 300), .0952, .02), true], ['8 places: fewer than 1 in 1,000', erlang(2, 8) < .001 && refused({ room: 8 }, 300) < .002, true], ['a rush of 300 a second in a room for 20', near(refused({ rate: [300, 20, 20], room: 20 }, 40), erlang(30, 20), .02), true], ['the same without walls', refused({ rate: [300, 20, 20] }, 40), 0]);
  t.push(["Little's law: 20 a second times 0.1 seconds", near(average({ room: 20 }, 0), 2, .15), true], ['a timeout of half a second: 10', near(average({ room: 20, time: [.1, 30, .1], timeout: .5 }, 1), 10, .8), true]);
  const when = []; for (let seed = 1; seed <= 40; seed++) { const s = new Ship({ seed }).to(2).set({ time: [.1, 30, .1] }); while (s.first[0] === null) s.run(.05); when.push(s.first[0] - 2); } t.push(['60 places, 20 calls a second stay: A hears no after about 3 seconds', near(when.reduce((a, b) => a + b, 0) / 40, (60 - 4) / 20, .3), true]);
  t.push(['90 random ships: nobody stands in a wrong place, nobody gets lost', wild(90), 0]);
  t.push(['waiting: half a second holds, 3 seconds do not, no waiting always holds', [M.check({ wait: .5, limit: 20 }).ok, M.check({ wait: 3, limit: 20 }).ok, M.check({ wait: 0, limit: 20 }).ok], ['same', 'broken', 'same']]); return t;
};
