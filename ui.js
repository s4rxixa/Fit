// Componentes de interface e gráficos em SVG.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s);

const P = {
  home: 'M3 11l9-7 9 7v9h-6v-6H9v6H3z', dumbbell: 'M2 12h2M20 12h2M5 7v10M8 5v14M16 5v14M19 7v10M8 12h8',
  chart: 'M4 20V12M10 20V7M16 20v-9M3 9l7-6 5 5 6-5M3 21h18', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  plus: 'M12 5v14M5 12h14', back: 'M15 5l-7 7 7 7', drop: 'M12 3s7 7.5 7 12a7 7 0 01-14 0c0-4.500 7-12 7-12z',
  food: 'M7 3v18M4 3v5a3 3 0 006 0V3M17 3c-2.500 2-3 6-3 9h4v9M18 3v9', moon: 'M20 14.500A8.500 8.500 0 019.500 4 8.500 8.500 0 1020 14.500z',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-2.500 1.500-4 2.500-5 .3 2 1.500 3 2.500 3 1-2.500-.5-5 1-9z',
  timer: 'M12 8v5l3 2M9 2h6M12 5a8.500 8.500 0 100 17 8.500 8.500 0 000-17z', game: 'M7 9v6M4 12h6M16 10h.01M18 14h.01M7 5h10a5 5 0 015 5v4a4 4 0 01-7 2.500H9A4 4 0 012 14v-4a5 5 0 015-5z',
  body: 'M12 3a2.500 2.500 0 110 5 2.500 2.500 0 010-5zM5 10h14M12 10v6M12 16l-3 6M12 16l3 6', trophy: 'M7 3h10v6a5 5 0 01-10 0zM7 5H3v2a4 4 0 004 4M17 5h4v2a4 4 0 01-4 4M12 14v4M8 21h8',
  spark: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15l.8 2.200L22 18l-2.200.8L19 21l-.8-2.200L16 18l2.200-.8z',
  gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19 12l2-1-1-3-2.300.3-1.400-1.500L17 4.500 14 3l-1.300 2h-1.400L10 3 7 4.500l.7 2.300-1.400 1.500L4 8l-1 3 2 1v1l-2 1 1 3 2.300-.3 1.400 1.500L7 19.500 10 21l1.300-2h1.4l1.3 2 3-1.500-.7-2.300 1.400-1.500L20 16l1-3-2-1z',
  check: 'M4 12l5 5L20 6', trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14', edit: 'M4 20h4L20 8l-4-4L4 16zM14 6l4 4',
  play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', reset: 'M4 12a8 8 0 108-8 8 8 0 00-6 2.700M5 2v5h5', x: 'M6 6l12 12M18 6L6 18',
  swap: 'M4 8h15l-4-4M20 16H5l4 4', camera: 'M3 8h4l2-3h6l2 3h4v12H3zM12 10a3.500 3.500 0 100 7 3.500 3.500 0 000-7z', cloud: 'M7 18h10a4 4 0 000-8 6 6 0 00-11.500 1.500A3.500 3.500 0 007 18z'
};
export const icon = (n, size = 20) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;

export const header = (title, back, right = '') =>
  `<header class="top">${back ? `<button class="round" data-go="${back}" aria-label="Voltar">${icon('back', 18)}</button>` : ''}<h1>${esc(title)}</h1><div class="top-r">${right}</div></header>`;
export const empty = (msg, action = '') => `<div class="empty"><p>${msg}</p>${action}</div>`;
export const bar = (pct, label = '') => `<div class="bar" role="progressbar" aria-label="${esc(label)}" aria-valuenow="${Math.round(Math.min(1, pct || 0) * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, (pct || 0) * 100)}%"></i></div>`;

export function ring(pct, label, sub, size = 108) {
  const r = 42, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${esc(label)} ${esc(sub)}">
    <circle cx="50" cy="50" r="${r}" class="track"/><circle cx="50" cy="50" r="${r}" class="val" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, pct || 0))}"/>
    <text x="50" y="52" class="big">${esc(label)}</text><text x="50" y="66" class="small">${esc(sub)}</text></svg>`;
}
export function gauge(pct) {
  const len = Math.PI * 50;
  return `<svg class="gauge" viewBox="0 0 120 70" role="img" aria-label="${Math.round(pct * 100)}%">
    <path d="M24 65a36 36 0 0172 0z" class="dome"/><path d="M10 65a50 50 0 01100 0" class="track"/>
    <path d="M10 65a50 50 0 01100 0" class="val" stroke-dasharray="${len * Math.min(1, pct)} ${len}" ${pct ? '' : 'opacity="0"'}/>
    <text x="60" y="59">${Math.round(pct * 100)}%</text></svg>`;
}

// gráfico de linha suave com área, como na referência
export function line(points, { height = 150, unit = '', min0 = true } = {}) {
  const vals = points.map(p => p.v).filter(v => v != null);
  if (!vals.length) return empty('Sem registros neste período.');
  const W = 320, H = height, L = 34, R = 8, T = 24, B = 24;
  let hi = Math.max(...vals), lo = min0 ? 0 : Math.min(...vals);
  if (!min0) { const pad = (hi - lo) * 0.2 || 1; lo -= pad; hi += pad; }
  if (hi === lo) hi = lo + 1;
  const x = i => L + (points.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (points.length - 1));
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const pts = points.map((p, i) => (p.v == null ? null : [x(i), y(p.v), p])).filter(Boolean);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const mx = (pts[i - 1][0] + pts[i][0]) / 2; d += `C${mx} ${pts[i - 1][1]} ${mx} ${pts[i][1]} ${pts[i][0]} ${pts[i][1]}`; }
  const fmt = v => (v >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k' : v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 ? 1 : 0 }));
  const peak = pts[pts.length - 1];
  const grid = [0, 0.5, 1].map(f => { const v = lo + (hi - lo) * f; return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="0" y="${y(v) + 3}">${fmt(v)}</text>`; }).join('');
  const step = Math.ceil(points.length / 7);
  const labels = points.map((p, i) => (i % step === 0 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="${points.length > 1 && i === points.length - 1 ? 'end' : 'middle'}">${esc(p.l)}</text>` : '')).join('');
  const tag = fmt(peak[2].v) + (unit ? ' ' + unit : ''), tw = tag.length * 6.2 + 14;
  const tx = Math.min(W - tw / 2, Math.max(tw / 2, peak[0]));
  return `<svg class="line" viewBox="0 0 ${W} ${H}" role="img" aria-label="${points.filter(p => p.v != null).map(p => esc(p.l) + ' ' + p.v).join(', ')}">
    <defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f47a24" stop-opacity=".55"/><stop offset="1" stop-color="#f47a24" stop-opacity="0"/></linearGradient></defs>
    ${grid}${pts.length > 1 ? `<path d="${d}L${pts.at(-1)[0]} ${H - B}L${pts[0][0]} ${H - B}Z" fill="url(#g)"/><path d="${d}" class="stroke"/>` : ''}
    ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" class="dot"/>`).join('')}
    <circle cx="${peak[0]}" cy="${peak[1]}" r="4" class="peak"/>
    <rect x="${tx - tw / 2}" y="${peak[1] - 24}" width="${tw}" height="17" rx="8.500" class="tip"/><text x="${tx}" y="${peak[1] - 12}" text-anchor="middle" class="tiptx">${tag}</text>
    ${labels}</svg>`;
}
// barras finas verticais (card de sono da referência)
export function pills(points, max) {
  const m = max || Math.max(1, ...points.map(p => p.v || 0));
  return `<div class="pills">${points.map(p => `<div title="${esc(p.l)}: ${p.v ?? 'sem registro'}"><span><i style="height:${Math.min(100, ((p.v || 0) / m) * 100)}%"></i></span><small>${esc(p.l[0])}</small></div>`).join('')}</div>`;
}

export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2800);
}

export function sheet(title, html, onMount) {
  const s = $('#sheet');
  s.innerHTML = `<div class="sheet-bg" data-close></div><div class="sheet-box" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-h"><h2>${esc(title)}</h2><button class="round" data-close aria-label="Fechar">${icon('x', 16)}</button></div>${html}</div>`;
  s.hidden = false;
  s.querySelectorAll('[data-close]').forEach(b => (b.onclick = closeSheet));
  onMount?.(s.querySelector('.sheet-box'));
}
export const closeSheet = () => { const s = $('#sheet'); s.hidden = true; s.innerHTML = ''; };

// formulário em painel inferior, com validação nativa
export function form(title, fields, onSave, { submit = 'Salvar', extra = '' } = {}) {
  const html = fields.map(f => {
    const a = `name="${f.n}" ${f.req ? 'required' : ''} ${f.min != null ? `min="${f.min}"` : ''} ${f.max != null ? `max="${f.max}"` : ''}`;
    let input;
    if (f.type === 'select') input = `<select ${a}>${f.options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(f.value) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
    else if (f.type === 'textarea') input = `<textarea ${a} rows="3" maxlength="2000">${esc(f.value)}</textarea>`;
    else if (f.type === 'checkbox') return `<label class="chk"><input type="checkbox" name="${f.n}" ${f.value ? 'checked' : ''}> ${esc(f.label)}</label>`;
    else input = `<input ${a} type="${f.type || 'text'}" value="${esc(f.value)}" ${f.type === 'number' ? 'step="any" inputmode="decimal"' : 'maxlength="200"'}>`;
    return `<label class="${f.half ? 'half' : ''}"><span>${esc(f.label)}</span>${input}</label>`;
  }).join('');
  sheet(title, `<form class="grid-form">${html}<button class="btn primary">${esc(submit)}</button>${extra}</form>`, box => {
    box.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const out = {};
      for (const f of fields) {
        const el = e.target.elements[f.n];
        out[f.n] = f.type === 'checkbox' ? el.checked : f.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value.trim();
      }
      if (onSave(out, box) !== false) closeSheet();
    };
  });
}

export function confirmSheet(msg, label, onYes) {
  sheet('Confirmar', `<p>${esc(msg)}</p><button class="btn danger" id="yes">${esc(label)}</button>`, box => {
    box.querySelector('#yes').onclick = () => { closeSheet(); onYes(); };
  });
}
