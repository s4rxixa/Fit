// Inicialização, rotas e eventos.
import { config, saveConfig, session, auth } from './supa.js';
import * as S from './store.js';
import { ensureSetup, dayFor, iso } from './domain.js';
import * as T from './timer.js';
import * as G from './games.js';
import * as V from './views-main.js';
import * as W from './views-train.js';
import { $, icon, toast, sheet, closeSheet, form } from './ui.js';

const app = $('#app'), nav = $('#nav');
const ROUTES = { home: V.home, workout: W.workout, session: W.sessionView, timer: W.timerView, fitbreak: G.view, food: V.food, water: V.water, progress: V.progress, body: V.body, achievements: V.achievements, assistant: V.assistant, more: V.more, settings: V.settings };
let booted = false, current = '';

function render() {
  if (!booted) return;
  const [name, arg] = (location.hash.slice(1) || 'home').split('/');
  const route = ROUTES[name] ? name : 'home';
  const same = current === location.hash;
  // não redesenha por cima de um jogo em andamento
  if (same && route === 'fitbreak' && arg) return T.tick();
  const focus = document.activeElement?.id, y = scrollY, typed = $('#q')?.value, value = document.activeElement?.value;
  current = location.hash;
  if (route !== 'fitbreak') G.quit();
  app.innerHTML = ROUTES[route](arg);
  scrollTo(0, same ? y : 0);
  if (same && focus) {
    const el = document.getElementById(focus);
    if (el && el.type !== 'file' && value) el.value = value; // não apaga o que está sendo digitado
    el?.focus({ preventScroll: true });
  }
  if (typed && $('#q')) $('#q').value = typed;
  nav.querySelectorAll('[data-go]').forEach(b => b.setAttribute('aria-current', b.dataset.go === route ? 'page' : 'false'));
  if (route === 'fitbreak' && arg) G.mount(arg);
  if (route === 'body') V.loadPhotos();
  $('#mini').dataset.k = '';
  T.tick();
}
let queued = false;
const rerender = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; render(); }); } };

function quickMenu() {
  const open = W.openSession(), day = dayFor(iso());
  sheet('Registro rápido', `<div class="menu">
    ${open ? `<button class="card" data-go="session/${open.id}">${icon('play', 26)}<b>Continuar treino</b></button>` : day && !day.is_rest ? `<button class="card" data-act="start" data-id="${day.id}">${icon('dumbbell', 26)}<b>Começar treino</b></button>` : `<button class="card" data-go="workout">${icon('dumbbell', 26)}<b>Treino</b></button>`}
    <button class="card" data-act="water" data-ml="250">${icon('drop', 26)}<b>+250 ml</b></button>
    <button class="card" data-act="water" data-ml="500">${icon('drop', 26)}<b>+500 ml</b></button>
    <button class="card" data-act="food-add">${icon('food', 26)}<b>Refeição</b></button>
    <button class="card" data-act="sleep">${icon('moon', 26)}<b>Sono</b></button>
    <button class="card" data-act="measure">${icon('body', 26)}<b>Peso</b></button>
    <button class="card" data-go="timer">${icon('timer', 26)}<b>Descanso</b></button>
    <button class="card" data-go="assistant">${icon('spark', 26)}<b>Fit AI</b></button></div>`);
}

const ACT = {
  quick: quickMenu,
  start: el => W.startWorkout(el.dataset.id),
  day: el => { W.selectDay(+el.dataset.d); rerender(); },
  'day-edit': el => W.editDay(el.dataset.id), 'we-edit': el => W.editExercise(el.dataset.id), 'we-add': el => W.addExercise(el.dataset.id), 'we-up': el => W.moveUp(el.dataset.id),
  history: el => W.history(el.dataset.id), set: el => W.toggleSet(el), swap: el => W.swap(el.dataset.id, el.dataset.sid),
  apply: el => { S.put('workout_exercises', { id: el.dataset.id, load_kg: +el.dataset.v }); document.querySelectorAll('.sets input[id^="k-"]').forEach(i => { const ex = S.get('workout_exercises', el.dataset.id).exercise_id; if (i.id.startsWith('k-' + ex)) i.value = el.dataset.v; }); },
  pain: el => S.put('workout_sessions', { id: el.dataset.sid, knee_pain: +el.dataset.v }),
  finish: el => W.finish(el.dataset.id), discard: el => W.discard(el.dataset.id),
  'rest-start': el => { T.start(+el.dataset.s); rerender(); }, 'rest-toggle': () => { T.toggle(); rerender(); },
  'rest-add': el => T.add(+el.dataset.s), 'rest-restart': () => { T.restart(); rerender(); }, 'rest-stop': () => { T.stop(); rerender(); },
  cat: el => { G.setCategory(+el.dataset.s); rerender(); },
  water: el => V.addWater(+el.dataset.ml), sleep: V.sleep, review: V.review, goals: V.goals,
  'food-add': V.foodAdd, 'food-fav': el => V.foodFav(el.dataset.id), macro: el => { V.setMacro(el.dataset.k); rerender(); },
  metric: el => { V.setMetric(el.dataset.k); rerender(); }, range: el => { V.setRange(el.dataset.r); rerender(); },
  measure: V.measure, 'photo-del': el => V.photoDel(el.dataset.id),
  'reward-add': V.rewardAdd, claim: el => V.claim(el.dataset.id),
  report: V.localReport, ask: el => V.ask(el.dataset.q),
  del: el => S.del(el.dataset.t, el.dataset.id),
  profile: V.editProfile, export: V.exportData, logout: V.logout,
  sync: async () => { try { await S.sync(true); toast(S.state.outbox.length ? 'Ainda há itens na fila.' : 'Sincronizado'); } catch (e) { toast(e.message); } rerender(); }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act],[data-go]');
  if (!el || el.disabled) return;
  if (el.closest('#sheet') && !el.matches('.sheet-bg')) closeSheet();
  if (el.dataset.go) { if (location.hash.slice(1) === el.dataset.go) rerender(); else location.hash = el.dataset.go; }
  else ACT[el.dataset.act]?.(el);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSheet();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'food-date' && t.value) { V.setDay(t.value); rerender(); }
  else if (t.id === 'photo' && t.files[0]) V.uploadPhoto(t.files[0]);
  else if (t.dataset.cmp) { V.pickCmp(+t.dataset.cmp, t.value); rerender(); }
  else if (t.id === 'mute') t.checked ? localStorage.removeItem('ftai.mute') : localStorage.setItem('ftai.mute', '1');
  else if (t.closest('.sets')) W.editSetValue(t);
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'ask') return;
  e.preventDefault();
  const q = e.target.q.value.trim();
  if (q) { e.target.q.value = ''; V.ask(q); }
});

addEventListener('hashchange', () => { closeSheet(); render(); });
addEventListener('ftai-change', rerender);
addEventListener('ftai-toast', e => toast(e.detail));
addEventListener('ftai-rest-done', () => { toast('Descanso encerrado. Próxima série!'); document.body.classList.add('flash-end'); setTimeout(() => document.body.classList.remove('flash-end'), 1800); if (location.hash === '#timer') rerender(); });
addEventListener('ftai-logout', () => location.reload());
const net = () => { $('#offline').hidden = navigator.onLine; if (navigator.onLine) S.sync(true).catch(() => {}); };
addEventListener('online', net); addEventListener('offline', net);
document.addEventListener('visibilitychange', () => { if (!document.hidden && booted && navigator.onLine) S.sync(Date.now() - S.state.pulledAt > 60000).catch(() => {}); });
setInterval(() => booted && S.state.outbox.length && S.sync().catch(() => {}), 20000);

// ---------- telas de entrada ----------
const brand = `<div class="brand"><img src="icons/icon.svg" alt="" width="72" height="72"><h1>FIT TRACK <b>AI</b></h1><p>BUNKER</p><small>DISCIPLINA. EVOLUÇÃO. RESULTADO.</small></div>`;
function setupScreen() {
  app.innerHTML = `${brand}<form class="card auth" id="cfg"><h2>Conectar ao Supabase</h2><p class="muted">Cole os dados de Project Settings → API (passo 2 do README). Só na primeira vez.</p>
    <label><span>Project URL</span><input name="url" type="url" required placeholder="https://xxxx.supabase.co"></label>
    <label><span>Chave anon / publishable</span><input name="anonKey" required></label><button class="btn primary">Conectar</button></form>`;
  $('#cfg').onsubmit = e => {
    e.preventDefault();
    const { url, anonKey } = e.target;
    if (/service_role|sb_secret_/.test(atobSafe(anonKey.value) + anonKey.value)) return toast('Essa é a chave secreta. Use a anon/publishable.');
    saveConfig({ url: url.value, anonKey: anonKey.value }); location.reload();
  };
}
const atobSafe = k => { try { return atob(k.split('.')[1]); } catch { return ''; } };
function authScreen(mode = 'in') {
  app.innerHTML = `${brand}<form class="card auth" id="auth">
    <div class="seg"><button type="button" data-m="in" aria-pressed="${mode === 'in'}">Entrar</button><button type="button" data-m="up" aria-pressed="${mode === 'up'}">Criar conta</button></div>
    ${mode === 'up' ? '<label><span>Nome</span><input name="nome" required maxlength="60" autocomplete="name"></label>' : ''}
    <label><span>E-mail</span><input name="email" type="email" required autocomplete="email"></label>
    <label><span>Senha</span><input name="password" type="password" required minlength="8" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}"></label>
    <p class="warn" id="err" role="alert"></p><button class="btn primary">${mode === 'up' ? 'Criar conta' : 'Entrar'}</button>
    ${mode === 'in' ? '<button type="button" class="link" id="forgot">Esqueci a senha</button>' : ''}</form>`;
  app.querySelectorAll('[data-m]').forEach(b => (b.onclick = () => authScreen(b.dataset.m)));
  const f = $('#auth');
  if ($('#forgot')) $('#forgot').onclick = async () => {
    if (!f.email.reportValidity()) return;
    try { await auth.recover(f.email.value); $('#err').textContent = 'Enviamos um link para o seu e-mail.'; } catch (e) { $('#err').textContent = e.message; }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = f.querySelector('.btn.primary'); btn.disabled = true; $('#err').textContent = '';
    try {
      if (mode === 'up') { if (!(await auth.signUp(f.email.value, f.password.value, f.nome.value.trim()))) { $('#err').textContent = 'Conta criada. Confirme o e-mail e depois entre.'; btn.disabled = false; return; } }
      else await auth.signIn(f.email.value, f.password.value);
      boot();
    } catch (err) { $('#err').textContent = err.message; btn.disabled = false; }
  };
}

async function boot() {
  if (!config()) return setupScreen();
  let linked = null;
  try { linked = await auth.fromRecoveryLink(); } catch { toast('Link expirado. Peça outro.'); }
  const { session: s } = await import('./supa.js');
  if (!s) return authScreen();
  S.open(s.user.id);
  if (!S.state.pulledAt) {
    app.innerHTML = `${brand}<p class="center loading">Carregando seus dados…</p>`;
    try { await S.sync(true); }
    catch (e) {
      app.innerHTML = `${brand}<div class="card auth"><p class="warn">${e.message}</p><p class="muted">Se for a primeira instalação, confira se o schema.sql foi executado.</p><button class="btn primary" onclick="location.reload()">Tentar de novo</button></div>`;
      return;
    }
    if (!S.state.pulledAt) { app.innerHTML = `${brand}<div class="card auth"><p class="warn">Sem conexão. O primeiro acesso precisa de internet.</p><button class="btn primary" onclick="location.reload()">Tentar de novo</button></div>`; return; }
  }
  ensureSetup();
  booted = true;
  nav.hidden = false;
  $('#offline').hidden = navigator.onLine;
  S.sync(true).then(() => S.syncXp()).catch(() => {});
  render();
  if (linked === 'recovery') form('Nova senha', [{ n: 'p', label: 'Senha (mín. 8)', type: 'password', req: true }], v => {
    if (v.p.length < 8) { toast('Mínimo de 8 caracteres.'); return false; }
    auth.setPassword(v.p).then(() => toast('Senha alterada')).catch(e => toast(e.message));
  });
}

nav.innerHTML = [['home', 'home', 'Início'], ['workout', 'dumbbell', 'Treino'], null, ['progress', 'chart', 'Progresso'], ['more', 'grid', 'Mais']]
  .map(i => (i ? `<button data-go="${i[0]}">${icon(i[1], 22)}<span>${i[2]}</span></button>` : `<button class="fab" data-act="quick" aria-label="Registro rápido">${icon('plus', 28)}</button>`)).join('');
boot();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
