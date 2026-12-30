# Etapa 7 • Perfil individual, primeiro recorte

Situação em 30/12/2026: implementado e testado localmente. Não publicado, não incluído em APK e não testado em aparelho. A etapa continua aberta.

## Entregue

- Perfil de treino, aberto pela aba Perfil: objetivo principal, experiência, dias disponíveis, tempo por treino, local e equipamentos. Todas as respostas são opcionais, editáveis e podem ser limpas.
- Funciona sem internet depois do login. As respostas ficam no SQLite da conta, são enviadas quando houver conexão e mostram "envio pendente" até lá. Alterações não salvas são recuperadas ao reabrir a tela.
- Se o perfil mudou em outro lugar enquanto havia mudanças não enviadas, o app mostra as duas versões e pede uma escolha.
- O aviso ao sair da conta inclui perfil não enviado.

## Limites

- Nenhum dado de saúde é pedido. Limitações físicas dependem de consentimento, exclusão, revisão especializada e autorização própria.
- Experiência e equipamentos já filtram as sugestões de troca. Objetivo, dias, tempo e local ainda não alteram fichas nem sugestões.
- "Limpar todas as respostas" apaga os valores. Não é a exclusão de conta.

## Contrato

- `GET /api/v1/plans/profile` devolve `version`, `goal`, `days`, `minutes`, `places`, `experience` e `equipment`.
- `PUT /api/v1/plans/profile/save` exige `Idempotency-Key`, `owner` igual à conta autenticada e a versão atual. Versão antiga recebe 409; campos desconhecidos recebem 400.
- Os dados ficam em `users.training_options`, a mesma fonte de Preferências de treinamento. Por isso existe uma só lista de equipamentos e uma só versão. Não há migração de banco.
- `GET /api/v1/plans/preferences` não expõe o perfil, porque a Beta 3 devolve essa resposta a uma rota que rejeita campos extras. Salvar pela Beta 3 preserva o perfil.

## Evidência

- Frontend 63 testes, backend 51 testes em PostgreSQL isolado, TypeScript e exportações Android e web sem erro.
- Na versão web, com banco temporário: preenchimento sem servidor, recuperação de rascunho após recarregar, envio posterior, conflito com a escolha "Manter o deste aparelho" e descarte de alterações. A escolha "Usar o da conta" foi coberta por teste automatizado.

## Para publicar

A API precisa ser publicada na Beta antes de um APK com esta tela. Sem ela, as respostas ficam salvas no aparelho com envio pendente. Se a API voltar a uma versão anterior, salvar Preferências de treinamento apaga os campos do perfil na conta. Push, publicação e build dependem de autorização.
