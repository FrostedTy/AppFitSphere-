# Etapa 7 • Perfil individual, primeiro recorte

Situação em 30/12/2026: publicado na API da Beta e incluído no APK versionCode 4. Ainda não testado em aparelho. Produção sem alteração. A etapa continua aberta.

## Entregue

- Perfil de treino, aberto pela aba Perfil: objetivo principal, experiência, dias disponíveis, tempo por treino, local e equipamentos. Todas as respostas são opcionais, editáveis e podem ser limpas.
- Funciona sem internet depois do login. As respostas ficam no SQLite da conta, são enviadas quando houver conexão e mostram "envio pendente" até lá. Alterações não salvas são recuperadas ao reabrir a tela.
- Se o perfil mudou em outro lugar enquanto havia mudanças não enviadas, o app mostra as duas versões e pede uma escolha.
- O aviso ao sair da conta inclui perfil não enviado.

## Limites

- Nenhum dado de saúde é pedido. Limitações físicas dependem de consentimento, exclusão, revisão especializada e autorização própria.
- Experiência e equipamentos já filtram as sugestões de troca. Na Beta 4, objetivo, dias, tempo e local ainda não são usados nas fichas. O objetivo e o local não escolhem exercícios, séries nem cargas.
- "Limpar todas as respostas" apaga os valores. Não é a exclusão de conta, descrita no [plano de privacidade](FIT_SPHERE_PRIVACY_PLAN.md).

## Contrato

- `GET /api/v1/plans/profile` devolve `version`, `goal`, `days`, `minutes`, `places`, `experience` e `equipment`.
- `PUT /api/v1/plans/profile/save` exige `Idempotency-Key`, `owner` igual à conta autenticada e a versão atual. Versão antiga recebe 409; campos desconhecidos recebem 400.
- Os dados ficam em `users.training_options`, a mesma fonte de Preferências de treinamento. Por isso existe uma só lista de equipamentos e uma só versão. Não há migração de banco.
- `GET /api/v1/plans/preferences` não expõe o perfil, porque a Beta 3 devolve essa resposta a uma rota que rejeita campos extras. Salvar pela Beta 3 preserva o perfil.

## Evidência

- Frontend 63 testes, backend 51 testes em PostgreSQL isolado, TypeScript e exportações Android e web sem erro.
- Na versão web, com banco temporário: preenchimento sem servidor, recuperação de rascunho após recarregar, envio posterior, conflito com a escolha "Manter o deste aparelho" e descarte de alterações. A escolha "Usar o da conta" foi coberta por teste automatizado.

## Publicação na Beta

- API: commit `0914099` no serviço da Beta em 30/12/2026, por disparo manual, sem migração. O teste sintético com duas contas fictícias passou nas 33 chamadas e cobre o perfil: repetição, versão antiga, preservação pela Beta 3 e isolamento.
- APK: versão 1.0.0, versionCode 4, mesmo commit, perfil homologation. SHA-256 `5404A7A2F3F7AFF2EFBE51D113FA97EED6EB6DDBD6281C2A9755DDBAFD96EFC3`. Assinatura válida, mesmo certificado, pacote e permissões da Beta 3.

## Depois da Beta 4, só no código

- Envio do perfil logo após uma tentativa presa, sem esperar 2 minutos.
- Ficha nova oferece dias, objetivo e local do perfil, um a um ou todos de uma vez. Nada é aplicado sem toque e o que a pessoa já preencheu não é substituído. Os dias entram como livres e a pessoa escolhe o treino de cada um. O local vai para a descrição, porque a ficha não tem campo próprio. Fichas salvas não recebem sugestões.
- Cada treino mostra os dias livres e compara a duração estimada com o tempo do perfil. A estimativa soma execução e descanso, sem transições. Se faltar um desses dados em alguma série, o app pede o preenchimento em vez de estimar.
- Bloquear e desbloquear exercícios direto no catálogo e na ficha, sem pedir motivo. O bloqueado aparece marcado e pede confirmação antes de entrar na ficha ou no treino, também sem internet. Fichas existentes não mudam. É a mesma lista de "Bloquear" em Preferências de treinamento. Mudar o bloqueio exige conexão; desbloquear remove a preferência do exercício. É a parte 1 do [plano de limitações](FIT_SPHERE_LIMITATIONS_PLAN.md) e não coleta dado de saúde.
- Perfil alterado em dois lugares: respostas diferentes são juntadas sem perguntar. O app só pede a escolha quando a mesma resposta mudou dos dois lados. Antes, até salvar Preferências de treinamento com o perfil pendente gerava essa pergunta. Respostas pendentes gravadas pela Beta 4 ainda podem gerar a pergunta uma vez, porque ela não guardava a última versão confirmada.
- Sem mudança na API ou no banco. Conferido por testes automatizados e na versão web com banco temporário: bloqueio, sugestão, aplicação, comparação abaixo e acima do tempo, gravação e ficha antiga intacta. Falta confirmar em aparelho.

## Reversão

Sem esta API, as respostas ficam salvas no aparelho com envio pendente. Se a API voltar a uma versão anterior, salvar Preferências de treinamento apaga os campos do perfil na conta. Novas publicações e builds dependem de autorização.
