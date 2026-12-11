// Treino, ficha, sessão e cronômetro.
import { all, get, where, put, del, uuid, flushSoon } from './store.js';
import * as D from './domain.js';
import * as T from './timer.js';
import { header, icon, esc, empty, line, form, sheet, closeSheet, confirmSheet, toast, $ } from './ui.js';

let selectedDay = new Date().getDay();
export const selectDay = d => (selectedDay = d);

export const openSession = () => where('workout_sessions', s => !s.finished_at && s.date >= D.addDays(D.iso(), -1)).sort((a, b) => b.started_at.localeCompare(a.started_at))[0];

export function startWorkout(dayId) {
  const day = get('workout_days', dayId);
  const open = openSession();
  if (open) { location.hash = 'session/' + open.id; if (open.day_id !== dayId) toast('Termine o treino em andamento primeiro.'); return; }
  if (!D.dayExercises(dayId).length) { toast('Adicione exercícios à ficha primeiro.'); return; }
  const id = uuid();
  put('workout_sessions', { id, day_id: dayId, date: D.iso(), name: day.name, started_at: new Date().toISOString(), finished_at: null });
  location.hash = 'session/' + id;
}

export function workout() {
  const plan = where('workout_plans', p => p.active)[0];
  if (!plan) return header('Treino') + empty('Sincronizando sua ficha…');
  const day = where('workout_days', d => d.plan_id === plan.id && d.weekday === selectedDay)[0];
  const list = day ? D.dayExercises(day.id) : [];
  const history = where('workout_sessions', s => s.finished_at).sort((a, b) => b.started_at.localeCompare(a.started_at)).slice(0, 8);
  return `${header('Treino')}
    <div class="days">${[1, 2, 3, 4, 5, 6, 0].map(w => `<button data-act="day" data-d="${w}" aria-pressed="${w === selectedDay}"><span>${D.DOW[w]}</span><b>${esc((where('workout_days', d => d.plan_id === plan.id && d.weekday === w)[0]?.name || '').split(' ')[0].slice(0, 5))}</b></button>`).join('')}</div>
    ${day ? `<section class="card hero"><div><h2>${esc(day.name)}</h2><p>${esc(day.focus || '')}</p></div>
      <button class="round" data-act="day-edit" data-id="${day.id}" aria-label="Editar dia">${icon('edit', 16)}</button>
      ${list.length ? `<button class="btn primary wide" data-act="start" data-id="${day.id}">${icon('play', 16)} ${openSession() ? 'Continuar treino' : 'Começar treino'}</button>` : ''}</section>
      <ul class="list">${list.map((w, i) => { const ex = get('exercises', w.exercise_id); return `<li class="card item">
        <button class="grow" data-act="we-edit" data-id="${w.id}"><strong>${esc(ex.name)}</strong>
        <small>${w.sets} × ${w.reps_min}–${w.reps_max} · ${w.load_kg != null ? D.num(w.load_kg, 1) + ' kg' : 'carga a definir'} · ${w.rest_s}s${ex.knee_risk ? ' · <em>joelho</em>' : ''}</small></button>
        ${i ? `<button class="round" data-act="we-up" data-id="${w.id}" aria-label="Subir">↑</button>` : ''}
        <button class="round" data-act="history" data-id="${ex.id}" aria-label="Histórico">${icon('chart', 16)}</button></li>`; }).join('') || `<li>${empty(day.is_rest ? 'Dia de recuperação. Caminhe, alongue e durma bem.' : 'Ficha vazia.')}</li>`}</ul>
      <button class="btn" data-act="we-add" data-id="${day.id}">${icon('plus', 16)} Adicionar exercício</button>` : ''}
    <h3>Treinos anteriores</h3>
    <ul class="list">${history.map(s => { const sets = D.sessionSets(s.id).filter(x => x.done); return `<li><button class="card item" data-go="session/${s.id}"><span class="grow"><strong>${esc(s.name)}</strong><small>${D.brDate(s.date)} · ${sets.length} séries · ${D.num(D.sum(sets, x => x.load_kg * x.reps))} kg de volume</small></span></button></li>`; }).join('') || `<li>${empty('Nenhum treino concluído ainda.')}</li>`}</ul>`;
}

const exerciseOptions = () => all('exercises').sort((a, b) => a.name.localeCompare(b.name)).map(e => [e.id, e.name]);

export function addExercise(dayId) {
  const fields = [
    { n: 'ex', label: 'Exercício', type: 'select', options: [['new', '+ Criar exercício novo'], ...exerciseOptions()], value: 'new' },
    { n: 'name', label: 'Nome (se for novo)' }, { n: 'muscle', label: 'Grupo muscular (se for novo)' },
    { n: 'knee', label: 'Exige atenção com o joelho', type: 'checkbox' }, ...numbers({ sets: 3, reps_min: 8, reps_max: 12, rest_s: 90 })
  ];
  form('Adicionar exercício', fields, v => {
    let exId = v.ex;
    if (exId === 'new') {
      if (!v.name) { toast('Informe o nome do exercício.'); return false; }
      exId = uuid();
      put('exercises', { id: exId, name: v.name, muscle: v.muscle, knee_risk: v.knee, alternative: '' });
    }
    if (v.reps_max < v.reps_min) { toast('Repetições máximas menores que as mínimas.'); return false; }
    put('workout_exercises', { id: uuid(), day_id: dayId, exercise_id: exId, position: D.dayExercises(dayId).length, sets: Math.round(v.sets), reps_min: Math.round(v.reps_min), reps_max: Math.round(v.reps_max), load_kg: v.load_kg, rest_s: Math.round(v.rest_s), notes: v.notes });
    const day = get('workout_days', dayId);
    if (day.is_rest) put('workout_days', { id: dayId, is_rest: false });
  });
}
const numbers = w => [
  { n: 'sets', label: 'Séries', type: 'number', min: 1, max: 20, req: true, half: true, value: w.sets },
  { n: 'load_kg', label: 'Carga (kg)', type: 'number', min: 0, half: true, value: w.load_kg },
  { n: 'reps_min', label: 'Reps mín.', type: 'number', min: 1, req: true, half: true, value: w.reps_min },
  { n: 'reps_max', label: 'Reps máx.', type: 'number', min: 1, req: true, half: true, value: w.reps_max },
  { n: 'rest_s', label: 'Descanso', type: 'select', options: [...new Set([...T.PRESETS, w.rest_s])].sort((a, b) => a - b).map(s => [s, s + ' s']), value: w.rest_s },
  { n: 'notes', label: 'Observações', value: w.notes }
];

export function editExercise(id) {
  const w = get('workout_exercises', id), ex = get('exercises', w.exercise_id);
  form(ex.name, numbers(w), v => {
    if (v.reps_max < v.reps_min) { toast('Repetições máximas menores que as mínimas.'); return false; }
    put('workout_exercises', { id, ...v, rest_s: +v.rest_s });
  }, { extra: `<button type="button" class="btn danger" id="rm">${icon('trash', 16)} Remover da ficha</button>` });
  $('#rm').onclick = () => { closeSheet(); del('workout_exercises', id); };
}
export function moveUp(id) {
  const w = get('workout_exercises', id), list = D.dayExercises(w.day_id), i = list.findIndex(x => x.id === id);
  [list[i - 1], list[i]] = [list[i], list[i - 1]];
  list.forEach((x, p) => x.position !== p && put('workout_exercises', { id: x.id, position: p }));
}
export function editDay(id) {
  const d = get('workout_days', id);
  form('Editar dia', [{ n: 'name', label: 'Nome do treino', value: d.name, req: true }, { n: 'focus', label: 'Foco', value: d.focus }, { n: 'is_rest', label: 'Dia de recuperação', type: 'checkbox', value: d.is_rest }],
    v => put('workout_days', { id, ...v }));
}
export function history(exId) {
  const ex = get('exercises', exId), s = D.maxLoadSeries(exId).slice(-10);
  sheet(ex.name, `<p class="muted">Maior carga por treino</p>${line(s.map(([d, v]) => ({ l: D.brDate(d), v })), { unit: 'kg', min0: false })}
    <ul class="plain">${s.slice().reverse().map(([d, v]) => `<li><span>${D.brDate(d)}</span><b>${D.num(v, 1)} kg</b></li>`).join('')}</ul>`);
}

// ---------- sessão em andamento ----------
function sessionRows(s) {
  const planned = s.day_id ? D.dayExercises(s.day_id) : [];
  const sets = D.sessionSets(s.id);
  const swaps = JSON.parse(localStorage.getItem('ftai.swaps.' + s.id) || '{}');
  const rows = planned.map(w => ({ w, exId: swaps[w.id] || w.exercise_id }));
  for (const set of sets) if (!rows.some(r => r.exId === set.exercise_id)) rows.push({ w: null, exId: set.exercise_id });
  return { rows, sets };
}

export function sessionView(id) {
  const s = get('workout_sessions', id);
  if (!s) return header('Treino', 'workout') + empty('Treino não encontrado.');
  const { rows, sets } = sessionRows(s);
  const done = sets.filter(x => x.done).length, total = D.sum(rows, r => r.w?.sets || sets.filter(x => x.exercise_id === r.exId).length);
  return `${header(s.name, 'workout', `<span class="chip">${done}/${total} séries</span>`)}
    ${s.finished_at ? `<p class="lead">Concluído em ${D.brDate(s.date)}. Você ainda pode corrigir cargas e repetições.</p>` : ''}
    ${rows.map(({ w, exId }) => {
      const ex = get('exercises', exId), last = D.lastPerformance(exId, id);
      const mine = sets.filter(x => x.exercise_id === exId).sort((a, b) => a.set_number - b.set_number);
      const n = Math.max(w?.sets || 0, ...mine.map(m => m.set_number), 1);
      const sug = w && !s.finished_at && D.suggestion({ ...w, exercise_id: exId }, id);
      return `<section class="card ex">
        <div class="ex-h"><div><h2>${esc(ex.name)}</h2><small>${w ? `${w.sets} × ${w.reps_min}–${w.reps_max} · descanso ${w.rest_s}s` : esc(ex.muscle || '')}${ex.knee_risk ? ' · <em>atenção ao joelho</em>' : ''}</small>${w?.notes ? `<small>${esc(w.notes)}</small>` : ''}</div>
        <button class="round" data-act="history" data-id="${exId}" aria-label="Histórico">${icon('chart', 16)}</button>
        ${w && !s.finished_at ? `<button class="round" data-act="swap" data-id="${w.id}" data-sid="${id}" aria-label="Substituir exercício">${icon('swap', 16)}</button>` : ''}</div>
        <p class="prev">${last ? `Anterior (${D.brDate(last.session.date)}): ${last.sets.map(x => `${D.num(x.load_kg, 1)}kg×${x.reps}`).join('  ')}` : 'Sem treino anterior para comparar.'}</p>
        ${sug && sug.load > Number(w.load_kg || 0) ? `<div class="sug"><span>Você bateu o teto de reps com ${D.num(sug.from, 1)} kg. Tentar ${D.num(sug.load, 1)} kg?</span><button class="btn small primary" data-act="apply" data-id="${w.id}" data-v="${sug.load}">Aplicar</button></div>` : ''}
        <div class="sets"><span>Série</span><span>kg</span><span>reps</span><span></span>
        ${[...Array(n)].map((_, i) => {
          const set = mine.find(x => x.set_number === i + 1), prev = last?.sets[i];
          return `<b>${i + 1}</b>
            <input id="k-${exId}-${i}" type="number" step="0.5" min="0" inputmode="decimal" value="${set?.load_kg ?? w?.load_kg ?? prev?.load_kg ?? ''}" aria-label="Carga série ${i + 1}">
            <input id="r-${exId}-${i}" type="number" step="1" min="0" inputmode="numeric" value="${set?.reps ?? ''}" placeholder="${w ? w.reps_min + '–' + w.reps_max : ''}" aria-label="Repetições série ${i + 1}">
            <button class="tick ${set?.done ? 'on' : ''}" data-act="set" data-sid="${id}" data-ex="${exId}" data-i="${i}" data-rest="${w?.rest_s || 90}" aria-pressed="${!!set?.done}" aria-label="Concluir série ${i + 1}">${icon('check', 18)}</button>`;
        }).join('')}</div></section>`;
    }).join('')}
    <section class="card"><h3>Joelho hoje</h3><p class="muted">0 = sem desconforto, 10 = dor forte</p>
      <div class="pain">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(v => `<button data-act="pain" data-sid="${id}" data-v="${v}" aria-pressed="${s.knee_pain === v}">${v}</button>`).join('')}</div>
      ${s.knee_pain >= 4 ? '<p class="warn">Pare os exercícios que doem, troque por uma alternativa e, se a dor persistir, procure um médico ou fisioterapeuta.</p>' : ''}</section>
    ${s.finished_at ? '' : `<button class="btn primary wide" data-act="finish" data-id="${id}">Concluir treino</button>`}
    <button class="btn danger" data-act="discard" data-id="${id}">Excluir este treino</button>`;
}

export function toggleSet(b) {
  const { sid, ex, i, rest } = b.dataset;
  const old = where('exercise_sets', x => x.session_id === sid && x.exercise_id === ex && x.set_number === +i + 1)[0];
  const load = $(`#k-${ex}-${i}`).value, repsEl = $(`#r-${ex}-${i}`);
  const reps = repsEl.value;
  const done = !old?.done;
  if (done && !(+reps > 0)) { toast('Informe as repetições.'); repsEl.focus(); return; }
  if (+load < 0) { toast('Carga inválida.'); return; }
  put('exercise_sets', { id: old?.id || uuid(), session_id: sid, exercise_id: ex, set_number: +i + 1, load_kg: load === '' ? null : +load, reps: reps === '' ? null : Math.round(+reps), done, done_at: done ? new Date().toISOString() : null });
  if (done && !get('workout_sessions', sid).finished_at) T.start(+rest, { sessionId: sid, label: get('exercises', ex).name });
}
export function editSetValue(input) {
  const m = input.id.match(/^([kr])-(.+)-(\d+)$/), sid = location.hash.split('/')[1];
  if (!m || !sid) return;
  const set = where('exercise_sets', x => x.session_id === sid && x.exercise_id === m[2] && x.set_number === +m[3] + 1)[0];
  const k = $(`#k-${m[2]}-${m[3]}`).value, r = $(`#r-${m[2]}-${m[3]}`).value;
  // rascunho salvo mesmo antes de marcar a série
  put('exercise_sets', { id: set?.id || uuid(), session_id: sid, exercise_id: m[2], set_number: +m[3] + 1, load_kg: k === '' ? null : Math.max(0, +k), reps: r === '' ? null : Math.max(0, Math.round(+r)), done: set?.done || false }, true);
  flushSoon();
}
export function swap(weId, sid) {
  const w = get('workout_exercises', weId), ex = get('exercises', w.exercise_id);
  const alts = (ex.alternative || '').split(',').map(s => s.trim()).filter(Boolean);
  const sameMuscle = all('exercises').filter(e => e.id !== ex.id && (alts.includes(e.name) || (e.muscle === ex.muscle && !(ex.knee_risk && e.knee_risk))));
  sameMuscle.sort((a, b) => alts.includes(b.name) - alts.includes(a.name));
  form('Substituir hoje', [
    { n: 'ex', label: 'Trocar ' + ex.name + ' por', type: 'select', options: [[ex.id, ex.name + ' (original)'], ...sameMuscle.map(e => [e.id, e.name])], value: sameMuscle[0]?.id },
    { n: 'keep', label: 'Trocar também na ficha', type: 'checkbox' }
  ], v => {
    if (v.keep) put('workout_exercises', { id: weId, exercise_id: v.ex, load_kg: null });
    const k = 'ftai.swaps.' + sid, m = JSON.parse(localStorage.getItem(k) || '{}');
    if (v.keep) delete m[weId]; else m[weId] = v.ex;
    localStorage.setItem(k, JSON.stringify(m));
    dispatchEvent(new Event('ftai-change'));
  }, { submit: 'Substituir' });
}
export function finish(id) {
  const sets = D.sessionSets(id);
  if (!sets.some(x => x.done)) { toast('Marque pelo menos uma série.'); return; }
  put('workout_sessions', { id, finished_at: new Date().toISOString() });
  T.stop(); toast('Treino concluído!'); location.hash = 'home';
}
export const discard = id => confirmSheet('Excluir este treino e todas as séries?', 'Excluir treino', () => { T.stop(); del('workout_sessions', id); location.hash = 'workout'; });

// ---------- cronômetro ----------
export function timerView() {
  const r = T.rest;
  return `${header('Descanso', openSession() ? 'session/' + openSession().id : 'home')}
    <div class="dial ${r?.done ? 'done' : ''}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" class="track"/><circle cx="50" cy="50" r="42" class="val" data-rest-ring stroke-dasharray="264"/></svg>
      <div><b data-rest-time>0:00</b><small>${r?.done ? 'Próxima série!' : esc(r?.label || 'Escolha o tempo')}</small></div></div>
    <div class="row center">${T.PRESETS.map(s => `<button class="btn" data-act="rest-start" data-s="${s}">${s}s</button>`).join('')}</div>
    <div class="row center"><button class="btn primary" data-act="rest-toggle">${r?.paused ? 'Continuar' : 'Pausar'}</button><button class="btn" data-act="rest-add" data-s="15">+15s</button><button class="btn" data-act="rest-add" data-s="30">+30s</button></div>
    <div class="row center"><button class="btn" data-act="rest-restart">Reiniciar</button><button class="btn" data-act="rest-stop">Encerrar</button><button class="btn" data-go="fitbreak">FIT BREAK</button></div>
    <p class="hint">O navegador pode silenciar o alerta com o app fechado ou a tela bloqueada. O tempo restante é recalculado quando você volta. iPhone não vibra por apps web.</p>`;
}
