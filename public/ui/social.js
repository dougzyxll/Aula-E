import { recordingTools } from './record.js';
import { app, $, esc, ic, tag, empty, out, action, link, date, time, title, section, course, staff, canEdit, avatar, field, form, api, route, toast, modal, close } from './base.js';
import { newBtn, meetingRow } from './campus.js';
export const social = {
  reply: null,
  search: '',
  typingAt: 0,
  session: null,
  board: null,
  draw: null
};
export function conversations(id) {
  const s = app.s,
    r = s.rooms.find(x => x.id === id) || s.rooms[0];
  return title('Chat', 'Conversas privadas e canais das suas turmas.', newBtn('room', 'Nova conversa')) + `<div class="chat-layout"><aside><div class="list">${out(s.rooms, x => `<a class="row ${r?.id === x.id ? 'selected' : ''}" href="#chat/${x.id}"><span class="glyph">${ic(x.kind === 'channel' ? 'hash' : 'messages-square', 17)}</span><span><strong>${esc(x.title)}</strong><small>${esc(x.subject ? course(x.subject).title : x.kind === 'group' ? 'Grupo' : 'Privada')}</small></span></a>`, 'Nenhuma conversa.')}</div></aside>${r ? `<section id="conversation" data-room="${r.id}">${section(r.title, action('chat-search', 'Pesquisar', {}, 'btn', 'search'))}<div id="members-status" class="meta"></div><div class="thread" id="thread"><div class="loading"></div></div><small id="typing" aria-live="polite"></small><div class="composer">${form('message', '<div id="replying"></div>' + field('body', 'Mensagem', 'textarea', {
    required: false,
    hint: 'Use @ seguido do nome completo para mencionar alguém.'
  }) + field('attachment', 'Imagem, documento ou áudio', 'file', {
    required: false
  }), 'Enviar mensagem', {
    room: r.id
  })}</div></section>` : empty('Inicie uma conversa para enviar mensagens.')}</div>`;
}
export async function loadThread(mark = false) {
  const el = $('#conversation');
  if (!el) return;
  const r = el.dataset.room,
    {
      messages,
      participants,
      reactions,
      reads
    } = await api('thread', {
      room: r,
      search: social.search
    });
  if (el !== $('#conversation')) return;
  const t = $('#thread'),
    bottom = t.scrollHeight - t.scrollTop - t.clientHeight < 60;
  $('#members-status').textContent = participants.filter(p => p.online).map(p => p.name).join(', ') + ' · online';
  $('#typing').textContent = participants.filter(p => p.id !== app.s.user.id && p.typing).map(p => p.name + ' está digitando…').join(' ');
  const render = m => {
    const parent = messages.find(x => x.id === m.reply),
      seen = reads.filter(x => x.uid !== m.uid && x.stamp >= m.created).length;
    const ctx = {
      message: m.id,
      room: r
    };
    const mine = m.uid === app.s.user.id,
      rc = reactions.filter(x => x.message === m.id);
    const room = app.s.rooms.find(x => x.id === r);
    return `<article class="msg">${avatar(m.name, 'tiny')}<div class="grow"><div class="inline"><b>${esc(m.name)}</b><small>${date(m.created)} · ${time(m.created)}</small>${m.pinned ? tag('Fixada') : ''}</div>${parent ? `<div class="quote">${esc(parent.name)} · ${esc(parent.body.slice(0, 100))}</div>` : ''}<p>${esc(m.body)}</p>${m.file ? `<a class="text-link" href="/api/files/${esc(m.file)}" download>${ic('paperclip', 14)}${esc(m.filename)}</a>` : ''}${m.hidden ? '' : `<div class="tools">${action('reply', 'Responder', {
      ...ctx,
      name: m.name
    }, 'mini')}${action('emoji', rc.length ? rc.map(x => x.emoji).join('') : 'Reagir', ctx, 'mini')}${!room.subject || canEdit(room.subject) ? action('pin', m.pinned ? 'Desafixar' : 'Fixar', ctx, 'mini') : ''}${action('new', 'Denunciar', {
      name: 'report',
      ...ctx
    }, 'mini')}${mine && seen ? `<small>Lida por ${seen}</small>` : ''}</div>`}</div></article>`;
  };
  t.innerHTML = (messages.some(m => m.pinned) ? '<b>Fixadas</b>' + messages.filter(m => m.pinned).map(m => `<div class="quote">${esc(m.body)}</div>`).join('') : '') + out(messages, render, 'Nenhuma mensagem encontrada.');
  if (mark || bottom) t.scrollTop = t.scrollHeight;
  if (mark || messages.at(-1)?.uid !== app.s.user.id && messages.at(-1)?.created > (reads.find(x => x.uid === app.s.user.id)?.stamp || '')) await api('read', {
    room: r
  });
}
export function liveList(id) {
  const s = app.s;
  if (!id) return title('Aulas ao vivo', 'Agenda de encontros e salas das disciplinas.', staff() ? newBtn('meeting', 'Agendar aula') : '') + `<div class="list">${out(s.meetings, meetingRow, 'Nenhum encontro agendado.')}</div>`;
  const m = s.meetings.find(x => x.id === id);
  if (!m) return empty('Encontro indisponível.');
  return link('live', 'Aulas ao vivo', 'text-link', 'arrow-left') + title(m.title, course(m.subject).title + ' · ' + date(m.starts) + ' às ' + time(m.starts)) + `<div class="board" data-meeting="${id}"><div><div class="meeting-frame" id="meeting-stage"><div>${ic('video', 36)}<h2>Sala de aula</h2><p>${s.services.video ? 'A câmera e o microfone podem ser escolhidos ao entrar.' : 'O áudio e o vídeo aguardam configuração do Jitsi pela instituição.'}</p><div id="join-tools" class="stack-gap"></div></div></div><section id="board-section"></section></div><aside class="panel">${section('Sala de espera')}<div id="lobby"><div class="loading"></div></div></aside></div>`;
}
export async function loadLobby() {
  const el = $('[data-meeting]');
  if (!el) return;
  const meeting = el.dataset.meeting,
    l = await api('lobby', {
      meeting
    });
  if (el !== $('[data-meeting]')) return;
  const admitted = l.state === 'admitted';
  $('#lobby').innerHTML = l.host ? out(l.waiting, u => `<div class="post"><b>${esc(u.name)}</b><div class="tools">${action('admit', 'Admitir', {
    meeting,
    uid: u.uid,
    state: 'admitted'
  }, 'btn')}${action('admit', 'Recusar', {
    meeting,
    uid: u.uid,
    state: 'denied'
  }, 'btn')}</div></div>`, 'Ninguém aguardando entrada.') : `<p>${{
    waiting: 'Aguardando admissão do professor.',
    denied: 'Entrada recusada.',
    outside: 'Solicite entrada para participar.',
    admitted: 'Sua entrada está autorizada.'
  }[l.state]}</p>`;
  const jt = $('#join-tools');
  if (jt) jt.innerHTML = admitted ? app.s.services.video ? action('join-live', 'Entrar na videoaula', {
    meeting
  }, 'btn light', 'video') : '' : l.state === 'waiting' ? '' : action('knock', 'Solicitar entrada', {
    meeting
  }, 'btn light');
  if (admitted) {
    const sec = $('#board-section');
    if (!$('#whiteboard')) {
      sec.innerHTML = section('Quadro branco') + '<canvas id="whiteboard" class="whiteboard" width="1000" height="500" aria-label="Quadro branco colaborativo. Desenhe usando o mouse ou toque."></canvas>';
      wireBoard(meeting);
    }
    if (!social.draw) {
      const context = $('#whiteboard').getContext('2d');
      context.clearRect(0, 0, 1000, 500);
      for (const stroke of l.strokes) draw(context, JSON.parse(stroke.points));
    }
    if ($('#record-tools')) $('#record-tools').remove();
    sec.insertAdjacentHTML('beforeend', '<div id="record-tools">' + recordingTools(l.recording, l.host, meeting, Boolean(social.session)) + '</div>');
  }
}
function draw(ctx, points) {
  ctx.strokeStyle = '#255b46';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}
function wireBoard(meeting) {
  const c = $('#whiteboard'),
    ctx = c.getContext('2d'),
    pt = e => {
      const r = c.getBoundingClientRect();
      return [Math.min(1000, Math.max(0, Math.round((e.clientX - r.left) * 1000 / r.width))), Math.min(500, Math.max(0, Math.round((e.clientY - r.top) * 500 / r.height)))];
    };
  c.onpointerdown = e => {
    c.setPointerCapture(e.pointerId);
    social.draw = [pt(e)];
  };
  c.onpointermove = e => {
    if (social.draw && social.draw.length < 400) {
      social.draw.push(pt(e));
      draw(ctx, social.draw.slice(-2));
    }
  };
  c.onpointerup = async () => {
    const points = social.draw;
    social.draw = null;
    if (points?.length > 1) try {
      await api('stroke', {
        meeting,
        points
      });
      await loadLobby();
    } catch (e) {
      toast(e.message);
    }
  };
  c.onpointercancel = () => {
    social.draw = null;
    loadLobby().catch(e => toast(e.message));
  };
}
export async function joinLive(meeting) {
  const token = await api('join-live', {
    meeting
  });
  if (!window.JitsiMeetExternalAPI) await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://' + token.host + '/external_api.js';
    script.onload = resolve;
    script.onerror = () => reject(Error('Falha ao conectar com o servidor Jitsi.'));
    document.head.append(script);
  });
  if (!$('[data-meeting]') || $('[data-meeting]').dataset.meeting !== meeting) return;
  const parent = $('#meeting-stage');
  parent.innerHTML = '';
  social.session = new window.JitsiMeetExternalAPI(token.host, {
    roomName: token.room,
    jwt: token.token,
    parentNode: parent,
    width: '100%',
    height: '100%',
    lang: 'ptBR',
    configOverwrite: {
      startWithAudioMuted: true,
      startWithVideoMuted: true,
      toolbarButtons: ['microphone', 'camera', 'desktop', 'chat', 'participants-pane', 'raisehand', 'tileview', 'settings', 'hangup']
    }
  });
  social.session.addEventListener('videoConferenceJoined', () => api('arrived', {
    meeting
  }).catch(e => toast(e.message)));
  social.session.addEventListener('readyToClose', () => app.render());
}
