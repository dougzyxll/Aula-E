# Aulae · Campus digital

Aplicação EAD em português para estudantes, docentes e administração. O pacote inclui o cliente web responsivo, o servidor, as migrações SQL, dados de demonstração e três microaulas originais de ADS com vídeo, legendas e guias em PDF.

## Abrir a demonstração

**No Windows**, instale o Node.js 24.10 ou superior, extraia o ZIP e abra **INICIAR-AULAE.cmd**. O navegador abre a tela de entrada. Os botões **Aluno**, **Professor** e **Administrador** iniciam sessões demonstrativas separadas. Use perfis distintos do navegador ou uma janela anônima para testar dois usuários ao mesmo tempo.

**Pelo terminal**, entre na pasta que contém este README e execute:

```sh
node --version
npm start
```

Abra **http://localhost:3000**. O modo local usa o SQLite integrado ao Node.js. A primeira inicialização cria o banco em `data/aulae.sqlite`, executa as migrações e carrega a demonstração. O núcleo funciona sem instalar pacotes do npm. Mantenha o processo aberto durante o uso. Para encerrar, pressione **Ctrl+C**.

| Perfil | E-mail da demonstração | Senha de demonstração |
|---|---|---|
| Estudante | aluno@aulae.dev | Aulae2026! |
| Professor | professor@aulae.dev | Aulae2026! |
| Administrador | admin@aulae.dev | Aulae2026! |

Caio Lima, o segundo estudante para testes de grupo, usa `caio@aulae.dev` e a mesma senha. Os nomes, registros e encontros iniciais são fictícios. Os prazos do seed são relativos à primeira inicialização. Todas as ações seguintes gravam dados reais no banco selecionado.

## Experimentar o ciclo acadêmico

1. Com o perfil **Professor**, abra **Atividades → Criar atividade**. Escolha uma disciplina, preencha as orientações e informe um prazo futuro. Para uma avaliação, selecione o formato e adicione as questões.
2. Com **Aluno**, abra a atividade, clique em **Iniciar tentativa**, responda e envie. Para trabalho em grupo, o responsável compartilha o código da tentativa. Cada colega matriculado entra no grupo por vontade própria antes da entrega.
3. Retorne ao perfil **Professor**, abra a atividade e use **Corrigir**. A nota e o feedback ficam disponíveis no histórico e em **Notas e frequência**. Provas exclusivamente objetivas recebem nota automática.
4. Com **Aluno**, abra **Disciplinas → Banco de Dados → Aulas**. Assista à microaula, altere a velocidade e salve uma anotação. Conclua as aulas da disciplina para liberar o certificado em **Notas e frequência**. O certificado baixado em HTML pode ser impresso ou salvo em PDF pelo navegador.
5. No perfil **Administrador**, use **Painel administrativo** para cadastrar pessoas, cursos, turmas e disciplinas, matricular estudantes, delegar a gestão de matrículas e exportar um relatório CSV de entregas.

## Recursos por área

| Área | O que pode ser feito |
|---|---|
| Campus | Dashboard por papel, busca rápida, atalhos, temas claro e escuro, navegação recolhível, prazos, progresso e comunicados. |
| Organização acadêmica | Instituições independentes, programas, turmas, disciplinas, docentes responsáveis, matrículas e permissões. O cadastro de outra instituição cria um administrador próprio. |
| Turmas e disciplinas | Abas Geral, Publicações, Aulas, Materiais, Atividades, Avaliações, Participantes e Notas. Canais temáticos por disciplina. |
| Aprendizagem | Módulos, vídeo HTML5, legendas WebVTT, velocidade, retomada por posição, conclusão, avanço no módulo, perguntas no canal e anotações privadas. Endereços de novos vídeos precisam apontar para mídia reproduzível via HTTPS. |
| Trabalhos e provas | Trabalhos individuais e em grupo, anexos privados, questões objetivas, V/F e discursivas, prazo e relógio de tentativa aplicados no servidor, tentativas configuráveis, histórico, correção e feedback. Uma prova mista segue para revisão docente. |
| Comunicação | Conversas individuais e em grupo, canais, anexos de imagem/documento/áudio, respostas, reações, menções pelo nome completo, presença online, digitação, leitura, busca, fixação, denúncias e moderação. |
| Ao vivo | Agendamento, espera, admissão e quadro branco compartilhado funcionam localmente. Câmera, microfone, tela, mão levantada, chat da chamada, lista de participantes e controles de moderador usam Jitsi privado. O ingresso na chamada registra presença. |
| Gravação | Recurso opcional de captura local de uma aba em navegador compatível. O docente solicita, os admitidos respondem e o servidor valida as autorizações. Novas admissões ficam suspensas durante a gravação. Uma conta sinalizada como menor impede o início. O arquivo é baixado pelo docente. |
| Biblioteca | Upload privado de até 8 MiB, links HTTPS, pastas, filtro e busca sem distinção de acentos. PDF, texto, imagens, áudio e vídeo têm visualização conforme suporte do navegador. Documentos de Office e apresentações podem ser baixados. |
| Calendário | Dia, semana e mês, navegação por data, filtro de disciplina, avaliações, entregas, encontros, eventos e lembretes pessoais. |
| Tutor | Contexto restrito à disciplina e ao PDF/TXT selecionado. Explicações, resumos, questões de treino, flashcards, plano, preparação docente e análise das próprias notas. Requer provedor configurado. |
| Evolução | XP, medalha da primeira conclusão, meta pessoal configurável, certificados e opção de ocultar gamificação. |
| Administração | Contas, edição, suspensão com revogação de sessões, matrícula ou remoção, instituições, alteração do docente, frequência, exportação, auditoria e moderação. |

## Tecnologias e organização

O projeto mantém **Node.js e módulos JavaScript ES** para permitir que uma escola execute a demonstração com um único comando, inclusive sem acesso a um registro de pacotes. O frontend usa componentes compartilhados, formulários declarativos e módulos por área. O backend mantém uma API HTTP documentada e transações. A escolha evita introduzir compilação de Next.js, React, NestJS, TypeScript, Prisma e Tailwind nesta distribuição. O contrato OpenAPI concentra os tipos públicos; a validação de entrada é aplicada em tempo de execução.

Em produção, a configuração inclui **PostgreSQL**, Docker, armazenamento S3 opcional, sessões persistentes e Jitsi autenticado. O chat usa **SSE e HTTP**. O PostgreSQL distribui sinais de atualização entre instâncias com LISTEN/NOTIFY. O cliente consulta os dados autorizados após cada sinal. No SQLite, os sinais ficam no processo local. Presença, digitação, mensagens e recibos têm representação no banco. Os serviços externos são integrados individualmente.

```text
public/                 Interface, estilos, ícones e mídia educacional
  ui/                   Campus, avaliações, calendário, chat, gravação e formulários
src/                    Banco, identidade, autorização e módulos de domínio
db/migrations/          Alterações SQL versionadas aplicadas ao iniciar
src/seed.js             Demonstração e criação do primeiro administrador
server.js               Entrada HTTP, sessões, rotas, mídia e eventos SSE
scripts/                Rotinas operacionais e inicialização dos testes de navegador
tests/                  Testes unitários, de integração e de ponta a ponta
docs/                   API, arquitetura, implantação, privacidade e validação
.github/workflows/      Testes, build e distribuição de imagem por acionamento manual
```

## Configuração e publicação

O arquivo `.env.example` descreve a configuração. Para PostgreSQL, SMTP ou S3 fora do Docker, execute `npm install` com acesso ao registro npm. O Docker instala os adaptadores durante o build. Para testar a composição:

```sh
cp .env.example .env
# Defina POSTGRES_PASSWORD em .env antes do próximo comando.
docker compose up --build -d
docker compose ps
```

No PowerShell, use `Copy-Item .env.example .env`. Para uma instalação com pessoas reais, inicie com banco vazio, `DEMO_MODE=false`, domínio HTTPS e credenciais iniciais próprias. O modo de produção recusa reutilizar o seed padrão de demonstração. Consulte [Implantação e integrações](docs/IMPLANTACAO.md).

## Testes

```sh
npm test
npm run qa
```

O primeiro comando inicia servidores temporários e testa as regras e a persistência. O segundo abre um servidor de testes em **http://127.0.0.1:3011/__qa**. Clique em **Executar fluxos no navegador** e aguarde o resultado. Ele usa um banco temporário separado do campus. Para automatizar a mesma suíte no Chromium, use `python -m pip install playwright`, `python -m playwright install chromium` e `python tests/e2e.py`.

- [Resultados executados e limites da entrega](docs/VALIDACAO.md)
- [Arquitetura e modelo de dados](docs/ARQUITETURA.md)
- [Contrato OpenAPI 3.1](docs/openapi.json)
- [Exemplo de chamada da API](docs/API.md)
- [Operação, privacidade e retenção](docs/PRIVACIDADE.md)
- [Guia rápido para Windows e acesso pelo celular](TUTORIAL-RODAR-WINDOWS.md)
