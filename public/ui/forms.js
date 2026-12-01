import { app, esc, ic, empty, action, field, form, modal, subjectField, opt, canEdit, staff } from './base.js';
const f = field,
  sel = (n, l, items, value) => f(n, l, 'select', {
    items,
    value
  }),
  txt = (n, l) => f(n, l, 'textarea'),
  number = (n, l, min, max, value) => f(n, l, 'number', {
    min,
    max,
    value
  });
export function questionEditor(index) {
  return `<fieldset class="question" data-question><legend>Questão ${index}</legend>${sel('qkind', 'Tipo', [['objetiva', 'Múltipla escolha'], ['vf', 'Verdadeiro ou falso'], ['discursiva', 'Discursiva']])}${f('qprompt', 'Enunciado')}<div data-qoptions>${f('qoptions', 'Alternativas, uma por linha', 'textarea', {
    value: 'Alternativa A\nAlternativa B'
  })}</div><div data-qanswer>${number('qcorrect', 'Número da alternativa correta', 1, 8, 1)}</div>${action('remove-question', 'Remover questão', {}, 'mini')}</fieldset>`;
}
export function openForm(name, v = {}) {
  const s = app.s,
    id = v.subject || s.subjects[0]?.id || '',
    sf = subjectField(id, true);
  const people = opt(s.people.filter(p => p.id !== s.user.id)),
    students = opt(s.enrollmentCandidates?.length ? s.enrollmentCandidates : s.people.filter(p => p.role === 'aluno')),
    teachers = opt(s.people.filter(p => p.role === 'professor'));
  let fields = '',
    label = '',
    op = name,
    extra = '',
    context = {};
  switch (name) {
    case 'module':
      label = 'Criar módulo';
      fields = sf + f('title', 'Nome do módulo');
      break;
    case 'lesson':
      label = 'Publicar aula gravada';
      fields = sf + sel('module', 'Módulo', opt(s.modules.filter(x => x.subject === id), 'id', 'title')) + f('title', 'Título') + txt('body', 'Conteúdo da aula') + f('video', 'Endereço HTTPS do vídeo', 'url') + f('captions', 'Legenda WebVTT (URL HTTPS)', 'url', {
        required: false
      }) + number('position', 'Ordem no módulo', 1, 999, 1);
      break;
    case 'post':
      label = 'Publicar comunicado';
      fields = sf + f('title', 'Título') + txt('body', 'Comunicado');
      break;
    case 'meeting':
      label = 'Agendar aula ao vivo';
      fields = sf + f('title', 'Título') + f('starts', 'Início', 'datetime-local') + number('duration', 'Duração em minutos', 5, 480, 45);
      break;
    case 'event':
      label = 'Adicionar ao calendário';
      fields = sel('subject', 'Visibilidade', [['', 'Lembrete pessoal'], ...opt(s.subjects.filter(x => canEdit(x.id)), 'id', 'title')]) + sel('kind', 'Categoria', [['Lembrete', 'Lembrete'], ['Evento', 'Evento'], ['Reunião', 'Reunião']]) + f('title', 'Título') + f('starts', 'Data e horário', 'datetime-local');
      break;
    case 'attendance':
      label = 'Registrar presença';
      fields = sf + sel('uid', 'Estudante', opt(s.enrollment.filter(e => e.subject === id), 'uid', 'name')) + f('day', 'Data', 'date', {
        value: new Date().toLocaleDateString('en-CA')
      }) + sel('present', 'Situação', [[1, 'Presente'], [0, 'Ausente']]);
      break;
    case 'task':
      label = 'Criar atividade';
      fields = sf + f('title', 'Título') + txt('body', 'Orientações') + sel('kind', 'Formato', [['individual', 'Trabalho individual'], ['grupo', 'Trabalho em grupo'], ['prova', 'Avaliação']], v.kind) + f('due', 'Prazo de entrega', 'datetime-local') + number('tries', 'Tentativas permitidas', 1, 10, 1) + number('minutes', 'Limite de tempo em minutos (0 = até o prazo)', 0, 1440, 0);
      extra = `<div id="question-editor" ${v.kind === 'prova' ? '' : 'hidden'}><div id="questions">${v.kind === 'prova' ? questionEditor(1) : ''}</div>${action('add-question', 'Adicionar questão', {}, 'btn', 'plus')}</div>`;
      break;
    case 'material':
      label = 'Publicar material';
      op = 'material';
      fields = sf + f('folder', 'Pasta', 'text', {
        value: 'Geral'
      }) + sel('source', 'Origem', [['arquivo', 'Upload de arquivo'], ['link', 'Link externo']]) + `<div data-upload>${f('attachment', 'Arquivo (até 8 MB)', 'file')}</div><div data-url hidden>${f('name', 'Nome do material', 'text', {
        required: false
      })}${f('href', 'Endereço HTTPS', 'url', {
        required: false
      })}</div>`;
      break;
    case 'channel':
      label = 'Criar canal';
      op = 'room';
      fields = sf + f('title', 'Nome do canal');
      context = {
        kind: 'channel'
      };
      break;
    case 'room':
      label = 'Nova conversa';
      fields = sel('kind', 'Tipo', [['dm', 'Conversa individual'], ['group', 'Grupo']]) + f('title', 'Nome do grupo', 'text', {
        required: false
      }) + f('members', 'Participantes', 'select', {
        items: people,
        multiple: true,
        hint: 'Em uma conversa individual, escolha uma pessoa.'
      });
      break;
    case 'grade':
      label = 'Corrigir entrega';
      fields = number('score', 'Nota de 0 a 100', 0, 100, v.score ?? '') + f('feedback', 'Feedback individual', 'textarea', {
        required: false,
        value: v.feedback || ''
      });
      context = {
        task: v.task,
        attempt: v.attempt
      };
      break;
    case 'user':
      label = 'Cadastrar pessoa';
      fields = f('name', 'Nome') + f('email', 'E-mail', 'email') + f('password', 'Senha inicial (10 caracteres ou mais)', 'password') + sel('role', 'Perfil', [['aluno', 'Estudante'], ['professor', 'Professor'], ['admin', 'Administrador']]) + sel('minor', 'Conta de menor de idade', [[1, 'Sim'], [0, 'Não']]);
      break;
    case 'edit-user':
      {
        const p = s.people.find(x => x.id === v.uid);
        label = 'Editar pessoa';
        fields = f('name', 'Nome', 'text', {
          value: p.name
        }) + f('email', 'E-mail', 'email', {
          value: p.email
        }) + sel('minor', 'Conta de menor de idade', [[1, 'Sim'], [0, 'Não']], p.minor);
        context = {
          uid: p.id
        };
        break;
      }
    case 'lock-user':
      label = v.locked ? 'Suspender acesso' : 'Reativar acesso';
      fields = '<p>' + esc(v.locked ? 'As sessões desta conta serão encerradas. O histórico acadêmico será preservado.' : 'A pessoa poderá acessar o campus novamente.') + '</p>';
      context = {
        uid: v.uid,
        locked: v.locked
      };
      break;
    case 'edit-subject':
      {
        const c = s.subjects.find(x => x.id === v.subject);
        label = 'Editar disciplina';
        fields = f('title', 'Disciplina', 'text', {
          value: c.title
        }) + f('code', 'Código', 'text', {
          value: c.code
        }) + sel('teacher', 'Professor responsável', teachers, c.teacher);
        context = {
          subject: c.id
        };
        break;
      }
    case 'institution':
      label = 'Criar instituição independente';
      fields = f('name', 'Instituição') + f('adminName', 'Nome do administrador inicial') + f('email', 'E-mail do administrador', 'email') + f('password', 'Senha inicial (10 caracteres ou mais)', 'password');
      break;
    case 'rename-institution':
      label = 'Renomear instituição';
      fields = f('name', 'Nome', 'text', {
        value: s.institution.name
      });
      break;
    case 'program':
      label = 'Criar curso';
      fields = f('name', 'Nome do curso');
      break;
    case 'class':
      label = 'Criar turma';
      fields = sel('program', 'Curso', opt(s.programs)) + f('name', 'Nome da turma');
      break;
    case 'subject':
      label = 'Criar disciplina';
      fields = sel('class', 'Turma', opt(s.classes)) + f('title', 'Disciplina') + f('code', 'Código') + sel('teacher', 'Professor responsável', teachers);
      break;
    case 'permission':
      label = 'Permissão de matrícula';
      fields = sel('uid', 'Professor', teachers) + sel('enabled', 'Gerenciar matrículas nas próprias disciplinas', [[1, 'Permitir'], [0, 'Revogar']]);
      context = {
        capability: 'matriculas'
      };
      break;
    case 'enroll':
      label = 'Matricular estudante';
      fields = sf + sel('uid', 'Estudante', students);
      break;
    case 'report':
      label = 'Denunciar mensagem';
      fields = txt('reason', 'Descreva o motivo para a moderação');
      context = {
        room: v.room,
        message: v.message
      };
      break;
    case 'forgot':
      label = 'Recuperar senha';
      fields = f('email', 'E-mail da conta', 'email');
      break;
    case 'mfa-start':
    case 'mfa-disable':
      label = name === 'mfa-start' ? 'Configurar autenticador' : 'Desativar autenticador';
      fields = f('password', 'Senha atual', 'password') + (name === 'mfa-disable' ? f('code', 'Código do autenticador') : '');
      break;
    case 'join-work':
      label = 'Participar de um grupo';
      fields = f('code', 'Código compartilhado pelo responsável');
      context = {
        task: v.task
      };
      break;
    default:
      throw Error('Formulário indisponível.');
  }
  modal(label, form(op, fields, 'Confirmar', context, extra));
}
