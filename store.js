// Dados offline-first: cache local + fila de envio (outbox) para o Supabase.
import { db, session } from './supa.js';

export const TABLES = ['profiles', 'workout_plans', 'workout_days', 'exercises', 'workout_exercises', 'workout_sessions', 'exercise_sets',
  'rest_sessions', 'daily_checkins', 'food_items', 'nutrition_logs', 'hydration_logs', 'body_metrics', 'progress_photos',
  'xp_events', 'achievements', 'rewards', 'game_sessions', 'game_scores', 'ai_conversations'];

let uid = null;
export let state = blank();
function blank() { return { t: Object.fromEntries(TABLES.map(t => [t, {}])), outbox: [], failed: [], pulledAt: 0 }; }
const key = () => 'ftai.data.' + uid;
function persist() {
  try { localStorage.setItem(key(), JSON.stringify(state)); }
  catch { toastErr('Armazenamento do aparelho cheio. Conecte à internet para sincronizar.'); }
}
const toastErr = m => dispatchEvent(new CustomEvent('ftai-toast', { detail: m }));
const changed = () => dispatchEvent(new Event('ftai-change'));

export function open(userId) {
  uid = userId;
  state = blank();
  try { const s = JSON.parse(localStorage.getItem(key())); if (s) { state = s; TABLES.forEach(t => (state.t[t] ||= {})); } } catch {}
}

export const uuid = () => crypto.randomUUID ? crypto.randomUUID()
  : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));

// id determinístico: evita duplicar o registro do mesmo dia/modelo entre aparelhos
export function idFor(k) {
  let h = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b];
  for (const ch of uid + '|' + k) h = h.map((v, i) => Math.imul(v ^ (ch.charCodeAt(0) + i * 31), 16777619) >>> 0);
  const x = h.map((v, i) => (Math.imul(v ^ (h[(i + 1) % 4] >>> 7), 2246822519) >>> 0).toString(16).padStart(8, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-4${x.slice(13, 16)}-8${x.slice(17, 20)}-${x.slice(20)}`;
}

export const all = t => Object.values(state.t[t]);
export const get = (t, id) => state.t[t][id];
export const where = (t, f) => all(t).filter(f);

export function put(table, row, silent) {
  const old = state.t[table][row.id];
  const now = new Date().toISOString();
  const full = { ...old, ...row, created_at: old?.created_at || now, updated_at: now };
  if (table !== 'profiles') full.user_id = uid;
  state.t[table][full.id] = full;
  // junta edições seguidas da mesma linha, mantendo a ordem original na fila
  const pending = state.outbox.find(o => o.op === 'put' && o.table === table && o.row.id === full.id && !o.sending);
  if (pending) pending.row = full; else state.outbox.push({ op: 'put', table, row: full });
  persist();
  if (!silent) { changed(); flushSoon(); }
  return full;
}

const CASCADE = {
  workout_sessions: [['exercise_sets', 'session_id'], ['rest_sessions', 'session_id']],
  game_sessions: [['game_scores', 'session_id']]
};
export function del(table, id) {
  for (const [child, col] of CASCADE[table] || []) for (const r of where(child, r => r[col] === id)) delete state.t[child][r.id];
  delete state.t[table][id];
  state.outbox.push({ op: 'del', table, id });
  persist(); changed(); flushSoon();
}

let timer;
export const flushSoon = () => { clearTimeout(timer); timer = setTimeout(sync, 600); };

let running = null;
export function sync(pull = false) {
  if (running) return running.then(() => (pull ? sync(true) : undefined));
  running = doSync(pull).finally(() => { running = null; dispatchEvent(new Event('ftai-sync')); });
  return running;
}

async function doSync(pull) {
  if (!uid || !session || !navigator.onLine) return;
  const me = uid;
  let sent = false;
  while (state.outbox.length && uid === me) {
    const o = state.outbox[0];
    o.sending = true;
    try {
      if (o.op === 'put') await db.upsert(o.table, o.row); else await db.remove(o.table, o.id);
      sent = true;
    } catch (e) {
      o.sending = false;
      // falha temporária: tenta de novo depois, sem perder nada
      if (e.network || e.status >= 500 || e.status === 401 || e.status === 429) { persist(); return; }
      state.failed.push({ ...o, error: e.message });
      toastErr('Um registro não foi aceito pelo servidor: ' + e.message);
    }
    state.outbox.shift();
    persist();
  }
  if (sent) await syncXp();
  if (pull && uid === me) {
    const results = await Promise.all(TABLES.map(t => db.all(t)));
    if (uid !== me || state.outbox.length) return;
    TABLES.forEach((t, i) => (state.t[t] = Object.fromEntries(results[i].map(r => [r.id, r]))));
    state.pulledAt = Date.now();
    persist(); changed();
  }
}

export async function syncXp() {
  const before = all('xp_events').reduce((a, e) => a + e.xp, 0);
  const d = new Date(), today = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  try {
    const total = await db.rpc('sync_xp', { p_today: today });
    if (total !== before) {
      const [xp, ach] = await Promise.all([db.all('xp_events'), db.all('achievements')]);
      state.t.xp_events = Object.fromEntries(xp.map(r => [r.id, r]));
      state.t.achievements = Object.fromEntries(ach.map(r => [r.id, r]));
      persist(); changed();
      if (total > before) toastErr(`+${total - before} XP`);
    }
  } catch (e) { if (!e.network) console.warn('XP:', e.message); }
}

export function exportJson() { return JSON.stringify(state.t, null, 2); }
export function wipeLocal() { localStorage.removeItem(key()); state = blank(); uid = null; }
