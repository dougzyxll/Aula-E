# Validação da entrega

## Testes executados

A suíte local de 17 testes unitários e de integração passou com Node.js 24 e SQLite. Cada execução cria bancos temporários, inicia a API HTTP e autentica os perfis de demonstração. O teste de persistência encerra e inicia novamente o servidor antes de conferir a anotação e o acesso.

| Área | Evidência verificada |
|---|---|
| Identidade | Hash com sal por credencial, vetor de referência TOTP, ativação de dois fatores, código de recuperação de uso único, suspensão e revogação de sessões. |
| Recuperação | Um token preparado na base de teste troca a senha uma vez e invalida a sessão anterior. O teste cobre o consumo do token. A entrega do e-mail é externa. |
| Isolamento | Uma conta em outra instituição não recebe disciplinas, arquivos ou chat do primeiro campus. Um professor só tem acesso ao material e à publicação nas disciplinas sob sua responsabilidade. A remoção da matrícula corta o acesso do aluno ao vídeo e ao canal. |
| Aprendizagem | Progresso e anotação persistem. A conclusão libera um certificado que outra conta não consegue baixar. |
| Avaliações | Gabarito privado, correção objetiva, bloqueio de respostas incompletas, controle de prazo/tentativas e consistência de uma entrega repetida simultaneamente. |
| Trabalhos | Entrada voluntária em grupo, entrega com arquivo privado e nota/feedback visíveis aos membros. |
| Comunicação | Sinal SSE chegando a outra sessão, consulta autorizada da mensagem, conversa privada, reação, leitura, denúncia e moderação. |
| Aula ao vivo | Espera, admissão, quadro branco, chamada, JWT de sala e bloqueio de gravação sem aceite. Os testes destas regras independem de uma transmissão de vídeo. |

A suíte de ponta a ponta também passou em um navegador Chrome real, usando a interface do campus. O professor publicou uma atividade. O estudante navegou pelo menu a 390 px, fez a entrega, abriu o vídeo, salvou anotação, concluiu a aula e obteve o certificado. Outra conta visualizou a mensagem do estudante. O professor corrigiu a entrega e o aluno reencontrou a nota, o feedback e a anotação após novo login. O teste alterou o tema e percorreu o painel administrativo, o calendário, a biblioteca e as oito abas da disciplina. A tela inicial de desktop foi inspecionada visualmente.

## Integrações implementadas e ainda dependentes de homologação

| Integração | Limite da verificação desta entrega |
|---|---|
| Jitsi / WebRTC | A emissão dos tokens e os controles do campus foram testados. Falta validar os dispositivos, a rede TURN, a atribuição de moderador, o compartilhamento, o áudio e a gravação de uma chamada real com a infraestrutura da instituição. |
| OpenAI | A montagem da requisição, a seleção de aulas e PDF/TXT e o estado de indisponibilidade estão implementados. A qualidade da resposta e o uso de créditos precisam ser medidos em uma conta configurada. |
| SMTP | O fluxo usa Nodemailer. Falta verificar remetente, TLS, entrega e recebimento em uma caixa real. |
| S3 | O adaptador privado está incluído. O armazenamento em banco foi exercitado. Falta verificar permissões, upload, download e exclusão no bucket escolhido. |
| PostgreSQL / Docker | Migrações, adaptador PostgreSQL, Compose, Dockerfile e CI foram preparados. A execução local validada foi em SQLite. O ambiente desta entrega não disponibilizou um servidor PostgreSQL nem um daemon Docker para homologar essa composição. |
| Distribuição | Há um workflow manual de imagem por commit para GHCR. Nenhuma conta de hospedagem, credencial de produção ou ambiente externo foi provisionado. |

## Trabalho restante para uso comercial

Homologar os serviços acima e testar a capacidade com a quantidade real de estudantes, aulas simultâneas e arquivos. Implantar antivírus/quarentena para uploads de terceiros, observabilidade operacional e restauração de backups. Definir as políticas institucionais de registro, retenção e proteção de menores, revisar acessibilidade com leitores de tela e validar o tratamento de dados com o responsável pela instituição. Existe visualização local de PDF, texto e mídia. A conversão de apresentações/Office para visualização nativa e OCR de PDFs digitalizados ficam para evolução.

O campus entrega certificados em HTML imprimível. A gravação implementada é local à aba do professor; gravação em nuvem com Jibri e transcrição automática não estão incluídas. A interface e as integrações não passaram por auditoria independente ou certificação de segurança.
