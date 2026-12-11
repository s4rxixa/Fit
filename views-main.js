// Início, alimentação, água, evolução, conquistas, assistente e ajustes.
import { all, get, where, put, del, uuid, state, sync, exportJson, wipeLocal } from './store.js';
import { session, auth, storage, fn } from './supa.js';
import * as D from './domain.js';
import { header, icon, esc, empty, bar, ring, gauge, line, pills, form, sheet, confirmSheet, closeSheet, toast, $ } from './ui.js';
import { openSession } from './views-train.js';

let range = 'week', day = D.iso(), selDate = D.iso();
export const setRange = r => (range = r);
export const setDay = d => (day = d);

const week = () => D.weekDates().map(d => ({ d, l: D.DOW[D.fromIso(d).getDay()] }));

export function home() {
  const p = D.profile(), t = D.iso(), wd = D.dayFor(t), open = openSession();
  const water = D.waterOn(t), m = D.macros(t), wk = D.weekProgress(), lv = D.levelInfo(), c = D.checkin(t);
  const done = D.doneDates().has(t);
  const nextReward = where('rewards', r => !r.claimed_at).sort((a, b) => a.level_required - b.level_required)[0];
  const nextAch = D.ACHIEVEMENTS.find(([code]) => !where('achievements', a => a.code === code).length);
  const checks = [
    ['Treino do dia', wd?.is_rest ? true : done, wd?.is_rest ? 'recuperação' : '', 'workout'],
    ['Água', water >= p.water_goal_ml, `${D.num(water / 1000, 2)} / ${D.num(p.water_goal_ml / 1000, 1)} L`, 'water'],
    ['Alimentação', m.count > 0, m.count ? m.count + (m.count === 1 ? ' item' : ' itens') : '', 'food'],
    ['Sono', c?.sleep_hours != null, c?.sleep_hours != null ? D.num(c.sleep_hours, 1) + ' h' : '', 'act:sleep']
  ];
  const volume = week().map(x => ({ l: x.l, v: x.d > t ? null : D.sum(where('workout_sessions', s => s.date === x.d).flatMap(s => D.sessionSets(s.id)).filter(s => s.done), s => s.load_kg * s.reps) }));
  return `
  <section class="greet">
    <div class="greet-h"><div><h1>Olá, <b>${esc((p.name || '').split(' ')[0])}!</b></h1><p>${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
      <button class="avatar" data-go="settings" aria-label="Perfil">${esc((p.name || 'F')[0].toUpperCase())}</button></div>
    <div class="days">${week().map(x => `<div class="day ${x.d === t ? 'now' : ''} ${D.doneDates().has(x.d) ? 'done' : ''}"><span>${x.l[0]}</span><b>${+x.d.slice(8)}</b></div>`).join('')}</div>
  </section>
  <section class="card today">
    <div><small>Treino de hoje</small><h2>${esc(wd?.name || 'Sem ficha')}</h2><p>${esc(wd?.focus || '')}${wd && !wd.is_rest ? ` · ${D.dayExercises(wd.id).length} exercícios` : ''}</p></div>
    ${open ? `<button class="btn primary wide" data-go="session/${open.id}">${icon('play', 16)} Continuar treino</button>`
      : done ? `<p class="okline">${icon('check', 16)} Treino de hoje concluído</p>`
      : wd && !wd.is_rest ? `<button class="btn primary wide" data-act="start" data-id="${wd.id}">${icon('play', 16)} Começar treino</button>` : ''}
  </section>
  <div class="tiles">
    <button class="card tile" data-act="water" data-ml="250"><i class="c-blue">${icon('drop', 26)}</i><b>${D.num(water / 1000, 2)} L</b><small>Toque: +250 ml</small></button>
    <button class="card tile" data-go="food"><i class="c-orange">${icon('flame', 26)}</i><b>${D.num(m.kcal)}</b><small>kcal hoje</small></button>
    <button class="card tile" data-go="body"><i class="c-yellow">${icon('body', 26)}</i><b>${D.num(D.currentWeight(), 1)} kg</b><small>Peso atual</small></button>
  </div>
  <section class="card"><div class="row between"><div><h3>Progresso da semana</h3><p class="muted">${wk.trained} de ${wk.planned} treinos · ${D.streak()} ${D.streak() === 1 ? 'dia seguido' : 'dias seguidos'}</p></div>${gauge(wk.pct)}</div></section>
  <section class="card"><h3>Checklist de hoje</h3><ul class="checks">${checks.map(([n, ok, info, to]) => `<li><button ${to.startsWith('act:') ? `data-act="${to.slice(4)}"` : `data-go="${to}"`}><i class="${ok ? 'on' : ''}">${ok ? icon('check', 14) : ''}</i><span>${n}</span><small>${info}</small></button></li>`).join('')}
    <li><button data-act="review"><i class="${D.weekDates().some(d => D.checkin(d)?.weekly_review) ? 'on' : ''}">${D.weekDates().some(d => D.checkin(d)?.weekly_review) ? icon('check', 14) : ''}</i><span>Revisão semanal</span><small>+20 XP</small></button></li></ul></section>
  <section class="card"><h3>Volume levantado na semana</h3>${line(volume, { unit: 'kg' })}</section>
  <section class="card" data-go="achievements" role="button" tabindex="0"><div class="row between"><h3>Nível ${lv.level}</h3><span class="chip">${lv.xp} XP</span></div>${bar(lv.pct, 'XP')}
    <p class="muted">Faltam ${lv.next - lv.xp} XP para o nível ${lv.level + 1}.</p>
    <p class="muted">Próxima recompensa: ${nextReward ? `${esc(nextReward.name)} (nível ${nextReward.level_required})` : nextAch ? `medalha “${nextAch[1]}”` : 'todas as medalhas conquistadas'}</p></section>`;
}

export function sleep() {
  form('Registrar sono', [{ n: 'sleep_hours', label: 'Horas dormidas', type: 'number', min: 0, max: 24, req: true, value: D.checkin()?.sleep_hours }],
    v => D.saveCheckin(D.iso(), v));
}
export function review() {
  const prev = D.weekDates().map(D.checkin).find(c => c?.weekly_review);
  form('Revisão semanal', [{ n: 'weekly_review', label: 'O que funcionou e o que ajustar? (mín. 10 letras)', type: 'textarea', req: true, value: prev?.weekly_review }],
    v => { if (v.weekly_review.length < 10) { toast('Escreva um pouco mais.'); return false; } D.saveCheckin(prev?.date || D.iso(), v); });
}

// ---------- alimentação ----------
const MEALS = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar', 'Extra'];
const MACROS = [['kcal', 'Calorias', 'kcal'], ['protein', 'Proteínas', 'g'], ['carbs', 'Carboidratos', 'g'], ['fat', 'Gorduras', 'g']];
let macroKey = 'kcal';
export const setMacro = k => (macroKey = k);

export function food() {
  const p = D.profile(), m = D.macros(day), logs = D.foodOn(day);
  const favs = where('food_items', f => f.favorite);
  const meta = { kcal: p.kcal_goal, protein: p.protein_goal, carbs: p.carb_goal, fat: p.fat_goal };
  return `${header('Alimentação', 'home', `<input type="date" id="food-date" value="${day}" max="${D.iso()}" aria-label="Data">`)}
    <section class="card macros">${MACROS.map(([k, n, u]) => ring(meta[k] ? m[k] / meta[k] : 0, D.num(m[k]), meta[k] ? `/ ${D.num(meta[k])}` : u, 78).replace('</svg>', '</svg>') .replace(/^/, `<figure>`) + `<figcaption>${n}</figcaption></figure>`).join('')}
    ${p.kcal_goal ? '' : '<button class="btn small" data-act="goals">Definir metas</button>'}</section>
    <button class="btn primary wide" data-act="food-add">${icon('plus', 16)} Registrar alimento</button>
    ${favs.length ? `<h3>Favoritos</h3><div class="row scroll">${favs.map(f => `<button class="btn" data-act="food-fav" data-id="${f.id}">${esc(f.name)} <small>${D.num(f.kcal)} kcal</small></button>`).join('')}</div>` : ''}
    ${MEALS.map(meal => { const l = logs.filter(x => x.meal === meal); return l.length ? `<h3>${meal} <small>${D.num(D.sum(l, x => x.kcal))} kcal</small></h3><ul class="list">${l.map(x => `<li class="card item"><span class="grow"><strong>${esc(x.food_name)}${x.estimated ? ' <em>estimado</em>' : ''}</strong>
      <small>${D.num(x.qty, 1)} ${esc(x.unit)} · ${D.num(x.kcal)} kcal · P ${D.num(x.protein, 1)} · C ${D.num(x.carbs, 1)} · G ${D.num(x.fat, 1)}</small></span><button class="round" data-act="del" data-t="nutrition_logs" data-id="${x.id}" aria-label="Excluir">${icon('trash', 15)}</button></li>`).join('')}</ul>` : ''; }).join('') || ''}
    ${logs.length ? '' : empty('Nada registrado neste dia.')}
    <section class="card"><h3>Semana</h3><div class="seg small">${MACROS.map(([k, n]) => `<button data-act="macro" data-k="${k}" aria-pressed="${macroKey === k}">${n.slice(0, 5)}</button>`).join('')}</div>
      ${line(week().map(x => ({ l: x.l, v: D.foodOn(x.d).length ? D.macros(x.d)[macroKey] : null })), { unit: macroKey === 'kcal' ? '' : 'g' })}</section>
    <p class="hint">Os valores são os que você informa (rótulo ou tabela nutricional). Marque “estimado” quando não tiver certeza.</p>`;
}
export function foodAdd() {
  const saved = all('food_items');
  form('Registrar alimento', [
    { n: 'meal', label: 'Refeição', type: 'select', options: MEALS, value: MEALS[Math.min(3, Math.max(0, Math.floor((new Date().getHours() - 5) / 5)))] },
    ...(saved.length ? [{ n: 'saved', label: 'Usar alimento salvo', type: 'select', options: [['', 'Novo alimento'], ...saved.map(f => [f.id, f.name])], value: '' }] : []),
    { n: 'name', label: 'Alimento' }, { n: 'qty', label: 'Quantidade', type: 'number', min: 0.01, half: true, value: 100, req: true },
    { n: 'unit', label: 'Unidade', type: 'select', options: ['g', 'ml', 'unidade', 'colher', 'fatia', 'porção'], half: true },
    { n: 'kcal', label: 'Calorias', type: 'number', min: 0, half: true }, { n: 'protein', label: 'Proteínas (g)', type: 'number', min: 0, half: true },
    { n: 'carbs', label: 'Carboidratos (g)', type: 'number', min: 0, half: true }, { n: 'fat', label: 'Gorduras (g)', type: 'number', min: 0, half: true },
    { n: 'estimated', label: 'Valores estimados', type: 'checkbox' }, { n: 'favorite', label: 'Salvar como favorito', type: 'checkbox' }
  ], v => {
    if (!v.name) { toast('Informe o alimento.'); return false; }
    if ([v.kcal, v.protein, v.carbs, v.fat].some(x => x == null || x < 0)) { toast('Preencha calorias e macros (use 0 se não tiver).'); return false; }
    const vals = { qty: v.qty, unit: v.unit, kcal: v.kcal, protein: v.protein, carbs: v.carbs, fat: v.fat, estimated: v.estimated };
    put('nutrition_logs', { id: uuid(), date: day, meal: v.meal, food_name: v.name, ...vals });
    if (v.favorite) put('food_items', { id: v.saved || uuid(), name: v.name, favorite: true, ...vals });
  });
  const sel = $('#sheet [name=saved]');
  if (sel) sel.onchange = () => {
    const f = get('food_items', sel.value); if (!f) return;
    const els = sel.form.elements;
    for (const k of ['name', 'qty', 'unit', 'kcal', 'protein', 'carbs', 'fat']) els[k].value = f[k];
    els.estimated.checked = f.estimated;
  };
  // ao mudar a quantidade de um alimento salvo, recalcula proporcionalmente
  const q = $('#sheet [name=qty]');
  q.oninput = () => { const f = sel && get('food_items', sel.value); if (f && q.value > 0) for (const k of ['kcal', 'protein', 'carbs', 'fat']) q.form.elements[k].value = Math.round((f[k] * q.value / f.qty) * 10) / 10; };
}
export function foodFav(id) {
  const f = get('food_items', id);
  form(f.name, [{ n: 'meal', label: 'Refeição', type: 'select', options: MEALS }, { n: 'qty', label: `Quantidade (${f.unit})`, type: 'number', min: 0.01, value: f.qty, req: true }], v => {
    const k = v.qty / f.qty, r = x => Math.round(x * k * 10) / 10;
    put('nutrition_logs', { id: uuid(), date: day, meal: v.meal, food_name: f.name, qty: v.qty, unit: f.unit, kcal: r(f.kcal), protein: r(f.protein), carbs: r(f.carbs), fat: r(f.fat), estimated: f.estimated });
  }, { submit: 'Adicionar', extra: '<button type="button" class="btn danger" id="unfav">Remover dos favoritos</button>' });
  $('#unfav').onclick = () => { closeSheet(); del('food_items', id); };
}
export function goals() {
  const p = D.profile();
  form('Metas diárias', [['kcal_goal', 'Calorias'], ['protein_goal', 'Proteínas (g)'], ['carb_goal', 'Carboidratos (g)'], ['fat_goal', 'Gorduras (g)']].map(([n, label]) => ({ n, label, type: 'number', min: 0, half: true, value: p[n] }))
    .concat({ n: 'water_goal_ml', label: 'Água (ml)', type: 'number', min: 500, max: 10000, req: true, value: p.water_goal_ml }), v => put('profiles', { id: p.id, ...v, water_goal_ml: Math.round(v.water_goal_ml) }));
}

// ---------- água ----------
export function addWater(ml) {
  const id = uuid();
  put('hydration_logs', { id, date: D.iso(), ml });
  toast(`+${ml} ml de água`);
}
export function water() {
  const goal = D.profile().water_goal_ml, t = D.iso(), now = D.waterOn(t);
  const logs = where('hydration_logs', h => h.date === t).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const w = week();
  return `${header('Hidratação', 'home', '<button class="btn small" data-act="goals">Meta</button>')}
    <div class="center">${ring(now / goal, D.num(now / 1000, 2) + ' L', 'de ' + D.num(goal / 1000, 1) + ' L', 190)}</div>
    <div class="row center">${[[250, '250 ml'], [500, '500 ml'], [1000, '1 litro']].map(([v, l]) => `<button class="btn primary" data-act="water" data-ml="${v}">+${l}</button>`).join('')}</div>
    <section class="card"><h3>Semana</h3>${pills(w.map(x => ({ l: x.l, v: D.waterOn(x.d) })), goal)}<p class="muted">${w.filter(x => D.waterOn(x.d) >= goal).length} dias na meta · média ${D.num(D.sum(w.filter(x => x.d <= t), x => D.waterOn(x.d)) / w.filter(x => x.d <= t).length / 1000, 2)} L</p></section>
    <h3>Hoje</h3><ul class="list">${logs.map(l => `<li class="card item"><span class="grow"><strong>${l.ml} ml</strong><small>${new Date(l.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small></span><button class="round" data-act="del" data-t="hydration_logs" data-id="${l.id}" aria-label="Excluir">${icon('trash', 15)}</button></li>`).join('') || `<li>${empty('Nenhum copo registrado hoje.')}</li>`}</ul>`;
}

// ---------- progresso (tela "My Progress" da referência) ----------
export function progress() {
  const w = week(), t = D.iso(), wk = D.weekProgress();
  const sleepPts = w.map(x => ({ l: x.l, v: D.checkin(x.d)?.sleep_hours }));
  const slept = sleepPts.filter(p => p.v != null);
  const weeks = [...Array(8)].map((_, i) => { const ref = D.addDays(t, -7 * (7 - i)), ds = D.weekDates(ref); return { l: D.brDate(ds[0]), v: ds.filter(d => D.doneDates().has(d)).length }; });
  const used = [...new Set(where('exercise_sets', s => s.done && s.load_kg > 0).map(s => s.exercise_id))].map(id => get('exercises', id)).filter(Boolean);
  return `${header('Meu progresso', 'home')}
    <section class="card"><div class="row between"><div><h3>Progresso geral</h3><button class="btn small primary" data-go="workout">Ver ficha</button></div>${gauge(wk.pct)}</div></section>
    <section class="card"><h3>Calorias ingeridas</h3>${line(w.map(x => ({ l: x.l, v: D.foodOn(x.d).length ? D.macros(x.d).kcal : null })))}</section>
    <div class="two"><section class="card" data-act="sleep" role="button" tabindex="0"><h3>${icon('moon', 16)} Sono</h3>${pills(sleepPts, 10)}<p class="stat">${slept.length ? D.num(D.sum(slept, p => p.v) / slept.length, 1) : '–'} <small>h média</small></p></section>
      <section class="card" data-go="water" role="button" tabindex="0"><h3>${icon('drop', 16)} Água</h3>${pills(w.map(x => ({ l: x.l, v: D.waterOn(x.d) })), D.profile().water_goal_ml)}<p class="stat">${D.num(D.sum(w, x => D.waterOn(x.d)) / 1000, 1)} <small>L semana</small></p></section></div>
    <section class="card"><h3>Treinos por semana</h3>${line(weeks)}</section>
    <section class="card"><h3>Cargas</h3>${used.length ? `<ul class="plain">${used.map(e => { const s = D.maxLoadSeries(e.id); const diff = s.at(-1)[1] - s[0][1]; return `<li><button data-act="history" data-id="${e.id}">${esc(e.name)}</button><b>${D.num(s.at(-1)[1], 1)} kg ${diff ? `<em>${diff > 0 ? '+' : ''}${D.num(diff, 1)}</em>` : ''}</b></li>`; }).join('')}</ul>` : empty('Conclua séries com carga para comparar.')}</section>
    <button class="btn" data-go="body">${icon('body', 16)} Evolução corporal</button>`;
}

// ---------- evolução corporal ----------
const METRICS = [['weight', 'Peso', 'kg'], ['waist', 'Abdômen', 'cm'], ['arm', 'Braços', 'cm'], ['chest', 'Peito', 'cm'], ['thigh', 'Coxas', 'cm'], ['calf', 'Panturrilhas', 'cm'], ['body_fat', 'Gordura', '%']];
let metric = 'weight', cmp = [null, null];
export const setMetric = m => (metric = m);
const urls = new Map();

export function body() {
  const list = all('body_metrics').sort((a, b) => a.date.localeCompare(b.date));
  const u = METRICS.find(m => m[0] === metric)[2];
  let pts = list.filter(b => b[metric] != null).map(b => ({ d: b.date, v: Number(b[metric]) }));
  if (range === 'week') pts = pts.filter(p => p.d >= D.addDays(D.iso(), -27)).slice(-8).map(p => ({ l: D.brDate(p.d), v: p.v }));
  else { const by = {}; pts.forEach(p => (by[p.d.slice(0, 7)] ||= []).push(p.v)); pts = Object.entries(by).slice(-12).map(([k, v]) => ({ l: k.slice(5) + '/' + k.slice(2, 4), v: Math.round(D.sum(v, x => x) / v.length * 10) / 10 })); }
  const photos = all('progress_photos').sort((a, b) => a.date.localeCompare(b.date));
  const a = get('progress_photos', cmp[0]) || photos[0], b = get('progress_photos', cmp[1]) || photos.at(-1);
  const opt = sel => photos.map(p => `<option value="${p.id}" ${p.id === sel?.id ? 'selected' : ''}>${D.brDate(p.date)}${p.note ? ' · ' + esc(p.note) : ''}</option>`).join('');
  return `${header('Evolução corporal', 'home')}
    <button class="btn primary wide" data-act="measure">${icon('plus', 16)} Registrar medidas</button>
    <div class="row scroll">${METRICS.map(([k, n]) => `<button class="btn small ${metric === k ? 'primary' : ''}" data-act="metric" data-k="${k}">${n}</button>`).join('')}</div>
    <section class="card"><div class="seg small"><button data-act="range" data-r="week" aria-pressed="${range === 'week'}">Últimas 4 semanas</button><button data-act="range" data-r="month" aria-pressed="${range === 'month'}">Por mês</button></div>${line(pts, { unit: u, min0: false })}</section>
    <h3>Fotos</h3>
    <label class="btn filebtn">${icon('camera', 16)} Adicionar foto<input type="file" accept="image/*" id="photo"></label>
    ${photos.length ? `<div class="compare">${[a, b].map((p, i) => `<figure><select data-cmp="${i}" aria-label="Foto ${i + 1}">${opt(p)}</select><img data-photo="${esc(p.path)}" alt="Foto de ${D.brDate(p.date)}"><figcaption>${D.brDate(p.date)} <button class="round" data-act="photo-del" data-id="${p.id}" aria-label="Excluir foto">${icon('trash', 13)}</button></figcaption></figure>`).join('')}</div>` : empty('Suas fotos ficam em armazenamento privado.')}
    <h3>Histórico</h3><ul class="list">${list.slice(-10).reverse().map(x => `<li class="card item"><span class="grow"><strong>${D.brDate(x.date)}</strong><small>${METRICS.filter(([k]) => x[k] != null).map(([k, n, un]) => `${n} ${D.num(x[k], 1)} ${un}`).join(' · ')}</small></span><button class="round" data-act="del" data-t="body_metrics" data-id="${x.id}" aria-label="Excluir">${icon('trash', 15)}</button></li>`).join('') || `<li>${empty(`Peso inicial: ${D.num(D.profile().start_weight, 1)} kg. Registre o primeiro acompanhamento.`)}</li>`}</ul>`;
}
export async function loadPhotos() {
  for (const img of document.querySelectorAll('img[data-photo]')) {
    const p = img.dataset.photo;
    try { if (!urls.has(p)) urls.set(p, await storage.url(p)); img.src = urls.get(p); } catch { img.alt = 'Foto indisponível sem conexão'; }
  }
}
export function pickCmp(i, id) { cmp[i] = id; }
export function measure() {
  form('Registrar medidas', [{ n: 'date', label: 'Data', type: 'date', value: D.iso(), max: D.iso(), req: true },
    ...METRICS.map(([n, label, u]) => ({ n, label: `${label} (${u})`, type: 'number', min: 1, max: n === 'body_fat' ? 70 : 400, half: true }))], v => {
    if (METRICS.every(([k]) => v[k] == null)) { toast('Preencha ao menos uma medida.'); return false; }
    put('body_metrics', { id: uuid(), ...v });
  });
}
export async function uploadPhoto(file) {
  if (!navigator.onLine) return toast('Conecte à internet para enviar fotos.');
  try {
    toast('Enviando foto…');
    const bmp = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    const path = `${session.user.id}/${uuid()}.jpg`;
    await storage.upload(path, blob);
    put('progress_photos', { id: uuid(), date: D.iso(), path, note: '' });
    cmp = [null, null];
  } catch (e) { toast('Não foi possível enviar: ' + e.message); }
}
export function photoDel(id) {
  confirmSheet('Excluir esta foto?', 'Excluir foto', async () => {
    const p = get('progress_photos', id);
    try { await storage.remove(p.path); del('progress_photos', id); } catch (e) { toast('Não foi possível excluir: ' + e.message); }
  });
}

// ---------- conquistas ----------
const KIND = { workout: 'Treino concluído', nutrition: 'Alimentação registrada', water: 'Meta de água', sleep: 'Sono registrado', review: 'Revisão semanal', perfect_week: 'Semana perfeita' };
export function achievements() {
  const lv = D.levelInfo(), got = new Set(all('achievements').map(a => a.code));
  const rewards = all('rewards').sort((a, b) => a.level_required - b.level_required);
  const wk = D.weekProgress();
  return `${header('Conquistas', 'home')}
    <div class="center">${ring(lv.pct, 'Nv ' + lv.level, lv.xp + ' XP', 170)}</div>
    <h3>Desafio da semana</h3><section class="card"><p>Complete ${wk.planned} treinos e os hábitos diários para ganhar <b>+200 XP</b>.</p>${bar(wk.pct, 'Desafio')}</section>
    <h3>Medalhas</h3><div class="medals">${D.ACHIEVEMENTS.map(([c, n, d]) => `<div class="card medal ${got.has(c) ? 'on' : ''}">${icon('trophy', 26)}<b>${n}</b><small>${d}</small></div>`).join('')}</div>
    <h3>Minhas recompensas</h3><ul class="list">${rewards.map(r => `<li class="card item"><span class="grow"><strong>${esc(r.name)}</strong><small>${r.claimed_at ? 'Resgatada' : 'Nível ' + r.level_required}</small></span>
      ${!r.claimed_at && lv.level >= r.level_required ? `<button class="btn small primary" data-act="claim" data-id="${r.id}">Resgatar</button>` : ''}<button class="round" data-act="del" data-t="rewards" data-id="${r.id}" aria-label="Excluir">${icon('trash', 15)}</button></li>`).join('')}</ul>
    <button class="btn" data-act="reward-add">${icon('plus', 16)} Criar recompensa</button>
    <h3>Histórico de XP</h3><ul class="plain card">${all('xp_events').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20).map(e => `<li><span>${D.brDate(e.date)} · ${KIND[e.kind] || e.kind}</span><b>+${e.xp}</b></li>`).join('') || '<li>O XP aparece depois da primeira sincronização com registros.</li>'}</ul>`;
}
export const rewardAdd = () => form('Nova recompensa', [{ n: 'name', label: 'Recompensa (ex.: camiseta nova)', req: true }, { n: 'level_required', label: 'Nível necessário', type: 'number', min: 1, max: 100, req: true, value: D.levelInfo().level + 1 }],
  v => put('rewards', { id: uuid(), name: v.name, level_required: Math.round(v.level_required), claimed_at: null }));
export const claim = id => put('rewards', { id, claimed_at: new Date().toISOString() });

// ---------- assistente ----------
let asking = false;
export function localReport() {
  const t = D.iso(), days = [...Array(7)].map((_, i) => D.addDays(t, -i)), done = D.doneDates(), goal = D.profile().water_goal_ml;
  const planned = days.filter(d => !D.dayFor(d)?.is_rest).length;
  const food = days.filter(d => D.foodOn(d).length), sl = days.map(D.checkin).filter(c => c?.sleep_hours != null);
  const issues = [];
  where('exercise_sets', s => s.done && (s.reps > 100 || s.load_kg > 400)).slice(0, 3).forEach(s => issues.push(`Série suspeita: ${D.num(s.load_kg)} kg × ${s.reps} em ${get('exercises', s.exercise_id)?.name}.`));
  where('workout_sessions', s => !s.finished_at && s.date < D.addDays(t, -1)).forEach(s => issues.push(`Treino de ${D.brDate(s.date)} ficou sem concluir.`));
  food.filter(d => D.macros(d).kcal < 1000).forEach(d => issues.push(`${D.brDate(d)}: menos de 1000 kcal registradas. Falta alguma refeição?`));
  const lines = [
    `Treinos: ${days.filter(d => done.has(d)).length} de ${planned} programados.`,
    `Água: meta batida em ${days.filter(d => D.waterOn(d) >= goal).length} de 7 dias.`,
    food.length ? `Alimentação: ${food.length} ${food.length === 1 ? 'dia registrado' : 'dias registrados'}, média de ${D.num(D.sum(food, d => D.macros(d).kcal) / food.length)} kcal e ${D.num(D.sum(food, d => D.macros(d).protein) / food.length)} g de proteína.` : 'Alimentação: sem registros.',
    sl.length ? `Sono: média de ${D.num(D.sum(sl, c => c.sleep_hours) / sl.length, 1)} h.` : 'Sono: sem registros.',
    `Peso atual: ${D.num(D.currentWeight(), 1)} kg (inicial ${D.num(D.profile().start_weight, 1)} kg).`
  ];
  sheet('Relatório dos últimos 7 dias', `<ul class="plain">${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>${issues.length ? `<h3>Para conferir</h3><ul class="plain">${issues.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}`);
}
export function assistant() {
  const msgs = all('ai_conversations').sort((a, b) => a.created_at.localeCompare(b.created_at) || (a.role === 'user' ? -1 : 1)).slice(-30);
  return `${header('Fit AI', 'home', '<button class="btn small" data-act="report">Relatório</button>')}
    <div class="chat">${msgs.map(m => `<div class="msg-${m.role}">${esc(m.content)}</div>`).join('') || empty('Pergunte sobre seus treinos, cargas, alimentação ou peso. A resposta usa só o que você registrou.')}${asking ? '<div class="msg-assistant">Analisando seus registros…</div>' : ''}</div>
    <div class="row scroll">${['Como foi minha semana?', 'Onde estou evoluindo?', 'O que ajustar sem forçar o joelho?'].map(q => `<button class="btn small" data-act="ask" data-q="${q}">${q}</button>`).join('')}</div>
    <form id="ask" class="ask"><input name="q" id="q" placeholder="Sua pergunta" required maxlength="1000" aria-label="Sua pergunta"><button class="btn primary" ${asking ? 'disabled' : ''}>Enviar</button></form>
    <p class="hint">Não faz diagnóstico nem substitui profissionais de saúde.</p>`;
}
export async function ask(q) {
  if (asking) return;
  if (!navigator.onLine) return toast('O assistente precisa de internet.');
  asking = true; dispatchEvent(new Event('ftai-change'));
  try {
    await sync();
    await fn('fit-ai', { question: q, today: D.iso() });
    await sync(true);
  } catch (e) {
    toast(e.status === 404 ? 'Assistente ainda não publicado. Veja o passo 4 do README.' : e.message);
  } finally { asking = false; dispatchEvent(new Event('ftai-change')); }
}

// ---------- mais / ajustes ----------
export function more() {
  const items = [['food', 'food', 'Alimentação'], ['water', 'drop', 'Água'], ['body', 'body', 'Corpo'], ['timer', 'timer', 'Cronômetro'], ['fitbreak', 'game', 'FIT BREAK'], ['achievements', 'trophy', 'Conquistas'], ['assistant', 'spark', 'Fit AI'], ['settings', 'gear', 'Perfil e ajustes']];
  return `${header('Mais')}<div class="menu">${items.map(([g, i, n]) => `<button class="card" data-go="${g}">${icon(i, 28)}<b>${n}</b></button>`).join('')}</div>`;
}
const FIELDS = [['name', 'Nome'], ['age', 'Idade', 'number'], ['height_cm', 'Altura (cm)', 'number'], ['start_weight', 'Peso inicial (kg)', 'number'], ['goal', 'Objetivo'], ['level', 'Nível'], ['frequency', 'Dias por semana', 'number'], ['minutes', 'Minutos por treino'], ['style', 'Estilo'], ['equipment', 'Equipamentos'], ['limitation', 'Limitação'], ['priority', 'Prioridade muscular'], ['diet', 'Alimentação']];
export function editProfile() {
  const p = D.profile();
  const range = { age: [10, 100], height_cm: [100, 250], start_weight: [20, 400], frequency: [1, 7] };
  form('Meu perfil', FIELDS.map(([n, label, type]) => ({ n, label, type, value: p[n], min: range[n]?.[0], max: range[n]?.[1], req: n === 'name' })), v => {
    ['age', 'frequency'].forEach(k => v[k] != null && (v[k] = Math.round(v[k])));
    put('profiles', { id: p.id, ...v });
  });
}
export function settings() {
  const p = D.profile();
  const pending = state.outbox.length;
  return `${header('Perfil e ajustes', 'more')}
    <section class="card"><ul class="plain">${FIELDS.map(([k, l]) => `<li><span>${l}</span><b>${esc(p[k] ?? '–')}</b></li>`).join('')}</ul><button class="btn" data-act="profile">Editar perfil</button> <button class="btn" data-act="goals">Metas</button></section>
    <section class="card"><h3>${icon('cloud', 16)} Sincronização</h3><p class="muted">${!navigator.onLine ? 'Sem internet. ' : ''}${pending ? `${pending} alterações aguardando envio.` : 'Tudo enviado.'}${state.failed.length ? ` ${state.failed.length} recusadas pelo servidor.` : ''}</p>
      <button class="btn" data-act="sync">Sincronizar agora</button> <button class="btn" data-act="export">Baixar meus dados</button></section>
    <section class="card"><label class="chk"><input type="checkbox" id="mute" ${localStorage.getItem('ftai.mute') ? '' : 'checked'}> Alerta sonoro no fim do descanso</label>
      <h3>Instalar no celular</h3><p class="muted">iPhone: Safari → Compartilhar → “Adicionar à Tela de Início”. Android: menu do Chrome → “Instalar app”.</p></section>
    <p class="muted">${esc(session.user.email)}</p><button class="btn danger" data-act="logout">Sair</button>`;
}
export function exportData() {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' })), download: `fit-track-${D.iso()}.json` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function logout() {
  const go = async () => { await auth.signOut(); wipeLocal(); localStorage.removeItem('ftai.rest'); location.hash = ''; location.reload(); };
  confirmSheet(state.outbox.length ? `Há ${state.outbox.length} alterações não enviadas que serão perdidas. Sair mesmo assim?` : 'Sair da conta neste aparelho?', 'Sair', go);
}
