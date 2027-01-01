# Fim da Fase 2 • Plano até o APK

Situação em 31/12/2026: **plano aprovado pelo responsável; passos 1 e 3 a 6 feitos. A Beta 5 está instalada no celular, e as rodadas 1, 2 e 3 foram aprovadas; faltam duas**. Os demais passos continuam dependendo de autorização própria.

**Mudança em 01/01/2027:** o responsável decidiu avançar no desenvolvimento e deixar as rodadas 4 e 5 e a burocracia para os [testes finais](FIT_SPHERE_FINAL_CHECKLIST.md).

## Resumo

As Etapas 7, 8 e 9 estão no código. A 11 (painel integrado e Readiness) foi entregue em parte, com o painel do dia. **A 10 (relógio e outros dispositivos) ainda não começou.**

O plano é fazer uma versão enxuta das duas, sem nota de prontidão, e só então gerar **um APK, a Beta 5**. O que depende de profissional, advogado ou IA paga fica desligado e não segura o APK.

**Conferido em 31/12/2026:** no celular do responsável, o Huawei Health só oferece o Strava em "Compartilhamento e autorização de dados". Sem o Health Connect, a Etapa 10 fica para depois do APK e não o atrasa. O banco e a API da Beta foram atualizados no mesmo dia. A Beta 5 foi gerada em seguida. O próximo passo são os testes no celular.

## Onde estamos

| Etapa | Pronto no código | Falta |
| --- | --- | --- |
| 7. Perfil | Objetivo, rotina, equipamentos, sugestões e bloqueio de exercícios | Limitações físicas: esperam revisão profissional |
| 8. Nutrição | Diário, metas, água, tabela TACO, código de barras, ditado e revisão da IA | IA real desligada; consulta de produtos sem e-mail de contato |
| 9. Sono e check-in | Registro, check-in, lembrete e histórico | Revisão profissional das perguntas |
| 10. Dispositivos | Nada | Tudo |
| 11. Painel e Readiness | Painel do dia, sem nota | Índice Readiness: exige regra fundamentada, revisão profissional e nova autorização |

**Distância até o celular:** o APK instalado é a Beta 4 (`0914099`). Desde então, as 8 migrações e a API nova chegaram à Beta. Falta levar ao celular:

- as telas e funções das Etapas 7, 8, 9 e 11;
- fotos, câmera, leitor de código, ditado, lembretes e exclusão de conta, que não podem ser aprovados só no computador.

Dos 73 cenários do [roteiro físico](FIT_SPHERE_PHASE_1_DEVICE.md), 9 estão aprovados: 6 críticos e 3 de prioridade alta. Restam 28 dos 34 críticos. O roteiro agora cobre também as funções da Fase 2.

## Etapa 10: começar pelo Health Connect

O Health Connect é o lugar do Android onde apps de saúde compartilham dados, com a permissão da pessoa. Há dois caminhos para o relógio Huawei:

| Caminho | Vantagem | Desvantagem |
| --- | --- | --- |
| **Health Connect** (recomendo) | Serve para várias marcas, funciona no aparelho e não exige aprovação da Huawei | Depende de o Huawei Health enviar os dados |
| Huawei Health Kit | Ligação direta com a Huawei | Conta de desenvolvedor, pedido de acesso, limite de 100 usuários em teste e análise de até 15 dias úteis |

**O que conferi:**

- A [declaração de privacidade do Huawei Health](https://privacy-dre.dbankcdn.com/agreement/scope/huawei/health/privacy-statement/hkgroup_b0_20260910_0/default/privacy-statement-en-us.htm?bgmode=white&ctype=huawei&timestamp=2026100317), de 09/09/2026, diz que o app pode compartilhar dados de atividade e sono com o Health Connect. É a versão de Hong Kong e **não garante** que funcione no Brasil, em toda conta ou em toda versão.
- Um [guia de junho de 2026](https://www.fitmesh.fit/en/blog/huawei-health-health-connect-sync) diz que esse caminho não existe. É mais antigo e de uma empresa que vende uma alternativa. Só o teste no celular resolve.
- Os prazos e o limite do Health Kit vêm de trechos da busca da [documentação da Huawei](https://developer.huawei.com/consumer/en/doc/HMSCore-Guides/verification-0000001211587947); a página não abriu inteira. Não confirmei se uma pessoa física pode pedir acesso.
- A biblioteca [react-native-health-connect](https://github.com/matinzd/react-native-health-connect/releases) exige React Native 0.89 na versão 6. O app usa a 0.86, então seria a versão 5. A compatibilidade com o nosso Expo precisa ser testada.
- Para publicar na Play Store, o acesso ao Health Connect passa por [declaração e análise do Google](https://support.google.com/googleplay/android-developer/answer/12991134). A página não diz se isso vale para um APK instalado diretamente.

**Primeira versão proposta: só sono.** É o único dado do relógio que já tem lugar no app.

- Desligada por padrão, com autorização própria. A autorização atual cobre apenas o que a pessoa digita.
- Só leitura. O app nunca escreve no Health Connect.
- A noite importada aparece com a origem indicada. Se já houver um registro manual no mesmo horário, a pessoa escolhe; nada é somado nem trocado sozinho.
- Retirar a autorização pergunta se as noites importadas são apagadas.
- Sem relógio, sem Health Connect ou sem permissão, tudo continua funcionando à mão.
- Passos, batimentos e treinos do relógio ficam para depois. Batimentos são mais sensíveis e hoje não teriam uso.

## Etapa 11: painel sem nota

**Fazer:** uma tela com o dia de hoje: treino, sono, check-in, refeições e água, cada um com seu valor, sua origem e "não registrado" quando faltar. Usa dados que já existem, funciona sem internet e não muda o banco.

**Não fazer agora:** o índice Fit Sphere Readiness. Uma nota dizendo se a pessoa está pronta para treinar:

- precisa de regra fundamentada e de revisão profissional, exigida pelo [roadmap](ROADMAP.md);
- usaria perguntas próprias, ainda não validadas;
- usaria os dados de sono e check-in para algo novo, o que exige outra autorização;
- pode aproximar o app das regras da Anvisa, dúvida que já está na revisão jurídica.

A Etapa 11 fica, portanto, **entregue em parte**, e isso deve constar no roadmap.

**Feito em 31/12/2026 (passo 1):**

- Atalho "Painel do dia" no Início. A tela mostra treino, sono, check-in, refeições e água de hoje, com valor, origem e um botão para abrir cada área. Voltar retorna ao painel.
- "Não registrado" quando não há dado e "Ainda não carregado" quando o aparelho ainda não leu a conta. Nenhum dos dois vira zero.
- Treino: em andamento, feitos hoje ou o que está na ficha. Sono: soma as noites e os cochilos pelo dia em que a pessoa acordou; registros sobrepostos não são somados. Refeições: totais, com aviso do que está incompleto. Metas só aparecem se a pessoa as definiu.
- Sem nota, comparação ou conselho. Funciona sem internet e muda sozinho à meia-noite. Atualizar envia o que estava pendente.
- Sem mudança na API ou no banco.
- **Corrigido junto:** no Android, o botão Voltar do aparelho saía da tela de sono sem perguntar se a pessoa queria descartar o que tinha digitado.

**Evidência:** 163 testes do app, 69 da API, 8 da IA simulada, teste da Beta, TypeScript e exportações Android e web. Na versão web, em 375 px e com dados fictícios: servidor fora do ar, água e série registradas nessa condição e enviadas depois, treino em andamento, navegação entre as áreas e segunda conta vazia. **Falta conferir em Android real**, incluindo o botão Voltar, TalkBack e fonte grande.

## Caminho até o APK

Cada passo tem sua própria autorização.

| Passo | O que acontece | Quem | Mexe em |
| --- | --- | --- | --- |
| 0 | Conferir o Huawei Health no celular. **Feito: só aparece o Strava** | Você | Nada |
| 1 | Etapa 11: painel do dia. **Feito** | Eu | Só código |
| 2 | Etapa 10: sono pelo Health Connect. **Adiado para depois do APK** | Eu | Código e migração |
| 3 | Revisão geral e ensaio da publicação. **Feito** | Eu | Só código |
| 4 | Enviar à `develop` e conferir o CI. **Feito para `18860f2`** | Eu, com seu OK | GitHub |
| 5 | Atualizar banco e depois API da Beta. **Feito** | Eu, com seu OK | Beta |
| 6 | Gerar a Beta 5. **Feito** | Eu, com seu OK | 1 build gratuito |
| 7 | Testar no celular em cinco rodadas curtas | Você, com meu roteiro | Nada |
| 8 | Corrigir o que aparecer e, se preciso, gerar a Beta 6 | Eu, com seu OK | Código e 1 build |

**Passo 3, em detalhe:**

- Revisar o código feito desde a Beta 4, com atenção a perda de dados e isolamento entre contas.
- Ampliar o teste automático da Beta, que cobria só conta, ficha, treino, medidas, aceite e perfil.
- Ensaiar o app da Beta 4 com a API nova, para confirmar que o celular continua funcionando entre os passos 5 e 6.
- Incluir no roteiro físico as funções novas e corrigir o número de migrações esperado.

**Feito em 31/12/2026 (passo 3):**

Na revisão não encontrei mistura de dados entre contas. Encontrei e corrigi:

- **Fila parada:** se o servidor recusasse um registro como inválido, por exemplo com o relógio do celular adiantado, corrigir ou excluir não adiantava. Ele segurava os envios seguintes da mesma área. Agora a correção ou a exclusão destrava a fila. Vale para refeições, água, metas, medidas, sono e check-in.
- **Baixar meus dados:** o app podia gerar o arquivo antes de terminar os envios e não avisar que faltava algo. Agora espera as tentativas e avisa.
- **Medidas:** no Android, o botão Voltar saía sem perguntar. E o valor descartado reaparecia ao abrir a tela de novo.
- **Avisos de saída:** não citavam água, metas, sono e check-ins.

O **teste automático da Beta** agora cobre também diário, água, metas, sono, check-in, autorizações, baixar dados e exclusão de conta. Ele usa as mesmas filas do app, repete cada envio e apaga as contas fictícias no fim, mesmo quando falha.

O **ensaio da publicação** partiu de um banco com as sete migrações e dados da Beta 4:

- As 8 migrações rodaram em menos de 1 segundo com poucos dados, e as tabelas antigas ficaram idênticas.
- A Beta 4 funcionou nos três momentos: banco novo com a API antiga, banco novo com a API nova e app novo instalado por cima.
- Uma refeição sem valores aparece na Beta 4 como 0 kcal, com "(Não informado: …)" no nome.
- Confirmado: depois da primeira refeição manual, a API antiga responde com erro no diário daquela conta. As outras áreas continuam.

**Limites conhecidos:**

- Um check-in excluído pode voltar, em parte, se outro aparelho sem internet tiver uma resposta mais antiga daquele dia ainda não enviada. Basta excluir de novo.
- O sono pelo Health Connect ainda não existe. Se o passo 2 for feito depois, essa parte precisa de revisão própria antes do APK.

**Evidência:** 166 testes do app, 69 da API, 8 da IA simulada, teste ampliado da Beta, TypeScript e exportações Android e web. O ensaio foi local e na versão web. **A Beta real não foi tocada, e falta conferir em Android.**

**Passo 5, em detalhe:** feito em 31/12/2026. O roteiro e o resultado estão em [Atualização da Beta](FIT_SPHERE_BETA_UPDATE_PLAN.md).

1. Confirmar que o alvo é o banco da Beta e guardar uma cópia para restauração.
2. Aplicar as migrações. As atuais acrescentam tabelas e colunas, sem apagar dados.
3. Publicar a API e rodar o teste automático ampliado com contas fictícias.
4. Parar em qualquer falha, antes do build.

**Não há volta simples:** depois da primeira refeição manual, a API anterior não consegue ler o diário daquela conta. Um problema seria corrigido com uma nova versão. A produção não é tocada em nenhum passo.

**Passo 6, em detalhe:** feito em 31/12/2026, com 1 build gratuito, a partir de uma cópia limpa do commit `24cd837`. O código é o mesmo de `18860f2`, aprovado no CI.

| Conferência do APK | Resultado |
| --- | --- |
| Versão | 1.0.0, versionCode 5, pacote `com.gabriel.fitsphereapp.beta` |
| Assinatura | Válida, conteúdo íntegro e mesmo certificado da Beta 4 |
| Servidor | Endereço da Beta. O da produção aparece só na regra que o bloqueia |
| Permissões | As mesmas da Beta 4 |
| Tamanho | 105.760.252 bytes, cerca de 25 MB a mais, quase tudo do leitor de código de barras |
| SHA-256 | `41881E82158F880200F683A8F7C1F2BCF2603E6085FE1EADAFA6A43EF2B1711B` |

O arquivo foi lido, não executado. A instalação por cima da Beta 4 foi confirmada no aparelho pelo relato do responsável (P0-58).

**Sobre o número de APKs:** o Health Connect só pode ser testado no celular. Prever uma correção depois da Beta 5 é realista. O [plano gratuito do Expo](https://expo.dev/pricing) informa 15 builds Android por mês; conferir antes de usar.

## Testes no celular, em cinco rodadas

| Rodada | Principal pergunta |
| --- | --- |
| 1. Instalar por cima da Beta 4. **Aprovada** | Treinos, fichas e fotos antigas continuam lá? |
| 2. Um dia em modo avião. **Aprovada** | Treino, refeição, água, sono e check-in ficam salvos e chegam uma vez só? |
| 3. Câmera, fotos, código de barras e ditado. **Aprovada, sem o código de barras, que está desligado** | Funcionam no aparelho e sem expor imagens? |
| 4. Duas contas, sair, baixar dados e excluir conta | Uma conta nunca vê a outra, e excluir apaga mesmo? |
| 5. Lembretes, leitor de tela, letra grande e relógio | Avisos chegam na hora, e tudo é legível e alcançável? |

Use uma conta de teste para excluir conta e apagar dados, **nunca a sua**. A edição do mesmo treino em dois aparelhos precisa de um segundo celular; sem ele, o cenário fica pendente.

## O que fica desligado na Beta 5

| Item | Motivo |
| --- | --- |
| Estimativa de refeição por IA | Falta o teste de qualidade com fotos reais e a decisão sobre a cota paga |
| Consulta de produto por código de barras | Falta um e-mail público de contato. Se vier antes do passo 5, pode ser ligada |
| Limitações físicas | Falta revisão profissional |
| Nota de prontidão | Falta regra revisada e nova autorização |

## Quando considerar a Fase 2 encerrada

1. **Código completo:** passos 1 a 4 feitos, com as pendências da tabela acima registradas.
2. **Homologada:** cinco rodadas feitas e todos os cenários críticos aplicáveis aprovados no celular.
3. **Pronta para o público:** só na Fase 5, com revisões jurídica, de saúde e de nutrição, política publicada, idade mínima e resposta da Unicamp.

A recomendação era começar a Fase 3 depois do item 2, porque ela usa os dados desta fase, e um erro de base se espalharia. Em 01/01/2027, o responsável decidiu seguir antes disso. A Fase 2 continua sem homologação até os [testes finais](FIT_SPHERE_FINAL_CHECKLIST.md).

## Decisões do responsável

As decisões 1 a 3 foram **aprovadas em 31/12/2026**. A 4 foi respondida no mesmo dia: a opção não aparece, e a Etapa 10 fica para depois do APK. A 5 continua aberta.

1. Aprovar um só APK depois das Etapas 10 e 11 enxutas. Alternativa: gerar a Beta 5 já com as Etapas 7 a 9 e testar o relógio depois, com um APK a mais.
2. Aprovar o painel **sem** nota de prontidão nesta fase.
3. Aprovar o Health Connect como caminho, começando só pelo sono.
4. Informar se tem o relógio e o resultado do passo 0. Sem relógio ou sem essa opção no Huawei Health, a Etapa 10 fica para depois do APK e não o atrasa.
5. Opcional: indicar o e-mail público para ligar a consulta de produtos.

### Passo 0: como conferir

1. Atualize o Huawei Health e abra "Eu" → "Gerenciamento de privacidade" → "Compartilhamento de dados e autorização". Os nomes podem variar.
2. Veja se aparece "Health Connect" ou "Conexão Saúde". **Não precisa ligar nada.**
3. Diga só se a opção aparece. Não envie captura com dados de saúde.

**Resultado em 31/12/2026:** só aparece o Strava. A versão do Huawei Health não foi informada, então não está descartado que outra versão mostre a opção. Conferir de novo ao retomar a Etapa 10.
