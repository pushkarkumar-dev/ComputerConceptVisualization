/* Customers of a shop, their orders, and one number about each of them: the orders of the last 7 days. The question for the model: will this
   customer order in the next 7 days? Time is in days, and day 0 is a Monday. An order has two times: when it happened (at), and when the
   store heard of it (known).
     moment  the day a row of the training data is about. The answer is there 7 days later, and on that day the table is built
     join    'moment'  the newest number that was known at the moment: a point-in-time join
             'event'   the number of the moment, with orders that had happened but were not known yet
             'latest'  the number of the day on which the table is built
     fill    the online store is filled every so many days, so a live request sees a number that is up to that old. age: exactly that old
     count   'days'  the last `back` days      'monday'  what the team of the app wrote: since Monday */
import { dice } from '../pen.js';

export const WEEK = 7, NAMES = ['Mia', 'Ben', 'Eva', 'Tom', 'Lea', 'Max', 'Ida', 'Jan'];
/* how people buy.  rhythm: about every two weeks, everybody a little differently    mixed: half of them every 5 days, the others every 60,
   at random moments    random: everybody every 10 days, at random moments */
const crowds = new Map();
export function customers(n, seed, { how = 'rhythm', late = 0 } = {}) {
  const key = [n, seed, how, late].join(), have = crowds.get(key); if (have) return have; if (crowds.size > 24) crowds.clear();
  const r = dice(seed), slow = dice(seed + 77), normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), wait = (mean) => -Math.log(1 - r()) * mean, l = Array.from({ length: n }, (_, id) => {
    const own = 12 + r() * 4, often = r() < .5, orders = []; let t = -130 + r() * own;
    while (t < 45) { t += how === 'rhythm' ? Math.max(5, own + normal() * 1.6) : wait(how === 'random' ? 10 : often ? 5 : 60); if (t < 45) { const luck = slow(), more = .5 + slow() * 2.5; orders.push({ at: t, known: t + (luck < late ? more : 0) }); } } return { id, orders };
  }); crowds.set(key, l); return l;
}
/* orders after `from` and up to `to`, as far as they were known at the time `by` */
export function between(c, from, to, by = Infinity) { let n = 0; for (const o of c.orders) if (o.at > from && o.at <= to && o.known <= by) n++; return n; }
export const since = (t, count = 'days', back = WEEK) => (count === 'monday' ? Math.floor(t / WEEK) * WEEK : t - back);
/* the number itself, as it is at the time t */
export const number = (c, t, { count = 'days', back = WEEK, by = t } = {}) => between(c, since(t, count, back), t, by);
/* did an order come in the 7 days after t? */
export const answer = (c, t) => (between(c, t, t + WEEK) > 0 ? 1 : 0);
/* the number that stands in a training row about the moment m */
export const joined = (c, m, join, back = WEEK) => (join === 'latest' ? number(c, m + WEEK, { back }) : number(c, m, { back, by: join === 'event' ? Infinity : m }));

/* the smallest model there is: for each value of the number, how many of the rows had a yes. It says yes when that is more than half */
export function train(rows) {
  const all = rows.reduce((n, r) => n + r.y, 0) / rows.length, seen = {}; for (const { n, y } of rows) { const q = seen[n] ||= { yes: 0, of: 0 }; q.of++; q.yes += y; }
  const share = (n) => { const q = seen[n]; return q && q.of > 8 ? q.yes / q.of : all; }; return { all, seen, share, says: (n) => (share(n) > .5 ? 1 : 0) };
}
export const hits = (model, rows) => rows.reduce((n, r) => n + (model.says(r.n) === r.y ? 1 : 0), 0) / rows.length;

/* 2,000 customers to learn from and 2,000 others for the test, both about the moment. Then the model goes to work and answers for these others */
export function trial({ join = 'moment', moment = 21, now = moment + WEEK, how = 'rhythm', late = 0, fill = 0, age = null, count = 'days', back = WEEK, people = 4000, seed = 9 } = {}) {
  const all = customers(people, seed, { how, late }), half = people / 2, r = dice(seed + 1), rows = all.map((c) => ({ n: joined(c, moment, join, back), y: answer(c, moment) })), model = train(rows.slice(0, half));
  const live = all.slice(half).map((c) => { const f = now - (age ?? fill * r()); return { n: number(c, f, { count, back }), y: answer(c, now) }; }); return { model, test: hits(model, rows.slice(half)), live: hits(model, live) };
}
