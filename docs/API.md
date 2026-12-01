# API HTTP

Importe `docs/openapi.json` no Insomnia, Postman ou visualizador OpenAPI. O arquivo descreve os métodos, corpos, cabeçalhos e respostas das 62 rotas. O contrato é de mesma origem. Datas e prazos trafegam em ISO 8601 UTC. O cliente converte para o fuso do navegador.

### Exemplo local com Node.js

Na instalação demonstrativa, execute o bloco em um arquivo .mjs com Node 24. A senha abaixo pertence ao seed local.

```js
const base = 'http://127.0.0.1:3000/api';
const login = await fetch(base + '/login', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({email: 'aluno@aulae.dev', password: 'Aulae2026!'})
});
const {csrf} = await login.json();
const cookie = login.headers.getSetCookie()[0].split(';')[0];
const campus = await fetch(base + '/state', {headers: {cookie}});
console.log((await campus.json()).subjects.map(s => s.title));
const result = await fetch(base + '/progress', {
  method: 'POST',
  headers: {'Content-Type': 'application/json', cookie, 'X-CSRF-Token': csrf},
  body: JSON.stringify({lesson: 'lesson-bd', note: 'Revisar chaves estrangeiras.'})
});
console.log(result.status);
```

- `GET /api/bootstrap` informa sessão, CSRF e disponibilidade da demonstração.
- `GET /api/state` reúne as projeções visíveis do usuário. O gabarito e os hashes de credenciais permanecem no servidor.
- `POST /api/begin` abre a tentativa ou devolve a que já está ativa. `POST /api/submit` recebe o identificador da tentativa, verifica o tempo e grava as respostas atomicamente. Em /grade, a escala é de 0 a 100.
- `POST /api/file` recebe os bytes em Base64, sem o prefixo data URL. O tipo distingue material didático, anexo de chat e entrega. `GET /api/files/{id}?view=1` realiza a conferência do usuário antes da leitura.
- `GET /api/events` mantém a conexão SSE. O evento `update` contém o alvo de atualização. As mensagens são lidas por `POST /api/thread`. Uma busca retorna até 200 correspondências mais recentes.
- `POST /api/join-live` entrega um JWT específico da sala com validade de dez minutos. `GET /health` verifica se o processo está respondendo.
- Respostas de erro usam `{"error":"mensagem"}`. Os códigos 401, 403, 409, 422, 429 e 503 representam respectivamente sessão, autorização, conflito de estado, validação, limite de frequência e dependência indisponível.
