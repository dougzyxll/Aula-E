# Implantação

## Instalação real com PostgreSQL

1. Prepare um host com Docker e Compose, um domínio com TLS e um volume de PostgreSQL. Separe bancos e segredos de demonstração, homologação e produção.
2. Copie `.env.example` para `.env`. Defina `DEMO_MODE=false`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `POSTGRES_PASSWORD`, `CAMPUS_NAME`, `APP_URL=https://seu-dominio` e `COOKIE_SECURE=true`. O instalador cria um administrador na primeira inicialização de um banco vazio.
3. Para dois fatores, gere uma chave com `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"` e coloque-a em `MFA_ENCRYPTION_KEY`. Proteja e faça backup dessa chave separadamente do banco. Preservá-la é necessário para ler os segredos TOTP existentes.
4. Execute `docker compose up -d --build` e `docker compose logs app`. O banco fica na rede interna da composição e o app escuta em 127.0.0.1:3000 no host. O serviço Compose usa as variáveis PG* para aceitar caracteres especiais na senha. Deixe DATABASE_URL vazio nesse modo.
5. Encaminhe o domínio para o app com seu proxy HTTPS. Preserve o cabeçalho Host original, permita requisições de pelo menos 12 MB e desative buffering no fluxo de eventos. Um exemplo de Caddyfile para Caddy no mesmo host está abaixo. Substitua o domínio antes de usar.
6. Entre com o administrador inicial. Cadastre professor e aluno, crie curso, turma e disciplina, faça a matrícula e teste um ciclo de entrega e correção no domínio final. Na publicação em múltiplas instâncias, consulte os limites de escala em ARQUITETURA.md.

```caddyfile
campus.seu-dominio.com.br {
    reverse_proxy 127.0.0.1:3000 {
        flush_interval -1
    }
}
```

Para uma instalação Node sem Compose, use Node 24.10+, `npm install`, `NODE_ENV=production`, `DATABASE_URL` e `npm start`. Ajuste o serviço do sistema para reiniciar o processo. O SQLite atende o teste local em instância única. Em PostgreSQL, configure TLS conforme a política do seu provedor.

### Serviços opcionais

| Serviço | Configuração e verificação |
|---|---|
| Vídeo | Informe o domínio sem protocolo em JITSI_HOST, o emissor em JITSI_APP_ID e a chave HMAC em JITSI_SECRET. Use uma instalação Jitsi com autenticação por token e acesso anônimo desativado, que valide sala, emissor, domínio e audiência jitsi. Configure o plugin de afiliação para honrar context.user.affiliation e os papéis assinados. Desative a promoção automática do primeiro visitante a proprietário. Em duas contas e dois dispositivos, teste espera, ingresso, tela, mão, chat e moderação de microfone. A aplicação não provisiona o serviço de mídia/TURN. |
| Gravação | Defina ALLOW_RECORDING=true somente com processo institucional de autorização e retenção. O docente conectado abre o pedido na sala. Depois do aceite dos admitidos, escolhe **Gravar esta aba** e seleciona a aba da aula com áudio. A capacidade de capturar áudio depende do navegador e sistema. A gravação local exige MediaRecorder, getDisplayMedia e HTTPS. Sem consentimento, o início falha. |
| Assistente | Configure OPENAI_API_KEY e OPENAI_MODEL no servidor. O tutor chama a Responses API após autorização de envio na tela. A imagem Docker inclui Poppler para PDFs com camada textual. Fora do Docker, instale pdftotext para essa modalidade. PDFs digitalizados exigem versão com texto ou TXT. Use um material didático previamente aprovado e confira a resposta real. |
| SMTP | Configure SMTP_URL, MAIL_FROM e APP_URL. Para TLS implícito, use smtps; em SMTP autenticado, configure STARTTLS conforme a política do fornecedor. Configure um remetente autorizado no domínio. Verifique entrega em uma caixa da instituição, expiração e uso único do link. O token viaja no fragmento do link de recuperação, com validade de 15 minutos. |
| Objetos | S3_BUCKET habilita o adaptador privado. AWS_REGION e o provedor de credenciais da AWS definem região e identidade. Para serviços compatíveis, configure S3_ENDPOINT e S3_PATH_STYLE conforme necessário. O processo precisa de GetObject, PutObject e DeleteObject no prefixo da aplicação. Mantenha o bucket privado. O navegador recebe o arquivo da rota autorizada do campus. |
| Sem integrações | O módulo acadêmico, os testes, uploads no banco, chat, quadro branco, calendário, evolução e certificados funcionam com Node e SQLite. Teleconferência e geração por IA indicam indisponibilidade quando a configuração está ausente. |

**E-mail e vídeo dependem da configuração do ambiente externo.** O Jitsi controla transporte WebRTC, TURN e privilégios dentro da sala. O login e a admissão do campus precisam ser validados em conjunto com esse serviço. A confirmação de presença recebida do navegador serve como indicação de ingresso. Para frequência oficial com garantia de permanência, use a chamada do professor ou integre eventos assinados do servidor de mídia.

### Atualização, backup e implantação de imagem

- Faça backup e teste a restauração antes de atualizar. No PostgreSQL, use pg_dump/pg_restore. No SQLite, use a API de backup ou a ferramenta sqlite3 com .backup. Copiar apenas o arquivo principal de um banco com WAL ativo pode perder dados.
- Copie também objetos privados e chaves de MFA. Defina retenção e acesso restrito para as cópias. Em caso de falha de armazenamento após um upload, reconcilie chaves sem referência com a tabela files antes de excluí-las.
- As migrações versionadas são aplicadas ao iniciar. A edição anterior usava store.json ou uma tabela aulae_state. Este ZIP foi validado para banco novo. Os arquivos e tabelas legados permanecem intactos. Caso exista histórico real na instalação anterior, preserve-o e faça uma migração de dados mapeada antes da troca de serviço.
- O workflow CI executa testes com SQLite e PostgreSQL, suíte de navegador e build da imagem. O workflow de distribuição é manual. Ele publica no GHCR com a identificação do commit, quando acionado por um mantenedor no repositório. O destino de produção e a promoção de versões ficam com a instituição.
- Para inspecionar a aplicação local, use /health. Para produção, acompanhe latência e erros da API, disponibilidade do banco, capacidade do volume/bucket, SMTP e conectividade dos participantes com a infraestrutura WebRTC.

### Documentação de referência

- [Jitsi Meet IFrame API](https://jitsi.github.io/handbook/docs/dev-guide/dev-guide-iframe/)
- [OpenAI Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)
- [Docker Official Image para Node](https://hub.docker.com/_/node)
