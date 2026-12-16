# Progresso corporal

Todas as rotas exigem `Authorization: Bearer <accessToken>`. O backend usa o subject autenticado como owner; não recebe `userId` do app.

## Histórico de peso

`GET /api/v1/progress/body-weight?limit=30`

- `limit` opcional: 1 a 90, padrão 30.
- Responde com até N registros do usuário, em ordem cronológica crescente para desenhar a tendência.

```json
{
  "entries": [
    {
      "id": "uuid",
      "weightKg": 78.4,
      "measuredAt": "2026-09-27T15:00:00.000Z",
      "notes": null,
      "createdAt": "2026-09-27T15:00:01.000Z"
    }
  ],
  "limit": 30
}
```

## Registrar pesagem

`POST /api/v1/progress/body-weight`

```json
{ "weightKg": 78.4, "measuredAt": "2026-09-27T15:00:00.000Z", "notes": "Ao acordar" }
```

`weightKg` é obrigatório e aceita 20–500 kg. `measuredAt` e `notes` são opcionais; se a data for omitida, o servidor usa o horário corrente. Responde `201` com `{ "entry": { ... } }`.

A migration `20260927125500_body_weight_entries` adiciona `body_weight_entries`, com chave estrangeira para usuários e índice composto por usuário/data. Para banco vazio, use `npx prisma migrate dev`; em banco já existente/fechado por baseline, faça o procedimento de baseline antes de aplicar esta migration.

## Etapa 6 • histórico e medidas

GET /api/v1/progress/history e GET /api/v1/progress/body usam ordem decrescente por data e UUID. Enviar limit entre 1 e 25 (padrão 15). Repassar before e id de next na página seguinte até next nulo. O histórico traz sessões fechadas e marca registros legados sem inferir a modalidade atual. A API antiga de pesagens continua retornando somente entradas com peso.

PUT /api/v1/progress/body exige Idempotency-Key, id UUID, owner igual ao titular autenticado e action add ou remove. Para add, incluir measuredAt ISO UTC, weightKg (20–500 ou null), measurements (objeto em cm, 1–400, até duas casas) e notes (até 500 ou null). Pelo menos uma medida. Para remove, enviar apenas action, id e owner. O recibo não contém medidas. Exclusão individual com confirmação no cliente. Fotos não fazem parte deste contrato.

Bloco A validado em PostgreSQL descartável com 44 testes, incluindo cursores, isolamento, reenvio e exclusão.
