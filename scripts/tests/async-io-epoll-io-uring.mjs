/* Counted by hand from the manual pages: what one round costs with r connections that have data, and when one read for each event hangs. */
import { Io, tally, listen } from '../../run/sims/io.js';
const until = (io, kind, skip) => { io.run(kind, skip); for (let k = 0; k < 9000 && !io.paused; k++) io.step(1 / 60); return io; };
const row = (ready, n = 1000) => ['threads', 'poll', 'epoll', 'uring', 'sqpoll'].map((how) => { const t = tally({ how, ready, n }); return [t.calls, t.looks]; });
export default () => {
  const poll = new Io({ how: 'poll', seed: 9 }); poll.data(poll.pick(3)); until(poll, 'sleep'); const first = [poll.calls, poll.looks, poll.reads]; poll.data(poll.pick(1)); until(poll, 'sleep');
  const one = new Io({ how: 'one' }); one.data(one.pick(50)); for (let k = 0; k < 900; k++) one.step(1 / 60); const asleep = [one.doing, one.reads]; one.data([0]); for (let k = 0; k < 60; k++) one.step(1 / 60);
  const wrong = []; for (const msg of [1, 2, 3, 4, 5, 6, 7, 8]) for (const buf of [1, 2, 4, 8]) for (const mode of ['edge', 'level']) { const b = listen({ msg, buf, mode }); if (b.stuck !== (mode === 'edge' && msg > buf) || b.got + b.left !== msg || (mode === 'level' && b.rings !== Math.ceil(msg / buf))) wrong.push([msg, buf, mode]); }
  let odd = 0; for (let seed = 1; seed <= 60; seed++) { const n = [10, 100, 1000][seed % 3], ready = 1 + (seed * 7) % n, r = tally({ how: 'epoll', n, ready, seed }), q = tally({ how: 'poll', n, ready, seed }); if (r.calls !== ready + 1 || r.looks !== ready || q.calls !== ready + 1 || q.looks !== n || r.reads !== ready || q.reads !== ready) odd++; }
  return [
    ['32 of 1,000 have data: calls and looks of the five ways', row(32), [[32, 0], [33, 1000], [33, 32], [1, 32], [0, 32]]],
    ['3 of 1,000', row(3), [[3, 0], [4, 1000], [4, 3], [1, 3], [0, 3]]],
    ['everybody has data: poll looks as often as epoll', [row(1000)[1], row(1000)[2]], [[1001, 1000], [1001, 1000]]],
    ['more ready ones than connections count as all', row(1000, 10)[2], [11, 10]],
    ['poll: ask, look 1,000 times, read 3, ask again, look again, sleep', first, [5, 2000, 3]],
    ['poll wakes up: it looks again, reads, asks and looks once more', [poll.calls, poll.looks, poll.reads], [7, 4000, 4]],
    ['one thread sleeps on connection 1 while 50 others have data', asleep, ['sleep', 0]],
    ['and wakes up when its own data comes', one.reads, 1],
    ['60 random crowds, poll and epoll', odd, 0],
    ['one read for each event hangs exactly when the message is bigger than the buffer and epoll speaks up once', wrong, []],
  ];
};
