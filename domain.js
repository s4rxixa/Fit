// Regras do app: datas, ficha inicial, progressão de carga, XP e métricas.
import { all, get, where, put, idFor } from './store.js';
import { session } from './supa.js';

export const pad = n => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = s => new Date(s + 'T12:00:00');
export const addDays = (s, n) => { const d = fromIso(s); d.setDate(d.getDate() + n); return iso(d); };
export const weekDates = (ref = iso()) => { const mon = addDays(ref, -((fromIso(ref).getDay() + 6) % 7)); return [...Array(7)].map((_, i) => addDays(mon, i)); };
export const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const DOW_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const brDate = s => fromIso(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
export const num = (v, d = 0) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: d });
export const sum = (arr, f) => arr.reduce((a, x) => a + Number(f(x) || 0), 0);

export const profile = () => get('profiles', session.user.id) || { id: session.user.id, water_goal_ml: 3000 };

// ---------- ficha inicial (editável; modelo, não prescrição) ----------
// [nome, músculo, séries, repMin, repMax, descanso, atençãoJoelho, alternativa, obs]
const PLAN = {
  1: ['Upper A', 'Peito, costas, ombros e braços', [
    ['Supino reto com barra', 'Peito', 4, 6, 10, 120], ['Remada curvada com apoio no banco', 'Costas', 4, 8, 12, 120],
    ['Desenvolvimento com halteres sentado', 'Ombros', 3, 8, 12, 90], ['Puxada alta frontal', 'Costas', 3, 8, 12, 90],
    ['Crucifixo inclinado', 'Peito', 3, 10, 15, 60], ['Rosca direta', 'Bíceps', 3, 10, 12, 60], ['Tríceps na polia', 'Tríceps', 3, 10, 15, 60]]],
  2: ['Lower A', 'Posterior, glúteos e quadríceps', [
    ['Leg press 45° (amplitude confortável)', 'Quadríceps', 4, 8, 12, 120, true, 'Hip thrust, Ponte de glúteo'],
    ['Levantamento terra romeno', 'Posterior', 4, 8, 10, 120, false], ['Hip thrust', 'Glúteos', 3, 8, 12, 90],
    ['Mesa flexora', 'Posterior', 3, 10, 15, 60], ['Panturrilha em pé', 'Panturrilhas', 4, 10, 15, 60], ['Prancha', 'Core', 3, 30, 60, 45, false, '', 'Repetições = segundos']]],
  4: ['Push', 'Peito, ombros e tríceps', [
    ['Supino inclinado com halteres', 'Peito', 4, 8, 12, 90], ['Desenvolvimento na máquina', 'Ombros', 3, 8, 12, 90],
    ['Peck deck', 'Peito', 3, 10, 15, 60], ['Elevação lateral', 'Ombros', 4, 12, 15, 60],
    ['Tríceps francês', 'Tríceps', 3, 10, 12, 60], ['Tríceps corda', 'Tríceps', 3, 12, 15, 45]]],
  5: ['Pull', 'Costas e bíceps', [
    ['Barra fixa ou graviton', 'Costas', 4, 6, 10, 120], ['Remada baixa', 'Costas', 4, 8, 12, 90],
    ['Remada unilateral com halter', 'Costas', 3, 8, 12, 90], ['Face pull', 'Ombros', 3, 12, 15, 60],
    ['Rosca inclinada', 'Bíceps', 3, 10, 12, 60], ['Rosca martelo', 'Bíceps', 3, 10, 12, 60]]],
  6: ['Legs', 'Pernas completas + condicionamento', [
    ['Agachamento no box', 'Quadríceps', 4, 6, 10, 120, true, 'Leg press 45° (amplitude confortável), Hip thrust', 'Só até onde não doer'],
    ['Stiff com halteres', 'Posterior', 3, 8, 12, 90], ['Cadeira flexora', 'Posterior', 3, 10, 15, 60],
    ['Cadeira extensora (carga leve)', 'Quadríceps', 2, 12, 15, 60, true, 'Cadeira abdutora, Mesa flexora'],
    ['Cadeira abdutora', 'Glúteos', 3, 12, 20, 45], ['Panturrilha sentado', 'Panturrilhas', 4, 12, 20, 45],
    ['Bicicleta intervalada', 'Condicionamento', 6, 1, 1, 30, true, 'Remo ergômetro (leve)', '1 rep = 30 s forte']]]
};
export const EXTRA_EXERCISES = [['Ponte de glúteo', 'Glúteos'], ['Remo ergômetro (leve)', 'Condicionamento']];

export function ensureSetup() {
  const p = get('profiles', session.user.id);
  if (!p) put('profiles', {
    id: session.user.id, name: session.user.meta.name || session.user.email.split('@')[0], age: 22, height_cm: 180, start_weight: 74,
    goal: 'Hipertrofia e ganho de massa muscular', level: 'Intermediário', frequency: 5, minutes: '60 a 75',
    style: 'Musculação, força, hipertrofia e condicionamento', equipment: 'Academia completa', limitation: 'Atenção especial ao joelho',
    priority: 'Desenvolvimento equilibrado', diet: 'Flexível, com acompanhamento de macros', water_goal_ml: 3000
  }, true);
  if (all('workout_plans').length) return;
  const plan = idFor('plan');
  put('workout_plans', { id: plan, name: 'Divisão Bunker', active: true }, true);
  const exId = name => idFor('ex:' + name);
  const addEx = (name, muscle, knee_risk = false, alternative = '') =>
    put('exercises', { id: exId(name), name, muscle, knee_risk: !!knee_risk, alternative }, true);
  EXTRA_EXERCISES.forEach(([n, m]) => addEx(n, m));
  addEx('Cadeira abdutora', 'Glúteos'); addEx('Mesa flexora', 'Posterior'); addEx('Hip thrust', 'Glúteos');
  for (let wd = 0; wd < 7; wd++) {
    const [name, focus, list] = PLAN[wd] || ['Recuperação', 'Descanso ativo, caminhada e sono', null];
    const day = idFor('day:' + wd);
    put('workout_days', { id: day, plan_id: plan, weekday: wd, name, focus, is_rest: !list }, true);
    (list || []).forEach(([n, m, sets, reps_min, reps_max, rest_s, knee, alt, notes], i) => {
      addEx(n, m, knee, alt);
      put('workout_exercises', { id: idFor(`we:${wd}:${i}`), day_id: day, exercise_id: exId(n), position: i, sets, reps_min, reps_max, rest_s, load_kg: null, notes: notes || '' }, true);
    });
  }
  dispatchEvent(new Event('ftai-change'));
}

// ---------- treino ----------
export const dayFor = (date = iso()) => where('workout_days', d => d.weekday === fromIso(date).getDay() && get('workout_plans', d.plan_id)?.active)[0];
export const dayExercises = dayId => where('workout_exercises', w => w.day_id === dayId).sort((a, b) => a.position - b.position);
export const sessionSets = sid => where('exercise_sets', s => s.session_id === sid);
export const doneDates = () => new Set(where('workout_sessions', s => s.finished_at && sessionSets(s.id).some(x => x.done)).map(s => s.date));

// última sessão anterior em que o exercício teve série concluída
export function lastPerformance(exerciseId, excludeSession) {
  const sets = where('exercise_sets', s => s.exercise_id === exerciseId && s.done && s.session_id !== excludeSession);
  const sessions = [...new Set(sets.map(s => s.session_id))].map(id => get('workout_sessions', id)).filter(Boolean)
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  if (!sessions.length) return null;
  return { session: sessions[0], sets: sets.filter(s => s.session_id === sessions[0].id).sort((a, b) => a.set_number - b.set_number) };
}

// Progressão dupla: só sugere subir a carga se TODAS as séries planejadas bateram o teto de repetições
export function suggestion(we, excludeSession) {
  const ex = get('exercises', we.exercise_id), last = lastPerformance(we.exercise_id, excludeSession);
  if (!last) return null;
  const load = Math.max(...last.sets.map(s => Number(s.load_kg || 0)));
  if (!load) return null;
  const top = last.sets.filter(s => Number(s.load_kg) === load && s.reps >= we.reps_max);
  if (top.length < we.sets) return null;
  if (ex.knee_risk && Number(last.session.knee_pain || 0) >= 3) return null;
  const lower = ['Quadríceps', 'Posterior', 'Glúteos', 'Panturrilhas'].includes(ex.muscle);
  return { load: load + (lower ? 5 : 2.5), from: load };
}

export const maxLoadSeries = exerciseId => {
  const by = {};
  for (const s of where('exercise_sets', s => s.exercise_id === exerciseId && s.done && s.load_kg > 0)) {
    const d = get('workout_sessions', s.session_id)?.date;
    if (d) by[d] = Math.max(by[d] || 0, Number(s.load_kg));
  }
  return Object.entries(by).sort();
};

// ---------- hábitos ----------
export const waterOn = d => sum(where('hydration_logs', h => h.date === d), h => h.ml);
export const foodOn = d => where('nutrition_logs', n => n.date === d);
export const macros = d => { const l = foodOn(d); return { kcal: sum(l, x => x.kcal), protein: sum(l, x => x.protein), carbs: sum(l, x => x.carbs), fat: sum(l, x => x.fat), count: l.length }; };
export const checkin = (d = iso()) => where('daily_checkins', c => c.date === d)[0];
export const saveCheckin = (d, patch) => put('daily_checkins', { id: checkin(d)?.id || idFor('chk:' + d), date: d, checklist: {}, ...checkin(d), ...patch });
export const currentWeight = () => where('body_metrics', b => b.weight).sort((a, b) => b.date.localeCompare(a.date))[0]?.weight ?? profile().start_weight;

export function activeDays() {
  const s = doneDates();
  all('hydration_logs').forEach(x => s.add(x.date));
  all('nutrition_logs').forEach(x => s.add(x.date));
  where('daily_checkins', c => c.sleep_hours != null).forEach(x => s.add(x.date));
  return s;
}
export function streak() {
  const days = activeDays();
  let d = iso(), n = 0;
  if (!days.has(d)) d = addDays(d, -1);
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export const totalXp = () => sum(all('xp_events'), e => e.xp);
export function levelInfo(xp = totalXp()) {
  const level = Math.floor((1 + Math.sqrt(1 + (8 * xp) / 100)) / 2);
  const base = 50 * level * (level - 1), next = 50 * level * (level + 1);
  return { level, xp, base, next, pct: (xp - base) / (next - base) };
}

// progresso da semana: treinos programados + água + alimentação + sono, até hoje inclusive a semana toda
export function weekProgress(ref = iso()) {
  const dates = weekDates(ref), done = doneDates(), goal = profile().water_goal_ml;
  const planned = dates.filter(d => { const day = dayFor(d); return day && !day.is_rest; });
  const trained = dates.filter(d => done.has(d));
  const habits = sum(dates, d => (waterOn(d) >= goal) + (foodOn(d).length > 0) + (checkin(d)?.sleep_hours != null));
  const total = planned.length + 21;
  return { planned: planned.length, trained: trained.length, pct: total ? (Math.min(trained.length, planned.length) + habits) / total : 0 };
}

export const ACHIEVEMENTS = [
  ['first_workout', 'Primeiro treino', 'Conclua 1 treino'], ['workouts_10', 'Ritmo', '10 treinos concluídos'],
  ['workouts_50', 'Veterano do Bunker', '50 treinos concluídos'], ['water_7', 'Bem hidratado', 'Meta de água em 7 dias'],
  ['food_7', 'Diário em dia', 'Alimentação em 7 dias'], ['streak_7', 'Sete seguidos', '7 dias seguidos com XP'],
  ['perfect_week', 'Semana perfeita', 'Todos os treinos e hábitos da semana'], ['level_5', 'Nível 5', 'Alcance o nível 5']
];
