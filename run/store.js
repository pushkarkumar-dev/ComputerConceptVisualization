/* What the browser remembers. Nothing is sent anywhere.
   study-sound, study-guess   shared with the DSA and System Design pages on the same address: same keys, same meaning
   ccv_review                 the study queue: { id: { last_reviewed, confidence, notes } }, as it has always been
   ccv-missions               the missions somebody has solved: [id, ...] */
export const recall = (k, or = null) => { try { return localStorage.getItem(k) ?? or; } catch { return or; } };
export const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
const read = (k, or) => { try { return JSON.parse(recall(k)) ?? or; } catch { return or; } };

const done = new Set(read('ccv-missions', []));
export const solved = (id) => done.has(id);
export const solve = (id) => { if (done.has(id)) return false; done.add(id); keep('ccv-missions', JSON.stringify([...done])); return true; };

export const LEVELS = [['shaky', 'Shaky'], ['solid', 'Solid'], ['can-teach', 'I can teach it']];
export const reviews = () => read('ccv_review', {});
export function review(id, confidence, notes) { const all = reviews(); all[id] = { last_reviewed: new Date().toISOString().split('T')[0], confidence, notes: notes || '' }; keep('ccv_review', JSON.stringify(all)); return all[id]; }
/* everything the visitor cannot teach yet: never looked at first, then the oldest */
export function queue(cards) { const r = reviews(), day = (c) => r[c.id]?.last_reviewed || ''; return cards.filter((c) => r[c.id]?.confidence !== 'can-teach').sort((a, b) => day(a).localeCompare(day(b))); }

export const TICK = '<svg class="tick" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.4l2.8 2.8L10 3.4"/></svg><span class="vh">, mission solved</span>';
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
