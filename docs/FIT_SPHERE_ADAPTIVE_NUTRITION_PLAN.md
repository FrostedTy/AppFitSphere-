# Etapa 14 • Nutrição adaptativa, plano

Situação em 02/01/2027: **plano aprovado. As partes 1 a 3 estão prontas só no código.** A parte 3 fica desligada no servidor. O documento da parte 4 está escrito, sem parecer. Não substitui revisão de nutricionista nem jurídica.

## Recomendação

Começar pela **parte 1**, a semana alimentar. Ela mostra se as metas que a pessoa escolheu combinam com o que ela registra, sem calcular meta nova e sem usar o peso. As partes seguintes dependem dela, porque uma sugestão feita com dias pela metade sairia errada.

| Parte | O que a pessoa ganha | Banco | Depende de |
| --- | --- | --- | --- |
| 1. Semana alimentar | Marcar o dia como completo e comparar a média com as próprias metas | Migração | Aprovada e feita só no código |
| 2. Ideia de refeição | Ver quais das próprias refeições cabem no que falta do dia | Migração | Aprovada e feita só no código |
| 3. Ajuste de calorias pelo peso | Sugestão pequena, com motivo e confirmação | Migração | Feita só no código e desligada. Público só depois do nutricionista |
| 4. Documento para nutricionista | Regras e exemplos em um só lugar | Não muda | Documento pronto. Falta o parecer |

As partes 1 a 3 são regras fixas, sem IA e sem custo por uso. Cada uma é aprovada, testada e enviada em separado. Nenhuma gera APK nem atualiza a Beta.

## O que já existe

- Diário com calorias e macronutrientes, em que valor não informado nunca vira zero.
- Metas digitadas pela pessoa, sem sugestão do app.
- Refeições recentes e favoritas, tabela TACO e uso sem internet.
- Peso, com autorização própria.

**O que faltava:** o app não sabia se o dia foi registrado por inteiro, o que a parte 1 resolve. Ele também não guarda altura, idade nem sexo, e o objetivo do perfil trata só de treino.

## O que as fontes dizem

Li os resumos, não os artigos completos.

| Fonte | O que encontrou | O que muda no plano |
| --- | --- | --- |
| [Revisão de 59 estudos](https://pubmed.ncbi.nlm.nih.gov/31920966/) e [meta-análise de 31](https://pubmed.ncbi.nlm.nih.gov/33564834/) | As pessoas registram menos do que comem. Na segunda, a diferença média ficou entre cerca de 315 e 820 kcal por dia, conforme o método | Nunca tratar a média registrada como o que a pessoa realmente come |
| [Fórmula de Mifflin-St Jeor](https://pubmed.ncbi.nlm.nih.gov/2305711/) e [revisão das fórmulas](https://pubmed.ncbi.nlm.nih.gov/15883556/) | É a que mais acerta entre as comparadas, mas pode errar bastante em uma pessoa. Pede peso, altura, idade e sexo | Não usar fórmula agora. Evita pedir três dados novos |
| [Revisão de 49 estudos sobre proteína](https://pubmed.ncbi.nlm.nih.gov/28698222/) | Em adultos saudáveis que treinam força, acima de cerca de 1,6 g por kg por dia não houve ganho extra de massa magra | Dúvida para o nutricionista. O app não sugere proteína por enquanto |
| [Estudo com 24 atletas de elite](https://pubmed.ncbi.nlm.nih.gov/21558571/) | Perder 0,7% do peso por semana preservou mais a massa magra do que planejar 1,4%. [Depois de um ano](https://pubmed.ncbi.nlm.nih.gov/21896944/), não houve diferença | Referência de ritmo, com pouca força para o público geral |
| [Estudo com universitários](https://pubmed.ncbi.nlm.nih.gov/28214452/) e [com pessoas com transtorno alimentar](https://pubmed.ncbi.nlm.nih.gov/28843591/) | Contar calorias apareceu ligado a mais sintomas. Não prova causa. Um [estudo de 12 meses](https://pubmed.ncbi.nlm.nih.gov/29951219/) com adultos com obesidade não achou piora | Tudo opcional, sem culpa, sem pontos e fácil de desligar |

## Parte 1: semana alimentar

- **Dia completo:** um botão no diário, "Registrei tudo o que comi neste dia". Só a pessoa marca; o app não adivinha pela quantidade de refeições. Dá para desmarcar, e excluir ou mudar uma refeição avisa que o dia estava marcado.
- **Resumo:** média das calorias e dos macronutrientes nos dias completos dos últimos 7 e 28 dias, ao lado das metas. Cada média diz quantos dias entraram.
- **Dados insuficientes:** com menos de 4 dias completos em 7, o app mostra os dias e diz que ainda não dá para comparar.
- **Valor não informado:** se faltar a proteína de uma refeição, aquele dia sai da média de proteína, não da de calorias.
- **Rever a meta:** se a média ficar mais de 15% distante da meta por 2 semanas seguidas, um cartão mostra os dois números e oferece "Editar minhas metas" ou "Deixar como está". O app **não preenche** um número e não diz qual dos dois está certo.
- **Recusar:** o cartão some por 4 semanas. Há também "Não mostrar mais".
- Funciona sem internet, com a mesma fila do diário.

**Banco:** uma tabela pequena com a pessoa e o dia marcado. Ela entra em "Baixar meus dados" e na exclusão da conta.

**Como ficou (só no código)**

- O botão fica abaixo do total do dia e só aparece em dia com refeição. Dia marcado que ficou sem refeições não entra na média.
- Hoje só entra no período depois de marcado. Antes disso, os 7 dias terminam ontem.
- O mínimo de 4 dias vale também para 28 dias e para cada nutriente. Sem isso, não há média.
- O cartão de rever metas exige as duas semanas do mesmo lado, acima ou abaixo da meta. Uma semana alta e outra baixa não contam.
- Depois de mudar qualquer meta, inclusive a de água, o cartão espera duas semanas.
- A resposta "Deixar como está" ou "Não mostrar mais" fica só no aparelho. O aviso pode ser religado no cartão da semana.
- Se dois aparelhos marcarem e desmarcarem o mesmo dia, vale a decisão mais recente. Por isso a tabela guarda também o dia desmarcado e a data da decisão.
- Uma versão antiga do app pode mudar uma refeição sem avisar que o dia estava marcado.
- O recurso fica escondido enquanto o servidor não o conhecer, para não travar a fila do diário.

Os 4 dias e os 15% continuam sendo proposta minha, à espera do nutricionista.

**Evidência:** 109 testes da API em banco isolado, com a migração em banco vazio e com dados; 207 testes do app; TypeScript; exportações Android e web. Na versão web, com contas fictícias: marcar, desmarcar sem servidor e reabrir, resposta perdida reenviada sem duplicar, excluir refeição em dia marcado, médias de 7 e 28 dias, as três respostas do cartão, mudança de meta, dia anterior e segunda conta sem ver nada. **Falta conferir em Android real.**

**Publicação:** a migração `20270101210000_complete_days` só acrescenta uma tabela. A ordem é banco, API e app. Os apps já instalados ignoram os campos novos.

## Parte 2: ideia de refeição

- A pessoa toca em "O que cabe agora?". O app compara o que falta das metas com as **refeições que ela já registrou ou favoritou** e mostra até 3, com os valores e o motivo.
- Tocar em uma ideia abre o rascunho do diário, editável. Nada é salvo sozinho.
- O app não inventa receita, não monta dieta e não manda comer menos. Se a meta do dia já foi atingida, ele não sugere compensar.
- **Alimentos a evitar:** a pessoa pode marcar palavras, como "camarão", sem dizer o motivo. As refeições com essas palavras saem das ideias.
- **Aviso fixo:** isso não protege contra alergia. O app lê só o texto registrado e não conhece todos os ingredientes.
- Sem metas ou sem refeições anteriores, o app explica o que falta. Funciona sem internet e sem IA.

**Como ficou (só no código)**

- O botão aparece só no dia de hoje. É preciso ter meta de calorias, carboidratos ou gorduras.
- Uma refeição cabe quando não passa do que falta em nenhuma dessas três metas. **A proteína não elimina a refeição**: o app só avisa quando passa.
- Com meta de calorias, refeição sem calorias informadas não aparece. Se faltar outro valor, o app diz o que não deu para conferir.
- Se uma refeição de hoje estiver sem calorias, o app pede para corrigir, porque não sabe quanto falta.
- Ordem: primeiro o que não foi comido hoje, depois o que deu para conferir por inteiro, a refeição habitual do horário, as favoritas e as mais recentes.
- Palavras a evitar ignoram acento, plural e gênero, e conhecem alguns nomes regionais, como aipim. Na dúvida, deixam refeições a mais de fora. O app diz quantas saíram.
- São até 30 palavras de até 40 letras, guardadas na conta. Entram em "Baixar meus dados" e na exclusão da conta. Se dois aparelhos mudarem a lista, vale a mudança mais recente.
- A busca cobre as refeições guardadas no aparelho, em geral dos últimos 60 dias, e as favoritas.
- O recurso fica escondido enquanto o servidor não o conhecer.

**Evidência:** 110 testes da API em banco isolado, com a migração em banco vazio e com dados; 214 testes do app; TypeScript; exportações Android e web. Na versão web, com contas fictícias: ideias com o motivo, palavra sem acento tirando "Camarões", palavra removida sem servidor, resposta perdida reenviada sem duplicar, rascunho editável sem salvar sozinho, meta atingida e segunda conta sem ver nada. A ordem das ideias mudou depois do ensaio e foi conferida só por teste automático. **Falta conferir em Android real.**

**Publicação:** a migração `20270101230000_avoid_foods` só acrescenta duas colunas. A ordem é banco, API e app. Os apps já instalados ignoram o campo novo.

Receitas, cardápio da semana e lista de compras continuam na Etapa 17.

## Parte 3: ajuste de calorias pelo peso

É a parte mais delicada. Seria feita **desligada no servidor** e só chegaria ao público depois do parecer do nutricionista.

**Autorização nova.** A autorização atual permite guardar o peso "para mostrar minha evolução", não para calcular calorias. Seria preciso um texto próprio, separado, que a pessoa possa retirar quando quiser. Recusar não muda nada no resto do app.

**Como funcionaria**

1. A pessoa escolhe a intenção: manter, ganhar devagar ou perder devagar.
2. O app olha 14 dias e exige ao menos 10 dias completos e 3 pesagens em cada semana. Sem isso, só diz o que falta.
3. Compara a média de peso da primeira semana com a da segunda. Uma pesagem isolada não conta.
4. Mostra uma sugestão com o motivo. A pessoa aceita, edita ou recusa, e pode desfazer.

| Intenção | Variação do peso por semana | Sugestão |
| --- | --- | --- |
| Manter | Até 0,25% para cima ou para baixo | Manter a meta |
| Manter | Fora dessa faixa | Um passo para compensar |
| Ganhar devagar | De 0,1% a 0,25% para cima | Manter a meta |
| Perder devagar | De 0,25% a 0,5% para baixo | Manter a meta |
| Ganhar ou perder devagar | Fora da faixa | Um passo para aproximar dela |
| Qualquer uma | Queda acima de 0,7% | Nunca sugere menos. Oferece um passo para cima e recomenda um profissional |

- **Um passo:** 5% da meta atual, arredondado para 50 kcal, com máximo de 150 kcal. Depois de uma mudança, espera mais 14 dias.
- **Sem meta de calorias:** a pessoa define a própria meta antes. O app não propõe um número inicial.
- **Mínimo:** enquanto o nutricionista não definir um limite, o app **não sugere reduzir calorias**. Ele só mostra a tendência.

Os percentuais, os prazos e o tamanho do passo são **proposta minha**. Nenhuma fonte acima define esses números.

**Quem não deve usar:** menores de 18 anos, grávidas, quem amamenta, quem tem ou teve transtorno alimentar e quem segue dieta por orientação de saúde. O app mostraria a lista e pediria uma confirmação geral de que nada dela se aplica. Ele não perguntaria nem guardaria qual item se aplica.

**Limite conhecido:** se a pessoa registra sempre um pouco a menos, o ajuste pelo peso ainda pode funcionar, porque o app compara a pessoa com ela mesma. Se o registro muda de uma semana para outra, a sugestão pode sair errada. Água, sal, ciclo menstrual e mudança de treino também mexem com o peso.

**Como ficou (só no código)**

- **Desligado por padrão.** Só funciona com `CALORIE_SUGGESTIONS=true` no servidor e com o [limite de meta baixa](#aviso-de-meta-muito-baixa) preenchido no código. Desligado, só aparece para quem ainda tem autorização a retirar ou histórico a apagar.
- Fica em Nutrição, abaixo das metas, e só abre quando a pessoa toca.
- A autorização e a confirmação da lista ficam em um texto só. O botão de autorizar só libera depois do toque em "Nada da lista se aplica a mim".
- O servidor calcula e confere de novo antes de salvar. Sem a autorização, ou se a autorização das medidas foi retirada, ele não lê o peso para isso.
- A intenção e o "Agora não" ficam só no aparelho. "Agora não" esconde a sugestão por 14 dias.
- O histórico guarda a intenção e a meta antes, sugerida e salva. Não copia o peso. Entra em "Baixar meus dados" e na exclusão da conta.
- A pessoa pode editar a sugestão entre a meta atual e 150 kcal a mais. Outro valor continua em Minhas metas.
- Desfazer só vale enquanto a meta ainda é a que foi salva ali. Mudar qualquer meta, inclusive a de água, ou desfazer, reinicia a espera de 14 dias.
- **Precisa de internet**, ao contrário das outras partes. Com registros aguardando envio, o app não compara.

Regras que acrescentei ao plano, também à espera do nutricionista:

- As 3 pesagens contam por **dia diferente**. Várias no mesmo dia viram uma média.
- Dia completo com alguma refeição sem calorias não entra nos 10 dias.
- Se a média registrada ficar a mais de 15% da meta, o app não sugere número, porque a meta não explicaria o peso.
- O aviso de queda rápida aparece mesmo sem meta ou sem dias completos suficientes.
- O passo mínimo é 50 kcal.

**Evidência:** 118 testes da API em banco isolado, com 7 só para as regras; 216 testes do app; TypeScript; exportações Android e web. Um teste percorre quedas e aumentos de até 3% nas três intenções e confere que nunca sai meta menor. Na versão web, com contas fictícias: autorizar só depois da confirmação, as três intenções, "Agora não", resposta perdida reenviada sem duplicar, desfazer, queda rápida, sem servidor, registro aguardando envio, retirar mantendo o histórico, apagar com a função desligada e segunda conta sem ver nada da primeira. Editar o valor sugerido foi conferido só por teste automático. **Falta conferir em Android real.**

**Publicação:** a migração `20270102010000_calorie_adjustments` cria uma tabela e aceita a nova autorização. A ordem é banco, API e app, com a chave desligada. Os apps já instalados ignoram o campo novo.

## Parte 4: documento para nutricionista

Escrito em 02/01/2027, no mesmo formato do documento da Educação Física, separado dele e fora do repositório. Ainda sem respostas. **Estar pronto não é estar aprovado:** a parte 4 só termina com o parecer.

- **Conteúdo:** 25 regras (5 da semana, 7 das ideias e 13 do ajuste) e 25 exemplos (5, 6 e 14), todos com campo de parecer; os textos do ajuste; as fontes, dizendo que só os resumos foram lidos; e um parecer final separado por parte.
- **Conferência:** os exemplos foram calculados pelas regras reais e comparados com o texto.
- **Caso em destaque:** com meta de 900 kcal e peso na faixa, o app sugere manter 900 kcal, sem aviso. O limite que evita isso está vazio, à espera do número; é a primeira dúvida do documento. **Não ligar a parte 3 antes de resolver isso.** O [aviso](#aviso-de-meta-muito-baixa) está abaixo.
- O parecer vale para o ajuste de calorias versão 2. Se uma regra mudar antes da revisão, atualizar o documento.

Perguntas feitas, reunidas em nove dúvidas no documento:

1. Qual o mínimo de calorias, e ele exige altura, idade e sexo?
2. As faixas, os prazos e o passo da parte 3 servem?
3. O app deve sugerir proteína por peso? Para quem?
4. O desvio de 15% e os 4 dias completos da parte 1 servem?
5. Os textos podem incentivar restrição exagerada?
6. Quem deve ser excluído, e o que o app mostra a essa pessoa?
7. Na parte 2, está certo a proteína não eliminar uma refeição, e as outras metas sim?
8. As regras que acrescentei à parte 3 estão certas: 15% de distância da meta, pesagens em dias diferentes e passo mínimo de 50 kcal?
9. Existe uma meta atual tão baixa que o app deva avisar ou recusar? Hoje ele aceita qualquer meta digitada.

**Para a revisão jurídica:** a [Lei 8.234/1991](https://www.planalto.gov.br/ccivil_03/leis/1989_1994/l8234.htm) reserva aos nutricionistas a assistência nutricional a pessoas sadias ou enfermas em consultório e a prescrição de dietas para enfermos. Ela não fala de aplicativos. Confirmar se sugerir calorias ou refeições pode ser entendido assim.

## Aviso de meta muito baixa

Situação em 02/01/2027: **partes A e B prontas só no código, com o limite vazio.** Enquanto ele estiver vazio, nenhum aviso aparece. O número é decisão do nutricionista, e este plano não propõe um.

**O problema, que continua até o limite ser preenchido**

- Minhas metas aceita qualquer número inteiro de calorias acima de zero.
- O ajuste pelo peso, desligado, pode dizer "manter a meta de 900 kcal" ou subir só 50, sem comentar que ela é baixa.
- Com uma meta muito baixa, a ideia de refeição responde cedo que a meta foi atingida e deixa de mostrar refeições.

**O que a pessoa veria**

| Onde | Com a meta abaixo do limite |
| --- | --- |
| Minhas metas, ao salvar | Uma mensagem e dois botões: "Corrigir" e "Salvar assim mesmo". Só aparece se a meta de calorias mudou |
| Minhas metas, com meta antiga já salva | A mesma mensagem ao abrir o editor. Sem notificação e sem aviso no Início |
| Ajuste pelo peso | Nunca sugere manter nem propõe número. Explica que não compara com essa meta e indica um profissional. O aviso de queda rápida continua |
| Ideia de refeição | Não diz que a meta foi atingida nem que nada cabe. Mostra a mensagem e o caminho para rever a meta |

Texto proposto, também para o nutricionista avaliar:

> Essa meta é baixa para a maioria dos adultos. Se foi um engano, corrija. Se um profissional indicou esse valor, siga a orientação dele. Se não, vale conversar com um nutricionista ou médico antes de usar essa meta.

**Cuidados no desenho**

- **Avisar, sem impedir.** A pessoa pode ter orientação profissional, e um bloqueio a levaria a digitar outro número só para passar.
- **Não mostrar o limite.** Ele poderia virar alvo. Quem testar valores ainda consegue descobrir.
- **Sem vermelho, sem previsão de peso e sem repetir.** Um aviso mal feito pode piorar o problema, como mostra a fonte abaixo.
- **Sem dado novo.** O app não pergunta sexo, idade ou altura, não pergunta o motivo e não guarda que o aviso apareceu ou foi ignorado.
- **Não avalia o que a pessoa comeu.** O aviso olha só a meta digitada. Registro baixo pode ser só registro incompleto.

**Como funcionaria**

- O limite fica em um só lugar, no servidor, junto das regras do ajuste, e nasce **vazio**. O diário entrega o valor ao app, que o guarda para avisar também sem internet. Mudar o número depois não exige novo APK.
- Com o limite vazio, nenhum aviso aparece, e o ajuste pelo peso **não liga**, mesmo com `CALORIE_SUGGESTIONS=true`. Assim ninguém o liga por engano antes do parecer.
- A regra do ajuste passa para a versão 2. O servidor também recusa salvar uma sugestão quando a meta atual está abaixo do limite.
- Não muda o banco. A ordem é API e depois app. Os apps já instalados ignoram o campo novo e continuam sem aviso.

**O que as fontes dizem**

| Fonte | O que encontrou | O que muda no plano |
| --- | --- | --- |
| [Entrevistas com 24 universitárias com comportamentos de transtorno alimentar](https://pmc.ncbi.nlm.nih.gov/articles/PMC8485346/), lida em parte | Uma participante conta que a previsão de peso do app por comer pouco a fazia comer menos ainda. Outra achou esse tipo de mensagem um gatilho | Mensagem neutra, sem previsão e sem repetição |
| [Estudo de um app de emagrecimento](https://pmc.ncbi.nlm.nih.gov/articles/PMC5658641/), lido em parte | Em uma mensagem do fórum, uma pessoa conhecia o mínimo de 1.200 e 1.500 kcal e mesmo assim comia cerca de 900, o valor que o app lhe dava | Um limite conhecido não basta para proteger |
| [Diretriz britânica NG246](https://www.nice.org.uk/guidance/ng246/chapter/physical-activity-and-diet), **página não aberta**, só o resumo da busca | Dietas de 800 a 1.200 kcal e abaixo de 800 kcal ficariam para serviços especializados | Ponto de partida para a conversa com o nutricionista. Não é o limite do app |

Não encontrei estudo que mostre que esse tipo de aviso protege as pessoas.

**Partes**

| Parte | O que faz | Depende de |
| --- | --- | --- |
| A. Perguntas | Acrescentar as perguntas abaixo à primeira dúvida do documento do nutricionista | Feita em 02/01/2027 |
| B. Código | Aviso, ajuste e ideias prontos, com o limite vazio. Testes com um limite fictício, só nos testes | Feita só no código em 02/01/2027 |
| C. Limite | Preencher o número, ajustar o texto e conferir em Android real | Parecer do nutricionista |

**Como ficou (só no código)**

- O limite é `limits.lowGoal`, em `backend/src/nutrition/adjust.js`. Um teste falha se ele for preenchido, para que a mudança seja consciente.
- No editor, digitar outro valor tira o aviso. Salvar pergunta de novo se o novo valor também for baixo.
- Nas ideias, o botão "Rever minhas metas" abre o editor que fica mais abaixo na mesma tela.
- O total do dia e o Início continuam mostrando a meta, sem comentário.

**Evidência:** 120 testes da API em banco isolado, 218 do app, TypeScript e exportações Android e web. Na versão web, com conta fictícia e limite fictício de 1.000 kcal: limite vazio sem aviso e sem ajuste, meta antiga baixa, mudança só da água, valor exato, corrigir, cancelar, salvar sem servidor, resposta perdida reenviada sem duplicar, ideias, ajuste com e sem queda rápida e limite esvaziado com a tela aberta. **Falta conferir em Android real, com leitor de tela e letra grande.**

**Perguntas para o nutricionista**

1. Um limite só para todos serve, ou ele precisa variar por sexo, idade ou altura? O app não guarda esses dados.
2. Avisar basta, ou abaixo de algum valor o app deve recusar a meta?
3. O app deve mostrar o número do limite?
4. O texto proposto está certo, inclusive para quem tem ou teve transtorno alimentar?
5. O app deve dizer algo quando a média registrada é muito baixa, mesmo com uma meta normal?

**Aceite**

- Com o limite vazio, metas e ideias funcionam como hoje, e o ajuste não liga.
- Abaixo do limite, salvar exige o segundo toque. No valor exato ou acima, não há aviso.
- Mudar só proteína ou água não repete o aviso.
- O ajuste nunca diz "manter" nem propõe número abaixo do limite, mas continua avisando sobre queda rápida.
- O aviso funciona sem internet depois de uma conexão, com leitor de tela e letra grande.

## Fora desta etapa

- IA para decidir metas ou refeições.
- Jejum, dietas com nome, suplementos, remédios e exames.
- Usar sono, check-in, relógio ou gasto do treino para mudar a comida.
- Nota alimentar, sequência de dias, ranking ou comparação com outras pessoas.
- Meta de água sugerida.

## Privacidade

- O diário pode revelar informação de saúde. A dúvida já está no [rascunho da política](FIT_SPHERE_PRIVACY_POLICY_DRAFT.md).
- Partes 1 e 2 não usam peso nem enviam nada a terceiros.
- A palavra a evitar também pode sugerir alergia ou religião. Entra na revisão jurídica, em "Baixar meus dados" e na exclusão da conta.
- Retirar a autorização da parte 3 para as sugestões na hora e permite apagar o histórico delas.

## Riscos

| Risco | Resposta |
| --- | --- |
| Dia incompleto marcado como completo | Mostrar quantos dias entraram e permitir corrigir |
| Incentivar restrição | Sem elogio por comer menos, sem compensação e sem redução antes do parecer |
| Meta mudada em dois aparelhos | Manter a regra atual: vale a mudança mais recente, e a sugestão antiga é descartada |
| Confiar demais no número | Dizer sempre de onde veio e que é aproximado |
| Ampliar a nutrição antes de aprovar os treinos | A regra do projeto dá prioridade aos treinos. Cada parte só começa com a sua autorização |

## Aceite

- Dia não marcado nunca entra na média, e valor ausente nunca vira zero.
- Nenhuma meta muda sem um toque de confirmação.
- Com poucos dados, o app diz o que falta e não sugere.
- Refeição com palavra a evitar não aparece nas ideias, com ou sem acento.
- Sem a autorização da parte 3, o peso não é lido para esse fim.
- Queda rápida de peso nunca gera sugestão de comer menos.
- Uma pessoa não vê nem altera os dados de outra. Os apps já instalados continuam funcionando.
- As partes 1 e 2 funcionam em modo avião e não duplicam ao voltar a internet. A parte 3 precisa de internet para comparar.
- Conferência em Android real e parecer do nutricionista antes do lançamento.

## Decisões do responsável

1. ~~Aprovar o plano e começar pela parte 1.~~ Aprovado em 01/01/2027; parte 1 feita só no código.
2. ~~Aprovar a parte 2, a ideia de refeição.~~ Aprovada em 01/01/2027; feita só no código.
3. ~~Fazer a parte 3, desligada e sem sugerir reduzir calorias.~~ Pedida em 01/01/2027; feita só no código.
4. Escolher o nutricionista e enviar o documento. Fica para a [lista final](FIT_SPHERE_FINAL_CHECKLIST.md).
5. ~~Aprovar as partes A e B do aviso de meta muito baixa.~~ Aprovadas em 02/01/2027; feitas só no código. A parte C espera o parecer.
