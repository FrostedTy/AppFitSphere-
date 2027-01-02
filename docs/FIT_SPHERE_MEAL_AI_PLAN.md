# Etapa 8, entrega 5 • IA com revisão e voz, plano

Situação em 31/12/2026: **partes A e B feitas só no código**, com IA e microfone simulados. A parte C tem o [roteiro e o script prontos](FIT_SPHERE_MEAL_AI_TEST.md), sem nenhuma chamada real. Em 31/12/2026, a parte C foi dividida: primeiro um [teste curto com 5 refeições](FIT_SPHERE_MEAL_AI_TEST.md#teste-curto-5-refeições), para decidir sobre a Beta; as 30 ficam para antes do lançamento. A parte D não começou. Nada foi ligado nem contratado. Os preços e as regras vieram da documentação do Google nesta data.

## Recomendação

1. Fazer agora a revisão e a voz, testadas com a IA simulada. Custo zero.
2. Deixar a IA real desligada até um teste de qualidade com refeições pesadas.
3. Usar só a **cota paga** com pessoas reais, com limite por pessoa e teto mensal.
4. Começar o teste pelo Gemini 3.5 Flash-Lite. Só subir para o 3.8 Flash se a diferença de acerto compensar um custo cerca de 6 vezes maior.

## Como era antes da parte A

| Item | Situação no código |
| --- | --- |
| Resultado | Quatro totais. Não mostra os alimentos nem as porções que a IA supôs |
| Salvamento | Direto no diário, sem revisão |
| Limite de uso | 8 análises por minuto por pessoa. Não há limite por dia nem total |
| Resposta da IA | Limitada a 300 tokens, com o modelo 3.8 Flash |
| Foto | Vai sem localização e outros metadados, mas no tamanho original |
| Voz | Só comandos de treino, uma frase de até 15 segundos |
| Beta | Sem IA. Uma trava do servidor impede a chave do Gemini nesse ambiente. Mudança feita só no código, [explicada abaixo](#trava-da-beta) |

**Problema encontrado:** esse modelo "pensa" antes de responder, e o [pensamento conta no limite de resposta](https://aistudio.google.com/docs/thinking). Com 300 tokens, a resposta pode vir cortada ou vazia, e ainda assim ser cobrada. Os testes automáticos não percebem, porque usam a IA simulada. Não confirmei com chamada real. A correção entra na parte A.

## Como ficaria para a pessoa

1. Em "Registrar refeição", ela escreve, dita ou fotografa e toca em "Estimar com IA".
2. O app mostra um **rascunho** com cada alimento, a quantidade e os valores estimados.
3. Ela corrige a quantidade, retira ou acrescenta itens. Pode trocar um item pelo alimento parecido da tabela TACO.
4. Nada entra no diário antes de "Salvar no diário".

Outras regras:

- Mudar a quantidade recalcula os valores daquele item.
- O app nunca troca a estimativa pela TACO sozinho. Nomes parecidos podem ser alimentos diferentes.
- Se a IA não reconhecer comida, o app diz isso e não inventa valores. Valor que ela não souber fica como não informado.
- Se houver ao menos um item da IA, a origem é "Estimativa por IA". Se a pessoa mudou algo, aparece também que foi ajustada.
- Falha, limite atingido ou falta de internet mantêm o que foi digitado e levam ao registro manual.
- Com a IA desligada, os botões de IA não aparecem. O ditado continua disponível.

## Voz

- Usa o reconhecimento do próprio celular, em português, sem guardar áudio. **Não tem custo** e pode funcionar sem internet, se o idioma estiver instalado.
- O texto aparece no campo para correção. Ditar não envia nada: o envio só acontece ao tocar em "Estimar com IA".
- O tempo de fala passa de 15 para até 60 segundos, com botão para parar.
- Só dá para conferir em celular.

## Custos

Preços por 1 milhão de tokens na [tabela oficial](https://aistudio.google.com/docs/pricing). O 3.8 Flash **dobra de preço em 01/01/2027**; as contas já usam o valor novo.

| Modelo | Entrada | Resposta | 1.000 análises com foto | 1.000 análises por texto |
| --- | --- | --- | --- | --- |
| Gemini 3.1 Flash-Lite | US$ 0,25 | US$ 1,50 | US$ 1,25 | US$ 0,95 |
| **Gemini 3.5 Flash-Lite** (primeiro teste) | US$ 0,30 | US$ 2,50 | **US$ 1,85** | **US$ 1,49** |
| Gemini 3.8 Flash (no código hoje) | US$ 1,50 | US$ 7,50 | US$ 10,50 | US$ 8,70 |

Se cada pessoa fizer 3 análises com foto por dia, durante 30 dias:

| Pessoas | Análises por mês | 3.5 Flash-Lite | 3.8 Flash |
| --- | --- | --- | --- |
| 1 | 90 | US$ 0,17 | US$ 0,95 |
| 10 | 900 | US$ 1,67 | US$ 9,45 |
| 100 | 9.000 | US$ 16,65 | US$ 94,50 |
| 1.000 | 90.000 | US$ 166,50 | US$ 945,00 |

**Como calculei:** 800 tokens de instruções e texto, mais 1.200 da foto. O Google informa [cerca de 1.120 por imagem](https://aistudio.google.com/docs/media-resolution). Para a resposta, supus 500 tokens nos modelos Lite e 1.000 no 3.8 Flash, por causa do pensamento. **A resposta é uma suposição minha** e pesa mais no custo; o teste de qualidade vai medir o valor real. Não incluí impostos, câmbio, hospedagem nem banco.

**Pagamento:** contas novas podem ter de usar [crédito pré-pago](https://aistudio.google.com/docs/billing), com compra mínima geralmente de US$ 5. O crédito vence em 12 meses e, em geral, não é devolvido. Quando acaba, a IA para. A recarga automática é opcional; recomendo deixá-la desligada.

## Proteções de custo

- 10 análises por pessoa por dia. Nesse limite, todos os dias, uma pessoa custaria até US$ 0,56 por mês no 3.5 Flash-Lite.
- Limite total por dia no servidor. Ao atingi-lo, a IA pausa e o registro manual continua.
- Teto mensal no painel do Google. Ele é [experimental](https://aistudio.google.com/docs/billing), por isso não pode ser a única proteção.
- Sem nova tentativa automática, para não pagar duas vezes.
- Foto reduzida antes do envio, para gastar menos internet.

## Cota gratuita ou paga

| | Gratuita | Paga |
| --- | --- | --- |
| Uso do conteúdo pelo Google | [Pode melhorar produtos, com leitura por pessoas](https://aistudio.google.com/docs/terms) | Não é usado para melhorar produtos |
| Dados pessoais | O Google pede que não sejam enviados | Tratados sob contrato de processamento de dados |
| Retenção | Conforme a política do Google | Registro por tempo limitado, contra abuso |

Refeições podem revelar informação de saúde. Por isso, a gratuita só serviria para testes com fotos suas, sem pessoas nem dados pessoais.

Os [termos](https://aistudio.google.com/docs/terms) também proíbem usar o serviço em app dirigido a menores de 18 anos ou que eles provavelmente acessem, e para orientação médica. A idade mínima já é uma decisão pendente da [política](FIT_SPHERE_PRIVACY_POLICY_DRAFT.md).

## Mudanças técnicas

- **API:** nova rota que devolve o rascunho sem gravar. A rota atual continua para versões instaladas.
- **Banco:** uma tabela com a contagem do dia por pessoa, sem descrição nem foto, e outra com o total do dia, sem dado pessoal. A primeira entra em "Baixar meus dados" e na exclusão da conta.
- **Diário:** passa a aceitar a origem de IA quando a pessoa confirma o rascunho.
- **IA:** lista de alimentos em formato fixo, conferida no servidor. Pensamento no nível mais baixo e folga no limite de resposta. Texto escrito na foto é tratado como conteúdo, não como ordem.
- **Autorização:** o texto atual cita os dois tipos de cota. Definida a paga, vale uma nova versão, mais clara, com revisão jurídica.
- **Beta:** a [trava de segurança](#trava-da-beta) foi ajustada no código em 02/01/2027. Publicar e ligar são passos separados, com sua autorização.
- **Foto na Beta:** conferido em 31/12/2026, o app da Beta também bloqueia o envio de arquivos (`frontend/src/services/api.ts`, "Envio de arquivos desativado na homologação"). Com a IA ligada no servidor, texto e ditado funcionariam na Beta 5, mas **a foto exige um novo APK** sem essa trava. Em 01/01/2027, o código passou a aceitar só a foto da estimativa de refeição e a recusar qualquer outro arquivo. Está só no código: a Beta 5 instalada continua bloqueando, e a trava do servidor não mudou.

## Como ficou a parte A (só no código)

- "Estimar com IA" abre um rascunho com cada alimento. A pessoa corrige a quantidade, retira, acrescenta ou troca pelo alimento parecido da TACO. Só "Salvar no diário" grava.
- A resposta tem folga de 4.000 tokens e pensamento baixo. A biblioteca do Google faria até cinco tentativas sozinha; agora é só uma.
- Limites guardados no banco: 10 por pessoa e 90 no total, por dia, no horário de Brasília. Noventa por dia custariam cerca de US$ 5 por mês no 3.5 Flash-Lite. Toda tentativa enviada conta, mesmo se falhar.
- A rota antiga, usada pelas versões instaladas, passou a seguir os mesmos limites. Ela ainda grava direto e recusa estimativa incompleta.
- A rota nova sempre exige a autorização da pessoa.
- A foto é reduzida para 1.600 pixels no maior lado.

**Evidência:** 66 testes de integração da API em banco isolado, com a migração em banco vazio e com dados, e 1 teste da Beta; 126 testes do app; TypeScript; exportações Android e web. Nos testes, um serviço falso no lugar do Google confirmou um só envio por pedido e a recusa de resposta cortada ou inválida. Na versão web, com IA simulada: autorização, foto, quantidade faltando, troca pela TACO, servidor fora do ar, limite diário e resposta perdida sem duplicar.

**Falta:** qualquer chamada real ao Gemini (parte C) e câmera em Android real. O texto da autorização diz que o app guarda a descrição; na rota nova, ele guarda só o que a pessoa salva. Ajustar na parte D, junto com a cota.

**Publicação:** a migração `20261231210000_ai_usage` só cria duas tabelas. A ordem é banco, API e app.

## Como ficou a parte B (só no código)

- Botão "Ditar" em "O que você comeu", mesmo sem IA, e na descrição de "Estimar com IA". O que foi escrito ou ditado no primeiro campo passa para o segundo.
- As palavras aparecem enquanto a pessoa fala, e pausas não encerram o ditado. Dura até 60 segundos, com botão "Parar".
- O texto entra depois do que já estava no campo, para conferir. Ditar não salva nem envia nada. Enquanto ouve, "Salvar" e "Estimar" ficam bloqueados, para não perder as últimas palavras.
- Sair da tela ou do app fecha o microfone e mantém o que foi ouvido.
- O reconhecimento é só no aparelho e o áudio não é guardado. Exige **Android 13 ou mais novo**: antes disso, o sistema pode usar um serviço que envia o áudio para fora. Nos outros casos, o app avisa e a pessoa digita. A mesma regra vale para o comando de voz dos treinos.
- Sem permissão, sem o português instalado ou sem ouvir nada, o app explica o motivo.

**Evidência:** 133 testes do app, 7 deles do ditado; TypeScript; exportações Android e web. Na versão web, com um microfone falso: ditar nos dois campos, parar, sair no meio, não ouvir nada e salvar sem servidor. **Nenhuma fala real foi reconhecida.** Falta conferir em Android: pausas, 60 segundos, ruído, modo avião e a permissão.

**Publicação:** não muda API nem banco. Só chega com um APK novo.

## Entrega em partes

| Parte | O que inclui | Custo | Depende de você |
| --- | --- | --- | --- |
| A. Revisão (feita só no código) | Rascunho por alimento, limites e correção da resposta cortada, com IA simulada | Zero | Autorizar o envio ao GitHub |
| B. Voz (feita só no código) | Ditar a refeição, também sem IA | Zero | Teste no celular |
| C. Teste de qualidade ([roteiro e script prontos](FIT_SPHERE_MEAL_AI_TEST.md)) | 30 refeições pesadas, em 2 modelos | Menos de US$ 1 de uso, mais a compra mínima se for na cota paga | Fotos, pesos e chave do Gemini |
| D. Ligar | Cota paga, tetos, texto de autorização e publicação | Conforme o uso | Idade mínima, revisão jurídica e autorização |

A e B completam o código da entrega 5. Sem C e D, a IA continua desligada.

## Trava da Beta

Desde 02/01/2027, só no código. A versão publicada na Beta ainda recusa qualquer chave.

| Configuração no servidor da Beta | Resultado |
| --- | --- |
| Sem chave | Inicia com a IA desligada, como hoje |
| Só a chave | Não inicia. Protege contra uma chave colada por engano |
| Chave e `HOMOLOGATION_AI=true` | Inicia com a IA ligada |
| Chave e qualquer outro valor | Não inicia |
| Só `HOMOLOGATION_AI=true` | Inicia com a IA desligada |

- **Para ligar:** com o serviço já na versão nova, o responsável cola a chave e `HOMOLOGATION_AI=true` no Render, na mesma alteração. Definir também `GEMINI_MODEL` com o modelo aprovado no teste, porque o padrão é o 3.8 Flash, mais caro.
- **Para desligar:** apagar a chave. Basta isso.
- **Conferir depois:** `beta-smoke.mjs --synthetic-beta --with-ai`. Ele só confere se a IA está ligada e não faz nenhuma estimativa.
- As outras proteções da Beta não mudaram, e a IA simulada continua proibida nela.
- Não altera a produção, que não usa essa trava.

## Teste de qualidade (parte C)

Passo a passo, lista de refeições, chave e critérios: [roteiro do teste](FIT_SPHERE_MEAL_AI_TEST.md).

- 30 refeições suas, comuns no Brasil, com cada alimento pesado e foto sem pessoas.
- Valores de referência pela TACO ou pela embalagem.
- Medir erro de calorias e de cada nutriente, alimentos esquecidos ou inventados, tempo de resposta e custo real.
- Você decide, com os números, se a qualidade basta. O nutricionista que revisar o app deve ver o resultado.

A chave deve ser criada por você e guardada só no servidor ou no arquivo local que não vai ao GitHub. Não a envie pelo chat.

## Aceite

- Nada é gravado sem confirmação, e cancelar não deixa registro no diário.
- Corrigir uma quantidade recalcula o item e o total. Valor ausente nunca vira zero.
- Sem autorização, nada é enviado. Retirar a autorização bloqueia o próximo envio.
- Os limites por pessoa e total funcionam mesmo após reiniciar o servidor.
- Resposta cortada, inválida ou absurda não chega ao diário.
- Versões instaladas continuam funcionando.
- Voz e câmera conferidas em Android real.

## Decisões do responsável

1. Partes A e B: aprovadas em 31/12/2026.
2. Cota paga ou IA desligada no lançamento. Recomendo a paga, e desligada até o teste de qualidade.
3. Teto mensal. Sugestão para começar: US$ 5.
4. Limite por pessoa. Sugestão: 10 análises por dia.
5. Se a IA entra no plano pago do app ou fica aberta a todos. Pode esperar a etapa de assinaturas.
