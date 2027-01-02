# Etapa 8 • Nutrição e hidratação, plano

Situação em 31/12/2026: entregas 0 a 5 feitas só no código. A IA real continua desligada. Não substitui revisão de nutricionista nem jurídica.

## Recomendação

Fazer o diário funcionar **sem IA** primeiro. Hoje, a única forma de registrar uma refeição é a análise pelo Gemini. Na Beta, que não tem IA, a tela de Nutrição não registra nada.

| Entrega | O que a pessoa ganha | Banco | Depende de você |
| --- | --- | --- | --- |
| 0. Ajuste do peso na tela inicial (feita só no código) | A autorização das medidas vale também ali | Não muda | Não |
| 1. Diário manual (feita só no código) | Registrar, corrigir e repetir refeições, também sem internet | Migração | Não |
| 2. Metas e água (feita só no código) | Definir as próprias metas e registrar água | Migração | Não |
| 3. Busca de alimentos (feita só no código) | Escolher o alimento e a porção, e o app calcula | Migração | Confirmar a TACO antes do lançamento |
| 4. Código de barras (feita só no código) | Ler a embalagem e conferir os valores | Migração | E-mail de contato e teste no celular |
| 5. IA com revisão e voz (feita só no código, IA desligada) | Corrigir a estimativa antes de salvar e ditar a refeição | Migração | [Teste de qualidade](FIT_SPHERE_MEAL_AI_PLAN.md), cota e voz no celular |

**Regra do projeto:** a aprovação dos treinos vem antes de ampliar a nutrição, e ainda faltam testes no celular. A primeira rodada da Beta 4 teve relato positivo em 30/12/2026; fotos da galeria e voz também funcionaram. Restam troca de conta, câmera e dois aparelhos, entre outros. A entrega 0 é correção e já foi feita. Em 30/12/2026 o responsável decidiu adiantar o diário (entrega 1). No mesmo dia, adiantou também as metas e a água (entrega 2). Em 31/12/2026, adiantou a busca de alimentos (entrega 3) e deixou a confirmação com a Unicamp para antes do lançamento. No mesmo dia, adiantou o código de barras (entrega 4) e a revisão da estimativa e o ditado (partes A e B da entrega 5). Os testes no celular seguem abertos. No restante, a regra continua valendo.

As entregas 1 e 2 não têm impedimento técnico. Cada uma é aprovada, testada e enviada em separado. Nenhuma gera APK: ele continua no fim da Fase 2.

## Como estava antes da entrega 1

| Item | Situação |
| --- | --- |
| Registrar por texto ou foto | Existe, só pela IA e só com internet |
| Conferir antes de salvar | Não existe. A estimativa é gravada direto |
| Corrigir uma refeição | Não existe. Só excluir, no código, ainda fora da Beta |
| Registrar refeição de outro dia ou horário | Não existe. Vale a hora da análise |
| Metas de calorias e macronutrientes | O painel já mostra, mas não há onde preencher |
| Uso sem internet | Não existe na nutrição |
| Busca de alimentos, código de barras, voz e água | Não existem |

## Entrega 0: peso na tela inicial

A entrega de aceite deixou uma falha. O campo "Registrar pesagem" da tela inicial não mostrava o pedido de autorização:

- quem nunca autorizou conseguia gravar o peso sem ver o texto;
- quem retirou a autorização recebia só um aviso de recusa, sem saber onde autorizar;
- a pesagem feita ali não funcionava sem internet, diferente da feita em Fit Sphere Body.

**Como ficou (só no código)**

- Sem autorização, a tela mostra um botão para ler o texto e decidir. O campo de peso só aparece depois do aceite. Recusar não bloqueia o resto do app.
- O peso, o gráfico e o aceite usam os mesmos dados locais e a mesma fila de Fit Sphere Body. A tela informa o que ainda aguarda envio.
- Se a autorização foi retirada em outro aparelho, a pesagem espera no celular uma nova decisão.
- API e banco não mudaram. `POST /api/v1/progress/body-weight` continua no ar para as versões já instaladas.
- Evidência: frontend 81 testes, TypeScript e exportações Android e web. Na versão web: aceite e pesagem sem servidor, envio posterior, peso inválido e retirada em outro aparelho. Falta conferir em celular.

## Entrega 1: diário manual

- Registrar nome, refeição do dia (café, almoço, jantar ou lanche), data e hora, porção, calorias e macronutrientes.
- Só o nome é obrigatório. Valor não informado aparece como "não informado", nunca como zero, e o total do dia avisa que está incompleto.
- Editar, excluir, repetir uma refeição anterior e salvar favoritas.
- Funcionar sem internet, com a mesma fila segura dos treinos e das medidas.
- Mostrar a origem de cada registro: manual, tabela, embalagem ou estimativa por IA.
- Avisar, sem bloquear, quando as calorias digitadas não combinarem com os macronutrientes.

**Compatibilidade:** os apps já instalados recusam o dia inteiro se receberem uma origem desconhecida ou um valor vazio. A rota antiga continua no formato antigo. Nela, a refeição manual aparece como texto e a descrição começa com "(Não informado: proteína…)". O número enviado é zero porque o formato exige um número. O app novo usa [`/nutrition/diary`](nutricao-api.md).

**Como ficou (só no código)**

- O diário abre pela cópia do aparelho e atualiza quando há conexão. Guarda os últimos 60 dias e os dias mais antigos que a pessoa abrir.
- Um dia que nunca foi lido da conta aparece como "ainda não carregado", nunca como vazio.
- Se a mesma refeição for corrigida em dois aparelhos, vale a correção mais recente. Uma correção não traz de volta uma refeição excluída.
- Favoritas são cópias: excluir a refeição não apaga a favorita.
- A estimativa por IA só aparece quando o servidor tem IA. Desde a entrega 5, ela abre como rascunho para revisão.
- O Início usa os mesmos dados do diário e avisa quando o total está incompleto.
- Refeições favoritas entram em "Baixar meus dados" e na exclusão da conta.

**Evidência:** 62 testes da API em banco isolado, com migração em banco vazio e com dados; 98 testes do app; TypeScript; exportações Android e web. Na versão web: registrar, corrigir, repetir, favoritar e excluir sem servidor, fechar e reabrir, resposta perdida reenviada sem duplicar, registro em dia antigo e troca de conta. O ensaio achou uma falha que parava a fila ao favoritar, já corrigida e coberta por teste. **Falta conferir em Android real.**

**Publicação:** a migração `20261230150000_diary` precisa ser aplicada antes da API nova, e a API antes do app. Depois da primeira refeição manual, a API anterior não consegue mais ler o diário daquela conta: voltar de versão exige corrigir para a frente, não reinstalar a anterior.

## Entrega 2: metas e água

- A pessoa digita as próprias metas de calorias, proteína, carboidratos, gorduras e água. Todas opcionais.
- O app **não calcula nem sugere** metas. Isso pertence à Etapa 14 e exige nutricionista.
- Água: botões para copo e garrafa com volume ajustável, correção e histórico do dia. Também sem internet.
- Sem mensagens de culpa, sem elogio por comer menos e sem meta de água padrão.
- Lembrete de água opcional, só no aparelho.

**Como ficou (só no código)**

- Metas e água usam a cópia local e a fila do diário. Funcionam sem internet e entram no aviso ao sair da conta.
- Meta em branco é "sem meta". Zero é recusado. O app só deixa editar depois de ler as metas da conta uma vez, para não apagar as que já existem.
- Se dois aparelhos mudarem as metas, vale a mudança mais recente.
- Copo (200 ml) e garrafa (500 ml) são tamanhos iniciais dos botões, não recomendações. A pessoa ajusta, e a escolha fica no aparelho.
- Cada registro de água pode ser corrigido ou excluído, também em dias anteriores.
- O lembrete vem desligado. A pessoa escolhe o primeiro e o último horário e o intervalo, de 1 a 4 horas. Preferências de lembretes já salvas são mantidas.
- Água e metas entram em "Baixar meus dados" e na exclusão da conta.

**Evidência:** 64 testes da API em banco isolado, com migração em banco vazio e com dados; 108 testes do app; TypeScript; exportações Android e web. Na versão web: metas salvas, zero recusado, registrar, corrigir e excluir água sem servidor, resposta perdida reenviada sem duplicar, total no Início e segunda conta sem ver nada da primeira. **Falta conferir em Android real, em especial o lembrete de água, que não funciona na versão web.**

**Publicação:** a migração `20261230200000_goals_water` só acrescenta colunas e uma tabela. A ordem é banco, API e app. O app novo não atualiza o diário com uma API anterior: mantém a cópia do aparelho e a fila até a API ser atualizada.

## Entrega 3: busca de alimentos

| Fonte | O que encontrei | Proposta |
| --- | --- | --- |
| [TACO](https://www.nescon.medicina.ufmg.br/biblioteca/imagem/1549.pdf), Unicamp | Permite reprodução total ou parcial com citação da fonte. Valores por 100 g de parte comestível. Não fala em uso comercial | **Em uso no desenvolvimento**, com a fonte citada. Confirmar por escrito com o NEPA/Unicamp **antes de lançar ou cobrar** |
| [TBCA](https://www.tbca.net.br/), USP | Proíbe reprodução e comercialização. Uso comercial só com os coordenadores | Não usar sem acordo |
| [USDA FoodData Central](https://fdc.nal.usda.gov/faq/), EUA | Cita uso em aplicativos comerciais. A licença não aparece na página lida | Reserva. Alimentos e nomes em inglês |

- A tabela vai dentro do app, então a busca funciona sem internet.
- A pessoa escolhe o alimento e informa os gramas. Medidas caseiras, como colher e concha, ficam para depois da revisão de nutricionista.
- Dado ausente na tabela continua ausente.
- Guardar no diário os valores usados no dia. Uma atualização da tabela não muda o passado.

**Como ficou (só no código)**

- "Registrar refeição" ganhou "Buscar alimento na tabela". Funciona sem internet: os 597 alimentos da 4ª edição vão dentro do app.
- A pessoa monta a refeição com até 20 alimentos, informa os gramas de cada um e confere antes de salvar. Tudo continua editável.
- A busca ignora acento, ordem, gênero e plural, e conhece alguns nomes regionais, como aipim e mexerica. Sem resultado completo, avisa e mostra os mais parecidos.
- Origem "Tabela TACO" só enquanto os valores forem os da tabela. Se a pessoa mudar um número, passa a "Manual".
- A fonte aparece na tela de busca.

**Dados**

- Vêm da planilha oficial do [NEPA](https://nepa.unicamp.br/) (arquivo com SHA-256 `A66B8EC5…02D14`). `frontend/scripts/build-taco.mjs` gera `frontend/src/data/taco.ts`, com os mesmos arredondamentos da publicação.
- Uma comparação automática com o PDF oficial confirmou 588 dos 597 alimentos. Conferi os outros 9 no texto do PDF: 8 estão iguais, e a aguardente está explicada abaixo.
- Duas correções de nome em relação à planilha: o alimento 540 aparece nela como "L" e no PDF como "Feijoada"; "mingnon" virou "mignon".
- "Tr" (traço) e "NA" (não aplicável) valem zero. "*" (em reavaliação) e em branco ficam como não informado. É o caso do leite de vaca integral e do desnatado UHT, que a própria TACO publica sem valores, e dos macronutrientes da aguardente, em branco na planilha.
- Se um alimento não tem um valor, o total da refeição também fica sem ele, com aviso.

**Limites:** são médias de alimentos, não de marcas. Medidas caseiras continuam de fora até a revisão de nutricionista, que também deve conferir as regras acima.

**Evidência:** 65 testes da API em banco isolado, com a migração em banco vazio e com dados; 118 testes do app; TypeScript; exportações Android e web. Na versão web, com contas fictícias: busca e refeição com dois alimentos sem servidor, quantidade em branco recusada, alimento sem valores avisado, resposta perdida reenviada sem duplicar, repetir mantendo a origem, corrigir à mão mudando a origem e segunda conta sem ver nada. **Falta conferir em Android real.**

**Publicação:** a migração `20261231120000_food_table` só acrescenta a origem `TACO`. A ordem é banco, API e app: uma API anterior recusaria a refeição, que ficaria guardada no aparelho.

## Entrega 4: código de barras

- O leitor do Google para Android, disponível pelo [módulo de câmera do Expo](https://docs.expo.dev/versions/v57.0.0/sdk/camera.md), dispensa a permissão de câmera no app. Exige biblioteca nova, com versão compatível, e teste em celular.
- Fonte proposta: [Open Food Facts](https://world.openfoodfacts.org/terms-of-use). Permite uso comercial, com crédito e link. Bases derivadas dela precisam ser compartilhadas sob a mesma licença, por isso ficaria separada da TACO.
- A base é colaborativa e não garante exatidão. O app mostra os valores para conferir com a embalagem antes de salvar.
- Produto não encontrado leva ao registro manual.
- A consulta passa pela nossa API, que envia só o número do código, sem dados da pessoa. O limite é de [15 consultas por minuto por endereço](https://openfoodfacts.github.io/openfoodfacts-server/api/). Como todas sairiam do mesmo servidor, é preciso guardar as respostas e avaliar baixar a base.
- O serviço pede um e-mail de contato na identificação do app. Usar o e-mail público da política, nunca o pessoal sem sua autorização.

**Como ficou (só no código)**

- A busca de alimentos ganhou "Produto com código de barras". A pessoa digita os números ou, no Android, abre o leitor do Google. Na web, só digita.
- O leitor abre em tela própria. O app recebe só o número, não a imagem.
- O app confere o dígito verificador antes de consultar. Código interno de loja, como o de balança, é recusado, porque o mesmo número vale para produtos diferentes.
- O produto entra na mesma lista dos alimentos da TACO, em gramas ou mililitros, com um botão para usar a porção da embalagem e um aviso para comparar com o rótulo. Nada é salvo sem confirmação.
- Valor ausente ou impossível fica como não informado, nunca zero.
- Origem: "Embalagem, por Open Food Facts" ou "Tabela TACO e Open Food Facts", quando a refeição mistura as duas. Se a pessoa mudar um número, passa a "Manual".
- Produto não encontrado, falta de internet ou serviço fora do ar mostram o que fazer. A refeição em andamento não se perde.
- A API guarda respostas na memória, por 24 horas (produto) ou 1 hora (não encontrado), e faz no máximo 12 consultas por minuto. Os produtos não são gravados no banco nem misturados à TACO. O diário guarda apenas o que a pessoa registrou.

**Falta para ligar:** a variável `FOOD_DATA_CONTACT`, com um e-mail público de contato. Vazia, que é o padrão, a API não consulta nada e o app esconde a opção.

**Limites**

- O limite é contado em cada cópia do servidor. Com mais de uma cópia, ou com muito uso, será preciso baixar a base.
- A versão 3.4 da API do serviço está fixada, porque as seguintes mudam o formato dos nutrientes.
- A biblioteca de câmera inclui um segundo leitor, que o app não usa. O tamanho do APK deve ser conferido no próximo build.
- Conferir na revisão jurídica as obrigações da licença ODbL sobre os valores guardados no diário.

**Evidência:** 66 testes da API em banco isolado, com a migração em banco vazio e com dados; 121 testes do app; TypeScript; exportações Android e web. O formato da resposta foi conferido no ambiente de testes do Open Food Facts. Na versão web, com uma conta fictícia e um serviço simulado: código inválido, código de loja, produto não encontrado, servidor fora do ar, produto em gramas e em mililitros, valores ausentes, refeição misturada com a TACO e resposta perdida reenviada sem duplicar. **Falta conferir o leitor em Android real e a primeira consulta ao serviço de produção.**

**Publicação:** a migração `20261231180000_package_source` só acrescenta as origens `OPEN_FOOD_FACTS` e `MIXED`. A ordem é banco, API e app. O leitor é código nativo, então só chega com um APK novo.

## Entrega 5: IA com revisão e voz

Plano detalhado, com custos e partes: [IA com revisão e voz](FIT_SPHERE_MEAL_AI_PLAN.md). A revisão, os limites de uso e o ditado estão prontos só no código, com IA e microfone simulados.

- A estimativa abre como rascunho. Nada entra no diário antes de "Salvar no diário".
- Mostrar os alimentos que a IA identificou e a porção de cada um, editáveis.
- Voz: ditar a descrição com o reconhecimento do próprio aparelho, já usado nos treinos, sem guardar áudio.
- Com a IA desligada, esconder o botão de análise e deixar o registro manual como principal. Essa parte entra já na entrega 1.
- Continua exigindo a autorização da entrega de aceite e a decisão sobre a cota.

## Privacidade e saúde

- O diário alimentar pode revelar informação de saúde. Já existe essa pergunta no [rascunho da política](FIT_SPHERE_PRIVACY_POLICY_DRAFT.md). Até a resposta jurídica, proponho um aviso curto no primeiro uso. Se o jurídico pedir autorização, usamos o registro de aceite que já existe.
- Não pedir doença, alergia, dieta médica, gravidez nem transtorno alimentar.
- Não relacionar automaticamente alimentação e peso nesta etapa.
- Toda tabela nova entra em "Baixar meus dados" e na exclusão da conta. Um teste já falha se a primeira for esquecida.
- Atualizar a política com as novas empresas antes de cada publicação.

## O que resta na Fase 2

| Etapa | Situação | Observação |
| --- | --- | --- |
| 7. Perfil | Quase toda no código | Falta a parte 2 das limitações, que espera revisão profissional |
| 8. Nutrição | Este plano | |
| 9. Sono, fadiga, disposição e check-in manual | [Sono manual, check-in e histórico](FIT_SPHERE_SLEEP_PLAN.md) feitos só no código; falta testar em celular | É dado de saúde: precisa de um novo texto de autorização |
| 10. Huawei, Health Connect e relógios | Não iniciada | Precisa de conta de desenvolvedor, aprovação da Huawei e aparelhos reais |
| 11. Painel integrado | [Painel do dia](FIT_SPHERE_PHASE_2_CLOSING_PLAN.md) feito só no código, sem nota de prontidão | O índice Readiness exige regra fundamentada, revisão profissional e nova autorização |

**Atenção à regra do APK:** a etapa 10 só pode ser conferida com o app instalado em um celular. Quando chegarmos nela, vou precisar combinar com você um APK de teste antes do fim da fase, ou deixar a etapa 10 para depois dele.

## Fora desta etapa

Metas calculadas e [nutrição adaptativa](FIT_SPHERE_ADAPTIVE_NUTRITION_PLAN.md) (14), geladeira e ingredientes por foto (16), receitas, planejamento e lista de compras (17).

## Decisões do responsável

1. Dizer se a entrega 5 (IA com revisão e voz) também é adiantada ou espera os testes da Beta 4. As entregas 0 a 4 já foram feitas.
2. **Antes de lançar ou cobrar:** confirmar com o NEPA/Unicamp o uso da TACO em um app com plano pago. A mensagem já está redigida. Se a resposta for não, a fonte precisa ser trocada.
3. Open Food Facts com crédito visível: aceito em 31/12/2026. Falta indicar o e-mail público de contato, sem o qual a consulta fica desligada.
4. IA no lançamento: cota paga ou desligada. Já pendente na política.
5. Quem será o nutricionista que revisará porções, avisos e textos antes do lançamento.

O desenvolvimento das entregas 0 a 4 não depende das decisões 2 a 5. O lançamento depende da 2.

## Aceite

- Registrar, editar, repetir e excluir sem internet, fechar o app e conferir que o envio posterior não duplica nem perde nada.
- Refeição com valor ausente não vira zero, e o total avisa que está incompleto.
- Uma pessoa não vê nem altera o diário, as metas e a água de outra.
- Os apps já instalados continuam abrindo o diário depois da API nova.
- Migrações testadas em banco vazio e com dados.
- Nada é gravado a partir da IA ou da embalagem sem confirmação.
- Conferência em Android real e revisão de nutricionista antes do lançamento.
