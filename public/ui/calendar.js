import { app, esc, link, title, action, field, date, time, out, tag, course, section, listrow } from './base.js';
import { newBtn } from './campus.js';
export const cal = {
  mode: 'month',
  day: new Date(),
  subject: ''
};
const iso = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
const copy = (d, delta = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta, 12);
export function items() {
  const s = app.s;
  return [...s.meetings.map(m => ({
    ...m,
    kind: 'Aula ao vivo',
    target: 'live/' + m.id
  })), ...s.tasks.map(t => ({
    ...t,
    starts: t.due,
    kind: t.kind === 'prova' ? 'Avaliação' : 'Entrega',
    target: 'task/' + t.id
  })), ...s.events.map(e => ({
    ...e,
    target: 'calendar/day/' + iso(new Date(e.starts))
  }))].filter(e => !cal.subject || e.subject === cal.subject).sort((a, b) => a.starts.localeCompare(b.starts));
}
export function calendar(mode, day) {
  if (['day', 'week', 'month'].includes(mode)) cal.mode = mode;
  if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) cal.day = new Date(day + 'T12:00:00');
  const d = cal.day,
    start = cal.mode === 'month' ? new Date(d.getFullYear(), d.getMonth(), 1, 12) : copy(d);
  if (cal.mode !== 'day') start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const n = cal.mode === 'month' ? Math.ceil(((new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7 + new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) / 7) * 7 : cal.mode === 'week' ? 7 : 1;
  const events = items(),
    dates = Array.from({
      length: n
    }, (_, i) => copy(start, i));
  const caption = cal.mode === 'month' ? date(d, {
    month: 'long',
    year: 'numeric'
  }) : cal.mode === 'week' ? date(start) + ' – ' + date(copy(start, 6)) : date(d, {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  return title('Calendário acadêmico', 'Aulas, prazos e lembretes no seu horário local.', newBtn('event', 'Adicionar evento')) + `<div class="filters">${action('cal-prev', 'Anterior', {}, 'btn')}${action('cal-today', 'Hoje', {}, 'btn')}${action('cal-next', 'Próximo', {}, 'btn')}<span class="spacer"></span><select id="cal-mode" aria-label="Visualização">${[['day', 'Dia'], ['week', 'Semana'], ['month', 'Mês']].map(([v, l]) => `<option value="${v}" ${cal.mode === v ? 'selected' : ''}>${l}</option>`).join('')}</select><select id="cal-filter" aria-label="Disciplina"><option value="">Todas as disciplinas</option>${app.s.subjects.map(s => `<option value="${s.id}" ${cal.subject === s.id ? 'selected' : ''}>${esc(s.title)}</option>`).join('')}</select></div>${section(caption)}${cal.mode === 'day' ? `<div class="list">${out(events.filter(e => iso(new Date(e.starts)) === iso(d)), e => listrow('calendar-days', e.title, time(e.starts) + ' · ' + e.kind, e.target), 'Nenhum compromisso neste dia.')}</div>` : `<div class="calendar">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(x => `<div class="cal-head">${x}</div>`).join('')}${dates.map(day => `<div class="daycell ${iso(day) === iso(new Date()) ? 'today' : ''} ${cal.mode === 'month' && day.getMonth() !== d.getMonth() ? 'mute' : ''}">${link('calendar/day/' + iso(day), String(day.getDate()))}${events.filter(e => iso(new Date(e.starts)) === iso(day)).map(e => `<a class="cal-item" title="${esc(e.title)}" href="#${esc(e.target)}">${time(e.starts)} · ${esc(e.title)}</a>`).join('')}</div>`).join('')}</div>`}`;
}
export function shift(direction) {
  const d = cal.day;
  if (cal.mode === 'month') {
    d.setDate(1);
    d.setMonth(d.getMonth() + direction);
  } else d.setDate(d.getDate() + direction * (cal.mode === 'week' ? 7 : 1));
  return 'calendar/' + cal.mode + '/' + iso(d);
}
export const calRoute = () => 'calendar/' + cal.mode + '/' + iso(cal.day);
