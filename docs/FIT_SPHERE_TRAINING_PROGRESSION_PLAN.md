# Etapa 13 • Plano da progressão de treinos

Situação em 01/01/2027: **plano aprovado. Partes [1](#parte-1-o-que-foi-feito), [2](#parte-2-o-que-foi-feito) e [3](#parte-3-o-que-foi-feito) prontas, só no computador e desligadas.** O [documento da parte 4](#parte-4-documento-para-revisão) está pronto, mas **nenhum profissional revisou ainda**. Não substitui a revisão de um profissional de Educação Física nem a revisão jurídica.

## Resumo

O app olha os últimos treinos e responde a duas perguntas:

1. **Quanto usar na próxima vez?** Subir, manter ou baixar a carga de cada exercício, com o motivo.
2. **E se eu perdi um treino?** Como encaixá-lo na semana, sem bagunçar a ficha.

**Recomendo regras, sem IA**, como na [Etapa 12](FIT_SPHERE_WORKOUT_GENERATION_PLAN.md): grátis, explicáveis e testáveis. O app só sugere. A ficha muda apenas quando a pessoa confirma, e dá para desfazer.

**Exemplo.** Ficha: supino, 3 séries de 8 a 12. Nos dois últimos treinos, a pessoa fez 12, 12 e 12 com 40 kg. O app sugere 42,5 kg, voltando a mirar 8 repetições, e explica: "Você chegou a 12 em todas as séries, em dois treinos seguidos."

## O que já existe

| Peça | Situação |
| --- | --- |
| Séries feitas | Carga, repetições, tempo e, se a pessoa abrir "Opções da série", o esforço |
| Meta de cada série | Faixa de repetições e carga, na ficha e na cópia guardada em cada treino |
| Comparação | Gráficos, recordes e "Último treino". Nenhuma sugestão de carga |
| Treino temporário | Dá para mudar a meta só naquele treino, sem mexer na ficha |
| Escolher outro treino | Já dá para fazer hoje o treino de outro dia |

## O que a conferência do código mostrou

1. **O esforço quase nunca será informado.** O campo fica escondido. A regra precisa funcionar só com carga e repetições.
2. **As fichas sugeridas pelo app nascem sem carga.** A primeira ajuda é guardar a carga que a pessoa usou, não aumentar.
3. **Não existe versão anterior da ficha guardada.** O número da versão sobe, mas o conteúdo antigo se perde. Para poder desfazer, é preciso uma tabela nova.
4. **O app não sabe quais pesos a academia tem**, nem se a pessoa anota um halter ou os dois. Ela precisa poder corrigir o passo.
5. **Mudar qualquer coisa na ficha sobe a versão**, inclusive a carga. Para dizer "você costuma faltar às quartas", o app terá de guardar quando os dias mudaram.

## O que dizem as fontes

Para adultos saudáveis. Li os resumos dos estudos e só trechos do texto do ACSM de 2026.

- **Quando subir:** o [ACSM de 2009](https://pubmed.ncbi.nlm.nih.gov/19204579/) recomenda aumentar de 2% a 10% quando a pessoa faz 1 ou 2 repetições além da meta. Exigir dois treinos seguidos no topo da faixa é uma adaptação minha.
- **Não é obrigatório subir sempre:** o [ACSM de 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/), que atualizou o de 2009, afirma que há benefício mesmo sem progressão. O texto do app não deve pressionar.
- **Repetições também contam:** em [43 pessoas treinadas, por 8 semanas](https://pubmed.ncbi.nlm.nih.gov/36199287/), subir repetições ou subir carga funcionou de forma parecida.
- **Semana de descanso automática, não:** em [39 pessoas](https://pubmed.ncbi.nlm.nih.gov/38274324/), parar 1 semana no meio de 9 não ajudou a massa e prejudicou a força das pernas. É um estudo só, mas não sustenta impor essa pausa.
- **O esforço informado é impreciso:** uma [revisão](https://pubmed.ncbi.nlm.nih.gov/34542869/) achou erro médio de quase 1 repetição, com muita variação. Serve para segurar um aumento, não para decidir sozinho.
- **Depois de uma pausa:** uma [revisão com atletas](https://pubmed.ncbi.nlm.nih.gov/23529287/) indica que a força se mantém por até 3 semanas. Eram atletas de elite, então vale pouco para iniciantes.

## Regras da carga, versão 1

Esta é a proposta original. Mudanças depois dela: [versão 2](#parte-2-o-que-foi-feito) e [versão 3](#regras-da-carga-versão-3), a atual.

**Os números são proposta minha e precisam de revisão profissional.** O app compara os treinos feitos com a meta atual da ficha, no mesmo treino e no mesmo exercício. Só contam treinos finalizados e séries de trabalho concluídas; aquecimento não conta.

| O que aconteceu | O que o app sugere |
| --- | --- |
| Ficha sem carga, e a pessoa já treinou uma vez | Guardar na ficha a carga usada |
| Todas as séries no topo da faixa, com a mesma carga, em 2 treinos seguidos | Subir um passo e voltar ao começo da faixa |
| Dentro da faixa | Manter e tentar mais repetições |
| Mais da metade das séries abaixo do mínimo, em 2 treinos seguidos | Escolher entre manter e baixar de 5% a 10% |
| Esforço máximo informado no último treino | Manter, mesmo no topo da faixa |
| Mais de 21 dias sem fazer o exercício | Não subir. Escolher entre a última carga e cerca de 10% menos |
| Poucos dados, cargas diferentes entre as séries ou exercício repetido no mesmo treino | Nada, dizendo o porquê |

**Tamanho do passo:**

- Começa em 2,5 kg para barra, máquina e cabo, e 2 kg para halteres. A pessoa corrige, e o app lembra por exercício.
- Se o passo passar de 10% da carga, o app pede antes até 2 repetições além da faixa. Exemplo: de 10 para 12 kg são 20%.
- Nunca sugere mais de um passo por vez.

**Outros tipos de exercício:**

| Tipo | Como progride |
| --- | --- |
| Carga adicional | Como a carga comum |
| Com assistência | Ao contrário: diminui a ajuda |
| Peso corporal | Sobe a faixa de 2 em 2, até 20 repetições. Depois, só avisa |
| Por tempo | Sobe de 5 em 5 segundos, até 60 |
| Distância e exercício sem tipo definido | Sem sugestão nesta versão |

Meta com um número só, como "10 repetições", vale como topo e mínimo.

## Regras da semana, versão 1

- **Treino perdido:** um cartão mostra o que faltou nesta semana e oferece "Fazer hoje", "Deixar para outro dia" ou "Pular". Vale só para a semana atual e não muda a ficha.
- O app indica primeiro um dia livre que não repita o mesmo grupo muscular em dias seguidos. Se não houver, avisa.
- **Não acumula.** O que não coube na semana não vira dívida na próxima.
- **Falta que se repete:** se o mesmo dia falhou em 3 das últimas 4 semanas, o app pergunta se a pessoa quer trocar o dia na ficha. Só muda com confirmação.
- Só conta semanas completas desde a última mudança de dias. Sem dados, não comenta.
- Trocar o dia não muda os lembretes sozinho. O app avisa e leva à tela deles.
- Nunca usa culpa, pontos perdidos ou "você falhou".

## Como vai aparecer

1. **Durante o treino**, no cartão do exercício: a sugestão, o motivo e dois botões. **"Usar hoje"** muda só aquele treino. **"Salvar na ficha"** muda os próximos.
2. **Depois de finalizar**, uma lista com o que pode mudar na próxima vez. Cada item é aceito ou recusado em separado.
3. Dá para mudar o valor antes de aceitar.
4. Quem recusa não vê a mesma sugestão até treinar de novo.
5. **Desfazer** volta ao valor anterior. Se a pessoa já tiver mudado aquele exercício depois, o app explica e não sobrescreve.
6. Um texto fixo lembra: com dor ou mal-estar, não aumente e procure orientação. O app não pergunta nem guarda a resposta.

## Internet e sincronização

- As regras de carga ficam **no servidor**, com versão. Corrigi-las não exige novo APK.
- As sugestões são baixadas com a ficha e aparecem sem internet. "Usar hoje" funciona sem internet; "Salvar na ficha" precisa de conexão.
- Se houver no aparelho um treino mais novo daquele exercício ainda não enviado, a sugestão antiga **some** e o app diz que aguarda o envio.
- Se a ficha mudou em outro aparelho, o servidor recusa e o app mostra a versão atual. Nada é juntado às cegas.
- As regras da semana rodam no aparelho, sem internet. O dia escolhido para repor um treino fica só naquele aparelho.

## Dados

Uma tabela nova guarda cada ajuste aceito: ficha, treino, exercício ou dia, valor antes e depois, versão da regra, data e se foi desfeito. Ela não altera nada do que já existe. Entra em "Baixar meus dados" e é apagada com a conta.

## O que fica de fora

- **Sono, check-in, peso e refeições.** As pessoas autorizaram guardar sono e check-in "para mostrar meu histórico". Usá-los para mudar o treino exige novo texto de autorização e revisão profissional. Por isso, a parte de recuperação prevista para a Etapa 13 fica para depois.
- **IA.** Nada aqui precisa dela.
- Teste de carga máxima, percentual de 1RM, séries a mais, troca de exercício e semana de descanso automática.
- Reabilitação, gravidez, menores de idade e doenças.
- Mudança automática. Nenhuma ficha é alterada sem confirmação.

## Entregas

Cada uma tem autorização própria. Tudo começa só no computador.

| Parte | O que entrega | Mexe em |
| --- | --- | --- |
| 1. Regras | Cálculo da carga no servidor, com motivos, desligado e sem tela | API |
| 2. Tela da carga | Sugestão no treino, "Usar hoje", "Salvar na ficha" e desfazer | App, API e uma tabela nova |
| 3. Semana | Treino perdido e troca de dia | App e API |
| 4. Revisão profissional | Estas regras e exemplos, para aprovar ou corrigir | Documento |

- Nasce **desligado**, por uma configuração própria no servidor, separada da sugestão de ficha.
- **Uma revisão só:** se o [documento da Etapa 12](FIT_SPHERE_WORKOUT_GENERATION_PLAN.md#parte-3-documento-para-revisão) ainda não foi enviado ao profissional, vale esperar e incluir estas regras nele.
- Para ligar na Beta: autorização, cópia do banco, migração, publicação da API e novo APK. Para o público, só depois do parecer.

## Como saber que funciona

- Casos escritos à mão para cada linha das tabelas, inclusive bem no limite.
- Teste automático com milhares de históricos: nunca mais de um passo, nunca subir com poucos dados, nunca carga negativa, e mesmo histórico com a mesma resposta.
- Histórico incompleto, treino antigo sem metas, treino em conflito, envio atrasado e ficha alterada em outro aparelho.
- Duas contas: uma nunca influencia a outra.
- Aceitar duas vezes muda uma vez só. Desfazer devolve exatamente o valor anterior.
- Ligar e desligar o recurso não altera fichas nem treinos.
- Resposta do servidor em menos de 1 segundo no computador, com um ano de treinos.
- Ensaio no navegador em tamanho de celular. A conferência no aparelho entra na [lista final](FIT_SPHERE_FINAL_CHECKLIST.md).

Na [matriz de aceite](FIT_SPHERE_ACCEPTANCE.md), a Etapa 13 pede ajustar a carga, reorganizar a rotina, lidar com histórico incompleto e envio atrasado, exigir confirmação e manter a versão anterior. As partes 1 a 3 cobrem isso no código; o aceite depende da parte 4 e do celular.

## Riscos

| Risco | Como reduzir |
| --- | --- |
| Sugerir carga demais | Dois treinos no topo, um passo por vez, valor editável e revisão profissional |
| Erro de digitação virar sugestão | Exigir a mesma carga em dois treinos; na carga inicial, mostrar o valor e pedir confirmação |
| Parecer ordem de treinador | Texto "sugestão do app", motivo visível e recusa fácil |
| Perder o valor antigo da ficha | Guardar antes e depois, com desfazer |
| Mexer na tela de treino, ainda não toda aprovada no celular | Não alterar o registro das séries; só acrescentar o cartão, que some com o recurso desligado |

## Decisões do responsável

1. Aprovar **regras, sem IA**. Recomendo sim.
2. Aprovar a **parte 1**, só no servidor, desligada e sem tela.
3. Confirmar que os números valem como rascunho até a revisão profissional.
4. Juntar estas regras ao documento da Etapa 12, para uma revisão só. Recomendo sim, se ele ainda não foi enviado.

As quatro decisões foram aprovadas em 01/01/2027.

As quatro partes foram autorizadas em separado.

## Parte 1: o que foi feito

Só no computador, em 01/01/2027. Nada foi enviado, publicado ou ligado.

- **Regras versão 1** em [progression.js](../backend/src/catalog/progression.js). Para cada exercício da ficha, respondem subir, manter, guardar a carga usada, escolher ou não sugerir, sempre com o motivo.
- `GET /api/v1/plans/:id/progression` calcula a resposta com os dois últimos treinos finalizados. **Não salva nada** e não cria tabela.
- Informa em quais treinos se baseou, para o app esconder a sugestão quando houver um treino mais novo ainda não enviado.
- **Desligado por padrão.** Só funciona com `LOAD_SUGGESTIONS=true` no servidor, separado da sugestão de ficha.

**Decisões que o plano não trazia e também precisam de revisão profissional:**

- **Elástico, kettlebell e bola não têm passo.** O app diz que não sabe o próximo peso, em vez de inventar um.
- Uma pausa de mais de 21 dias **entre** os dois treinos também quebra a sequência.
- Para sugerir baixar, os dois treinos precisam ter a mesma carga. Um treino ruim depois de um aumento não basta.
- Série que faltou impede o aumento. Basta uma série com esforço máximo para segurar.
- A carga mais leve é arredondada para um peso provável. De 100 kg depois de uma pausa, 90 kg; de 40 kg, 35 kg.
- Se a ficha já pede mais, ou já está mais leve, o app não insiste.
- Com assistência, mais leve significa mais ajuda.

**Conferência:** casos à mão para as tabelas, inclusive nos limites, e 30.000 históricos sorteados: nunca mais de um passo, nunca carga negativa, nunca subir com poucos dados. Na API: duas contas separadas, treino enviado com atraso, treino aberto, aquecimento, exercício repetido e ficha intacta. Com um ano de treinos, a resposta ficou abaixo de 1 segundo no computador.

**Limites conhecidos:**

- O histórico é de cada treino da ficha. Ficha duplicada ou nova começa sem histórico, e o mesmo exercício em outro treino não conta.

## Parte 2: o que foi feito

Só no computador, em 01/01/2027. Nada foi enviado, publicado ou ligado. O banco da Beta não mudou.

**Na tela**

- **No cartão do exercício:** a sugestão, o motivo e o valor, que dá para mudar. "Usar hoje" muda só as séries que faltam naquele treino e funciona sem internet. "Voltar à meta inicial" desfaz isso.
- **"Salvar na ficha"** pede confirmação mostrando o valor antes e depois, precisa de internet e vale do próximo treino em diante. Muda só as séries de trabalho.
- **Ao finalizar,** "Para o próximo treino" lista o que aquele treino permite mudar. Se ele ainda não foi enviado, a tela diz que aguarda.
- **"Desfazer"** volta ao valor anterior. Se a pessoa mudou aquele valor depois, o app recusa e explica. O botão some depois que o exercício for feito mais duas vezes.
- **"Agora não"** esconde a sugestão até a pessoa fazer o exercício de novo. Vale só naquele aparelho.
- **Aumento do equipamento:** a pessoa corrige o passo, e o app lembra por exercício, em todas as fichas da conta.

**No servidor**

- Tabela `load_adjustments`, criada pela migração `20270101120000_load_adjustments`: ficha, treino, exercício, treino que originou a sugestão, valor antes e depois, versão da regra, data e data em que foi desfeito. A migração só acrescenta a tabela.
- `POST /api/v1/plans/:id/progression` salva e `POST /api/v1/plans/:id/progression/undo` desfaz. Os dois exigem a versão atual da ficha e uma chave. Repetir o mesmo pedido não muda a ficha outra vez.
- Ao salvar, o servidor refaz o cálculo. Se houver treino mais novo ou a sugestão tiver mudado, ele recusa.
- `PUT /api/v1/plans/progression/step` guarda o passo junto das preferências da conta, sem tabela própria.
- Os ajustes entram em "Baixar meus dados" e são apagados com a conta. Ficha e treinos sem o recurso seguem iguais.

**Regra nova, versão 2, que também precisa de revisão profissional:** se a pessoa treinou com mais do que a ficha pede e completou as séries dentro da faixa, o app oferece guardar essa carga. Sem isso, quem só toca em "Usar hoje" ficaria com a ficha para trás.

**Conferência:** conta errada, chave repetida, resposta perdida, ficha mudada em outro lugar, valor inválido, recurso desligado, desfazer duas vezes e mudança feita depois. No navegador, em tamanho de celular e com dados fictícios: usar hoje com o servidor fora do ar, salvar, desfazer, recusar, corrigir o passo, finalizar sem conexão e começar o treino seguinte sem conexão já com a meta nova.

**Limites conhecidos:**

- Falta conferir no celular. Entrou na [lista final](FIT_SPHERE_FINAL_CHECKLIST.md).
- Sem internet, o app usa a última sugestão baixada. A pausa de 21 dias só é recalculada com conexão.
- O desfazer devolve o valor mudado, e não outras mudanças feitas na ficha.
- Ligar na Beta exige esta ordem: cópia do banco, migração, API, `LOAD_SUGGESTIONS` e novo APK.

## Parte 3: o que foi feito

Só no computador, em 01/01/2027. Nada foi enviado, publicado ou ligado. O banco da Beta não mudou.

**Na tela**, em um cartão "Sua semana" abaixo do treino, no Início e em Treinos:

- **Treino sem registro:** mostra o treino e o dia, e oferece "Fazer hoje", "Deixar para outro dia" ou "Pular". Funciona sem internet e não muda a ficha.
- **Dias livres:** aparecem primeiro os que não repetem o mesmo grupo muscular na véspera ou no dia seguinte. Se todos repetirem, ou se não sobrar dia, o app diz.
- **Dia que costuma falhar:** o app pergunta se a pessoa quer trocar, sugere primeiro o dia em que ela já costuma fazer aquele treino e pede confirmação. Precisa de internet. "Manter" esconde a pergunta por 4 semanas.
- **Depois de trocar:** avisa que os lembretes não mudam sozinhos, leva até eles e oferece "Desfazer" por 14 dias.

**No servidor**

- Migração `20270101180000_day_changes`: tabela `day_changes`, com a troca e a data em que foi desfeita, e a coluna `scheduled_at` na ficha, que diz desde quando os dias valem. Ela recomeça ao criar, ativar ou mudar os dias. Nas fichas antigas, começa na última alteração.
- `GET /api/v1/plans/:id/progression` passa a trazer os treinos feitos nas últimas semanas, só com a data e o treino da ficha. O cálculo é feito no aparelho, com o fuso dele.
- `POST /api/v1/plans/:id/days` troca e `POST /api/v1/plans/:id/days/undo` desfaz. Exigem a versão atual da ficha e uma chave. Só aceitam dia sem treino. Se os dias mudaram depois, o desfazer recusa.
- Usa a mesma chave `LOAD_SUGGESTIONS`, desligada por padrão. As trocas entram em "Baixar meus dados" e são apagadas com a conta.

**Decisões que o plano não trazia e também precisam de revisão profissional:**

- Treino feito em outro dia da mesma semana conta como feito.
- Semana sem nenhum treino é tratada como pausa, e não como falha de um dia.
- Se a pessoa fez outro treino naquele dia, o dia não conta como falha.
- A troca só é sugerida com 4 semanas completas nos dias atuais, e só depois que os treinos sem registro da semana foram resolvidos.
- "Grupo repetido" olha só o grupo principal de cada exercício.

**Conferência:** os 105 testes da API e os 199 do app passaram, com 5.000 semanas sorteadas: nunca cobra um dia que ainda não passou nem oferece dia ocupado. No navegador, em tamanho de celular e com dados fictícios: encaixar e pular com o servidor fora do ar, trocar o dia com resposta perdida sem duplicar, desfazer, abrir os lembretes e, no sábado simulado, fazer e finalizar sem conexão o treino encaixado. O ensaio mostrou que trocar o dia de um treino apagava o encaixe de outro; foi corrigido.

**Limites conhecidos:**

- Falta conferir no celular. Entrou na [lista final](FIT_SPHERE_FINAL_CHECKLIST.md).
- Mudar o dia de um treino recomeça a contagem de todos os treinos da ficha.
- O app só troca para um dia livre. Inverter dois treinos continua sendo feito na ficha.
- O dia escolhido para repor fica só naquele aparelho e não cria lembrete.
- Com internet, o app vê treinos de outros aparelhos. Sem ela, avisa que pode faltar algum.
- Ligar na Beta segue a mesma ordem da parte 2, agora com duas migrações.

## Parte 4: documento para revisão

Escrito em 01/01/2027, no mesmo documento da [Etapa 12](FIT_SPHERE_WORKOUT_GENERATION_PLAN.md#parte-3-documento-para-revisão), fora do repositório. Ele ainda estava sem respostas. **Estar pronto não é estar aprovado:** a parte 4 só termina com o parecer.

- **Conteúdo novo:** regras 25 a 45 (15 de carga, 6 de semana) e 25 exemplos (19 de carga, 6 de semana), todos com campo de parecer. O parecer final separa fichas, carga e semana.
- **Cinco dúvidas destacadas:** mesma regra para iniciante e avançado; prazos e reduções na volta depois de uma pausa; redução da primeira carga pesada demais; dias seguidos ao encaixar um treino; e se o aviso de dor basta.
- **Conferência:** as sugestões dos exemplos foram calculadas pelas regras reais e comparadas com o texto.
- O parecer vale para a carga versão 3 e a semana versão 1. Se uma regra mudar antes da revisão, atualizar o documento.

## Regras da carga, versão 3

Só no computador, em 01/01/2027. Preparar o documento mostrou dois casos pouco cuidadosos, corrigidos antes da revisão. **Os números são proposta minha e precisam de revisão profissional.**

| Situação | Antes | Agora |
| --- | --- | --- |
| Mais de 21 dias parado | Última carga ou cerca de 10% menos | Igual |
| Mais de 8 semanas parado | Igual ao caso acima | Só cerca de 25% menos |
| Mais de 6 meses parado | Igual ao caso acima | Só metade |
| Primeira carga com a maioria das séries abaixo do mínimo | Guardar a carga usada | Cerca de 10% menos; 20% se fez metade das repetições ou menos |
| Ficha pede mais de 25% acima do que a pessoa usou | "Siga a ficha" ou "Mantenha" | Guardar a carga usada e subir um passo por vez |

- A última linha evita um salto: quem recomeçasse com 50 kg ouviria "Siga a ficha", que ainda pede 100 kg.
- Sem carga, depois de 8 semanas, o app orienta a começar abaixo da meta. Com assistência, mais leve significa mais ajuda.
- **Fontes, lidas só no resumo:** uma [revisão com atletas](https://pubmed.ncbi.nlm.nih.gov/23529287/) achou queda média de 14,5% na força em cerca de 7 semanas; [outra](https://pubmed.ncbi.nlm.nih.gov/23347054/), que a perda cresce com o tempo parado e é maior depois dos 65 anos. Nenhuma define quanto tirar da carga.
- **Conferência:** casos à mão nos limites de cada prazo e 30.000 históricos sorteados, sem nunca oferecer a última carga depois de 8 semanas. Passaram os 108 testes da API e os 199 do app. A tela não mudou e não foi ensaiada de novo.
- Não muda banco, rota nem app.
