const frame = document.querySelector('iframe'),
  status = document.querySelector('#status'),
  steps = document.querySelector('#steps');
const doc = () => frame.contentDocument;
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
async function until(fn, label) {
  const deadline = Date.now() + 9000;
  while (Date.now() < deadline) {
    const result = fn();
    if (result) return result;
    await sleep(70);
  }
  throw Error(label + ' · ' + (doc().querySelector('.form-error:not(:empty)')?.textContent || doc().querySelector('#toast.on')?.textContent || 'controle ou resultado não encontrado'));
}
const has = text => doc().body.innerText.includes(text);
const button = (label, scope = doc()) => [...scope.querySelectorAll('button')].find(b => b.textContent.trim() === label && !b.disabled && b.getClientRects().length);
async function click(label) {
  (await until(() => button(label), label)).click();
}
async function route(hash, selector = 'h1') {
  frame.contentWindow.location.hash = hash;
  await sleep(140);
  return until(() => doc().querySelector('#main ' + selector), 'abrir ' + hash);
}
function fill(name, value, scope = doc()) {
  const element = scope.querySelector('[name="' + name + '"]');
  if (!element) throw Error('Campo ausente ' + name);
  element.value = value;
  element.dispatchEvent(new Event('input', {
    bubbles: true
  }));
  element.dispatchEvent(new Event('change', {
    bubbles: true
  }));
}
function log(text) {
  const li = document.createElement('li');
  li.textContent = text;
  steps.append(li);
}
async function login(profile) {
  await click(profile);
  await until(() => doc().querySelector('main h1')?.textContent.startsWith('Olá,'), 'login ' + profile);
}
async function logout() {
  await route('settings');
  await click('Sair da conta');
  await until(() => button('Aluno'), 'encerrar sessão');
}
async function selectLink(text) {
  const match = await until(() => [...doc().querySelectorAll('a')].find(a => a.querySelector('strong')?.textContent === text), 'link ' + text);
  match.click();
  await until(() => doc().querySelector('main h1')?.textContent === text, text);
}
async function run() {
  const task = 'Entrega de integração ' + Date.now(),
    note = 'Entidades e relacionamentos.',
    msg = 'Mensagem de integração ' + Date.now();
  await login('Professor');
  await route('tasks');
  await click('Criar atividade');
  const dialog = doc().querySelector('dialog');
  fill('title', task, dialog);
  fill('body', 'Justifique as chaves do modelo.', dialog);
  const d = new Date(Date.now() + 86400000);
  fill('due', d.toISOString().slice(0, 16), dialog);
  await click('Confirmar');
  await until(() => !dialog.open && has(task), 'publicação');
  log('Professor publicou uma atividade com prazo.');
  await logout();
  frame.style.width = '390px';
  await login('Aluno');
  if (doc().documentElement.scrollWidth > frame.clientWidth + 1) throw Error('Transbordamento horizontal no celular.');
  doc().querySelector('[aria-label="Alternar menu"]').click();
  await until(() => doc().querySelector('.shell.open'), 'menu móvel');
  doc().querySelector('.nav [href="#tasks"]').click();
  await selectLink(task);
  await click('Iniciar tentativa');
  await until(() => doc().querySelector('form[data-op="submit"]'), 'abrir entrega');
  fill('body', 'Chaves definidas no projeto.');
  await click('Enviar entrega');
  await until(() => has('Chaves definidas no projeto.'), 'histórico da entrega');
  log('Aluno navegou pelo menu móvel e entregou o trabalho.');
  await route('lesson/lesson-bd', 'video');
  const video = doc().querySelector('video');
  await until(() => video.readyState >= 1 && video.duration > 40, 'metadados do vídeo');
  fill('note', note);
  await click('Salvar anotações');
  await until(() => doc().querySelector('#toast.on')?.textContent.includes('Salvo'), 'anotações');
  if (button('Marcar como concluída')) await click('Marcar como concluída');
  await until(() => button('Reabrir aula'), 'conclusão');
  await route('grades');
  const cert = await until(() => doc().querySelector('a[download]'), 'certificado');
  const file = await fetch(cert.href);
  if (!file.ok || !(await file.text()).includes('Certificado de conclusão')) throw Error('Download do certificado');
  log('Player, anotações persistentes, conclusão e certificado validados.');
  await route('chat/chan-bd', '#conversation');
  fill('body', msg);
  await click('Enviar mensagem');
  await until(() => doc().querySelector('#thread').innerText.includes(msg), 'chat');
  await logout();
  frame.style.width = 'min(1200px,98%)';
  await login('Professor');
  await route('chat/chan-bd', '#thread');
  await until(() => doc().querySelector('#thread').innerText.includes(msg), 'mensagem em outra conta');
  await route('tasks');
  await selectLink(task);
  await click('Corrigir');
  fill('score', '92');
  fill('feedback', 'Boa justificativa.');
  await click('Confirmar');
  await until(() => has('92/100'), 'correção');
  log('Outra conta recebeu a mensagem e o professor atribuiu nota e feedback.');
  await logout();
  await login('Aluno');
  await route('grades');
  await until(() => has('92/100') && has('Boa justificativa.'), 'nota para aluno');
  await route('lesson/lesson-bd', 'video');
  if (doc().querySelector('[name=note]').value !== note) throw Error('Anotação perdida após novo login');
  await route('settings');
  fill('theme', 'dark');
  await click('Salvar preferências');
  await until(() => doc().documentElement.dataset.theme === 'dark', 'tema');
  log('Nota, feedback, anotação e tema confirmados após novo login.');
  await logout();
  await login('Administrador');
  for (const r of ['classes', 'subjects', 'subject/bd/geral', 'subject/bd/publicacoes', 'subject/bd/aulas', 'subject/bd/materiais', 'subject/bd/atividades', 'subject/bd/avaliacoes', 'subject/bd/participantes', 'subject/bd/notas', 'library', 'calendar', 'calendar/week', 'calendar/day', 'live', 'live/meet-bd', 'notices', 'settings', 'admin', 'tutor/bd']) {
    await route(r);
    if (button('Tentar novamente')) throw Error('Tela ' + r);
  }
  log('Administrador percorreu o painel, calendário, biblioteca, sala ao vivo, tutor e oito abas da disciplina.');
  await logout();
  status.textContent = 'Aprovado · todos os fluxos passaram.';
  status.dataset.result = 'pass';
}
document.querySelector('#run').onclick = async e => {
  e.currentTarget.disabled = true;
  steps.innerHTML = '';
  status.textContent = 'Executando…';
  try {
    await run();
  } catch (error) {
    status.dataset.result = 'fail';
    status.textContent = 'Falha · ' + error.message;
  }
};
