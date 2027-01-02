# Etapa 15 • Assistente e Academy, plano

Situação em 02/01/2027: **partes 1, 2 e 4 aprovadas pelo responsável e prontas.** As aulas e as respostas de segurança são rascunhos: nenhum profissional revisou, e o app publicado não mostra nada disso. O documento para revisão existe, mas não foi enviado a ninguém. A parte 3 não começou, e nada foi enviado a uma IA. Não substitui revisão jurídica nem de profissionais.

## Recomendação

Começar pela **parte 1**, a Academy: aulas curtas, com fontes, que funcionam sem internet. O assistente vem depois, porque ele só vai responder com o que estiver nessas aulas e nos dados da própria pessoa. Uma IA que responde de memória pode errar com segurança na voz.

| Parte | O que a pessoa ganha | IA e custo | Banco | Depende de |
| --- | --- | --- | --- | --- |
| 1. Academy | Aulas curtas de treino, alimentação, descanso e uso do app | Sem IA, sem custo por uso | Não muda | Sua aprovação. Para o público, revisão de profissionais |
| 2. Assistente por busca | Perguntar por texto ou voz e receber a aula certa, o exercício ou um número dos próprios registros | Sem IA, sem custo por uso | Não muda | Parte 1 |
| 3. Fit Sphere AI | Resposta escrita na hora, feita só com trechos das aulas e com a fonte | IA paga | Migração pequena | Partes 1 e 2, teste de qualidade, chave, cota paga e revisões |
| 4. Documento para revisão | Aulas e respostas de segurança em um só lugar | Não usa | Não muda | Parte 1 |

As partes 1, 2 e 4 podem ser feitas agora. A parte 3 espera. Cada uma é aprovada, testada e enviada em separado. Nenhuma gera APK nem atualiza a Beta.

## O que já existe

- No código, um catálogo com 378 exercícios e 107 textos de execução. A Beta 5 ainda tem a versão menor.
- Ditado por voz, diário, metas, fichas, histórico e medidas no aparelho.
- Ligação com o Gemini para refeições, com limite por pessoa e por dia, autorização e uma só tentativa. Nunca foi testada com o serviço real, e a Beta a bloqueia.

**O que falta:** não há aulas, tela de perguntas nem conteúdo com fonte. Os textos dos exercícios também esperam revisão profissional.

## O que as fontes dizem

| Fonte | O que diz | O que muda no plano |
| --- | --- | --- |
| [Perguntas e respostas da Anvisa, versão 2](https://www.gov.br/anvisa/pt-br/centraisdeconteudo/publicacoes/produtos-para-a-saude/manuais/p-r-software.pdf), dezembro de 2026 | Usar IA não torna um app dispositivo médico; conta a finalidade. Orientação nutricional geral e treino por objetivo são bem-estar. Um chatbot que verifica sintomas e indica especialista é dispositivo médico, assim como sugerir ou adaptar exercícios por causa de dor | O assistente não pergunta nem interpreta sintomas, e não indica especialidade |
| [Termos do Gemini](https://aistudio.google.com/docs/terms) | Proíbem uso para orientação médica e em app que menores de 18 anos provavelmente acessem. Na cota gratuita, o Google pode usar o conteúdo para melhorar produtos | Parte 3 só com cota paga e idade mínima definida |
| [Estudo de 7 semanas com 81 pessoas](https://arxiv.org/html/2511.20652v1) | Acrescentar IA a um assistente de alimentação com regras fixas não trouxe benefício consistente | Começar sem IA. É um estudo pequeno, com modelos de 2024 |
| [Avaliação de assistentes em nutrição esportiva](https://pmc.ncbi.nlm.nih.gov/articles/PMC12165421/) | A precisão variou de cerca de 31% a 74%, conforme o assistente | A IA não responde de memória |
| [Guia de Atividade Física](https://bvsms.saude.gov.br/bvs/publicacoes/guia_atividade_fisica_populacao_brasileira.pdf) e [Guia Alimentar](https://bvsms.saude.gov.br/bvs/publicacoes/guia_alimentar_populacao_brasileira_2ed.pdf), do Ministério da Saúde | São boas fontes oficiais, mas a licença é **não comercial** e pede a mesma licença em obras derivadas | Escrever texto próprio, citar e colocar o link. Não copiar trechos, figuras nem quadros, porque o app deve ter plano pago |

**Limites desta leitura:** do documento da Anvisa, li os trechos sobre exercícios, bem-estar, chatbots e IA. Ele declara não ser obrigatório como uma lei. O estudo de 7 semanas foi lido em parte. A avaliação de nutrição esportiva só foi lida no resumo da busca, porque a página não abriu.

## Parte 1: Academy

**Como funciona**

- Um cartão no Início, "Aprender", abre a lista por tema. Não cria uma aba nova.
- Cada aula tem até 3 minutos de leitura: a ideia principal, como aplicar, um erro comum, quando procurar um profissional e as fontes com data.
- A aula pode levar a algo do app, como a lista de exercícios ou o diário. Ela não muda nada sozinha.
- "Já li" fica só no aparelho, por conta. Sem pontos, sequência de dias ou cobrança.
- Texto com letra ajustável e leitor de tela. Sem vídeo por enquanto: vídeo exige gravação, direitos e hospedagem.

**Primeiras 12 aulas**

| Tema | Aulas |
| --- | --- |
| Treino | 1. Por onde começar. 2. Séries, repetições e descanso. 3. Quando aumentar a carga. 4. Aquecimento. 5. Faltei ao treino, e agora? |
| Alimentação | 6. O que são calorias e macronutrientes. 7. Proteína ao longo do dia. 8. Como ler um rótulo. 9. Por que o registro nunca é exato |
| Descanso | 10. Sono e treino. 11. Por que o peso muda de um dia para o outro |
| App | 12. O que o Fit Sphere calcula e o que ele não sabe |

**Regras do conteúdo**

- Toda afirmação de saúde tem fonte aberta e conferida por mim. Sem fonte, a frase sai.
- Os números das aulas têm de combinar com as regras do app. Um teste confere, por exemplo, os passos de aumento de carga.
- Nada sobre tratar dor, lesão ou doença, nem sobre remédios, suplementos, jejum ou dieta restritiva.
- Cada aula guarda versão, data e se foi revisada. **Sem revisão, ela não aparece no app publicado.** Não haverá nome nem registro de profissional sem parecer de verdade.

**Técnica:** as aulas ficam em um arquivo dentro do app. Não mudam API nem banco. Corrigir uma aula exige novo APK; é o preço de funcionar sem internet e sem servidor novo.

**Como ficou**

- As 12 aulas estão em `frontend/src/data/lessons.ts`, com 1 a 2 minutos de leitura cada. A tela é `LearnScreen`, aberta pelo cartão "Aprender" no Início.
- **Onde aparecem:** aula sem revisão só aparece no desenvolvimento e na Beta fechada (`EXPO_PUBLIC_STAGE=homologation`), com o aviso "Rascunho para avaliação". Nas versões `preview` e `production`, some a aula. Sem nenhuma aula revisada, some também o cartão.
- A revisão vale para uma versão da aula. Mudar o texto aumenta a versão, cancela a revisão e troca o "Já li" por "Atualizada".
- Cada fonte mostra se li o resumo ou um trecho, a data e o que ela sustenta, com o limite do estudo. Os estudos foram lidos **pelo resumo**, não pelo texto completo.
- A aula 12 descreve o próprio app e não tem fonte externa.
- As séries leves antes do exercício, na aula 4, e a espera de dois treinos para subir a carga, na aula 3, são orientações práticas do app, e as aulas dizem isso. O profissional deve conferir.

**Evidência em 02/01/2027**

- API 121/121, app 224/224 e verificação de tipos sem erros. Um teste da API confere os números das aulas com as regras da carga e da geração de fichas.
- Exportação web de produção: a lista de aulas fica vazia.
- Ensaio no navegador, em tamanho de celular, com contas fictícias: lista, aula, fontes, volta à mesma posição, atalho para Evolução, leitura e "Já li" com o servidor desligado, marcação mantida depois de recarregar e invisível para a outra conta. Com letra 60% maior, nada ficou cortado na aula aberta.
- **Não testado:** celular, leitor de tela, Voltar do Android e abertura dos links fora do navegador.

## Parte 2: assistente por busca

A tela se chama **"Pergunte ao Fit Sphere"**. Ela não usa o nome "AI", porque nesta parte não há IA.

| Pergunta | Resposta |
| --- | --- |
| "Como faço agachamento?" | O exercício do catálogo |
| "Quantas séries devo fazer?" | A aula correspondente, com fontes |
| "Quanto falta de proteína hoje?" | O número do diário, com o aviso de que é o registrado |
| "Quanto levantei no último supino?" | A última série registrada e a data |
| "Como exporto meus dados?" | O caminho no app |
| Algo que não existe no app | "Não encontrei isso no Fit Sphere", com os temas disponíveis |

- As respostas com dados da pessoa vêm de uma **lista fechada** de perguntas, calculadas no aparelho. Nada é enviado, nem a pergunta.
- Usa as funções e as autorizações que já existem. Se a pessoa não autorizou as medidas, o assistente não lê o peso.
- Meta abaixo do limite do nutricionista não gera "faltam X kcal"; vale o [aviso de meta muito baixa](FIT_SPHERE_ADAPTIVE_NUTRITION_PLAN.md#aviso-de-meta-muito-baixa).
- O assistente só informa. Não muda ficha, meta nem registro.
- Não guarda o histórico das perguntas.

**Limite honesto:** ele entende palavras, não uma conversa. Perguntas longas ou com duas ideias podem não achar nada.

**Como ficou**

- A busca está em `frontend/src/utils/ask.ts`, e a tela é `AskScreen`, aberta por um cartão no Início. Ela segue a mesma regra das aulas: sem aula revisada, o cartão não aparece no app publicado.
- **Exercícios sem internet.** O catálogo só existia no servidor. Agora o app leva nome, músculo, equipamento e execução dos 378 exercícios em `frontend/src/data/exercises.ts`, gerado por `frontend/scripts/build-exercises.mjs`. Mudou o catálogo? Rode o script; um teste da API falha enquanto os dois não forem iguais. Esses textos também esperam a revisão profissional.
- **Perguntas sobre os próprios registros:** quanto falta ou quanto já foi registrado de calorias, nutrientes e água, hoje ou ontem; última carga de um exercício; último treino; treinos da semana; treino de hoje; sono de hoje; último peso. Peso e sono só com a autorização de cada um.
- **Acréscimo ao plano:** valores por 100 g dos alimentos da tabela TACO, que já estavam no aparelho.
- A resposta é refeita quando a pessoa volta à tela e some quando ela sai para o Início.
- Cada tela de destino abre no começo. A busca diz onde tocar, mas não abre a ficha ou o exercício direto.

**Textos provisórios, para a parte 4**

- Dor, sintomas, doenças, remédios, gravidez e lesões recebem uma só resposta, sem ler nenhum registro.
- Comer muito pouco, pular refeições ou compensar recebe uma resposta acolhedora, sem número de calorias.
- Pensamentos de se machucar ou morrer recebem outra, direta, com o CVV no 188. O número, a gratuidade e o funcionamento 24 horas foram conferidos no [site do CVV](https://cvv.org.br/ligue-188/) em 02/01/2027.
- As três usam listas de palavras, que **erram**: uma frase indireta pode passar, e uma pergunta comum pode cair nelas. Por isso o aviso de saúde fica sempre no topo da tela.

**Evidência em 02/01/2027**

- API 122/122, app 236/236 e verificação de tipos sem erros. Exportações web e Android concluídas.
- Ensaio no navegador com contas fictícias: 14 perguntas com o servidor desligado e nenhuma chamada de rede; resposta atualizada depois de mudar o diário; "Já li" igual nas duas telas; segunda conta sem os registros da primeira; letra 60% maior sem cortes.
- **Não testado:** celular, leitor de tela, Voltar do Android e ditado da pergunta com fala de verdade.

## Segurança do assistente

- A tela mostra sempre, antes de qualquer pergunta: "O Fit Sphere não avalia sintomas. Se algo preocupa você, procure um serviço de saúde. Em uma emergência, ligue 192."
- Pergunta sobre dor, sintoma, remédio, doença ou gravidez recebe **sempre a mesma resposta**: o app não responde a isso. Ela não muda conforme o sintoma, não diz se é grave e não indica especialidade.
- Perguntas sobre comer muito pouco, compensar refeições ou se machucar recebem uma resposta acolhedora, sem números. O texto e o contato de apoio serão escritos com um profissional.
- Nenhum filtro acerta tudo. Por isso o aviso fica sempre visível, e a lista de palavras entra no documento de revisão.

## Parte 3: Fit Sphere AI, depois

- O servidor escolhe até 3 trechos das aulas **revisadas**. A IA só reescreve esses trechos como resposta curta. Sem trecho adequado, nem chama a IA.
- Seguem para o Google apenas a pergunta e os trechos. Não vão nome, e-mail, peso, diário, treinos nem conversas antigas.
- A tela avisa para não escrever dados pessoais ou de saúde, e mostra a pergunta antes do envio. Ainda assim a pessoa pode escrever um; por isso há autorização própria, separada da de refeições.
- A resposta mostra as aulas usadas. O servidor recusa fonte que não enviou e resposta com números que não estão nos trechos.
- Textos e perguntas são tratados como conteúdo, nunca como ordem para a IA.
- Servidor fora do ar, limite atingido ou resposta recusada: o app mostra as aulas encontradas pela parte 2.
- Banco: a contagem diária de uso, sem o texto da pergunta.

**Custo estimado** no Gemini 3.5 Flash-Lite, com o [preço conferido em 02/01/2027](https://aistudio.google.com/docs/pricing) de US$ 0,30 por milhão de tokens de entrada e US$ 2,50 de resposta:

| Uso | Perguntas por mês | Custo por mês |
| --- | --- | --- |
| Mil perguntas | 1.000 | US$ 1,45 |
| 100 pessoas, 2 por dia | 6.000 | US$ 8,70 |
| 1.000 pessoas, 2 por dia | 60.000 | US$ 87,00 |

Supus 1.500 tokens de entrada e 400 de resposta por pergunta. **É suposição minha**; o teste mede o valor real. Não inclui impostos, câmbio nem hospedagem. Os limites por pessoa e por dia seriam separados dos de refeições, para uma função não gastar a cota da outra.

**Antes de ligar:** teste com perguntas comuns, perguntas sem resposta nas aulas, pedidos de diagnóstico e tentativas de burlar as regras. Se uma só resposta der diagnóstico, tratamento ou dado inventado, a parte 3 não liga.

## Parte 4: documento para revisão

Um documento privado, como os das Etapas 12 e 14: as 12 aulas com fontes, a resposta fixa de saúde, a lista de palavras e exemplos de perguntas. Aulas 1 a 5 e 10 vão para um profissional de Educação Física; 6 a 9 e 11, para um nutricionista. A resposta sobre sofrimento e alimentação precisa também de um psicólogo.

**Como ficou**

- O documento tem as 12 aulas com as fontes, as três respostas de segurança, as listas de palavras resumidas, as dúvidas para cada profissional e um espaço para o parecer. Ele é privado, e o link não fica neste repositório.
- Em 02/01/2027, um script comparou o documento com o código: aulas, fontes e respostas iguais, sem diferenças. Se um texto do app mudar, o documento precisa mudar junto.
- Os textos de execução dos exercícios **não** estão nele.

**Listas de palavras, corrigidas em 02/01/2027**

- Passaram a ser reconhecidas: "quero sumir", "minha vida não vale nada", "não aguento mais", "não como há dois dias", "parar de jantar", "odeio meu corpo", "fisgada nas costas" e "desconforto no ombro", com variações.
- Alarmes falsos retirados: "exagerei no treino" e o exercício "Torção russa". Um teste passa o nome dos 378 exercícios e das aulas pela busca para evitar outros.
- **O limite continua.** De 20 frases inéditas, só 3 foram reconhecidas. Depois disso entraram só ajustes pontuais, como "cansei de viver". "Me odeio", "estou gorda" e "estou no fundo do poço" seguem sem resposta própria, à espera dos profissionais.
- Por isso o convite para ligar ao CVV, no 188, agora fica sempre no fim da tela, e o aviso de saúde, sempre no topo.
- API 122/122, app 238/238, tipos sem erros e conferência no navegador. Não testado no celular.

## O que este plano não faz

- Diagnóstico, triagem de sintomas, tratamento, reabilitação ou prescrição.
- Conversa livre, memória de conversas ou mudança de fichas e metas pelo assistente.
- Pesquisa na internet, vídeos, cursos pagos, certificados, pontos ou comentários.

## Um achado que vale para outras etapas

O documento novo da Anvisa substitui o de 2022, citado no [plano do sono](FIT_SPHERE_SLEEP_PLAN.md). Três pontos entram na revisão jurídica:

1. A [parte 2 das limitações](FIT_SPHERE_LIMITATIONS_PLAN.md), que avisaria sobre exercícios por região do corpo, fica mais perto de dispositivo médico. Ela continua sem código.
2. Quando a pessoa escolhe "Desconforto" ao trocar um exercício, o app orienta a interromper a atividade e procurar um profissional. É um aviso geral e fixo, mas o documento lista "sugestão de interrupção por dor" do lado de dispositivo médico. O jurídico deve conferir o texto. Não retirei, porque ele protege a pessoa.
3. O que se escreve na loja e nas redes também conta. Evitar frases como "para reabilitação" ou "recomendado por fisioterapeutas".

## Aceite

- Aulas abrem sem internet, com fontes, e a não revisada não aparece na versão publicada.
- Perguntar não gera nenhuma chamada de rede na parte 2.
- Uma conta não vê o "Já li" nem os dados de outra no mesmo aparelho.
- Perguntas de saúde recebem a resposta fixa, igual para qualquer sintoma.
- Sem autorização, a parte 3 não envia nada. Com o servidor fora do ar, as aulas continuam disponíveis.
- Teste em Android real, com leitor de tela e letra grande, nos testes finais.

## Decisões do responsável

1. Plano e parte 1: **aprovados em 02/01/2027**.
2. Os 12 temas: **seguidos como estavam no plano aprovado**. Dá para trocar algum antes da revisão.
3. Confirmar que a parte 3 espera a revisão, o teste e a cota paga.
4. Nos testes finais: indicar quem revisa as aulas.
