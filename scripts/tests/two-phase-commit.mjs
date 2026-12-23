/* Two-phase commit. By hand: what every crash has to end in. Then random crashes at random moments: whoever waits never disagrees. */
import { played } from '../../run/kit.js';
import { dice } from '../../run/pen.js';
import scene, { fresh, drive, result } from '../../run/scenes/two-phase-commit.js';

const DBS = ['anna', 'ben', 'book'], SIX = [0, 1, 2, 3, 4, 5];
const ends = (x) => DBS.map((d) => x.db[d].state || 'nothing'), cash = (x) => [x.cash.anna, x.cash.ben, x.cash.book], many = (x) => ends(x).filter((s) => s === 'committed').length;
const crashes = (o) => SIX.map((when) => result({ ...o, plan: { who: o.who, when } }));
/* one result for everybody, the same as in the log, nobody left with a lock, and Anna has heard the truth */
const good = (x) => { const all = new Set(ends(x)), w = x.log.at(-1); return all.size === 1 && all.has(w === 'commit' ? 'committed' : 'aborted') && x.heard === w && cash(x).join() === (w === 'commit' ? '400,300,1' : '500,200,0'); };

/* up to five crashes of anybody at any moment, also while messages are on their way */
function wild(seed) {
  const r = dice(seed), hits = Array.from({ length: 1 + Math.floor(r() * 5) }, () => ({ at: r() * 14, who: r() < .6 ? 'boss' : 'ben' }));
  return played(fresh({ can: r() < .85 ? 1 : 0, returns: .3 + r() * 3 }), { until: (x) => x.over, live: (x, dt) => { for (const c of hits) if (!c.done && x.t >= c.at) { c.done = 1; if (c.who === 'boss' && x.up) { x.up = 0; x.dark = 0; } if (c.who === 'ben' && !x.out) { x.out = 1; x.dark = 0; } } drive(x, dt); } });
}

export default () => {
  const t = [], check = (o) => scene.create({ ring() {} }).mission.check(o).ok;
  t.push(['nobody crashes: 500 - 100, 200 + 100, one line', cash(result({})), [400, 300, 1]], ['one no: nothing has changed', cash(result({ can: 0 })), [500, 200, 0]]);
  t.push(['the coordinator crashes: final from its line in the log on', crashes({ who: 'boss' }).map(many), [0, 0, 0, 3, 3, 3]], ['Ben’s database crashes: before its yes nobody commits, after it all three', crashes({ who: 'ben' }).map(many), [0, 0, 3, 3, 3, 3]]);
  const grid = ['none', 'boss', 'ben'].flatMap((who) => [0, 1].flatMap((can) => crashes({ who, can }))); t.push(['every crash, with databases that wait: 36 cases, all of them agree', grid.filter(good).length, 36]);
  t.push(['whoever gives up alone: only two of six moments are wrong', SIX.map((when) => check({ who: 'boss', when })), ['same', 'same', 'same', 'broken', 'broken', 'same']], ['a crash of Ben’s database never is', SIX.map((when) => check({ who: 'ben', when })), Array(6).fill('same')]);
  const x = result({ quiet: 'abort', plan: { who: 'boss', when: 4 } }); t.push(['told one, then dead: 100 are gone', [ends(x), cash(x)], [['committed', 'aborted', 'aborted'], [400, 200, 0]]]);
  const y = result({ quiet: 'commit', can: 0, plan: { who: 'boss', when: 2 } }); t.push(['whoever commits alone, although Ben said no', [ends(y), cash(y)], [['committed', 'aborted', 'committed'], [400, 200, 1]]]);
  const runs = Array.from({ length: 400 }, (_, i) => wild(i + 1)); t.push(['400 runs with random crashes: all agree', runs.filter(good).length, 400], ['and both results occur', [runs.some((q) => many(q) === 3), runs.some((q) => many(q) === 0)], [true, true]]);
  return t;
};
