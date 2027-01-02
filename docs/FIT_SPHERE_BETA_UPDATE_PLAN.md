# Atualização do banco e da API da Beta

Este arquivo tem duas partes: a [próxima atualização](#próxima-atualização-beta-6), com o banco e a API já atualizados e o APK pendente, e a [anterior](#atualização-de-31122026-beta-5), já feita.

## Próxima atualização (Beta 6)

Situação em 02/01/2027: **passos 1 a 9 feitos com autorização. A produção não mudou. Falta o passo 10, o APK, que depende de nova autorização.**

### O que muda

- **Banco:** 8 migrações, de `20270101120000_load_adjustments` a `20270102210000_menu_items`. Criam tabelas e colunas. Nenhuma apaga registros. Uma preenche a data da agenda das fichas antigas com a data da própria ficha.
- **Catálogo:** de 356 para 378 exercícios. Os 22 novos são para casa. Os antigos não mudam.
- **API:** a versão atual da `develop`, com o CI aprovado.
- **Chaves novas:** `PLAN_SUGGESTIONS` e `LOAD_SUGGESTIONS`, desligadas. Ligar na Beta é decisão do responsável.
- **Continuam desligados:** IA, consulta de produto e ajuste de calorias. O servidor da Beta se recusa a iniciar com a chave da IA, por uma trava em `backend/src/config/homologation.js`. Depois desta atualização, ela foi [ajustada só no código](FIT_SPHERE_MEAL_AI_PLAN.md#trava-da-beta).

### Resultado do ensaio

PostgreSQL 17 local, contas fictícias, código da Beta 5 (`24cd837`) e código atual.

| Conferência | Resultado |
| --- | --- |
| Migrações | De 15 para 23, em cerca de 1 segundo com poucos dados. Estrutura igual à do código |
| Dados antigos | Idênticos em todas as tabelas, também ao repetir as migrações |
| API antiga com o banco novo | Lê e grava |
| Sessão aberta antes da troca | Continua válida e é renovada |
| Catálogo | 22 novos e 356 sem mudança. Repetir não muda nada |
| App da Beta 5 com a API nova | O teste completo da época passou. No navegador, painel, diário, fichas, evolução e novo registro funcionaram |
| App novo por cima do antigo | Água, favorita e treino aberto feitos sem servidor na Beta 5 chegaram uma vez só. O treino foi terminado no app novo |
| Volta à API antiga | Funciona mesmo depois de usar lista de casa e troca de dia. Ao retornar à nova, nada se perdeu |
| Teste remoto ampliado | Passou com as sugestões desligadas e ligadas, e apagou as contas que criou |

### Resultado na cópia temporária (passos 1 a 3)

PostgreSQL 18.7, com os dados reais da Beta em um banco temporário do Neon.

| Conferência | Resultado |
| --- | --- |
| Cópia guardada | `antes-da-beta-6`, de 02/01/2027, 15:46 UTC. A `antes-da-beta-5` foi apagada com autorização. O banco temporário serviu de cópia durante a troca |
| Migrações | De 15 para 23, sem falha. Estrutura igual à do código |
| Dados antigos | Idênticos nas 22 tabelas |
| Catálogo | 22 novos e 356 sem mudança. Repetir não muda nada |
| Teste completo | A API nova, rodando no computador com o banco temporário, passou com as sugestões desligadas e ligadas. As contas fictícias foram apagadas e os dados ficaram iguais |
| Depois | Banco temporário apagado. Banco principal com 15 migrações, 356 exercícios e a mesma quantidade de registros |

O que for registrado na Beta depois desse horário não está na cópia. Se o passo 4 demorar, avaliar uma cópia nova, também com autorização.

### Resultado na Beta (passos 4 a 9)

| Conferência | Resultado |
| --- | --- |
| Banco da Beta | 23 migrações, estrutura igual à do código e dados antigos idênticos nas 22 tabelas |
| API antiga com o banco novo | Cadastro, autorização, medida, histórico e perfil funcionaram |
| API nova | Commit `ca1489a` no ar só na Beta. Publicação automática ainda desligada |
| Sessão aberta antes da troca | Renovada, com a medida salva |
| Catálogo | 22 novos e 356 sem mudança |
| Teste remoto ampliado | Passou inteiro com as sugestões desligadas. As contas fictícias foram apagadas |
| Depois do teste | Dados antigos idênticos, fora os 22 exercícios novos. Tabelas novas vazias |
| Produção | Mesma publicação de antes |

Continuam desligados: sugestões de ficha e de carga, ajuste de calorias, consulta de produto e IA.

**Não foi coberto:** o app da Beta 5 instalado no celular com a API nova, que só foi conferido no computador; o Android com o app novo; e fotos, microfone e lembretes, que dependem do aparelho.

### Passo a passo

Passos 1 a 9 concluídos em 02/01/2027.

| # | Ação | Como saber que deu certo |
| --- | --- | --- |
| 1 | Conferir o que está no ar | **Feito no banco**, e o commit da API fica para o passo 6. 15 migrações, commit da API e 356 exercícios |
| 2 | Guardar uma cópia do banco | **Feito.** O plano gratuito permite uma só, então a troca apagou a `antes-da-beta-5` |
| 3 | Aplicar as 8 migrações e o catálogo em uma ramificação temporária | **Feito.** 23 migrações, 378 exercícios e dados antigos iguais |
| 4 | Aplicar as migrações no banco da Beta | As mesmas conferências |
| 5 | Conferir a API antiga com o banco novo | `/health` e um login fictício |
| 6 | Publicar a API nova só no serviço da Beta | Serviço no ar com o commit exato |
| 7 | Importar o catálogo | 22 novos e 356 sem mudança |
| 8 | Rodar o teste remoto ampliado | `node --experimental-strip-types scripts/beta-smoke.mjs --synthetic-beta`. Se as sugestões forem ligadas, rodar de novo com `--with-suggestions` |
| 9 | Conferir a produção | A ramificação temporária já foi apagada. Dados antigos iguais e produção sem mudança |
| 10 | Gerar o APK, com autorização própria | Conferência do arquivo e instalação por cima da Beta 5 |

**Se algo der errado:** até o passo 3, nada mudou no banco principal. Depois do 4, voltar a API para a versão anterior, que funciona com o banco novo. Restaurar a cópia apagaria o que foi registrado depois dela e exige nova autorização.

## Atualização de 31/12/2026 (Beta 5)

Situação em 31/12/2026: **executado com autorização, passos 1 a 9 concluídos.** A produção não foi alterada. É o passo 5 do [plano de fechamento da Fase 2](FIT_SPHERE_PHASE_2_CLOSING_PLAN.md).

## Resultado

| Conferência | Resultado |
| --- | --- |
| Cópia do banco | Guardada antes de qualquer mudança, com o nome `antes-da-beta-5` |
| Ramificação temporária | 15 migrações no PostgreSQL 18 com os dados reais, sem diferença nos dados antigos. Apagada no fim |
| Banco da Beta | 15 migrações, estrutura igual à do código e as 15 tabelas antigas idênticas, antes e depois dos testes |
| API antiga com o banco novo | Cadastro, medida, histórico e perfil funcionaram |
| API nova | Commit `18860f2` no ar, publicação automática ainda desligada |
| Sessão aberta antes da troca | Continuou válida, com a medida salva |
| Teste ampliado | Passou inteiro. As contas fictícias dele foram apagadas |
| Catálogo | 356 exercícios oficiais, sem mudança |
| Produção | Mesma versão de antes |

Não foi conferido: o app da Beta 4 instalado no celular com a API nova. No computador, essa combinação funcionou.

As seções abaixo são o roteiro usado e a situação **antes** da execução.

## O que estava no ar antes

| Item | Conferido |
| --- | --- |
| API da Beta | Commit `0914099`, da Beta 4. Publicação automática desligada |
| API de produção | Outro serviço, ligado à `main`. Não entra nesta atualização |
| Banco da Beta | Projeto próprio no Neon, separado do outro projeto da conta. PostgreSQL 18.7, cerca de 33 MB |
| Migrações | 7 concluídas, nenhuma falha. As 8 novas ainda não existem lá |
| Dados | Contas fictícias e também contas de uso real, com fichas e treinos. **Precisam ser preservados** |
| Refeições | Nenhuma. A mudança na tabela de refeições não tem registro antigo para afetar |
| Cópia guardada | Nenhuma. Só o histórico automático de 6 horas |
| Configuração da API | Nenhuma variável nova é obrigatória |

## O que muda

- **Banco:** 8 migrações. Acrescentam tabelas, colunas e valores, e deixam opcionais quatro campos de refeição. Nenhuma apaga dados.
- **API:** commit `18860f2`, já na `develop` e com o CI aprovado. Os commits seguintes só de documentação não mudam a API.
- **Continuam desligados:** IA e consulta de produto por código de barras.
- **App instalado:** a Beta 4 continua funcionando, conforme o [ensaio](FIT_SPHERE_PHASE_1_DEVICE.md#ensaio-da-publicação-no-computador-em-31122026). As funções novas só aparecem com a Beta 5.

## Passo a passo

Parar na primeira falha, sem seguir para o passo seguinte.

| # | Ação | Como saber que deu certo |
| --- | --- | --- |
| 1 | Repetir a conferência acima | Mesmo banco, 7 migrações, `0914099` no ar |
| 2 | Guardar uma cópia do banco (snapshot) | A cópia aparece na lista, com data e nome |
| 3 | Criar uma ramificação temporária do banco e aplicar nela as 8 migrações | 15 migrações, estrutura igual à do código e contagens antigas iguais |
| 4 | Aplicar as migrações no banco da Beta | As mesmas conferências, no banco da Beta |
| 5 | Conferir a API antiga com o banco novo | `/health` responde e um login fictício funciona |
| 6 | Publicar o commit `18860f2` só no serviço da Beta | Serviço no ar com esse commit exato |
| 7 | Rodar o teste automático ampliado | Passa inteiro e apaga as contas fictícias que criou |
| 8 | Conferir de novo contagens, catálogo e produção | Dados antigos iguais, 356 exercícios oficiais, produção sem mudança |
| 9 | Apagar só a ramificação temporária do passo 3 | Resta o banco principal e a cópia do passo 2 |

**Por que o passo 3:** o ensaio no computador usou PostgreSQL 17, e a Beta usa o 18. A ramificação testa as migrações na versão e nos dados reais, sem tocar no banco principal. Ela contém cópia de dados pessoais, por isso fica no mesmo projeto privado e é apagada no fim.

**Durante a atualização:** não usar o app. Se um treino estiver aberto, ele fica salvo no aparelho e é enviado depois.

## Se algo der errado

| Quando | O que fazer |
| --- | --- |
| Passos 1 a 3 | Nada mudou no banco principal. Parar e corrigir |
| Passo 4 | Avaliar o estado antes de agir. Se preciso, restaurar a cópia, com nova autorização |
| Passos 5 a 7 | Voltar a API para `0914099`, que funciona com o banco novo enquanto não houver refeição sem valores |
| Depois de uso real da Beta 5 | Corrigir com uma versão nova. Restaurar a cópia apagaria o que foi registrado depois dela |

## Limites

- O plano gratuito do Neon permite [uma cópia manual](https://neon.com/docs/introduction/plans) e [6 horas de histórico](https://neon.com/docs/postgres/backup-restore/history-window). A cópia fica guardada até a Beta 5 ser aprovada. Ela está no mesmo provedor e não protege contra a perda da conta.
- Cadastro e login aceitam 10 tentativas a cada 15 minutos por endereço. Se o teste falhar, esperar antes de repetir.
- Contas fictícias de testes anteriores continuam no banco. Apagá-las exige autorização separada.

## Autorização necessária

Dada pelo responsável em 31/12/2026 e já usada. Uma só, para os passos 1 a 9: cópia e ramificação temporária no Neon, migração do banco da Beta, publicação da API da Beta e teste com contas fictícias. **Não inclui** restaurar a cópia, mudar a produção, ligar a IA nem gerar APK.
