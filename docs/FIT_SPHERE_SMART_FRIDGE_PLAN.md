# Etapa 16 • Geladeira inteligente, plano

Situação em 02/01/2027: **partes 1 e 2 aprovadas pelo responsável e prontas só no código**, sem teste em celular. A parte 3 não começou. Nada foi enviado a uma IA e nada foi contratado. Não substitui revisão jurídica nem de profissionais.

## Recomendação

Começar pela **parte 1**, uma lista do que a pessoa tem em casa, que funciona sem internet e sem IA. A foto vem por último: ela só ajuda a preencher essa mesma lista. Assim, o recurso continua útil quando a foto erra, a internet cai ou a IA está desligada.

| Parte | O que a pessoa ganha | IA e custo | Banco | Depende de |
| --- | --- | --- | --- | --- |
| 1. O que tenho em casa | Lista por texto ou ditado, com local, quantidade e data, se quiser | Sem IA, sem custo por uso | Migração pequena | Sua aprovação |
| 2. Usar o que tenho | Ver quais refeições próprias usam esses itens e levar um item para o diário | Sem IA, sem custo por uso | Não muda | Parte 1 |
| 3. Foto com IA | Fotografar e receber uma lista para corrigir antes de salvar | IA paga | Migração pequena, se os limites forem separados | Parte 1, teste de qualidade, chave, cota paga, idade mínima e revisão jurídica |

As partes 1 e 2 podem ser feitas agora. A parte 3 espera. Cada uma é aprovada, testada e enviada em separado. Nenhuma gera APK nem atualiza a Beta.

## O que já existe

- Busca em 597 alimentos da tabela TACO, com nomes regionais, sem internet.
- Ditado no próprio celular, sem guardar áudio, a partir do Android 13.
- Ideia de refeição com o que a pessoa já registrou ou favoritou, e palavras a evitar.
- Produto por código de barras. A consulta está desligada até haver um e-mail público de contato.
- Foto sem localização nem dados da câmera, reduzida, com autorização e uma só tentativa. Está ligada só à estimativa de refeições, nunca testada com a IA real e bloqueada na Beta.

**O que falta:** não há lista do que a pessoa tem em casa, e a IA atual estima uma refeição, não identifica ingredientes guardados.

## O que as fontes dizem

| Fonte | O que diz | O que muda no plano |
| --- | --- | --- |
| [RDC 727/2022 da Anvisa](https://antigo.anvisa.gov.br/documents/10181/6503668/(1)RDC_727_2022_COMP.pdf/8167fbac-395a-4189-ab43-024e4d3aa667), rotulagem, arts. 31 e 32 e Anexo I | A data pode trazer só mês e ano quando o prazo passa de três meses. Frutas e hortaliças frescas, vinagre e açúcar, entre outros, não precisam de data. Se o alimento pode mudar depois de aberto, o rótulo deve informar quanto tempo dura | A data é opcional e aceita só mês e ano. Depois de aberto, vale o que está no rótulo, e o app não calcula |
| [RDC 216/2004 da Anvisa](https://bvsms.saude.gov.br/bvs/saudelegis/anvisa/2004/res0216_15_09_2004.html), item 4.8.17 | Alimento preparado dura no máximo 5 dias a 4 °C ou menos. A regra é para **serviços de alimentação**, como restaurantes | Não usar como prazo automático para a casa da pessoa. O app não conhece a temperatura da geladeira nem como a comida foi preparada |
| [Estudo japonês com 126 casas](https://doi.org/10.20944/preprints202510.2155.v1), 2025, ainda sem revisão por pares | Registrar tudo cansa: em um estudo anterior do mesmo grupo, 77% acharam trabalhosas as atividades do app de alimentos. Com ações simples, como procurar o que precisa ser usado logo, foram 24%. O desperdício caiu 45%, mas a diferença entre os grupos ficou no limite estatístico | Só o nome é obrigatório. O app não promete reduzir desperdício |
| [Reconhecimento de alimentos em geladeira](https://pmc.ncbi.nlm.nih.gov/articles/PMC11652515/), 2024 | Um sistema treinado para isso acertou perto de 97% (mAP50) com mais de 80 tipos de itens. As fotos eram de cada item na mão, diante de uma câmera fixa, com foco em produtos de mercado. Não lia validade nem reconhecia comida caseira | O número **não vale** para uma foto da prateleira cheia feita no celular. Pedir fotos de poucos itens e medir por conta própria |
| [Termos do Gemini](https://aistudio.google.com/docs/terms) | Proíbem uso em app que menores de 18 anos provavelmente acessem. Na cota gratuita, o Google pode usar o conteúdo para melhorar produtos | Parte 3 só com cota paga e idade mínima definida |

Não encontrei um estudo que meça o Gemini com fotos reais de geladeira. Por isso a parte 3 depende de um teste próprio.

## Parte 1: o que tenho em casa

- Uma tela aberta por Nutrição, com três locais: **Geladeira, Freezer e Armário**.
- **Só o nome é obrigatório.** A pessoa escreve ou dita, um por vez ou vários separados por vírgula: "ovos, arroz, frango". O app mostra a lista entendida antes de salvar.
- Opcionais: quantidade com unidade (g, ml ou unidades), data escrita no rótulo, marcação de aberto e anotação curta.
- Se o nome parecer um alimento da TACO, o app sugere a ligação. A pessoa confirma ou deixa só o texto.
- Com a consulta de produtos ligada no futuro, o código de barras preenche o nome. Ele nunca traz a validade.
- **Acabou** tira o item da lista, com opção de desfazer. Comprar de novo é um toque, a partir dos itens recentes.
- O app não desconta quantidades sozinho. Registrar uma refeição não muda a lista.
- **Olhe primeiro:** no topo, os itens com data passada ou próxima, sempre como "a data que você informou". A proposta é avisar com 3 dias de antecedência, sem notificação.
- Funciona sem internet, com envio posterior, separado por conta. Se dois aparelhos mudarem o mesmo item, vale a mudança mais recente, e um item retirado não volta por causa de um envio atrasado.

**Sobre a data**

- Item sem data aparece como "sem data informada". O app não sugere uma.
- Mês e ano valem até o fim daquele mês.
- Ao marcar como aberto, o app guarda o dia e lembra: "Depois de aberto, siga o prazo do rótulo". Não calcula uma nova data.

**Limites propostos:** 200 itens por conta, 60 letras no nome e 200 na anotação. Há pessoas com mais itens; o número pode subir depois.

**Como ficou (só no código)**

- O botão "O que tenho em casa" fica em Nutrição e mostra quantos itens merecem ser olhados primeiro.
- O texto vira uma lista para conferir antes de guardar. Vírgula, linha nova e "e" separam os itens. Ao ditar, a palavra "vírgula" também separa. Cabem até 50 itens por vez.
- O app reconhece a quantidade escrita no começo, como "2 kg de arroz" ou "dois ovos". Ele não deduz quantidade.
- Nome que já está no mesmo local aparece marcado e só entra de novo se a pessoa pedir.
- "Acabou" e "Excluir" têm "Desfazer", que devolve o item completo. Em "Acabou há pouco", "Comprei de novo" traz só o nome, o local e a ligação com a tabela.
- A ligação com a TACO é opcional e mostra os valores em 100 g, com a fonte.
- O código de barras ainda não preenche o nome, porque a consulta de produtos está desligada.
- A lista tem envio próprio. Uma falha aqui não atrasa refeições nem treinos, e um item recusado não segura os outros.
- Item excluído fica no servidor por até 180 dias só com o número e a data, sem nome nem outro conteúdo, para um envio atrasado não trazê-lo de volta.
- O servidor guarda até 500 itens por conta e os 50 últimos que acabaram. A folga sobre os 200 do app cobre dois aparelhos que ficaram sem internet.
- O aviso de dados não enviados, ao sair ou apagar, inclui a lista.

**Evidência:** 123 testes da API em banco isolado, com a migração em banco vazio e com dados; 253 testes do app; TypeScript; exportações Android e web. Na versão web, com contas fictícias: guardar, editar, tirar e desfazer sem servidor, fechar e reabrir, resposta perdida reenviada sem duplicar, item excluído em outro aparelho durante a edição, data só com mês, segunda conta sem ver nada, arquivo de dados e letra 60% maior sem cortes. **Falta conferir em Android real**, inclusive o ditado da lista.

**Banco:** a migração `20270102120000_pantry_items` só acrescenta uma tabela. Entra em "Baixar meus dados" e na exclusão da conta. Não muda nada para as versões instaladas. A ordem é banco, API e app, e o recurso fica escondido enquanto o servidor não o conhecer.

## Parte 2: usar o que tenho

- Em "O que cabe agora?", a pessoa pode ligar **"Com o que tenho em casa"**. As regras atuais continuam: metas, palavras a evitar e o limite de 3 ideias.
- Cada ideia mostra o que foi encontrado: "Na sua lista: arroz, ovo. Não achei: feijão". O app **não diz que dá para preparar**, porque lê só os nomes que a pessoa escreveu.
- Item com data passada não conta como disponível. O app explica o motivo e leva ao item.
- Nomes iguais escritos de jeitos diferentes, como "mandioca" e "aipim", contam como o mesmo. Na dúvida, o app mostra "não achei", em vez de afirmar que tem.
- Ligar a lista não faz uma refeição passar das metas nem aparecer apesar de uma palavra evitada.
- Tocar em um item ligado à TACO abre o rascunho do diário com esse alimento. A quantidade é da pessoa, e nada é salvo sozinho.
- O aviso fixo continua: isso não protege contra alergia.

**Como ficou (só no código)**

- A opção vem desligada a cada abertura da tela. Ligada, mostra só refeições que já cabiam nas metas e têm pelo menos um nome da lista. Primeiro vêm as que têm menos itens não achados.
- O app separa os alimentos pelo nome da refeição: vírgula, "e", "com" e "+". Nomes da tabela, que já têm vírgula, não são cortados.
- "Arroz" conta para arroz branco, e "feijão" para feijão carioca ou preto. Integral, doce de leite, leite condensado, batata-doce e feijão preto no lugar do carioca **não** contam. Essa lista de variações é proposta minha.
- A tela diz: "Comparei só os nomes com a sua lista. Não sei a quantidade nem se dá para preparar."
- Item com data passada aparece como "Não contei", com um botão para ver a lista.
- Na lista, um item ligado à TACO tem "Pôr no diário". Ele abre o alimento com a quantidade vazia, e a lista não muda ao salvar. Item com data passada não mostra esse botão.
- Ao ligar um item à tabela, o mesmo alimento vem primeiro: para "leite", leite de vaca antes de leite condensado.
- Uma refeição chamada só "Almoço" não traz alimentos no nome, então nada é achado.

**Evidência:** 123 testes da API e 260 do app; TypeScript; exportações Android e web. Cada um dos 597 alimentos da tabela foi comparado com a própria lista e com nomes comuns. Na versão web, com contas fictícias: ideia sem servidor, lista vazia, item com data passada, palavra evitada, item para o diário, reenvio e letra 60% maior sem cortes. **Falta conferir em Android real.**

**Banco e API:** não mudam nesta parte.

## Parte 3: foto com IA

Seria feita com IA simulada e ficaria **desligada**.

1. A pessoa autoriza o envio, em um texto próprio para este uso. A autorização da foto de refeição não serve.
2. O app orienta: poucos itens por foto, rótulos para a frente, sem pessoas, remédios, documentos ou papéis presos na porta.
3. Ela vê a foto e confirma. O app retira localização e dados da câmera e reduz a imagem, como já faz com a refeição.
4. A IA devolve só nomes, com "tenho dúvida" quando for o caso. **Não devolve data, quantidade nem estado do alimento.**
5. A pessoa corrige, retira e acrescenta. Item com dúvida vem desmarcado. Nada entra na lista antes de "Salvar".

Outras regras:

- A foto não fica no servidor do Fit Sphere, e a cópia temporária no aparelho é apagada ao terminar, cancelar ou falhar.
- Item que não apareceu na foto não é retirado da lista.
- Se a IA não reconhecer comida, o app diz isso. Se reconhecer pessoas ou remédios, ignora.
- Texto escrito na foto é conteúdo, nunca ordem.
- Envio interrompido não se repete sozinho. A lista e o que foi digitado continuam ali.
- O limite diário é dividido com a estimativa de refeições: 10 por pessoa e 90 no total. Um limite separado só se o uso mostrar necessidade.

**Custo estimado:** cerca de **US$ 3 por 1.000 fotos** no Gemini 3.5 Flash-Lite. A conta usa os preços do [plano da IA de refeições](FIT_SPHERE_MEAL_AI_PLAN.md#custos), 2.000 tokens de entrada e 1.000 de resposta. O tamanho da resposta é suposição minha, e o teste mediria o valor real. Impostos, câmbio e hospedagem ficam de fora.

**Teste de qualidade antes de ligar:** 20 fotos reais, feitas pelo responsável, sem pessoas nem documentos: 10 com poucos itens, 6 com prateleira cheia e 4 difíceis, como potes fechados ou pouca luz. Para cada uma, anotar o que havia. Critérios propostos:

| Medida | Proposta para aprovar |
| --- | --- |
| Itens visíveis reconhecidos, em fotos com poucos itens | 80% ou mais |
| Itens inventados, sobre o total devolvido | 5% ou menos |
| Datas, quantidades ou "está bom para comer" na resposta | Nenhum caso |

Os números são proposta minha. Se só as fotos com poucos itens passarem, o app só oferece esse uso.

## Segurança dos alimentos

- O app **nunca diz que um alimento está bom, seguro ou estragado**, nem por foto, nem por data.
- Data passada mostra: "A data que você informou já passou. Confira o rótulo antes de usar." Não manda comer nem jogar fora.
- Cheiro, aparência e cor não entram em nenhuma regra.
- Alergias não são deduzidas da lista.

Um profissional de nutrição ou de segurança dos alimentos deve revisar essas frases antes do lançamento. Posso juntá-las ao documento do nutricionista já existente, sem enviar a ninguém.

## Privacidade

- A lista de casa pode revelar hábitos, religião, renda ou saúde. Não aparece para outras pessoas, não vira propaganda e não muda metas, treinos ou ajuste de calorias.
- Nomes e anotações não entram em registros técnicos do servidor.
- "Baixar meus dados" e a exclusão da conta incluem a lista.
- A política de privacidade precisa citar a lista e a foto. A base legal fica para a revisão jurídica.

## O que este plano não faz

- Não cria receitas, cardápio nem lista de compras. Isso é a Etapa 17, que usará a mesma lista e as mesmas unidades.
- Não divide a lista com a família. Exigiria convites e permissões, e ficaria para outra decisão.
- Não lê validade por foto, não liga a geladeiras com câmera e não usa foto automática.
- Não envia notificação de validade. Pode entrar depois, se você quiser.

## Aceite

| Parte | Como saber que funciona |
| --- | --- |
| 1 | Registrar, corrigir, retirar e desfazer em modo avião; fechar à força sem perder; resposta perdida reenviada sem duplicar; item retirado que não volta; duas contas isoladas; data com mês e ano; exportar e excluir; letra grande sem cortes |
| 2 | Com a lista ligada, nenhuma ideia passa das metas nem contém palavra evitada; item vencido não conta; item não encontrado aparece como "não achei"; lista vazia explicada |
| 3 | Recusar e retirar autorização; foto ambígua; envio interrompido; limite diário; foto sem localização; foto temporária apagada; correção antes de salvar; teste de qualidade aprovado |

Isso atende à linha 16 da [matriz de aceite](FIT_SPHERE_ACCEPTANCE.md): identificar e corrigir, foto ambígua e envio interrompido, consentir a captura, remover a imagem e verificar rótulos. Partes 1 e 2 sozinhas **não fecham a etapa**. Também faltam o teste no celular e a sua revisão.

## Decisões do responsável

1. Parte 1, com os três locais e o aviso de 3 dias antes da data: aprovada em 02/01/2027.
2. Parte 2, usar a lista na ideia de refeição: aprovada em 02/01/2027.
3. Revisão das frases de segurança dos alimentos por um profissional, antes do lançamento.
4. Deixar a foto para depois do teste da IA de refeições. É o que recomendo: a chave, a cota e a idade mínima são as mesmas.
