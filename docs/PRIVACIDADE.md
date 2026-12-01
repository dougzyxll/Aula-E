# Privacidade, segurança e operação

### Controles implementados

- Cada usuário pertence a uma instituição. Autorizações no servidor combinam instituição, papel, professor responsável, vínculo da matrícula e participantes da conversa. Notas e anotações têm regras específicas por titular. Testes cobrem contas de outra instituição, docentes de outras disciplinas e revogação de matrícula.
- As senhas usam scrypt e sal aleatório. Sessões com cookie HttpOnly e SameSite=Strict expiram após oito horas também no servidor. O modo de produção adiciona Secure. As mutações autenticadas exigem cabeçalho CSRF e o servidor confere a origem quando fornecida.
- As consultas usam parâmetros. O frontend escapa o conteúdo textual antes de renderizar. Uma política CSP restringe scripts e frames. O acesso ao diretório de dados não é servido pelo HTTP.
- As contas podem ativar TOTP com senha atual, confirmação do primeiro código e código de recuperação de uso único guardado por hash. O segredo TOTP é cifrado com AES-256-GCM. Em desenvolvimento, o primeiro uso gera data/mfa.local.key com permissão privada; em produção, a chave deve vir de MFA_ENCRYPTION_KEY.
- Recuperação por SMTP usa token aleatório, hash no banco, validade de 15 minutos e revogação das sessões depois da troca. Os limites de requisição protegem login e consultas ao tutor. Configure também limites de borda em implantação com réplicas.
- A instituição pode marcar uma conta como de menor de idade. O envio ao tutor externo fica desabilitado por padrão para essas contas. A gravação integrada impede iniciar com conta admitida de menor. A definição desse status cabe a um administrador.
- O tutor envia apenas a pergunta e o contexto acadêmico selecionado. A rotina remove padrões de e-mail e CPF, mas texto livre ainda pode conter nomes ou dados pessoais. Os blocos de material são tratados como conteúdo não confiável. O modelo recebe orientação pedagógica e o sistema bloqueia o tutor da disciplina durante uma prova individual em andamento. A revisão docente continua necessária.
- Denúncias de conversa direta são visíveis à administração da instituição. A moderação recebe o conteúdo reportado. Professores moderam canais de suas disciplinas. As notas e conquistas individuais não são exibidas em ranking público.

### Retenção e direitos dos titulares

O controlador institucional define finalidade, base legal, prazos das categorias de dados, acesso a gravações, canal para titulares e procedimento para incidentes. Considere o melhor interesse de crianças e adolescentes e a legislação aplicável à instituição. A validação jurídica e operacional da implantação fica pendente até que esses processos e os contratos dos operadores sejam definidos.

O comando abaixo remove sessões e tokens expirados, notificações já lidas anteriores ao prazo e anexos órfãos antigos. O valor demonstrativo é 180 dias e pode ser ajustado em NOTICE_RETENTION_DAYS. Agende-o no serviço da implantação conforme a política escolhida.

```sh
npm run privacy -- prune
```

Após confirmar a solicitação de um estudante, avaliar obrigações de guarda e verificar os backups, o operador autorizado pode executar:

```sh
npm run privacy -- anonymize estudante@instituicao.example --confirm
```

A ação suspende a conta, revoga sessões, remove matrículas, apaga notas pessoais de aula e conteúdo textual autoral tratado pelo comando, elimina ou esvazia anexos e substitui os identificadores diretos. O histórico acadêmico mínimo, como nota e data, permanece ligado a um identificador interno. Conteúdo de terceiros, dados em cópias de segurança e versões de objetos exigem tratamento segundo a política da instituição. A função atende à desidentificação operacional; reidentificação indireta e exclusão integral devem ser avaliadas em cada solicitação. Os dados de testes são fictícios. Nenhuma rotina de exclusão é executada automaticamente ao instalar.

### Pendências para produção

Definir monitoramento, rotação de segredos, recuperação de desastre, revisão de acessibilidade com tecnologia assistiva e processo de resposta a incidentes. Incluir varredura antimalware/quarentena nos uploads para uma implantação aberta. O controle atual verifica tipo declarado, limite, destino e permissão e trata documentos como downloads privados. A conformidade institucional com a LGPD demanda análise do tratamento real e vai além dos controles do código.

- [Lei Geral de Proteção de Dados Pessoais](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [OWASP – prevenção de CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
