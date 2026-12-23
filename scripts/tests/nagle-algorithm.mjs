import { Wire, HEAD, MSS } from '../../run/sims/wire.js';

const sent = (w) => w.log.filter((p) => p.side === 'a' && p.n);
const one = (o, a) => { const w = new Wire(o).ask({ times: 1, ...a }); w.until(() => w.done); return w; };
const near = (a, b, d = .1) => Math.abs(a - b) <= d;
const letters = (o, n = 25, every = 200) => { const w = new Wire({ wait: 0, ...o }).type('x'.repeat(n), every); w.run(60000); return sent(w).map((p) => p.n); };

export default () => {
  const out = [];
  /* RFC 896: a character each 200 ms, a round trip of 5 seconds. 25 packets without the rule; with it the first one leaves alone, the next 24 together: 320 % overhead */
  out.push(['RFC 896, its own example: packets with the rule', JSON.stringify(letters({ rtt: 5000 })), '[1,24]']);
  out.push(['and without it', letters({ rtt: 5000, nagle: false }).length, 25]);
  out.push(['overhead in percent, as in the RFC', 2 * HEAD / 25 * 100, 320]); out.push(['one character: overhead in percent', HEAD / 1 * 100, 4000]);
  /* RFC 896: on a fast line (50 ms) each character has its answer before the next one is typed */
  out.push(['a character each 200 ms, answers after 50 ms: nothing waits', letters({ rtt: 50 }).length, 25]);

  /* two writes and then a read: both sides wait. By hand: half a round trip there, 40 ms, a round trip, half a one back */
  out.push(['two writes, 1 ms: about 42 ms', near(one({}, {}).took[0], .5 + 40 + .5 + .5 + .5), true]);
  out.push(['a stopwatch of 200 ms', near(one({ wait: 200 }, {}).took[0], 202), true]);
  out.push(['the server answers at once: two round trips', near(one({ wait: 0 }, {}).took[0], 2), true]);
  out.push(['TCP_NODELAY: one round trip', near(one({ nagle: false }, {}).took[0], 1), true]);
  out.push(['one write: one round trip, with the rule', near(one({}, { pieces: [200] }).took[0], 1), true]);
  out.push(['one write is never held back', one({}, { pieces: [200] }).holds.length, 0]);
  out.push(['ten pieces: two packets, one alone and nine together', JSON.stringify(sent(one({}, { pieces: Array(10).fill(100), names: [] })).map((p) => p.n)), '[100,900]']);
  /* full packets do not wait, only the small rest at the end can */
  { const ten = one({}, { pieces: Array(10).fill(100), names: [] }), w = one({}, { pieces: Array(20).fill(100), names: [] }), rang = (x) => x.clocks.some((c) => c.rang); out.push(['twenty pieces: one alone, a full packet at once, then the rest', JSON.stringify(sent(w).map((p) => p.n)), '[100,1460,440]']); out.push(['the server answers a full packet at once: two round trips and no stopwatch, but ten pieces wait for it', near(w.took[0], 2, .3) && !rang(w) && rang(ten) && near(ten.took[0], 42, .3), true]); }
  out.push(['a big write leaves in full packets and a rest', JSON.stringify(sent(one({}, { pieces: [MSS * 2 + 100] })).map((p) => p.n)), JSON.stringify([MSS, MSS, 100])]);
  { const w = one({}, { pieces: [100, MSS] }); out.push(['a full packet leaves although a small one has no answer', sent(w)[1].at, 0]); }

  /* the bill: 1,000 single bytes */
  const all = { pieces: Array(1000).fill(1), names: [], every: .06 }, flood = one({ nagle: false }, all), tame = one({}, all), bytes = (w) => sent(w).reduce((n, p) => n + p.n + HEAD, 0);
  out.push(['1,000 bytes one by one: packets, bytes', `${sent(flood).length} ${bytes(flood)}`, '1000 41000']);
  out.push(['with the rule: 1,000 bytes and a few headers', bytes(tame) === 1000 + HEAD * sent(tame).length && sent(tame).length <= 4, true]);

  /* whatever the numbers are: every byte arrives once and in order, nobody waits longer than the stopwatch, and the option never makes it slower */
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let lost = 0, late = 0, slower = 0, small = 0;
  for (let i = 0; i < 300; i++) {
    const pieces = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => 1 + Math.floor(rnd() * (rnd() < .2 ? 4000 : 300))), o = { rtt: [.5, 1, 5, 20, 100][i % 5], wait: [0, 40, 200][i % 3] }, a = one(o, { pieces, names: [] }), b = one({ ...o, nagle: false }, { pieces, names: [] }), sum = pieces.reduce((x, y) => x + y, 0);
    if (a.b.got !== sum || b.b.got !== sum || a.a.got !== 200) lost++; if (a.clocks.some((c) => (c.to ?? a.t) - c.from > o.wait + 1e-9)) late++; if (b.took[0] > a.took[0] + pieces.length * HEAD * 8 / 1e5) slower++;
    /* never two small packets without an answer */
    for (const p of sent(a)) if (p.n < MSS && sent(a).some((q) => q !== p && q.n < MSS && q.at < p.at && !a.log.some((r) => r.side === 'b' && r.in <= p.at && r.ack >= sent(a).slice(0, sent(a).indexOf(q) + 1).reduce((x, y) => x + y.n, 0)))) small++;
  }
  out.push(['300 random programs: bytes lost', lost, 0], ['an answer later than its stopwatch', late, 0], ['slower with TCP_NODELAY by more than its headers take', slower, 0], ['two small packets without an answer', small, 0]);
  return out;
};
