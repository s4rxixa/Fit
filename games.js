// FIT BREAK: 4 minijogos. Nenhum deles mexe no cronômetro de descanso.
import { put, uuid, where } from './store.js';
import * as T from './timer.js';
import { header, icon, esc, $ } from './ui.js';

const GAMES = {
  memoria: ['Memória Relâmpago', 'Repita a sequência de símbolos'],
  reflexo: ['Reflexo', 'Toque só no alvo laranja'],
  puzzle: ['Puzzle 2048', 'Deslize e some os blocos'],
  palavra: ['Desafio de Palavras', '5 letras, 5 tentativas']
};
const CATS = [[30, 'Rápido', 'até 30 s'], [60, 'Normal', 'até 60 s'], [120, 'Descanso longo', 'até 120 s']];
let cat = 60, game = null; // jogo em andamento
export function setCategory(c) { cat = c; }

export function view(id) {
  quit();
  if (!id || !GAMES[id]) {
    const best = g => Math.max(0, ...where('game_scores', s => s.game === g).map(s => s.score));
    return `${header('FIT BREAK', 'home')}
      ${T.active() ? `<p class="lead">Descanso rolando: <b data-rest-time></b></p>`
        : `<div class="card"><p>Os jogos abrem durante o descanso entre séries.</p><div class="row">${[60, 90, 120].map(s => `<button class="btn" data-act="rest-start" data-s="${s}">Descansar ${s}s</button>`).join('')}</div></div>`}
      <div class="seg" role="group" aria-label="Duração">${CATS.map(([s, n, d]) => `<button data-act="cat" data-s="${s}" aria-pressed="${cat === s}">${n}<small>${d}</small></button>`).join('')}</div>
      <div class="games">${Object.entries(GAMES).map(([k, [n, d]]) => `<button class="card game" data-go="fitbreak/${k}" ${T.active() ? '' : 'disabled'}>
        <strong>${n}</strong><small>${d}</small><span>Recorde: ${best(k)}</span></button>`).join('')}</div>
      <p class="hint">Pontos recreativos, separados do XP. Sem anúncios.</p>`;
  }
  return `${header(GAMES[id][0], 'fitbreak', `<span class="chip">Descanso <b data-rest-time></b></span>`)}
    <div class="hud"><span>Pontos <b id="pts">0</b></span><span>Rodada <b id="clock">${cat}</b>s</span></div>
    <div id="stage" class="card stage"></div>
    <button class="btn" data-go="fitbreak">Sair do jogo</button>`;
}

export function mount(id) {
  const stage = $('#stage');
  if (!stage || !GAMES[id]) return;
  $('#pts').textContent = 0;
  if (!T.active()) { stage.innerHTML = '<div class="over"><h2>Descanso encerrado</h2><p>Volte para o treino.</p><button class="btn primary" data-go="workout">Ir para o treino</button></div>'; return; }
  const g = (game = {
    id, stage, score: 0, detail: {}, start: Date.now(), timers: [], off: [],
    add(n) { this.score = Math.max(0, this.score + n); $('#pts').textContent = this.score; },
    later(f, ms) { const t = setTimeout(() => game === this && f(), ms); this.timers.push(t); }
  });
  const iv = setInterval(() => {
    const left = cat - Math.floor((Date.now() - g.start) / 1000);
    $('#clock').textContent = Math.max(0, left);
    if (left <= 0) end('Rodada encerrada');
  }, 250);
  g.off.push(() => clearInterval(iv));
  ({ memoria, reflexo, puzzle, palavra })[id](g);
}

export function end(title) {
  const g = game;
  if (!g) return;
  quit();
  g.stage.innerHTML = `<div class="over"><h2>${esc(title)}</h2><p>${g.score} pontos recreativos</p>
    ${T.active() ? `<button class="btn" id="again">Jogar mais uma</button>` : ''}<button class="btn primary" data-go="workout">Voltar ao treino</button></div>`;
  $('#again', g.stage)?.addEventListener('click', () => mount(g.id));
}
export function quit() {
  const g = game;
  if (!g) return;
  game = null;
  g.timers.forEach(clearTimeout); g.off.forEach(f => f());
  const dur = Math.round((Date.now() - g.start) / 1000);
  if (dur >= 3) {
    const sid = uuid();
    put('game_sessions', { id: sid, game: g.id, category: cat, started_at: new Date(g.start).toISOString(), duration_s: dur }, true);
    put('game_scores', { id: uuid(), session_id: sid, game: g.id, score: g.score, detail: g.detail });
  }
}
addEventListener('ftai-rest-done', () => end('Descanso encerrado!'));

const rnd = n => Math.floor(Math.random() * n);

function memoria(g) {
  const SY = ['▲', '●', '■', '★', '◆', '✚'];
  let seq = [rnd(6), rnd(6)], pos = 0, input = false;
  g.stage.innerHTML = `<p class="msg" aria-live="polite"></p><div class="flash"></div><div class="keys">${SY.map((s, i) => `<button data-k="${i}">${s}</button>`).join('')}</div>`;
  const msg = $('.msg', g.stage), flash = $('.flash', g.stage), keys = $('.keys', g.stage);
  function show() {
    input = false; pos = 0; msg.textContent = 'Memorize'; keys.classList.add('off');
    seq.forEach((k, i) => { g.later(() => (flash.textContent = SY[k]), 600 * i + 400); g.later(() => (flash.textContent = ''), 600 * i + 850); });
    g.later(() => { input = true; keys.classList.remove('off'); msg.textContent = 'Sua vez'; }, 600 * seq.length + 450);
  }
  keys.onclick = e => {
    const b = e.target.closest('[data-k]');
    if (!b || !input) return;
    if (+b.dataset.k === seq[pos]) {
      pos++; g.add(10);
      if (pos === seq.length) { input = false; msg.textContent = 'Boa!'; seq.push(rnd(6)); g.detail.maior = seq.length - 1; g.later(show, 600); }
    } else { input = false; msg.textContent = 'Errou. Nova sequência.'; seq = [rnd(6), rnd(6)]; g.later(show, 900); }
  };
  show();
}

function reflexo(g) {
  let hits = 0, errors = 0, times = [], born = 0, n = 0;
  g.stage.innerHTML = `<p class="msg">Acertos 0 · Erros 0</p><div class="field"></div>`;
  const field = $('.field', g.stage), msg = $('.msg', g.stage);
  const status = () => { g.detail = { acertos: hits, erros: errors, reacao_ms: times.length ? Math.round(times.reduce((a, b) => a + b) / times.length) : null }; msg.textContent = `Acertos ${hits} · Erros ${errors}${times.length ? ` · ${g.detail.reacao_ms} ms` : ''}`; };
  function spawn() {
    const mine = ++n, bad = Math.random() < 0.3;
    field.innerHTML = `<button class="target ${bad ? 'bad' : ''}" aria-label="${bad ? 'Evite' : 'Alvo'}" style="left:${rnd(78)}%;top:${rnd(76)}%">${bad ? '✕' : ''}</button>`;
    born = performance.now();
    g.later(() => mine === n && spawn(), bad ? 900 : 1400);
  }
  field.onpointerdown = e => {
    const t = e.target.closest('.target');
    if (!t || t.classList.contains('bad')) { errors++; g.add(-5); } else { hits++; times.push(performance.now() - born); g.add(10); }
    status(); if (t) spawn();
  };
  spawn();
}

function puzzle(g) {
  let b = Array(16).fill(0);
  g.stage.innerHTML = `<div class="b2048" aria-live="polite"></div><div class="arrows">${[['left', '←'], ['up', '↑'], ['down', '↓'], ['right', '→']].map(([d, s]) => `<button class="btn" data-d="${d}" aria-label="${d}">${s}</button>`).join('')}</div>`;
  const el = $('.b2048', g.stage);
  const spawn = () => { const e = b.map((v, i) => (v ? -1 : i)).filter(i => i >= 0); if (e.length) b[e[rnd(e.length)]] = Math.random() < 0.9 ? 2 : 4; };
  const draw = () => (el.innerHTML = b.map(v => `<i data-v="${v}">${v || ''}</i>`).join(''));
  const lines = d => [0, 1, 2, 3].map(i => [0, 1, 2, 3].map(j => d === 'left' ? i * 4 + j : d === 'right' ? i * 4 + 3 - j : d === 'up' ? j * 4 + i : (3 - j) * 4 + i));
  const canMove = () => b.some((v, i) => !v || (i % 4 < 3 && b[i + 1] === v) || b[i + 4] === v);
  function move(d) {
    let moved = false;
    for (const idx of lines(d)) {
      const v = idx.map(i => b[i]).filter(Boolean), out = [];
      for (let k = 0; k < v.length; k++) if (v[k] === v[k + 1]) { out.push(v[k] * 2); g.add(v[k] * 2); k++; } else out.push(v[k]);
      idx.forEach((i, k) => { const nv = out[k] || 0; if (b[i] !== nv) moved = true; b[i] = nv; });
    }
    if (moved) { spawn(); draw(); g.detail.maior = Math.max(...b); if (!canMove()) end('Sem movimentos'); }
  }
  let p0;
  el.onpointerdown = e => { p0 = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); };
  el.onpointerup = e => {
    if (!p0) return;
    const dx = e.clientX - p0[0], dy = e.clientY - p0[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };
  g.stage.querySelectorAll('[data-d]').forEach(x => (x.onclick = () => move(x.dataset.d)));
  const key = e => { const d = e.key.startsWith('Arrow') && e.key.slice(5).toLowerCase(); if (d) { e.preventDefault(); move(d); } };
  addEventListener('keydown', key); g.off.push(() => removeEventListener('keydown', key));
  spawn(); spawn(); draw();
}

const WORDS = 'TREINO FORCA CARGA SERIE BANCO BARRA PERNA PEITO COSTA PESOS SUPOR FOCAR CORDA POLIA REMAR PULAR SALTO PASSO RITMO TEMPO METAS FIBRA AVEIA FRUTA CARNE PEIXE ARROZ LEITE SUCOS SAUDE CORPO JOGAR LUTAR VIGOR GARRA CALMA SONHO PRATO MASSA GRAOS'.split(' ').filter(w => w.length === 5 && w !== 'SUPOR');
function palavra(g) {
  const word = WORDS[rnd(WORDS.length)];
  let tries = [], cur = '';
  g.stage.innerHTML = `<div class="words"></div><div class="kb">${['QWERTYUIOP', 'ASDFGHJKL', '↵ZXCVBNM⌫'].map(r => `<div>${[...r].map(c => `<button data-c="${c}">${c}</button>`).join('')}</div>`).join('')}</div><p class="msg">Tema: academia e comida. Sem acentos.</p>`;
  const grid = $('.words', g.stage), kb = $('.kb', g.stage);
  const score = w => {
    const res = Array(5).fill('no'), pool = {};
    [...word].forEach((c, i) => (w[i] === c ? (res[i] = 'ok') : (pool[c] = (pool[c] || 0) + 1)));
    [...w].forEach((c, i) => { if (res[i] !== 'ok' && pool[c]) { res[i] = 'near'; pool[c]--; } });
    return res;
  };
  const draw = () => (grid.innerHTML = [0, 1, 2, 3, 4].map(r => { const w = tries[r] ?? (r === tries.length ? cur : ''); const s = tries[r] ? score(w) : []; return [0, 1, 2, 3, 4].map(i => `<i class="${s[i] || ''}">${w[i] || ''}</i>`).join(''); }).join(''));
  function press(c) {
    if (c === '⌫') cur = cur.slice(0, -1);
    else if (c === '↵') {
      if (cur.length < 5) return;
      const w = cur; tries.push(w); cur = '';
      score(w).forEach((s, i) => { const k = kb.querySelector(`[data-c="${w[i]}"]`); if (k && !k.classList.contains('ok')) k.className = s; });
      g.detail = { tentativas: tries.length };
      draw();
      if (w === word) { g.add(100 - (tries.length - 1) * 15); end('Você acertou: ' + word); }
      else if (tries.length === 5) end('A palavra era ' + word);
      return;
    } else if (cur.length < 5) cur += c;
    draw();
  }
  kb.onclick = e => { const b = e.target.closest('[data-c]'); if (b) press(b.dataset.c); };
  const key = e => { const c = e.key === 'Enter' ? '↵' : e.key === 'Backspace' ? '⌫' : e.key.toUpperCase(); if (c === '↵' || c === '⌫' || /^[A-Z]$/.test(c)) press(c); };
  addEventListener('keydown', key); g.off.push(() => removeEventListener('keydown', key));
  draw();
}
