# Etapa 9 • Sono, disposição e check-in

Situação em 31/12/2026: **as três entregas estão feitas só no código, sem teste em celular**. Nada foi publicado e nenhum dado real foi coletado. Não substitui revisão jurídica nem de profissional de saúde.

## Recomendação

Fazer em três entregas, sem relógio, sem IA e sem custo:

| Entrega | O que a pessoa ganha | Banco | Depende de você |
| --- | --- | --- | --- |
| 1. Sono manual (feita só no código) | Registrar a que horas dormiu e acordou, e como foi a noite | Migração | Não |
| 2. Check-in do dia (feita só no código) | Responder em segundos como está a disposição, o cansaço, o estresse e a recuperação | Migração | Não |
| 3. Histórico (feita só no código) | Ver sono e check-in ao longo das semanas, ao lado dos treinos | Não muda | Não |

O app **mostra** o que a pessoa registrou. Nesta etapa, ele não dá nota, não diz se ela está apta a treinar e não muda a ficha. O índice Fit Sphere Readiness é da Etapa 11, e o treino adaptativo, da 13.

**Regra do projeto:** a aprovação dos treinos vem antes de ampliar outros módulos, e ainda faltam testes no celular. Começar o código depende da sua decisão. Nenhuma entrega gera APK antes do fim da Fase 2.

## O que já existe e será reaproveitado

- Registro sem internet, com envio posterior sem duplicar, usado em refeições e medidas.
- Registro do aceite, com versão do texto e retirada.
- "Baixar meus dados", exclusão da conta e aviso de dados não enviados ao sair.
- Tela de lembretes e gráfico de evolução.

Antes desta etapa, não existia nenhum registro de sono, cansaço ou estresse. Ainda não existe registro do esforço percebido do treino inteiro.

## Entrega 1: sono manual

**Como a pessoa vê**

1. Em Evolução, abre "Sono e recuperação" e lê o pedido de autorização.
2. Informa a que horas dormiu e acordou. O app calcula a duração.
3. Se quiser, informa o tempo acordado no meio da noite e a qualidade: muito ruim, ruim, regular, boa ou muito boa.
4. Pode corrigir ou excluir depois, também sem internet.

**Regras**

- O registro pertence ao **dia em que a pessoa acordou**.
- Cochilos e sono em mais de um período entram como registros separados e somam no dia. Isso atende quem trabalha à noite.
- Dois períodos não podem se sobrepor nem terminar no futuro. Acima de 16 horas, o app pede confirmação.
- **Fuso e viagem:** guardar o instante e o fuso do momento. Quem dormiu às 23h em São Paulo continua vendo 23h depois de viajar.
- Noite sem registro aparece como "não registrado", nunca como zero. A média informa quantas noites usou.
- A origem fica gravada como "informado por você". Assim, a Etapa 10 pode acrescentar o relógio sem misturar as fontes.
- A duração é uma estimativa da pessoa, e o app diz isso.

**Referência na tela:** só um texto de ajuda, sem cor de aprovado ou reprovado. A academia americana de medicina do sono recomenda [7 horas ou mais para adultos de 18 a 60 anos](https://aasm.org/advocacy/position-statements/adult-sleep-duration-health-advisory/), mas reconhece que a necessidade varia de pessoa para pessoa.

**Feito em 31/12/2026, só no código:**

- Evolução → "Sono": autorizar, registrar, corrigir e excluir, também sem internet. A pessoa informa o dia em que acordou e os dois horários; o app deduz se dormiu na véspera, então o período sempre tem menos de 24 horas.
- A lista mostra os últimos 7 dias, com "Não registrado" quando falta, e os dias anteriores que têm registro. As médias ficam para a entrega 3.
- Um registro feito em outro fuso é mostrado e corrigido naquele fuso.
- Dois aparelhos sem internet podem gravar a mesma noite. O app guarda os dois registros, não soma o dia e pede que a pessoa escolha um.
- Retirar a autorização permite apagar os registros da conta e do aparelho. O sono entra em "Baixar meus dados", na exclusão da conta e no aviso ao sair.
- Cada envio de sono e de medidas leva um valor aleatório que o servidor não guarda, para que o controle de duplicidade não revele o conteúdo. Versões instaladas, que não mandam esse valor, continuam funcionando. Os controles de medidas já gravados não mudam e expiram em até 180 dias.
- Uma exclusão de medida ou de sono agora é enviada mesmo que outro registro esteja esperando autorização.

**Evidência:** 68 testes da API em banco isolado, com a migração em banco vazio e com dados; 142 testes do app; teste da Beta; TypeScript; exportações Android e web. Na versão web, com uma conta fictícia: autorizar e registrar sem servidor, alerta acima de 16 horas, resposta perdida reenviada sem duplicar, correção, sobreposição com outro aparelho, cochilo somado e retirada apagando tudo. **Falta conferir em Android real**, inclusive o TalkBack, a mudança de fuso e o fechamento forçado.

**Publicação:** a migração `20261231230000_sleep` cria uma tabela e aceita a nova autorização. A ordem é banco, API e app: uma API anterior recusaria o sono e também as medidas do app novo, que ficariam guardadas no aparelho.

## Entrega 2: check-in do dia

Quatro perguntas, **todas opcionais**, com respostas em palavras:

| Pergunta | De | Até |
| --- | --- | --- |
| Como está sua disposição? | Muito baixa | Muito alta |
| Quanto cansaço você sente? | Nenhum | Muito |
| Quanto estresse você sente? | Nenhum | Muito |
| Quão recuperado você se sente do último treino? | Nada | Totalmente |

- São cinco opções em cada uma, escritas por extenso. As perguntas não têm todas o mesmo sentido, por isso não são somadas.
- Um check-in por dia. Dá para mudar a resposta e preencher o dia anterior, mas não datas mais antigas, porque a memória falha.
- Fica em um cartão no Início, **abaixo do treino do dia**. Fechar o cartão o esconde até o dia seguinte. Nunca bloqueia nem atrasa o início do treino.
- Lembrete opcional, desligado por padrão, e com texto neutro. A notificação não mostra respostas.
- Sem campo de texto livre, para não guardar diagnósticos, remédios ou desabafos sem necessidade.

**O que não perguntar:** dor, lesão, humor depressivo, ansiedade, remédio, doença, álcool, ciclo menstrual ou gravidez.

**Limite das perguntas:** elas são nossas, não um questionário validado. Há uma [revisão favorável a medidas informadas pela própria pessoa](https://pmc.ncbi.nlm.nih.gov/articles/PMC4789708) para acompanhar a resposta ao treino, em atletas. Mas [outra revisão](https://pubmed.ncbi.nlm.nih.gov/32991706/) não encontrou estudos de validade para perguntas únicas como estas. Conheço as duas só pelos resumos da busca; o profissional que revisar as escalas deve ler os textos completos.

Questionários prontos podem exigir licença. O PSQI, de qualidade do sono, [só é gratuito para pesquisa e ensino sem fins comerciais](https://www.sleep.pitt.edu/psqi). Não proponho usá-lo nem copiar suas perguntas.

**Feito em 31/12/2026, só no código:**

- Cartão no Início, abaixo do treino, e tela em Evolução → "Sono" → "Check-in". "Fechar por hoje" esconde o cartão até o dia seguinte, só naquele aparelho.
- Cada toque já fica salvo, também sem internet. Tocar de novo limpa a resposta, e limpar todas apaga o dia.
- As respostas valem para hoje e ontem. Dias mais antigos podem ser vistos e excluídos, mas não alterados.
- Dois aparelhos: respostas de perguntas diferentes são juntadas e, na mesma pergunta, vale a mais recente. Uma exclusão atrasada não apaga o que foi respondido depois dela.
- Autorização própria, separada da do sono. Retirar permite apagar as respostas da conta e do aparelho.
- Lembrete diário opcional, desligado por padrão, com texto que não cita perguntas nem respostas.
- O check-in entra em "Baixar meus dados", na exclusão da conta e no aviso ao sair.

**Evidência:** 69 testes da API em banco isolado, com a migração em banco vazio e com dados; 151 testes do app; teste da Beta; TypeScript; exportações Android e web. Na versão web, com uma conta fictícia: autorizar e responder sem servidor, resposta perdida reenviada sem duplicar, junção com outro aparelho, correção pelo Início, fechar o cartão, excluir, retirar apagando tudo e abrir o treino com o servidor fora do ar. **Falta conferir em Android real**, em especial o lembrete, que não funciona na versão web, e o TalkBack.

**Publicação:** a migração `20261231235000_check_in` cria uma tabela e aceita a nova autorização. A ordem é banco, API e app.

## Entrega 3: histórico

- Últimos 7, 30 e 90 dias, com médias e a quantidade de dias registrados.
- Sono e check-in na mesma linha do tempo dos treinos feitos.
- Com poucos registros, o app diz que ainda não dá para ver uma tendência.
- Não escreve "você treinou pior porque dormiu mal". Duas coisas no mesmo gráfico não provam que uma causou a outra.
- Funciona sem internet com o que já está no aparelho.

**Feito em 31/12/2026, só no código:**

- Evolução → "Sono" → "Histórico", com 7, 30 e 90 dias. Treinos, sono e as quatro perguntas aparecem em faixas alinhadas pela data, cada uma na sua escala. Em 90 dias, cada barra é a média de uma semana, de segunda a domingo.
- Tocar em uma barra, ou usar os botões de anterior e próximo, mostra os valores daquele dia ou semana. O leitor de tela deve usar os textos e os botões, não as barras.
- Dia sem registro fica vazio e não entra na média, que sempre informa quantos dias usou. Com menos de um quarto dos dias registrados, e nunca menos de quatro, o app diz que ainda são poucos para ver uma tendência.
- A média das respostas aparece como a palavra mais próxima, e não como número, para não parecer nota. O app não calcula relação entre sono, respostas e treinos.
- Dois registros de sono sobrepostos ficam fora da média até a pessoa escolher um.
- Entram só treinos encerrados e com alguma série feita, no dia em que começaram.
- Nada novo é coletado, e o banco e a API não mudaram.

**Evidência:** 157 testes do app, 69 da API, teste da Beta, TypeScript e exportações Android e web. Na versão web, em 375 px e com dados fictícios de 80 dias: os três períodos, toque na barra, navegação por dia e por semana, servidor fora do ar e conta sem registros. **Falta conferir em Android real**, com TalkBack e fonte grande.

## Onde os dados ficam

| Opção | Vantagem | Desvantagem |
| --- | --- | --- |
| **Conta e aparelho** (recomendo) | Não se perde ao trocar de celular e já tem exportação, exclusão e envio posterior | Dado de saúde no servidor: exige mais cuidado |
| Só no aparelho | Menor exposição | Trocar de celular ou reinstalar apaga tudo, e o painel da Etapa 11 fica limitado àquele aparelho |

Recomendo a primeira porque o valor está no histórico longo, e as medidas corporais já funcionam assim. Limitações físicas continuam com a proposta de ficar só no aparelho.

**Problema resolvido na entrega 1:** o servidor guarda um resumo técnico de cada envio, por até 180 dias, para não duplicar. O resumo não mostra o conteúdo. Mas, com só cinco respostas possíveis, quem tivesse acesso ao banco poderia testar combinações e **descobrir a resposta mesmo depois de excluída**. Cada envio passou a incluir um valor aleatório que não fica guardado. As medidas corporais tinham uma versão mais difícil do mesmo problema e receberam a mesma correção.

## Autorização

Duas finalidades separadas, cada uma pedida só ao abrir a função. Recusar não limita o resto do app. Textos propostos:

> **Sono:** Autorizo o Fit Sphere a guardar meus horários de sono e como avaliei cada noite, neste aparelho e na minha conta, para mostrar meu histórico. Esses dados podem revelar informações de saúde. Eles não são enviados à IA nem mostrados a outros usuários. Posso retirar esta autorização quando quiser e escolher se os registros já salvos são apagados.

> **Check-in:** Autorizo o Fit Sphere a guardar o que eu informar sobre disposição, cansaço, estresse e recuperação, neste aparelho e na minha conta, para mostrar meu histórico. Esses dados podem revelar informações de saúde. Eles não são enviados à IA nem mostrados a outros usuários. Posso retirar esta autorização quando quiser e escolher se os registros já salvos são apagados.

- O servidor sempre confere a autorização, porque nenhuma versão instalada usa essas funções.
- Usar esses dados na IA, no Readiness ou no ajuste de treinos exige um novo pedido.
- Precisam de revisão jurídica antes do lançamento.

## Limites de saúde e regras das lojas

- **Anvisa:** a RDC 657/2022 deixa fora os softwares de bem-estar. Nas [perguntas e respostas de 2022](https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2022/software-como-dispositivo-medico-perguntas-e-respostas), a agência trata exercícios por meta de desempenho como bem-estar, mas exercícios ligados a **dores, postura ou tratamento** como possível dispositivo médico. Por isso, este plano não pergunta sobre dor nem recomenda nada a partir das respostas.
- Li esse documento só em trechos da busca. Em 24/12/2026 saiu uma [nova versão](https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2026/anvisa-publica-nova-versao-de-perguntas-e-respostas-sobre-software-como-dispositivo-medico). Em 02/01/2027, li os trechos sobre exercícios e bem-estar, que mantêm essa separação. O resumo e os pontos para a revisão jurídica estão no [plano da Etapa 15](FIT_SPHERE_ASSISTANT_ACADEMY_PLAN.md#um-achado-que-vale-para-outras-etapas).
- **Atenção à Etapa 7:** o aviso de exercícios por região do corpo com limitação pode se aproximar dessa fronteira. Incluir a pergunta na mesma revisão, antes de programá-lo.
- **Google Play:** todo app publicado preenche a [declaração de saúde](https://support.google.com/googleplay/android-developer/answer/14738291), que tem categorias de sono e de estresse. A [política](https://support.google.com/googleplay/android-developer/answer/16679511) pede política de privacidade pública, aviso de que o app não é dispositivo médico e a orientação de procurar um profissional.
- **No app:** "O Fit Sphere não faz diagnóstico. Se o cansaço, o estresse ou o sono ruim persistirem, procure um profissional de saúde." O texto fica sempre na tela, e não aparece como reação a uma resposta.

## Mudanças técnicas

- **Banco:** duas tabelas novas. Sono: início, fim, fusos, minutos acordado, qualidade e origem. Check-in: dia local e quatro respostas que podem ficar vazias, com um registro por pessoa e dia.
- **API:** leitura por período e gravação com chave contra duplicidade. A retirada da autorização passa a poder apagar também esses registros.
- **Dois aparelhos:** no check-in, juntar respostas diferentes do mesmo dia; na mesma pergunta, vale a mais recente. Limite conhecido: um check-in excluído pode voltar em parte, se outro aparelho enviar depois uma resposta mais antiga feita sem internet. No sono, um período que se sobrepõe a outro pede escolha e não apaga nenhum.
- **App:** cópia local separada por conta, com fila própria. Uma falha aqui não atrasa o envio de treinos.
- **Conta:** as tabelas entram em "Baixar meus dados", na exclusão da conta e no aviso ao sair.
- **Publicação:** banco, depois API e depois APK. Cada passo com sua autorização.

## Fora desta etapa

- Relógio, Health Connect e detecção automática do sono (Etapa 10).
- Nota de prontidão e painel integrado (11).
- Mudança automática de carga ou de rotina (13).
- Fases do sono, ronco, frequência cardíaca e gravação de áudio.
- Esforço percebido do treino inteiro. É útil, mas pertence ao registro do treino. Pode ser uma melhoria separada.

## Decisões do responsável

1. Guardar na conta e no aparelho. **Aprovado em 31/12/2026.**
2. As quatro perguntas do check-in. **Aprovado em 31/12/2026;** as escalas ainda precisam de revisão profissional.
3. Duas autorizações separadas. **Aprovado em 31/12/2026;** os textos ainda precisam de revisão jurídica.
4. Idade mínima do app, já pendente na [política](FIT_SPHERE_PRIVACY_POLICY_DRAFT.md).
5. Indicar quem revisa as escalas e os textos de saúde antes do lançamento.
6. Adiantar o código. **Aprovado em 31/12/2026 para as três entregas.**

As decisões 4 e 5 não impedem o desenvolvimento, mas são necessárias antes do lançamento.

## Aceite

- Registrar, corrigir e excluir sem internet; fechar o app e conferir que o envio não duplica nem perde nada.
- Mudar o fuso do aparelho não muda o horário nem o dia de uma noite já registrada.
- Noite que atravessa a meia-noite, cochilo, sobreposição e dia incompleto aparecem corretamente.
- Resposta vazia nunca vira zero nem entra na média.
- Sem autorização, nada é gravado. Retirar a autorização bloqueia novos registros, e apagar vale também no servidor.
- Uma pessoa não vê os dados de outra, nem no mesmo aparelho.
- O treino do dia abre e funciona igual com o check-in vazio, recusado ou com falha.
- Migrações testadas em banco vazio e com dados.
- Conferência em Android real, com TalkBack e lembrete, e revisão profissional das escalas.
