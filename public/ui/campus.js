import { app, esc, ic, logo, tag, empty, out, action, link, date, time, title, section, course, staff, canEdit, role, avatar, opt, listrow, progress, bar, status, field, form, subjectField } from './base.js';
const iconFor = s => ({
  blue: 'network',
  violet: 'monitor',
  green: 'database'
})[s.accent] || 'book-open';
export const art = () => `<svg class="art" aria-hidden="true" viewBox="0 0 320 240" fill="none" preserveAspectRatio="xMidYMid slice"><g stroke="currentColor" stroke-width=".9">${Array.from({
  length: 11
}, (_, i) => `<path d="M15 ${105 + i * 7} 160 ${25 + i * 7} 306 ${105 + i * 7} 161 ${185 + i * 7}Z" opacity="${1 - i * .055}"/>`).join('')}${Array.from({
  length: 9
}, (_, i) => `<path opacity=".4" d="M${15 + i * 16} ${105 - i * 8.85}l146 80M${15 + i * 16} ${105 + i * 8.85}l145-80"/>`).join('')}</g></svg>`;
export function login(demo, reset = false, token = '') {
  const fields = reset ? field('password', 'Nova senha (mínimo de 10 caracteres)', 'password') : field('email', 'E-mail institucional', 'email') + field('password', 'Senha', 'password') + `<details><summary>Código de autenticação</summary>${field('code', 'Código do autenticador ou de recuperação', 'text', {
    required: false
  })}</details>`;
  return `<div class="login"><aside class="login-intro">${logo()}${art()}<div class="login-copy"><div class="kicker">Campus digital</div><h1>Seu espaço de aprendizagem.</h1></div></aside><main class="login-form"><div class="login-inner"><div class="login-mobile">${logo()}</div><h2>${reset ? 'Redefinir senha' : 'Entrar no campus'}</h2><p class="muted">${reset ? 'Escolha uma nova senha para a sua conta.' : 'Acesse suas turmas, aulas e atividades.'}</p>${form(reset ? 'reset' : 'login', fields, reset ? 'Salvar nova senha' : 'Entrar', reset ? {
    token
  } : {})}${reset ? '' : action('forgot', 'Esqueci minha senha', {}, 'mini')}${demo && !reset ? `<div class="demo"><small>Acessar uma conta de demonstração</small><div class="tools">${[['aluno', 'Aluno'], ['professor', 'Professor'], ['admin', 'Administrador']].map(([id, label]) => action('demo', label, {
    id
  }, 'btn')).join('')}</div></div>` : ''}</div></main></div>`;
}
const nav = [['home', 'Início', 'house'], ['classes', 'Minhas turmas', 'layout-grid'], ['subjects', 'Disciplinas', 'book-open'], ['chat', 'Chat', 'messages-square'], ['live', 'Aulas ao vivo', 'video'], ['tasks', 'Atividades', 'clipboard-list'], ['calendar', 'Calendário', 'calendar-days'], ['grades', 'Notas e frequência', 'chart-no-axes-column-increasing'], ['library', 'Biblioteca', 'library'], ['notices', 'Notificações', 'bell'], ['settings', 'Configurações', 'settings'], ['admin', 'Painel administrativo', 'shield-check']];
export function shell(page) {
  const s = app.s,
    u = s.user;
  const active = {
      subject: 'subjects',
      lesson: 'subjects',
      task: 'tasks',
      tutor: 'subjects'
    }[page] || page,
    n = nav.find(x => x[0] === active);
  const items = nav.filter(x => x[0] !== 'admin' || u.role === 'admin' || s.permissions.some(p => p.uid === u.id));
  return `<div class="shell ${localStorage.getItem('compact') === '1' ? 'compact' : ''}"><button class="backdrop" aria-label="Fechar navegação" data-act="menu"></button><aside class="sidebar">${logo()}<div class="tenant">${ic('building-2', 18)}<span class="name">${esc(s.institution.name)}</span></div><nav class="nav" aria-label="Menu principal">${items.map(([p, l, i], k) => `<a href="#${p}" title="${l}" class="${active === p ? 'active ' : ''}${[3, 9].includes(k) ? 'gap' : ''}" ${active === p ? 'aria-current="page"' : ''}>${ic(i, 19)}<span class="name">${l}</span></a>`).join('')}</nav><a class="profile" href="#settings">${avatar(u.name)}<div><strong>${esc(u.name)}</strong><small>${role(u.role)}</small></div></a></aside><div><header class="topbar"><button type="button" class="icon-btn" data-act="menu" aria-label="Alternar menu">${ic('menu')}</button><div class="crumb"><span>Campus</span>${ic('chevron-right', 14)}<b>${esc(n?.[1] || 'Tutor')}</b></div><span class="spacer"></span><button class="search-btn" data-act="search" aria-label="Buscar no campus">${ic('search', 16)}<span>Buscar no campus</span><kbd>Ctrl K</kbd></button><a class="icon-btn" aria-label="Notificações" href="#notices">${ic('bell')}</a></header><main id="main" class="main" tabindex="-1"></main></div></div>`;
}
export const newBtn = (name, label, data = {}) => action('new', label, {
  name,
  ...data
}, 'btn', 'plus');
export const taskRow = t => listrow(t.kind === 'prova' ? 'list-checks' : 'file-text', t.title, course(t.subject).title + ' · ' + date(t.due) + ' às ' + time(t.due), 'task/' + t.id, tag(staff() ? {
  grupo: 'Grupo',
  individual: 'Trabalho',
  prova: 'Avaliação'
}[t.kind] : status(t)), course(t.subject).accent);
export const meetingRow = m => listrow('video', m.title, course(m.subject).title + ' · ' + date(m.starts) + ' às ' + time(m.starts), 'live/' + m.id, tag(m.duration + ' min'));
const lessonRow = l => listrow('circle-play', l.title, l.module_name + ' · ' + course(l.subject).title, 'lesson/' + l.id, l.done ? tag('Concluída') : '');
const postList = posts => out(posts, p => `<article class="post"><div class="inline">${avatar(p.name, 'tiny')}<b>${esc(p.name)}</b><small>${date(p.created)}</small></div><h3>${esc(p.title)}</h3><p>${esc(p.body)}</p></article>`, 'Nenhuma publicação.');
export function dashboard() {
  const s = app.s,
    first = s.user.name.split(' ')[0],
    lectures = s.lessons.slice().sort((a, b) => (b.touched || '').localeCompare(a.touched || '')),
    next = lectures.find(l => !l.done) || lectures[0];
  const open = s.tasks.filter(t => staff() || status(t) !== 'Entregue').filter(t => Date.parse(t.due) >= Date.now()),
    upcoming = s.meetings.filter(m => Date.parse(m.starts) + m.duration * 60000 >= Date.now());
  const mark = staff() ? s.attempts.filter(a => a.finished && a.score == null).length : s.lessons.filter(l => l.done).length;
  const featured = next ? `<div class="hero"><div class="hero-content"><div class="kicker">${staff() ? 'Conteúdo da disciplina' : next.touched ? 'Continue de onde parou' : 'Sua próxima aula'}</div><h2>${esc(next.title)}</h2><span class="meta">${esc(course(next.subject).title)} · ${esc(next.module_name)}</span>${link('lesson/' + next.id, staff() ? 'Abrir aula' : next.touched ? 'Continuar aula' : 'Começar aula', 'btn light', 'play')}</div>${art()}</div>` : empty('As aulas publicadas aparecerão aqui.');
  const measures = [[s.subjects.length, 'Disciplinas'], [open.length, staff() ? 'Atividades abertas' : 'Prazos abertos'], [mark, staff() ? 'Para corrigir' : 'Aulas concluídas']];
  const day = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  return `<div class="eyeline">${esc(day.slice(0, 1).toUpperCase() + day.slice(1))}</div>` + title('Olá, ' + first + '.', s.user.role === 'aluno' ? 'Acompanhe suas aulas e entregas desta semana.' : s.user.role === 'professor' ? 'Organize suas aulas e acompanhe as entregas da turma.' : 'Acompanhe a atividade acadêmica da instituição.', staff() ? newBtn('post', 'Publicar comunicado') : link('calendar', 'Abrir calendário', 'btn', 'calendar-days')) + `<div class="board"><div><section>${featured}</section><section>${section(staff() ? 'Atividades em aberto' : 'Próximas entregas', link('tasks', 'Ver atividades'))}<div class="list">${out(open.slice(0, 4), taskRow, 'Nenhuma atividade em aberto.')}</div></section><section>${section('Comunicados recentes')}<div class="panel">${postList(s.posts.slice(0, 2))}</div></section></div><div><section>${section('Visão geral')}<div class="metrics">${measures.map(([v, l]) => `<div class="metric"><b>${v}</b><small>${l}</small></div>`).join('')}</div></section><section>${section('Próximas aulas', link('live', 'Ver todas'))}${out(upcoming.slice(0, 3), m => `<a class="agenda-line" href="#live/${m.id}"><span class="date-block">${date(m.starts, {
    day: '2-digit'
  })}<small>${date(m.starts, {
    month: 'short'
  })}</small></span><span><strong>${esc(m.title)}</strong><small>${time(m.starts)} · ${m.duration} min</small></span></a>`, 'Nenhum encontro agendado.')}</section><section>${section(staff() ? 'Suas disciplinas' : 'Progresso por disciplina')}<div class="panel">${out(s.subjects, c => `<div class="discipline"><div class="inline">${link('subject/' + c.id, c.title)}<small>${staff() ? esc(c.code) : progress(c.id) + '%'}</small></div>${staff() ? '' : bar(progress(c.id))}</div>`)}</div></section><section>${link(staff() ? 'grades' : 'tutor', staff() ? 'Consultar notas e frequência' : 'Abrir tutor de estudos', 'btn', staff() ? 'chart-no-axes-column-increasing' : 'sparkles')}</section></div></div>`;
}
export function courses(page, id) {
  const s = app.s,
    classes = page === 'classes';
  if (classes && !id) {
    const cs = s.classes.filter(c => s.user.role === 'admin' || s.subjects.some(x => x.class === c.id));
    return title('Minhas turmas', 'Espaços de aprendizagem da sua instituição.') + `<div class="grid">${out(cs, c => `<a class="space-card" href="#classes/${c.id}"><span class="glyph">${ic('users')}</span><h3>${esc(c.name)}</h3><p class="muted">${esc(s.programs.find(p => p.id === c.program)?.name)}</p><small>${s.subjects.filter(x => x.class === c.id).length} disciplinas</small></a>`)}</div>`;
  }
  return title(classes ? s.classes.find(c => c.id === id)?.name || 'Turma' : 'Disciplinas', classes ? 'Escolha uma disciplina da turma.' : 'Aulas, canais e materiais de cada disciplina.') + `<div class="grid">${out(s.subjects.filter(x => !classes || x.class === id), c => `<a class="space-card" href="#subject/${c.id}"><div class="inline"><span class="glyph ${c.accent}">${ic(iconFor(c))}</span>${tag(c.code)}</div><h3>${esc(c.title)}</h3><p class="muted">${esc(c.teacher_name)}</p>${bar(progress(c.id))}<small>${progress(c.id)}% das aulas concluídas</small></a>`)}</div>`;
}
export const tabs = [['geral', 'Geral'], ['publicacoes', 'Publicações'], ['aulas', 'Aulas'], ['materiais', 'Materiais'], ['atividades', 'Atividades'], ['avaliacoes', 'Avaliações'], ['participantes', 'Participantes'], ['notas', 'Notas']];
export function subjectPage(id, tab = 'geral') {
  const s = app.s,
    c = course(id);
  if (!c.id) return empty('Disciplina indisponível.');
  const pick = k => s[k].filter(x => x.subject === id),
    edit = canEdit(id),
    channels = pick('rooms');
  const channelList = out(channels, r => listrow('hash', r.title, c.title, 'chat/' + r.id), 'Nenhum canal.');
  const header = title(c.title, c.cohort + ' · ' + c.teacher_name, link('tutor/' + id, 'Tutor da disciplina', 'btn', 'sparkles')) + `<nav class="tabs" aria-label="Área da disciplina">${tabs.map(([k, l]) => link('subject/' + id + '/' + k, l, k === tab ? 'active' : '')).join('')}</nav>`;
  let view;
  if (tab === 'geral') view = `<div class="board"><div><section>${section('Aulas recentes', link('subject/' + id + '/aulas', 'Todas as aulas'))}<div class="list">${out(pick('lessons'), lessonRow)}</div></section><section>${section('Publicações')}<div class="panel">${postList(pick('posts'))}</div></section></div><section>${section('Canais', edit ? newBtn('channel', 'Canal', {
    subject: id
  }) : '')}<div class="list">${channelList}</div></section></div>`;else if (tab === 'publicacoes') view = section('Mural da disciplina', edit ? newBtn('post', 'Publicar', {
    subject: id
  }) : '') + `<div class="panel">${postList(pick('posts'))}</div>`;else if (tab === 'aulas') view = section('Módulos e aulas', edit ? newBtn('module', 'Módulo', {
    subject: id
  }) + newBtn('lesson', 'Aula', {
    subject: id
  }) : '') + out(pick('modules'), m => `<section class="panel"><h3>${esc(m.title)}</h3>${out(pick('lessons').filter(l => l.module === m.id), lessonRow, 'Nenhuma aula neste módulo.')}</section>`);else if (tab === 'atividades' || tab === 'avaliacoes') view = section(tab === 'avaliacoes' ? 'Avaliações' : 'Trabalhos', edit ? newBtn('task', 'Criar', {
    subject: id,
    kind: tab === 'avaliacoes' ? 'prova' : 'individual'
  }) : '') + `<div class="list">${out(pick('tasks').filter(t => t.kind === 'prova' === (tab === 'avaliacoes')), taskRow)}</div>`;else if (tab === 'participantes') view = section('Participantes') + `<div class="list"><div class="row">${avatar(c.teacher_name)}<strong class="grow">${esc(c.teacher_name)}</strong>${tag('Professor')}</div>${pick('enrollment').map(e => `<div class="row">${avatar(e.name)}<strong class="grow">${esc(e.name)}</strong>${tag('Estudante')}</div>`).join('')}</div>`;else if (tab === 'materiais') view = library(id, false);else view = grades(id, false);
  return header + view;
}
export function lessons(id) {
  const s = app.s,
    l = s.lessons.find(l => l.id === id);
  if (!l) return empty('Aula indisponível.');
  const related = s.lessons.filter(x => x.module === l.module),
    room = s.rooms.find(x => x.subject === l.subject);
  return link('subject/' + l.subject + '/aulas', course(l.subject).title, 'text-link', 'arrow-left') + title(l.title, l.module_name, action('complete', l.done ? 'Reabrir aula' : 'Marcar como concluída', {
    lesson: id,
    done: l.done ? 0 : 1
  }, 'btn', 'circle-check')) + `<div class="board"><div><div class="player"><video id="player" controls playsinline preload="metadata" crossorigin="anonymous" data-lesson="${l.id}" data-resume="${l.seconds}" poster="${esc(l.poster)}" src="${esc(l.video)}">${l.captions ? `<track kind="captions" default src="${esc(l.captions)}" srclang="pt-BR" label="Português">` : ''}</video><footer>${ic('circle-play', 17)}<span class="grow">Reprodução</span><label for="speed">Velocidade</label><select id="speed">${[.75, 1, 1.25, 1.5, 2].map(v => `<option ${v === 1 ? 'selected' : ''}>${v}x</option>`).join('')}</select></footer></div><section class="stack-gap">${section('Sobre a aula')}<p class="prose">${esc(l.body)}</p>${room ? link('chat/' + room.id, 'Tirar uma dúvida no canal', 'btn', 'message-circle') : ''}</section><section class="stack-gap">${section('Anotações pessoais')}${form('progress', field('note', 'Minhas anotações', 'textarea', {
    value: l.note,
    required: false
  }), 'Salvar anotações', {
    lesson: id
  })}</section></div><div><section>${section('Neste módulo')}<div class="list">${out(related, lessonRow)}</div></section><section>${section('Materiais de apoio')}<div class="list">${out(s.materials.filter(f => f.subject === l.subject), fileRow)}</div></section></div></div>`;
}
export const fileRow = f => `<div class="row"><span class="glyph">${ic(f.mime === 'text/uri-list' ? 'link' : 'file-text')}</span><span class="grow"><strong>${esc(f.name)}</strong><small>${esc(f.folder)} · ${esc(course(f.subject).title)}</small></span>${action('preview', 'Abrir', {
  id: f.id
}, 'btn')}</div>`;
export function library(id = '', full = true) {
  const s = app.s,
    rows = s.materials.filter(f => !id || f.subject === id);
  return (full ? title('Biblioteca', 'Materiais organizados por disciplina e pasta.', staff() ? newBtn('material', 'Publicar material', {
    subject: id
  }) : '') : section('Biblioteca da disciplina', canEdit(id) ? newBtn('material', 'Material', {
    subject: id
  }) : '')) + `<div class="filters"><input id="library-search" aria-label="Pesquisar materiais" placeholder="Pesquisar material, pasta ou disciplina"><select id="library-folder" aria-label="Filtrar pasta"><option value="">Todas as pastas</option>${[...new Set(rows.map(x => x.folder))].map(v => `<option>${esc(v)}</option>`).join('')}</select></div><div class="list" id="materials" data-subject="${esc(id)}">${out(rows, fileRow, 'Nenhum material publicado.')}</div>`;
}
export function grades(id = '', full = true) {
  const s = app.s,
    a = s.attempts.filter(x => x.finished && (!id || x.subject === id)),
    attendance = s.attendance.filter(x => !id || x.subject === id);
  const tools = staff() ? newBtn('attendance', 'Registrar presença', {
    subject: id
  }) : '';
  return (full ? title('Notas e frequência', staff() ? 'Consulte entregas corrigidas e os registros de presença.' : 'Seu histórico acadêmico individual.', tools) : section('Notas e frequência', tools)) + `<div class="board"><div><section>${section('Resultados')}<div class="list">${out(a, x => listrow('clipboard-list', x.title, (staff() ? x.student + ' · ' : '') + (x.feedback || date(x.finished)), 'task/' + x.task, tag(x.score == null ? 'A corrigir' : x.score + '/100')), 'Nenhuma entrega avaliada.')}</div></section><section>${section('Presença')}<div class="list">${out(attendance, r => `<div class="row"><span class="grow"><strong>${esc(course(r.subject).title)}</strong><small>${esc(r.name)} · ${esc(r.day.split('-').reverse().join('/'))}</small></span>${tag(r.present ? 'Presente' : 'Ausente')}</div>`, 'Nenhuma chamada registrada.')}</div></section></div><div><section>${section('Certificados')}<div class="list">${out(s.certificates.filter(x => !id || x.subject === id), c => `<div class="row">${ic('award')}<span class="grow">${esc(course(c.subject).title)}</span><a class="btn" href="/api/certificate/${c.id}" download>Baixar</a></div>`, 'Conclua as aulas de uma disciplina para liberar o certificado.')}</div></section>${!staff() && s.user.gamify ? `<section>${section('Evolução individual')}<div class="panel"><strong>${s.lessons.filter(l => l.done).length * 50} XP</strong><p>Meta pessoal de ${s.user.goal} aulas</p>${bar(Math.min(100, 100 * s.lessons.filter(l => l.done).length / s.user.goal))}<p>${s.lessons.some(l => l.done) ? tag('Medalha · Primeira aula') : 'Sua primeira aula concluída libera uma medalha.'}</p></div></section>` : ''}</div></div>`;
}
export function classroom(id, tab = 'geral') {
  if (!id) return courses('classes');
  const s = app.s,
    cohort = s.classes.find(x => x.id === id),
    subjects = s.subjects.filter(x => x.class === id);
  if (!cohort || !subjects.length && s.user.role !== 'admin') return empty('Turma indisponível.');
  const ids = new Set(subjects.map(x => x.id)),
    pick = k => s[k].filter(x => ids.has(x.subject));
  const header = link('classes', 'Minhas turmas', 'text-link', 'arrow-left') + title(cohort.name, s.programs.find(p => p.id === cohort.program)?.name || '') + `<nav class="tabs" aria-label="Área da turma">${tabs.map(([k, l]) => link('classes/' + id + '/' + k, l, k === tab ? 'active' : '')).join('')}</nav>`;
  let view;
  if (tab === 'geral') view = `<div class="board"><section>${section('Disciplinas da turma')}<div class="list">${out(subjects, c => listrow(iconFor(c), c.title, c.teacher_name, 'subject/' + c.id, tag(c.code), c.accent))}</div></section><section>${section('Canais')}<div class="list">${out(pick('rooms'), r => listrow('hash', r.title, course(r.subject).title, 'chat/' + r.id))}</div></section></div>`;else if (tab === 'publicacoes') view = '<div class="panel">' + postList(pick('posts')) + '</div>';else if (tab === 'aulas') view = '<div class="list">' + out(pick('lessons'), lessonRow) + '</div>';else if (tab === 'materiais') view = '<div class="list">' + out(pick('materials'), fileRow) + '</div>';else if (tab === 'atividades' || tab === 'avaliacoes') view = '<div class="list">' + out(pick('tasks').filter(x => x.kind === 'prova' === (tab === 'avaliacoes')), taskRow) + '</div>';else if (tab === 'participantes') {
    const roster = new Set([...subjects.map(x => x.teacher), ...pick('enrollment').map(x => x.uid)]);
    view = '<div class="list">' + out(s.people.filter(x => roster.has(x.id)), p => `<div class="row">${avatar(p.name)}<b class="grow">${esc(p.name)}</b>${tag(role(p.role))}</div>`) + '</div>';
  } else view = '<div class="list">' + out(s.attempts.filter(x => x.finished && ids.has(x.subject)), a => listrow('clipboard-list', a.title, a.student, 'task/' + a.task, tag(a.score == null ? 'A corrigir' : a.score + '/100')), 'Nenhuma entrega avaliada.') + '</div>';
  return header + view;
}
