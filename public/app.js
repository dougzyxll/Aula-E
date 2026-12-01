import { startRecording, stopRecording, leaveRecording } from './ui/record.js';
import { app, $, esc, ic, empty, action, link, field, form, modal, close, toast, api, route, go, serialize, filePayload, course, date, time, role, opt } from './ui/base.js';
import { login, shell, dashboard, courses, classroom, subjectPage, lessons, library, fileRow, grades, taskRow } from './ui/campus.js';
import { openForm, questionEditor } from './ui/forms.js';
import { tasks, task, adminPage, settings, notices, tutorPage } from './ui/work.js';
import { cal, calendar, shift, calRoute } from './ui/calendar.js';
import { social, conversations, loadThread, liveList, loadLobby, joinLive } from './ui/social.js';
let noticeTimer,
  stream,
  clock,
  renderId = 0,
  lastRoute = '',
  lastState = 0,
  appGeneration = 0;
const media = matchMedia('(prefers-color-scheme: dark)');
function theme() {
  let t = app.s?.user.theme || 'system';
  document.documentElement.dataset.theme = t === 'system' ? media.matches ? 'dark' : 'light' : t;
}
media.addEventListener('change', theme);
async function refresh() {
  const version = appGeneration;
  const s = await api('state');
  if (version !== appGeneration) return;
  app.s = s;
  lastState = Date.now();
  theme();
}
app.refresh = refresh;
const views = {
  home: dashboard,
  classes: classroom,
  subjects: () => courses('subjects'),
  subject: subjectPage,
  lesson: lessons,
  tasks,
  task,
  grades,
  library: () => library(),
  calendar,
  chat: conversations,
  live: liveList,
  settings,
  admin: adminPage,
  notices,
  tutor: tutorPage
};
async function render(force = false) {
  const n = ++renderId,
    [page = 'home', id, tab] = route(),
    p = page || 'home';
  if (social.session) {
    leaveRecording();
    social.session.dispose();
    social.session = null;
  }
  clearInterval(clock);
  social.draw = null;
  close();
  if (!app.s) {
    $('#app').innerHTML = login(app.demo, p === 'reset', id);
    return;
  }
  const changed = lastRoute !== location.hash;
  if (changed) {
    social.reply = null;
    social.search = '';
    lastRoute = location.hash;
  }
  $('#app').innerHTML = shell(p);
  const main = $('#main');
  main.innerHTML = '<div class="loading" role="status" aria-label="Carregando conteúdo"></div>';
  try {
    if (force || Date.now() - lastState > 3000) await refresh();
    if (n !== renderId) return;
    main.innerHTML = (views[p] || (() => empty('Página não encontrada.')))(id, tab);
    document.title = (main.querySelector('h1')?.textContent || 'Campus') + ' · Aulae';
    if (changed) {
      window.scrollTo(0, 0);
      main.focus({
        preventScroll: true
      });
    }
    if (p === 'chat') {
      await loadThread(true);
      clock = setInterval(() => loadThread().catch(() => {}), 5000);
    }
    if (p === 'live' && id) {
      await loadLobby();
      clock = setInterval(() => loadLobby().catch(() => {}), 7000);
    }
    if (p === 'lesson') bindPlayer();
  } catch (e) {
    if (n !== renderId) return;
    main.innerHTML = empty(e.message) + action('retry', 'Tentar novamente');
    if (e.status === 401) await boot();
  }
}
app.render = render;
function bindPlayer() {
  const video = $('#player');
  if (!video) return;
  let last = 0;
  const save = () => {
    if (!video.currentTime) return;
    last = Date.now();
    api('progress', {
      lesson: video.dataset.lesson,
      seconds: Math.floor(video.currentTime)
    }).catch(e => toast(e.message));
  };
  video.addEventListener('loadedmetadata', () => {
    const t = Number(video.dataset.resume);
    if (t > 0 && t < video.duration - 1) video.currentTime = t;
  });
  video.addEventListener('timeupdate', () => {
    if (Date.now() - last > 8000) save();
  });
  video.addEventListener('pause', save);
  video.addEventListener('ended', async () => {
    try {
      await api('progress', {
        lesson: video.dataset.lesson,
        done: 1,
        seconds: Math.floor(video.duration)
      });
      toast('Aula concluída.');
      await refresh();
      const list = app.s.lessons.filter(x => x.module === app.s.lessons.find(l => l.id === video.dataset.lesson)?.module);
      const next = list[list.findIndex(x => x.id === video.dataset.lesson) + 1];
      if (next) go('lesson/' + next.id);else render();
    } catch (e) {
      toast(e.message);
    }
  });
  video.addEventListener('error', () => toast('Não foi possível reproduzir esta mídia. Confira o arquivo ou o endereço publicado.'));
}
async function boot() {
  ++appGeneration;
  stream?.close();
  clearInterval(clock);
  try {
    const b = await api('bootstrap');
    app.demo = b.demo;
    app.csrf = b.csrf || '';
    app.s = null;
    if (b.user) {
      await refresh();
      stream = new EventSource('/api/events');
      stream.addEventListener('update', e => {
        const {
          target
        } = JSON.parse(e.data);
        if (target === 'chat' && $('#conversation')) loadThread().catch(() => {});
        if (target === 'live' && $('[data-meeting]')) loadLobby().catch(() => {});
        if (target === 'state' || target === 'chat') {
          lastState = 0;
          clearTimeout(noticeTimer);
          noticeTimer = setTimeout(async () => {
            try {
              if (!app.s) return;
              const rows = await api('notices'),
                latest = rows[0];
              if (latest && !app.s.notices.some(x => x.id === latest.id)) {
                toast(latest.title);
                app.s.notices = rows;
                if (route()[0] === 'notices') await render(true);
              }
            } catch {}
          }, 400);
        }
      });
    }
    await render();
  } catch (e) {
    $('#app').innerHTML = empty(e.message) + action('reload', 'Recarregar');
  }
}
function searchResults(q) {
  const s = app.s,
    items = [...s.subjects.map(v => [v.title, 'Disciplina', 'subject/' + v.id]), ...s.lessons.map(v => [v.title, 'Aula', 'lesson/' + v.id]), ...s.tasks.map(v => [v.title, 'Atividade', 'task/' + v.id]), ...s.meetings.map(v => [v.title, 'Encontro', 'live/' + v.id]), ...s.rooms.map(v => [v.title, 'Chat', 'chat/' + v.id])];
  return items.filter(([t]) => t.toLocaleLowerCase().includes(q.toLocaleLowerCase())).slice(0, 30).map(([t, k, url]) => `<a class="row" href="#${esc(url)}"><span class="grow">${esc(t)}</span><small>${esc(k)}</small></a>`).join('') || empty('Nenhum resultado.');
}
function showPreview(id) {
  const f = app.s.materials.find(x => x.id === id);
  if (!f) throw Error('Material indisponível.');
  const url = '/api/files/' + encodeURIComponent(id),
    src = url + '?view=1';
  let display;
  if (f.mime.startsWith('image/')) display = `<img style="max-width:100%" alt="${esc(f.name)}" src="${src}">`;else if (f.mime === 'application/pdf' || f.mime === 'text/plain') display = `<iframe class="material-frame" src="${src}" title="${esc(f.name)}"></iframe>`;else if (f.mime.startsWith('video/')) display = `<video controls class="material-frame" src="${src}"></video>`;else if (f.mime.startsWith('audio/')) display = `<audio controls src="${src}"></audio>`;else display = '<p class="muted">Abra o material no aplicativo compatível.</p>';
  modal(f.name, display + `<p><a class="btn" href="${url}" target="_blank" rel="noopener noreferrer">${f.mime === 'text/uri-list' ? 'Visitar link' : 'Baixar material'}</a></p>`);
}
function exportReport() {
  const rows = [['Estudante', 'Disciplina', 'Atividade', 'Entregue em', 'Nota', 'Feedback'], ...app.s.attempts.filter(x => x.finished).map(x => [x.student, course(x.subject).title, x.title, x.finished, x.score ?? '', x.feedback])];
  const csv = rows.map(r => r.map(v => {
    let text = String(v ?? '');
    if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], {
    type: 'text/csv;charset=utf-8'
  }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'relatorio-academico.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function clicked(act, b, el) {
  if (act === 'menu') {
    const sh = $('.shell');
    if (matchMedia('(max-width:840px)').matches) sh.classList.toggle('open');else localStorage.setItem('compact', sh.classList.toggle('compact') ? '1' : '0');
    return;
  }
  if (act === 'demo') {
    const r = await api('login', {
      email: b.id + '@aulae.dev',
      password: 'Aulae2026!'
    });
    app.csrf = r.csrf;
    location.hash = 'home';
    return boot();
  }
  if (act === 'close') return close();
  if (act === 'retry') return render(true);
  if (act === 'reload') return location.reload();
  if (act === 'logout') {
    await api('logout', {});
    ++appGeneration;
    app.s = null;
    location.hash = '';
    return boot();
  }
  if (act === 'new' || act === 'forgot') return openForm(act === 'new' ? b.name : 'forgot', b);
  if (act === 'search') {
    modal('Buscar no campus', '<input autofocus id="global-search" aria-label="Termo de busca" placeholder="Disciplina, aula, atividade…"><div class="search-list" id="search-results">' + searchResults('') + '</div>');
    return;
  }
  if (act === 'preview') return showPreview(b.id);
  if (act === 'report-csv') return exportReport();
  if (act === 'add-question') {
    const zone = $('#questions');
    zone.insertAdjacentHTML('beforeend', questionEditor(zone.children.length + 1));
    return;
  }
  if (act === 'remove-question') {
    el.closest('[data-question]').remove();
    return;
  }
  if (act === 'cal-prev' || act === 'cal-next') {
    go(shift(act === 'cal-prev' ? -1 : 1));
    return;
  }
  if (act === 'cal-today') {
    cal.day = new Date();
    go(calRoute());
    return render();
  }
  if (act === 'answers') {
    const {
      answers
    } = await api('attempt-detail', b);
    modal('Respostas da entrega', answers.map(q => `<div class="post"><b>${esc(q.prompt)}</b><p>${esc(q.kind === 'discursiva' ? q.value : JSON.parse(q.options)[Number(q.value)])}</p></div>`).join(''));
    return;
  }
  if (act === 'withdraw') {
    modal('Remover matrícula', form('unenroll', '<p>O estudante perderá o acesso à disciplina. O histórico acadêmico será preservado.</p>', 'Remover matrícula', b));
    return;
  }
  if (act === 'chat-search') {
    modal('Pesquisar na conversa', form('chat-filter', field('search', 'Texto da mensagem', 'text', {
      value: social.search,
      required: false
    }), 'Pesquisar'));
    return;
  }
  if (act === 'reply') {
    social.reply = b.message;
    $('#replying').innerHTML = 'Respondendo a ' + esc(b.name) + ' ' + action('cancel-reply', 'Cancelar', {}, 'mini');
    $('#conversation textarea').focus();
    return;
  }
  if (act === 'cancel-reply') {
    social.reply = null;
    $('#replying').innerHTML = '';
    return;
  }
  if (act === 'emoji') {
    modal('Reagir à mensagem', ['👍', '💡', '❤️', '✅'].map(emoji => action('react', emoji, {
      ...b,
      emoji
    }, 'btn')).join(' '));
    return;
  }
  if (act.startsWith('record-')) {
    if (act === 'record-start') await startRecording(b.meeting);else if (act === 'record-stop') await stopRecording(b.meeting);else await api(act, b);
    return loadLobby();
  }
  if (act === 'join-live') return joinLive(b.meeting);
  if (['pin', 'react', 'knock', 'admit', 'read-notices', 'moderate', 'begin', 'complete'].includes(act)) {
    await api(act === 'complete' ? 'progress' : act, b);
    close();
    if (['pin', 'react'].includes(act)) return loadThread();
    if (['knock', 'admit'].includes(act)) return loadLobby();
    await refresh();
    await render();
    toast('Atualização salva.');
    return;
  }
  throw Error('Ação indisponível.');
}
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]');
  if (!el) {
    if (e.target.closest('dialog a[href^="#"]')) close();
    if (e.target.closest('.skip')) {
      e.preventDefault();
      $('#main')?.focus();
    }
    return;
  }
  const b = JSON.parse(el.dataset.json || '{}');
  el.disabled = true;
  try {
    await clicked(el.dataset.act, b, el);
  } catch (err) {
    toast(err.message);
  } finally {
    el.disabled = false;
  }
});
async function submit(f) {
  const op = f.dataset.op,
    b = serialize(f);
  if (op === 'tutor') b.consent = b.consent === 'yes';
  if (op === 'login' || op === 'reset') {
    const r = await api(op, b);
    if (op === 'reset') {
      location.hash = '';
      toast('Senha atualizada. Entre novamente.');
    } else {
      app.csrf = r.csrf;
      location.hash = 'home';
    }
    return boot();
  }
  if (op === 'chat-filter') {
    social.search = b.search || '';
    close();
    return loadThread(true);
  }
  if (op === 'task' && b.kind === 'prova') {
    b.questions = [...f.querySelectorAll('[data-question]')].map(q => ({
      kind: q.querySelector('[name=qkind]').value,
      prompt: q.querySelector('[name=qprompt]').value,
      options: q.querySelector('[name=qoptions]').value.split('\n').map(x => x.trim()).filter(Boolean),
      correct: Number(q.querySelector('[name=qcorrect]').value) - 1
    }));
  }
  if (op === 'material') {
    if (b.source === 'arquivo') {
      const file = await filePayload(b.attachment);
      if (!file) throw Error('Selecione um arquivo.');
      Object.assign(b, file);
      delete b.href;
    }
    b.kind = 'material';
    delete b.attachment;
    await api('file', b);
  } else if (op === 'message' || op === 'submit') {
    if (b.attachment?.size) {
      const file = await filePayload(b.attachment);
      b.file = (await api('file', {
        ...file,
        kind: op === 'message' ? 'chat' : 'submission',
        subject: b.subject,
        room: b.room
      })).id;
    }
    delete b.attachment;
    if (op === 'message') {
      b.reply = social.reply;
      await api(op, b);
      social.reply = null;
      f.reset();
      $('#replying').innerHTML = '';
      return loadThread(true);
    }
    b.answers = Object.fromEntries(Object.entries(b).filter(([k]) => k.startsWith('answer-')).map(([k, v]) => [k.slice(7), v]));
    await api(op, b);
  } else {
    const result = await api(op, b);
    if (op === 'forgot') {
      modal('Recuperação de senha', '<p>' + esc(result.message) + '</p>');
      return;
    }
    if (op === 'room') {
      close();
      await refresh();
      go('chat/' + result.id);
      return;
    }
    if (op === 'mfa-start') {
      modal('Confirmar autenticador', '<p>Adicione esta chave como conta baseada em tempo no seu aplicativo autenticador.</p><p class="info code">' + esc(result.key) + '</p>' + form('mfa-enable', field('password', 'Confirme sua senha', 'password') + field('code', 'Código de seis dígitos'), 'Ativar'));
      return;
    }
    if (op === 'mfa-enable') {
      await refresh();
      await render();
      modal('Código de recuperação', '<p>Guarde este código em local privado. Ele pode substituir o autenticador uma vez.</p><p class="code info">' + esc(result.backup) + '</p>');
      return;
    }
    if (op === 'tutor') {
      $('#tutor-answer').textContent = result.answer;
      return;
    }
  }
  close();
  await refresh();
  await render();
  toast(op === 'submit' ? 'Entrega registrada.' : 'Salvo com sucesso.');
}
document.addEventListener('submit', async e => {
  const f = e.target;
  if (!f.dataset.op) return;
  e.preventDefault();
  const btn = f.querySelector('button[type=submit]');
  if (btn.disabled) return;
  const err = f.querySelector('.form-error');
  err.textContent = '';
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = 'Aguarde…';
  try {
    await submit(f);
  } catch (error) {
    err.textContent = error.message;
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
});
function filterLibrary() {
  const m = $('#materials'),
    input = $('#library-search'),
    folder = $('#library-folder');
  if (!m) return;
  const normalize = v => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const q = normalize(input.value),
    list = app.s.materials.filter(f => (!m.dataset.subject || f.subject === m.dataset.subject) && (!folder.value || f.folder === folder.value) && normalize([f.name, f.folder, course(f.subject).title].join(' ')).includes(q));
  m.innerHTML = list.map(fileRow).join('') || empty('Nenhum material encontrado.');
}
document.addEventListener('input', e => {
  if (e.target.id === 'global-search') $('#search-results').innerHTML = searchResults(e.target.value);
  if (e.target.id === 'library-search') filterLibrary();
  if (e.target.matches('#conversation textarea') && Date.now() - social.typingAt > 2000) {
    social.typingAt = Date.now();
    api('typing', {
      room: $('#conversation').dataset.room
    }).catch(() => {});
  }
});
document.addEventListener('change', e => {
  const el = e.target,
    f = el.form;
  if (el.id === 'speed') $('#player').playbackRate = parseFloat(el.value);
  if (el.id === 'library-folder') filterLibrary();
  if (el.id === 'task-filter') $('#task-list').innerHTML = app.s.tasks.filter(t => !el.value || t.kind === el.value).map(taskRow).join('') || empty();
  if (el.id === 'cal-mode') {
    cal.mode = el.value;
    go(calRoute());
  }
  if (el.id === 'cal-filter') {
    cal.subject = el.value;
    render();
  }
  if (f?.dataset.op === 'task' && el.name === 'kind') {
    const box = $('#question-editor');
    box.hidden = el.value !== 'prova';
    if (!box.hidden && !$('#questions').children.length) $('#questions').innerHTML = questionEditor(1);
    if (box.hidden) $('#questions').innerHTML = '';
  }
  if (el.name === 'qkind') {
    const q = el.closest('[data-question]');
    q.querySelector('[data-qoptions]').hidden = el.value !== 'objetiva';
    q.querySelector('[data-qanswer]').hidden = el.value === 'discursiva';
    q.querySelector('[name=qcorrect]').max = el.value === 'vf' ? 2 : 8;
  }
  if (f?.dataset.op === 'material' && el.name === 'source') {
    const file = el.value === 'arquivo';
    f.querySelector('[data-upload]').hidden = !file;
    f.querySelector('[name=attachment]').required = file;
    f.querySelector('[data-url]').hidden = file;
    f.querySelector('[name=name]').required = !file;
    f.querySelector('[name=href]').required = !file;
  }
  if (el.name === 'subject' && f) {
    const map = {
      lesson: ['module', app.s.modules.filter(x => x.subject === el.value), 'id', 'title'],
      attendance: ['uid', app.s.enrollment.filter(x => x.subject === el.value), 'uid', 'name']
    };
    if (f.dataset.op === 'tutor') {
      go('tutor/' + el.value);
      return;
    }
    const relevant = map[f.dataset.op];
    if (relevant) {
      const [key, list, id, name] = relevant;
      f.elements[key].innerHTML = opt(list, id, name).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('');
    }
  }
});
document.addEventListener('keydown', e => {
  if (app.s && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    clicked('search', {}, null);
  }
  if (e.key === 'Escape') $('.shell')?.classList.remove('open');
});
window.addEventListener('hashchange', () => render());
boot();
