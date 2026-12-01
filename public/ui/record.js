import { app, action, api, esc, toast } from './base.js';
let recorder = null,
  stream = null;
export function recordingTools(r, host, meeting, connected) {
  if (!r?.enabled) return '';
  if (r.phase === 'off') return host && connected ? action('record-request', 'Solicitar gravação', {
    meeting
  }, 'btn', 'video') : '';
  let controls = '';
  if (r.phase === 'pending') {
    controls = r.collector ? connected ? action('record-start', 'Gravar esta aba', {
      meeting
    }, 'btn primary', 'video') : '' : action('record-consent', 'Autorizo', {
      meeting,
      accepted: 1
    }, 'btn') + ' ' + action('record-consent', 'Recuso', {
      meeting,
      accepted: 0
    }, 'btn');
    if (r.consent != null) controls += ' <small>' + esc(r.consent ? 'Autorização registrada.' : 'Recusa registrada.') + '</small>';
  }
  if (r.collector) controls += ' ' + action('record-stop', r.phase === 'recording' ? 'Encerrar e baixar' : 'Cancelar solicitação', {
    meeting
  }, 'btn');
  return '<div class="info"><b>' + (r.phase === 'recording' ? 'Gravação em andamento' : 'O professor solicitou gravar a aula') + '</b><p>O responsável salva uma cópia local do conteúdo e do áudio compartilhados.</p><div class="tools">' + controls + '</div></div>';
}
export async function stopRecording(meeting) {
  if (recorder && recorder.state !== 'inactive') {
    recorder.stop();
    return;
  }
  await api('record-stop', {
    meeting
  });
}
export async function startRecording(meeting) {
  if (!navigator.mediaDevices?.getDisplayMedia || !window.MediaRecorder) throw Error('Este navegador não permite gravar a aba.');
  if (recorder?.state === 'recording') throw Error('Já existe uma gravação em andamento.');
  // A seleção exige gesto do docente. Nenhum byte é gravado antes da autorização no servidor.
  stream = await navigator.mediaDevices.getDisplayMedia({
    video: {
      displaySurface: 'browser'
    },
    audio: true,
    preferCurrentTab: true
  });
  try {
    if (stream.getVideoTracks()[0]?.getSettings().displaySurface !== 'browser') throw Error('Selecione a aba da aula para gravar.');
    const instance = new MediaRecorder(stream);
    await api('record-start', {
      meeting
    });
    const chunks = [];
    recorder = instance;
    instance.ondataavailable = e => {
      if (e.data.size) chunks.push(e.data);
    };
    instance.onstop = async () => {
      const type = instance.mimeType || 'video/webm';
      const url = URL.createObjectURL(new Blob(chunks, {
          type
        })),
        a = document.createElement('a');
      a.href = url;
      a.download = 'aula-' + meeting + (type.includes('mp4') ? '.mp4' : '.webm');
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      stream?.getTracks().forEach(t => t.stop());
      stream = null;
      recorder = null;
      try {
        await api('record-stop', {
          meeting
        });
      } catch (e) {
        toast(e.message);
      }
    };
    stream.getVideoTracks()[0].onended = () => {
      if (instance.state !== 'inactive') instance.stop();
    };
    instance.start(1000);
  } catch (e) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
    throw e;
  }
}
export function leaveRecording() {
  if (recorder?.state === 'recording') recorder.stop();
}
