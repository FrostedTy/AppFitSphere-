# API de treinos e progressão de carga

Prefixo: `/api/v1`. Os corpos e respostas são JSON, exceto quando o status for `204 No Content`.

## Autorização

Todas as rotas deste documento exigem `Authorization: Bearer <accessToken>`. O usuário dono dos dados é derivado do subject validado pelo middleware JWT; não há `userId` nas URLs. Para cadastro/login e demais detalhes, veja [autenticacao.md](autenticacao.md).

## Fichas e sessões

GET e POST /templates listam e criam fichas. GET, PATCH e DELETE /templates/:id consultam, editam ou arquivam. O PATCH exige version atual e substitui a coleção exercises inteira quando fornecida. A posição em cada lista determina a ordem. POST /templates/:id/duplicate duplica e POST /templates/:id/sessions inicia uma sessão independente. Ambos aceitam nome opcional no campo name.

Exemplo de corpo para criação com um ID acessível da API:

```json
{"name":"Superior","split":"A","weekdays":[1,4],"exercises":[{"exerciseId":"<UUID>","sets":[{"repetitions":8,"weightKg":40,"restSeconds":90,"rir":2,"rpe":8}]}]}
```

Os dias vão de segunda (1) a domingo (7). A API também aceita sessões avulsas por POST /workouts. GET /workouts?status=in_progress permite retomada. Cabeçalho Idempotency-Key com UUID por operação de escrita permite detectar repetição com 409. Reutilize a chave ao repetir o mesmo pedido e recarregue o estado após conflito. Em PATCH de item use order a partir de 0, e em PATCH de série use setNumber a partir de 1. Inclusões explícitas devem indicar a próxima posição. Uma série concluída exige sessão iniciada e repetições positivas. O encerramento exige pelo menos uma série concluída e bloqueia alterações de sessão e filhos.

## Catálogo de exercícios

Sob `/api/v1`, use GET /exercises/filters para obter as opções de muscleGroup, secondary, equipment, category, difficulty, movement, pattern, kind e scope. Combine um valor por campo na listagem, com search (até 120 caracteres), favorites=true, limit (1 a 100, padrão 24) e offset (0 a 100000). A resposta contém items e page com total, offset e limit. A pesquisa inclui inglês e nomes alternativos. O filtro equipment procura um equipamento obrigatório e pattern aceita também o padrão secundário.

PUT e DELETE /exercises/:exerciseId/favorite ativam e desativam a estrela para a conta autenticada e retornam favorite. O detalhe inclui related para variações quando disponíveis. POST e PATCH aceitam name, muscleGroup, equipment (até 12 opções distintas) e instructions. A criação exige name. A interface pede também grupo e equipamento. O arquivamento remove a estrela do dono e preserva referências anteriores.

POST /workouts/:workoutId/exercises/batch recebe exerciseIds (1 a 30 UUIDs distintos na ordem desejada) e expectedCount (quantidade atual na sessão). Retorna o treino atualizado com 201. O lote falha por inteiro se um item estiver indisponível (404) ou se a contagem divergir (409). Releia o treino antes de reenviar.

GET /exercises/:exerciseId lê um item visível. A autenticação determina o dono do novo exercício. Oficiais são somente leitura. IDs privados de terceiros retornam 404.

| Método | Endpoint | Uso |
| --- | --- | --- |
| `GET` | `/exercises?search=agachamento&muscleGroup=quadríceps&limit=30&offset=0` | Lista e filtra exercícios |
| `POST` | `/exercises` | Cria exercício |
| `PATCH` | `/exercises/:exerciseId` | Atualiza campos do exercício |
| `DELETE` | `/exercises/:exerciseId` | Arquiva apenas exercício próprio, mantendo os snapshots |

Exemplo de criação:

```json
{
  "name": "Agachamento livre",
  "muscleGroup": "Quadríceps",
  "instructions": "Manter a coluna neutra durante a execução."
}
```

## Treinos

| Método | Endpoint | Uso |
| --- | --- | --- |
| `GET` | `/workouts?status=scheduled&from=2026-09-01T00:00:00Z&to=2026-09-30T23:59:59Z&limit=20&offset=0` | Lista treinos do usuário com exercícios e séries |
| `POST` | `/workouts` | Cria treino |
| `GET` | `/workouts/:workoutId` | Busca detalhe de um treino do usuário |
| `PATCH` | `/workouts/:workoutId` | Atualiza nome, divisão, agendamento ou notas |
| `DELETE` | `/workouts/:workoutId` | Exclui treino e seus itens/séries associados |
| `POST` | `/workouts/:workoutId/start` | Marca início do treino |
| `POST` | `/workouts/:workoutId/finish` | Finaliza um treino iniciado |

`status` aceita `scheduled`, `in_progress` ou `completed`. Para criar:

```json
{
  "name": "Treino A — Peito e tríceps",
  "split": "ABCDE",
  "scheduledAt": "2026-09-28T18:00:00-03:00",
  "notes": "Foco em progressão no supino."
}
```

O treino é associado automaticamente ao usuário autenticado. Agendamento e divisão são opcionais.

## Exercícios dentro de um treino

| Método | Endpoint | Uso |
| --- | --- | --- |
| `POST` | `/workouts/:workoutId/exercises` | Adiciona um exercício do catálogo ao treino |
| `PATCH` | `/workouts/:workoutId/exercises/:workoutExerciseId` | Altera posição ou notas |
| `DELETE` | `/workouts/:workoutId/exercises/:workoutExerciseId` | Remove exercício e séries desse treino |

Exemplo:

```json
{
  "exerciseId": "UUID-do-exercicio-do-catalogo",
  "order": 1,
  "notes": "Aumentar a carga se completar todas as repetições."
}
```

Se `order` não for informado, a API usa a quantidade de exercícios atual no treino. Cada posição é única dentro do treino.

## Séries e carga

| Método | Endpoint | Uso |
| --- | --- | --- |
| `POST` | `/workouts/:workoutId/exercises/:workoutExerciseId/sets` | Registra uma série |
| `PATCH` | `/workouts/:workoutId/exercises/:workoutExerciseId/sets/:setId` | Atualiza carga, repetições, descanso ou conclusão |
| `DELETE` | `/workouts/:workoutId/exercises/:workoutExerciseId/sets/:setId` | Exclui a série |

Exemplo de série planejada ou realizada:

```json
{
  "setNumber": 1,
  "repetitions": 8,
  "weightKg": 60,
  "restSeconds": 120,
  "completed": true
}
```

`weightKg`, `repetitions` e `restSeconds` aceitam `null` para registrar uma série sem dado medido. `completed` começa como `false` por padrão. O par `(workoutExerciseId, setNumber)` é único.

## Progressão de carga

`GET /progression/exercises/:exerciseId?limit=20`

Retorna sessões concluídas do usuário para aquele exercício. Cada sessão informa carga máxima, número de repetições, quantidade de séries e volume total (`Σ carga em kg × repetições`) das séries marcadas como concluídas. O resumo compara a carga máxima das duas sessões mais recentes e inclui diferença em kg e percentual, quando calculável.

Exemplo resumido:

```json
{
  "exercise": {
    "id": "UUID",
    "name": "Supino reto",
    "muscleGroup": "Peito"
  },
  "sessions": [
    {
      "workoutId": "UUID",
      "workoutName": "Treino A",
      "setCount": 3,
      "totalRepetitions": 24,
      "maxWeightKg": 60,
      "totalVolumeKg": 1440
    }
  ],
  "progression": {
    "comparedSessions": 1,
    "previousMaxWeightKg": null,
    "latestMaxWeightKg": 60,
    "deltaKg": null,
    "percentChange": null
  }
}
```

As sessões são retornadas em ordem cronológica crescente. A sessão mais recente é usada como `latestMaxWeightKg`.

## Validação e erros

- `401`: Bearer ausente/inválido/expirado; obtenha um token em `/api/v1/auth/login`.
- `400`: UUID, query ou payload inválido; campos desconhecidos também são rejeitados.
- `404`: usuário, treino, exercício ou série inexistente no escopo indicado.
- `409`: estado inválido do ciclo (por exemplo finalizar antes de iniciar), posição/número de série duplicado ou conflito de integridade.
- `429`: limite de tentativas das rotas de autenticação excedido.
- `204`: remoção bem-sucedida sem corpo.
- `500`: erro não previsto; detalhes internos não são enviados ao cliente.

Paginação aceita `limit` de 1 a 100 e `offset` até 100.000.


## Fichas semanais da Etapa 4

As rotas abaixo ficam sob /api/v1/plans e exigem JWT. Use Idempotency-Key nas escritas e repita a mesma chave em tentativas da mesma operação. Repetição já aplicada ou versão obsoleta retorna 409. Reabra a ficha em caso de conflito.

| Método e caminho relativo | Contrato |
|---|---|
| GET / | Lista fichas próprias com treinos resumidos, limit e offset. Inclui arquivadas |
| POST / | Cria a ficha pelo contrato planDraft, inclusive sem treinos |
| GET /:id | Dados completos, versões, treinos ordenados, exercícios e séries |
| PUT /:id | Envia o planejamento completo com version. Conservar id dos treinos existentes. Omitir um treino o arquiva |
| POST /:id/duplicate | Recebe version e cria cópia independente inativa |
| POST /:id/state | Recebe version e action entre activate, deactivate, archive, restore e delete. Excluir exige arquivamento e ausência de sessões |
| POST /:id/sessions | Recebe version e workoutId. Inicia sessão com prescription congelada e nenhuma série realizada |
| GET /preferences | Preferências próprias com version, experience, equipment e entries |
| PUT /preferences/save | Envia o conjunto completo com versão. Cada entrada aceita exerciseId, kind (reject, avoid ou restrict) e reason opcional (dislike, variation, equipment ou other). Remover a entrada para desfazer. Omitir name na escrita |
| POST /alternatives | Recebe exerciseId, reason (dislike, missing, busy, variation, discomfort ou other) e blocked com equipamentos temporariamente indisponíveis. Retorna alternativas com tier, reasons e differences sem gravação |

Exemplo de criação sem exercícios com o mesmo treino em dois dias e quarta livre.

~~~json
{"name":"Rotina","available":[1,3,5],"workouts":[{"name":"A","weekdays":[1,5],"exercises":[]}]}
~~~

Um dia fora de available indica descanso. Cada dia admite um treino. A ordem dos arrays determina a ordem persistida. A ficha aceita description, goal, split e notes. Cada exercício exige exerciseId e sets. Treino, exercício e série aceitam notes. A série admite kind entre warmup, work, drop ou other e campos opcionais repetitions, maxReps, weightKg, addedKg, assistanceKg, bodyweight, seconds, meters, restSeconds, rir e rpe. Cargas são mutuamente exclusivas. A API valida a modalidade conforme o catálogo. Limites operacionais de 14 treinos, 100 exercícios por treino, 100 séries por exercício, 350 exercícios e 1500 séries por ficha, respeitado o limite HTTP de 1 MB.

O catálogo mantém as estrelas em /exercises/:exerciseId/favorite. Equipamento null não restringe sugestões, lista vazia permite só movimentos sem equipamento externo. Bloqueios têm precedência sobre favoritos. As rotas /templates continuam disponíveis para os modelos avulsos anteriores. Os integrantes de uma ficha semanal são alterados exclusivamente via ficha.


## Execução sincronizável

PUT /api/v1/execution recebe owner, base e run. Exige JWT e Idempotency-Key UUID. O titular é confrontado com o JWT. Base zero cria uma sessão com ID local estável. As atualizações exigem a revisão corrente. O servidor retorna id e revision, inclusive na repetição idêntica de operação confirmada. Reutilização com conteúdo diferente e revisão obsoleta produzem 409. GET /workouts/:id e a listagem de sessões retornam execution e revision.

Run inclui tempos em milissegundos, origem opcional, prescrição inicial, exercícios ordenados, notas, descanso e séries identificadas. Cada substituição referencia o item anterior pulado. Conservar o registro original. Sessões abertas usam o documento versionado. Ao finalizar, a mesma transação materializa exercícios e séries para progressão. A API antiga de mutações recusa essas sessões. Veja o schema em backend/src/controllers/execution.js. Os testes usam PostgreSQL temporário e a suíte passou com 40 casos no bloco A.
