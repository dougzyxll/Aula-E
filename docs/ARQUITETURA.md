# Arquitetura

O navegador entrega módulos ES pela mesma origem da API. Rotas hash preservam disciplina, aba e atividade no histórico. Cada requisição autenticada recupera do banco a identidade e o papel atuais. As telas compartilham navegação, campos, formulários, indicadores, ícones e estados de erro e carregamento.

### Fronteiras do servidor

| Módulo | Responsabilidade |
|---|---|
| db, seed | Conexões, transações, migrações incrementais e primeira instalação. SQLite local ou PostgreSQL com pool. |
| auth, mfa, access | Login, expiração, CSRF, recuperação, TOTP, matrícula, autorização por instituição e perfil. |
| academic | Publicação de módulos e aulas, avaliações, tentativas, respostas, notas, grupos, frequência, progresso e certificados. |
| chat, signals | Membros, mensagens, reações, denúncias, recibos e distribuição SSE. |
| files, objects | Permissão de leitura e upload por finalidade. Conteúdo no banco ou em bucket privado. |
| live | Sala de espera, JWT por reunião, estado e autorização da gravação e traços do quadro branco. |
| tutor, pdf-text | Conteúdo autorizado, extração limitada, solicitação ao provedor e tratamento de falhas. |
| admin, state | Gestão institucional, auditoria e projeções para a interface. |

### Relações principais

- Uma **instituição** possui usuários e cursos. Um **curso** contém turmas, cada turma contém disciplinas, cada disciplina tem um professor responsável e matrículas de estudantes. As permissões complementam o papel do usuário.
- **Módulos → aulas → progresso individual**. A conclusão de todas as aulas gera um certificado pessoal único por disciplina. O certificado registra a conclusão das aulas disponíveis naquele momento.
- **Atividades → questões** preservam a sequência, tipo, alternativas e gabarito. **Tentativas → respostas** guardam cada envio. A linha de tentativa contém nota, feedback e horários. A tabela de colaboradores relaciona a entrega ao grupo.
- **Reuniões → admissões, quadro branco e solicitações de gravação**. Cada autorização de gravação pertence a uma pessoa e uma reunião. Os registros de frequência são únicos por estudante, disciplina e data.
- **Salas → membros e mensagens**. Canais herdam os participantes da disciplina. Uma conversa direta tem par único. Mensagens podem apontar para uma resposta e um arquivo. Reações, leituras, denúncias, presença e digitação têm registros próprios.
- **Arquivos** usam um destino verificável no banco. O servidor checa a disciplina, sala, titularidade ou associação à entrega em cada leitura. Os vídeos e guias do seed passam pelas mesmas rotas privadas.
- **Sessões, recuperação, notificações, registros de auditoria e bloqueios** guardam o estado operacional. A chave de sessão armazenada é um hash do token do cookie. Uma suspensão revoga as sessões atuais.

O SQL em `db/migrations` é a definição executável do modelo. As chaves estrangeiras também estão ativas no SQLite. Há índices para matrículas por usuário, mensagens por sala e data, prazos por disciplina, registros de presença, auditoria, notificações e tentativas. O isolamento multi-instituição é aplicado na camada de autorização. PostgreSQL Row-Level Security não foi configurado nesta edição.

### Concorrência e escala

Cada mutação acadêmica ocorre em transação. Em SQLite, uma fila por processo serializa as transações e o WAL mantém a durabilidade. Em PostgreSQL, as tentativas bloqueiam a atividade enquanto decidem o limite e o número da tentativa. A migração e o seed também usam um bloqueio transacional no PostgreSQL. A conversa direta tem índice único. Notificações e salvamento de notas compartilham a transação da operação principal.

A aplicação permite réplicas com PostgreSQL, chaves MFA e segredos idênticos e S3 compartilhado. LISTEN/NOTIFY distribui invalidações sem transmitir o conteúdo de uma mensagem. A sessão é persistente; a janela de rate limiting e o segredo pendente de ativação TOTP são locais ao processo. Use limite no gateway e afinidade durante a configuração de MFA caso opere várias réplicas. A biblioteca faz leitura limitada por arquivo e a busca de mensagens tem limite de resultados. O estado acadêmico inicial ainda é carregado em conjunto. Uma implantação de grande porte precisa validar essa consulta com o volume real e paginar áreas volumosas.
