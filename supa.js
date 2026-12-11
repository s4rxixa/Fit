// Cliente mínimo do Supabase (Auth, REST, RPC, Storage, Functions) usando fetch.
const CFG_KEY = 'ftai.cfg', SES_KEY = 'ftai.session';
// Modo demonstracao: ?demo=1 usa dados locais ficticios, sem Supabase.
const DEMO = new URLSearchParams(location.search).get('demo') === '1';
const DEMO_UID = 'fit-track-ai-demo-user';
const DEMO_TABLE = t => 'ftai.demo.' + t;
function demoRead(t) { try { return JSON.parse(localStorage.getItem(DEMO_TABLE(t)) || '[]'); } catch { return []; } }
function demoWrite(t, rows) { localStorage.setItem(DEMO_TABLE(t), JSON.stringify(rows)); }

export function config() {
  if (DEMO) return { url: 'demo://local', anonKey: 'demo-local-only' };
  const f = window.FTAI_CONFIG || {};
  if (f.url && f.anonKey) return clean(f);
  try { const s = JSON.parse(localStorage.getItem(CFG_KEY)); if (s?.url && s?.anonKey) return clean(s); } catch {}
  return null;
}
const clean = c => ({ url: c.url.trim().replace(/\/+$/, ''), anonKey: c.anonKey.trim() });
export const saveConfig = c => localStorage.setItem(CFG_KEY, JSON.stringify(clean(c)));

export let session = DEMO ? { access: 'demo-access', refresh: 'demo-refresh', exp: Date.now() + 86400000, user: { id: DEMO_UID, email: 'demo@fittrack.local', meta: { name: 'Atleta Demonstração' } } } : JSON.parse(localStorage.getItem(SES_KEY) || 'null');
function setSession(s) {
  session = s;
  if (s) localStorage.setItem(SES_KEY, JSON.stringify(s)); else localStorage.removeItem(SES_KEY);
}

export class ApiError extends Error {
  constructor(msg, status) { super(msg); this.status = status; this.network = !status; }
}

async function raw(path, { method = 'GET', body, headers = {}, token } = {}) {
  const c = config();
  let res;
  try {
    res = await fetch(c.url + path, {
      method,
      headers: {
        apikey: c.anonKey,
        Authorization: 'Bearer ' + (token || c.anonKey),
        ...(body && !(body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}),
        ...headers
      },
      body: body && !(body instanceof Blob) ? JSON.stringify(body) : body,
      signal: AbortSignal.timeout?.(30000)
    });
  } catch { throw new ApiError('Sem conexão com o servidor.'); }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new ApiError(translate(data?.msg || data?.error_description || data?.message || data?.error || res.statusText), res.status);
  return data;
}

function translate(m) {
  const map = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'Email not confirmed': 'Confirme seu e-mail antes de entrar.',
    'User already registered': 'Este e-mail já tem conta. Use "Entrar".'
  };
  return map[m] || String(m);
}

function store(d) {
  if (!d?.access_token) return false;
  setSession({ access: d.access_token, refresh: d.refresh_token, exp: Date.now() + d.expires_in * 1000, user: { id: d.user.id, email: d.user.email, meta: d.user.user_metadata || {} } });
  return true;
}

let refreshing = null;
async function token() {
  if (!session) throw new ApiError('Faça login novamente.', 401);
  if (Date.now() > session.exp - 60000) {
    refreshing ||= raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh } })
      .then(store)
      .catch(e => { if (!e.network && e.status < 500) { setSession(null); dispatchEvent(new Event('ftai-logout')); } throw e; })
      .finally(() => (refreshing = null));
    await refreshing;
  }
  return session.access;
}
const authed = async (path, opts = {}) => raw(path, { ...opts, token: await token() });

export const auth = {
  async signIn(email, password) { if (DEMO) return; store(await raw('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } })); },
  async signUp(email, password, name) { if (DEMO) return true; return store(await raw('/auth/v1/signup', { method: 'POST', body: { email, password, data: { name } } })); },
  recover: email => DEMO ? Promise.resolve() : raw('/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { method: 'POST', body: { email } }),
  async fromRecoveryLink() {
    if (DEMO) return null;
    const p = new URLSearchParams(location.hash.slice(1));
    if (p.get('type') !== 'recovery' && p.get('type') !== 'signup') return null;
    const access = p.get('access_token');
    const user = await raw('/auth/v1/user', { token: access });
    store({ access_token: access, refresh_token: p.get('refresh_token'), expires_in: +p.get('expires_in') || 3600, user });
    history.replaceState(null, '', location.pathname);
    return p.get('type');
  },
  setPassword: password => DEMO ? Promise.resolve() : authed('/auth/v1/user', { method: 'PUT', body: { password } }),
  async signOut() { if (!DEMO) { try { await authed('/auth/v1/logout', { method: 'POST' }); } catch {} setSession(null); } }
};

export const db = {
  async all(table) {
    if (DEMO) return demoRead(table);
    const out = [];
    for (let from = 0; ; from += 1000) {
      const page = await authed(`/rest/v1/${table}?select=*&order=created_at.asc,id.asc&limit=1000&offset=${from}`);
      out.push(...page);
      if (page.length < 1000) return out;
    }
  },
  upsert: (table, row) => { if (DEMO) { const a = demoRead(table); const i = a.findIndex(x => x.id === row.id); if (i < 0) a.push(row); else a[i] = { ...a[i], ...row }; demoWrite(table, a); return Promise.resolve(); } return authed(`/rest/v1/${table}?on_conflict=id`, { method: 'POST', body: row, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }); },
  remove: (table, id) => { if (DEMO) { demoWrite(table, demoRead(table).filter(x => x.id !== id)); return Promise.resolve(); } return authed(`/rest/v1/${table}?id=eq.${id}`, { method: 'DELETE' }); },
  rpc: (fn, args) => DEMO ? Promise.resolve(demoRead('xp_events').reduce((n, x) => n + Number(x.xp || 0), 0)) : authed(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args })
};

export const storage = {
  upload: (path, blob) => DEMO ? Promise.resolve() : authed(`/storage/v1/object/progress/${path}`, { method: 'POST', body: blob, headers: { 'Content-Type': 'image/jpeg' } }),
  async url(path) {
    if (DEMO) return '';
    const d = await authed(`/storage/v1/object/sign/progress/${path}`, { method: 'POST', body: { expiresIn: 3600 } });
    return config().url + '/storage/v1' + d.signedURL;
  },
  remove: path => authed(`/storage/v1/object/progress/${path}`, { method: 'DELETE' })
};

export const fn = (name, body) => DEMO ? Promise.reject(new Error('A integração Fit AI não está ativada no modo demonstração.')) : authed(`/functions/v1/${name}`, { method: 'POST', body });
