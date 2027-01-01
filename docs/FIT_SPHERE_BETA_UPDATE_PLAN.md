# Atualização do banco e da API da Beta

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
