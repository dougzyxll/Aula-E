export const app = {
  s: null,
  csrf: '',
  demo: false,
  refresh: null,
  render: null
};
export const $ = (q, el = document) => el.querySelector(q);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
export const ic = (name, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><use href="/icons.svg#${name}"></use></svg>`;
export const logo = () => `<span class="brand"><svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true"><path fill="currentColor" d="M4 11 18 4l15 7-14 7zM4 17l15 7 15-7v5l-15 7-15-7zM4 27l15 7 15-7v4l-15 7-15-7z"/></svg><b>aulae</b></span>`;
export const tag = (t, kind = '') => `<span class="tag ${kind}">${esc(t)}</span>`;
export const empty = (text = 'Nenhum registro por aqui.') => `<div class="empty">${ic('folder', 21)}<span>${esc(text)}</span></div>`;
export const out = (arr, fn, msg) => arr.length ? arr.map(fn).join('') : empty(msg);
export const route = () => location.hash.slice(1).split('/').map(decodeURIComponent);
export const go = p => {
  location.hash = p;
};
export function action(act, label, data = {}, style = 'btn', icon = '') {
  return `<button type="button" class="${style}" data-act="${esc(act)}" data-json="${esc(JSON.stringify(data))}">${icon ? ic(icon, 17) : ''}${esc(label)}</button>`;
}
export const link = (p, label, style = 'text-link', icon = '') => `<a class="${style}" href="#${esc(p)}">${icon ? ic(icon, 17) : ''}${esc(label)}</a>`;
export const date = (v, options = {
  day: '2-digit',
  month: 'short'
}) => new Date(v).toLocaleDateString('pt-BR', options);
export const time = v => new Date(v).toLocaleTimeString('pt-BR', {
  hour: '2-digit',
  minute: '2-digit'
});
export const title = (heading, desc = '', tools = '') => `<header class="page-title"><div><h1>${esc(heading)}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}</div><div class="tools">${tools}</div></header>`;
export const section = (name, more = '') => `<div class="section-title"><h2>${esc(name)}</h2>${more}</div>`;
export const course = id => app.s.subjects.find(s => s.id === id) || {};
export const staff = () => app.s.user.role !== 'aluno';
export const canEdit = id => app.s.user.role === 'admin' || course(id).teacher === app.s.user.id;
export const role = r => ({
  aluno: 'Estudante',
  professor: 'Professor',
  admin: 'Administrador'
})[r] || r;
export const initials = s => String(s).trim().split(/\s+/).filter((_, i, a) => i === 0 || i === a.length - 1).map(x => x[0]).join('');
export const avatar = (s, small = '') => `<span class="avatar ${small}">${esc(initials(s))}</span>`;
export const opt = (list, id = 'id', label = 'name') => list.map(x => [x[id], x[label]]);
export const listrow = (icon, head, sub, to, tail = '', tone = '') => `<a class="row" href="#${esc(to)}"><span class="glyph ${tone}">${ic(icon)}</span><span class="grow"><strong>${esc(head)}</strong><small>${esc(sub)}</small></span>${tail}${ic('chevron-right', 15)}</a>`;
export const progress = s => {
  const ls = app.s.lessons.filter(l => l.subject === s);
  return ls.length ? Math.round(100 * ls.filter(l => l.done).length / ls.length) : 0;
};
export const bar = n => `<progress value="${Number(n) || 0}" max="100" aria-label="Progresso">${n}%</progress>`;
export const status = t => {
  const a = app.s.attempts.filter(a => a.task === t.id);
  if (a.some(x => x.finished)) return 'Entregue';
  if (new Date(t.due) < new Date()) return 'Prazo encerrado';
  if (a.some(x => new Date(x.expires) > new Date())) return 'Em andamento';
  return 'Pendente';
};
export async function api(op, data) {
  const r = await fetch('/api/' + op, data === undefined ? {} : {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': app.csrf
    },
    body: JSON.stringify(data)
  });
  let result;
  try {
    result = await r.json();
  } catch {
    throw Error('A conexão foi interrompida. Tente novamente.');
  }
  if (!r.ok) throw Object.assign(Error(result.error || 'Falha na solicitação.'), {
    status: r.status
  });
  return result;
}
export function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.classList.remove('on'), 4000);
}
export function close() {
  const d = $('#dialog');
  if (d.open) d.close();
}
export function modal(name, html) {
  close();
  const d = $('#dialog');
  d.innerHTML = `<div class="modalhead"><h2>${esc(name)}</h2><button type="button" aria-label="Fechar" data-act="close" class="icon-btn">${ic('x')}</button></div>${html}`;
  d.showModal();
}
export function field(name, label, type = 'text', options = {}) {
  const {
    items = [],
    value = '',
    required = true,
    hint = '',
    min,
    max,
    multiple = false
  } = options;
  let input;
  const attrs = `name="${esc(name)}" ${required ? 'required' : ''} ${min !== undefined ? 'min="' + esc(min) + '"' : ''} ${max !== undefined ? 'max="' + esc(max) + '"' : ''}`;
  if (type === 'select') input = `<select ${attrs} ${multiple ? 'multiple size="4"' : ''}>${items.map(([k, v]) => `<option value="${esc(k)}" ${String(k) === String(value) ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;else if (type === 'textarea') input = `<textarea ${attrs} rows="4" maxlength="30000">${esc(value)}</textarea>`;else input = `<input ${attrs} type="${type}" ${type === 'file' ? '' : 'value="' + esc(value) + '"'} ${type === 'password' ? 'autocomplete="off"' : ''}>`;
  return `<label class="field"><span>${esc(label)}${required ? '' : ' <small>(opcional)</small>'}</span>${input}${hint ? `<small>${esc(hint)}</small>` : ''}</label>`;
}
export function form(op, fields, submit = 'Salvar', data = {}, extra = '') {
  return `<form data-op="${esc(op)}" data-json="${esc(JSON.stringify(data))}">${fields}${extra}<p class="form-error" role="alert"></p><button class="btn primary" type="submit">${esc(submit)}</button></form>`;
}
export const subjectField = (value, write = false) => field('subject', 'Disciplina', 'select', {
  items: opt(app.s.subjects.filter(s => !write || canEdit(s.id)), 'id', 'title'),
  value
});
export function serialize(f) {
  const fd = new FormData(f);
  const b = {
    ...JSON.parse(f.dataset.json || '{}'),
    ...Object.fromEntries(fd)
  };
  for (const el of f.querySelectorAll('select[multiple]')) b[el.name] = fd.getAll(el.name);
  for (const el of f.querySelectorAll('[type="datetime-local"]')) if (el.value) b[el.name] = new Date(el.value).toISOString();
  return b;
}
export async function filePayload(file) {
  if (!file?.size) return null;
  if (file.size > 8 * 1024 * 1024) throw Error('O limite por arquivo é 8 MB.');
  const base64 = await new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.split(',')[1]);
    r.onerror = no;
    r.readAsDataURL(file);
  });
  return {
    name: file.name,
    mime: file.type.split(';')[0] || 'text/plain',
    base64
  };
}
