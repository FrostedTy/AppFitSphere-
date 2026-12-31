# Nutrição: persistência e histórico diário

Todos os endpoints exigem `Authorization: Bearer <accessToken>`; o usuário é obtido exclusivamente de `req.auth.userId`.

## Estimar uma refeição (app atual)

`POST /api/v1/nutrition/estimate` recebe `{ "description": "200 g de frango" }` ou `multipart/form-data` com `image` (JPEG, PNG ou WebP, até 10 MB) e `description` opcional. **Não grava** o conteúdo nem a resposta.

```json
{
  "items": [
    { "name": "Arroz branco cozido", "grams": 150, "calories": 128, "proteinGrams": 2.5, "carbohydratesGrams": 28.1, "fatGrams": 0.2 }
  ],
  "left": 9,
  "simulated": false
}
```

- Os valores são por 100 g. `null` quer dizer que a IA não soube, ou que o valor era impossível. Em `grams`, a pessoa informa a quantidade.
- Lista vazia: nenhum alimento reconhecido. `left`: estimativas que restam hoje.
- Sempre exige a autorização `meal_ai` (403 `CONSENT_REQUIRED`).
- Limites: 8 por minuto por pessoa, somando as duas rotas (429 `RATE_LIMIT`); por dia, `NUTRITION_AI_DAILY_PER_USER` (10) e `NUTRITION_AI_DAILY_TOTAL` (90), no horário de Brasília (429 `AI_LIMIT`). A contagem fica no banco e inclui tentativas que falharam.
- Sem IA no servidor: 503. Falha ou resposta inválida: 502. A API não tenta de novo sozinha, porque cada envio pode ser cobrado.

A refeição revisada entra pelo diário, com `source` `TEXT` ou `IMAGE`.

## Analisar e salvar uma refeição (versões instaladas)

`POST /api/v1/nutrition/analyze`

- Texto: `application/json` com `{ "description": "200 g de frango e 150 g de arroz" }`.
- Foto: `multipart/form-data`, campo `image` e campo `description` opcional.
- A imagem é mantida em memória para a chamada Gemini e nunca é gravada na coluna `image_uri`.
- Usa a mesma estimativa e os mesmos limites da rota acima e soma os itens. Se faltar algum valor, responde 502, porque este formato não aceita ausência.
- Só após a validação, o backend cria uma linha em `meals` com `user_id`, origem (`TEXT` ou `IMAGE`), descrição, macros e timestamps.

Resposta `201 Created` — objeto da refeição persistida:

```json
{
  "id": "uuid",
  "source": "TEXT",
  "description": "200 g de frango e 150 g de arroz",
  "calories": 560,
  "proteinGrams": 54.2,
  "carbohydratesGrams": 48,
  "fatGrams": 13.1,
  "consumedAt": "2026-09-27T15:30:00.000Z",
  "createdAt": "2026-09-27T15:30:00.000Z"
}
```

Erros da Gemini ou validação acontecem antes da escrita; falha no banco retorna erro e não afirma que a refeição foi salva.

## Diário (app atual)

`GET /api/v1/nutrition/diary?from=<instante>&to=<instante>` devolve as refeições do período, de até 100 dias, a água do mesmo período, todas as favoritas e as metas da conta. O app calcula onde o dia começa no fuso do aparelho.

```json
{
  "meals": [
    {
      "id": "uuid", "source": "MANUAL", "name": "Pão com ovo", "kind": "breakfast", "portion": "1 unidade",
      "consumedAt": "2026-05-19T12:00:00.000Z", "edited": false,
      "calories": 250.55, "proteinGrams": null, "carbohydratesGrams": null, "fatGrams": 0
    }
  ],
  "favorites": [],
  "water": [{ "id": "uuid", "ml": 200, "consumedAt": "2026-05-19T13:00:00.000Z" }],
  "goals": { "calories": 2000, "proteinGrams": 120.5, "carbohydratesGrams": null, "fatGrams": null, "water": 1800 },
  "analysis": false,
  "barcode": false
}
```

- `null` quer dizer não informado. É diferente de zero. Em `goals`, quer dizer sem meta: o servidor não calcula nem sugere valores.
- `source`: `MANUAL`, `TACO` (tabela que vai no app), `OPEN_FOOD_FACTS` (embalagem), `MIXED` (as duas), `TEXT` ou `IMAGE`. Os dois últimos são estimativas por IA e só o servidor os cria. O app aceita origens novas sem quebrar.
- `kind`: `breakfast`, `lunch`, `dinner`, `snack` ou `null`.
- `analysis` informa se este servidor tem IA, e `barcode`, se ele consulta produtos.

`PUT /api/v1/nutrition/diary` aplica uma mudança e exige `Idempotency-Key`. Campos comuns: `action`, `id` e `owner`.

| `action` | Outros campos |
| --- | --- |
| `add` | `consumedAt`, os dados da refeição e, opcional, `source` (`MANUAL`, o padrão, `TACO`, `OPEN_FOOD_FACTS`, `MIXED`, `TEXT` ou `IMAGE`). `at`, também opcional, diz que a pessoa ajustou a estimativa antes de salvar |
| `edit` | O mesmo, com `at` obrigatório, a hora em que a pessoa corrigiu. Sem `source`, a origem não muda |
| `remove` | Nenhum |
| `favorite` | Os dados da refeição, sem `consumedAt` |
| `unfavorite` | Nenhum |
| `drink` | `consumedAt` e `ml`, inteiro de 1 a 10000 |
| `undrink` | Nenhum |
| `goals` | `at` e as cinco metas. Cada uma é `null` ou maior que zero. Vale a mudança mais recente |

A resposta é `{ "id", "action" }`. Repetir a mesma chave devolve a mesma resposta, sem gravar de novo. Campo desconhecido é recusado com 400. Corrigir ou excluir algo que não existe mais, ou que é de outra conta, não altera nada.

## Produto por código de barras

`GET /api/v1/nutrition/barcode/:code` aceita EAN-8, UPC-A, EAN-13 e GTIN-14 com dígito verificador válido. Outro formato recebe 400. Limite de 10 consultas por minuto por pessoa.

```json
{
  "status": "found",
  "product": {
    "code": "7891000100103", "name": "Leite condensado, Marca", "unit": "g", "serving": 20,
    "calories": 325, "proteinGrams": 7, "carbohydratesGrams": 55, "fatGrams": 8
  }
}
```

- Valores por 100 g ou 100 ml, conforme `unit`. `null` quer dizer não informado. `serving` é a porção da embalagem.
- Sem produto, a resposta traz só `status`: `not_found`, `store` (código interno de loja), `busy` (limite do serviço) ou `unavailable` (falha ou recurso desligado).
- A fonte é o [Open Food Facts](https://world.openfoodfacts.org), sob a licença ODbL. A API envia só o número do código e o contato do app, nunca dados da pessoa.
- Exige `FOOD_DATA_CONTACT`, um e-mail público. Vazio, nenhuma consulta sai do servidor.

## Histórico de um dia (versões instaladas)

`GET /api/v1/nutrition/history?date=YYYY-MM-DD&timeZone=America/Sao_Paulo`

Os dois parâmetros são opcionais. Sem `date`, usa o dia atual no fuso informado. Sem `timeZone`, usa UTC. `timeZone` deve ser um identificador IANA válido. O backend converte os limites da meia-noite local para UTC (início inclusivo/fim exclusivo), então dias com mudança de horário são delimitados corretamente.

```json
{
  "date": "2026-09-27",
  "timeZone": "America/Sao_Paulo",
  "summary": {
    "mealCount": 1,
    "calories": 560,
    "proteinGrams": 54.2,
    "carbohydratesGrams": 48,
    "fatGrams": 13.1
  },
  "meals": []
}
```

O resultado contém somente refeições do usuário autenticado e do dia solicitado, em ordem decrescente de consumo. Macros Decimal são serializados como números JSON. Uma refeição manual, da tabela ou da embalagem aparece como `TEXT`. Se faltar algum valor, a descrição começa com `(Não informado: …)`, porque este formato antigo exige um número.

## Frontend

O diário grava primeiro no aparelho e envia por uma fila separada por conta ([`meals.ts`](../frontend/src/utils/meals.ts)). Funciona sem internet, avisa o que aguarda envio e nunca trata um dia não carregado como vazio. A estimativa por IA exige conexão; salvar o rascunho revisado, não. O app não inventa metas nem dados de refeições.

O modelo `Meal` já consta no `schema.prisma`. A migração inicial versionada `20260927123000_init` cria `meals` e as demais tabelas do starter. Em banco novo, aplique-a conforme o README raiz (`npx prisma migrate dev`). Em banco existente com tabelas já criadas fora das migrations, não reaplique a migração inicial sem antes fazer baseline/verificar o estado, para evitar tentativa de recriar tabelas.
