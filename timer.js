// Cronômetro de descanso baseado em horário final: sobrevive a segundo plano e recarga.
import { put, uuid, get } from './store.js';
import { icon } from './ui.js';

const KEY = 'ftai.rest';
export const PRESETS = [30, 45, 60, 90, 120, 180];
export let rest = null; // {total, extended, end, left, paused, done, rec}
try { rest = JSON.parse(localStorage.getItem(KEY)); } catch {}
const save = () => { if (rest) localStorage.setItem(KEY, JSON.stringify(rest)); else localStorage.removeItem(KEY); };

export const remaining = () => (!rest || rest.done ? 0 : rest.paused ? rest.left : Math.max(0, Math.ceil((rest.end - Date.now()) / 1000)));
export const active = () => !!rest && !rest.done;
export const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

let actx, wake;
export function unlockAudio() {
  try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch {}
}
function beep() {
  navigator.vibrate?.([300, 120, 300, 120, 300]);
  if (!actx || localStorage.getItem('ftai.mute')) return;
  [0, 0.3, 0.6].forEach((t, i) => {
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = i === 2 ? 1320 : 880; g.gain.value = 0.25;
    o.connect(g).connect(actx.destination); o.start(actx.currentTime + t); o.stop(actx.currentTime + t + 0.18);
  });
}
async function keepAwake(on) {
  try { if (on && !wake) { wake = await navigator.wakeLock?.request('screen'); wake?.addEventListener('release', () => (wake = null)); } else if (!on) { await wake?.release(); wake = null; } } catch {}
}

export function start(seconds, meta = {}) {
  unlockAudio();
  finishRecord();
  const rec = uuid();
  put('rest_sessions', { id: rec, session_id: meta.sessionId || null, planned_s: seconds, extended_s: 0, started_at: new Date().toISOString() }, true);
  rest = { total: seconds, planned: seconds, end: Date.now() + seconds * 1000, left: seconds, paused: false, done: false, rec, label: meta.label || '' };
  save(); keepAwake(true); tick();
}
export function toggle() {
  if (!active()) return;
  if (rest.paused) { rest.paused = false; rest.end = Date.now() + rest.left * 1000; } else { rest.left = remaining(); rest.paused = true; }
  save(); tick();
}
export function add(s) { // extensão manual
  if (!active()) return;
  rest.total += s;
  if (rest.paused) rest.left += s; else rest.end += s * 1000;
  save(); tick();
}
export function restart() { if (rest) { const l = rest.label, sid = get('rest_sessions', rest.rec)?.session_id; start(rest.planned, { label: l, sessionId: sid }); } }
function finishRecord() {
  if (rest && get('rest_sessions', rest.rec) && !get('rest_sessions', rest.rec).ended_at)
    put('rest_sessions', { id: rest.rec, extended_s: rest.total - rest.planned, ended_at: new Date().toISOString() }, true);
}
export function stop() { finishRecord(); rest = null; save(); keepAwake(false); tick(); }

export function tick() {
  if (rest && !rest.done && !rest.paused && Date.now() >= rest.end) {
    const late = Date.now() - rest.end;
    rest.done = true; save(); finishRecord(); keepAwake(false);
    if (late < 5000) beep();
    dispatchEvent(new CustomEvent('ftai-rest-done', { detail: { late } }));
  }
  const left = remaining();
  const mini = document.getElementById('mini');
  if (mini) {
    mini.hidden = !rest || location.hash === '#timer';
    document.body.classList.toggle('has-mini', !!rest);
    if (rest) {
      const key = `${rest.done}|${rest.paused}`;
      if (mini.dataset.k !== key) {
        mini.dataset.k = key;
        mini.innerHTML = rest.done
          ? `<strong class="ready">Descanso encerrado. Próxima série!</strong><button data-act="rest-stop" class="btn small primary">OK</button>`
          : `<button class="mini-t" data-go="timer" aria-label="Abrir cronômetro">${icon('timer', 18)}<b></b></button>
             <button data-act="rest-toggle" class="round" aria-label="Pausar ou continuar">${icon(rest.paused ? 'play' : 'pause', 14)}</button>
             <button data-act="rest-add" data-s="15" class="btn small">+15s</button>
             <button data-go="fitbreak" class="btn small primary">${icon('game', 16)} FIT BREAK</button>
             <button data-act="rest-stop" class="round" aria-label="Encerrar descanso">${icon('x', 14)}</button>`;
      }
      const b = mini.querySelector('b'); if (b) b.textContent = fmt(left);
      mini.style.setProperty('--p', rest.done ? 1 : 1 - left / rest.total);
    }
  }
  document.querySelectorAll('[data-rest-time]').forEach(e => (e.textContent = fmt(left)));
  document.querySelectorAll('[data-rest-ring]').forEach(e => (e.style.strokeDashoffset = rest && !rest.done ? 264 * (1 - left / rest.total) : 264));
}
setInterval(tick, 250);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if (active()) keepAwake(true); } });
document.addEventListener('pointerdown', unlockAudio, { once: true });
