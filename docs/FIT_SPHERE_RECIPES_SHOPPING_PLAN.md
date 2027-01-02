# Etapa 17 • Receitas, semana e lista de compras, plano

Situação em 02/01/2027: **partes 1, 2 e 3 feitas, só no código.** Não foram testadas no celular nem publicadas. A parte 4 espera um nutricionista. Não substitui revisão jurídica nem de profissionais.

## Recomendação

O plano propôs começar pela **parte 1, a lista de compras**. É a menor, aproveita a lista do que a pessoa tem em casa e já é útil sozinha. As receitas e a semana vêm depois e só acrescentam itens a essa mesma lista.

| Parte | O que a pessoa ganha | IA e custo | Banco | Depende de |
| --- | --- | --- | --- | --- |
| 1. Lista de compras | Anotar o que falta, marcar no mercado e guardar em casa o que comprou | Sem IA, sem custo por uso | Não mudou | **Feita no código** |
| 2. Minhas receitas | Guardar receitas próprias, calcular os valores por porção e registrar no diário | Sem IA, sem custo por uso | Uma tabela nova | **Feita no código** |
| 3. Minha semana | Escolher o que pretende comer em cada dia e gerar as compras | Sem IA, sem custo por uso | Uma tabela nova | **Feita no código** |
| 4. Receitas prontas do app | Receitas escritas pelo Fit Sphere, com fonte e revisão | Sem IA, custo da revisão | Não muda | Parte 2, textos próprios e nutricionista |

As partes 1, 2 e 3 estão prontas no código. A parte 4 espera a revisão. Nenhuma gera APK nem atualiza a Beta.

## O que já existe

- A [lista do que tenho em casa](FIT_SPHERE_SMART_FRIDGE_PLAN.md), com locais, quantidade, data do rótulo e itens que acabaram.
- Texto ou ditado que vira vários itens, com quantidade em g, ml ou unidades.
- Busca em 597 alimentos da TACO e soma de vários alimentos em uma refeição.
- Comparação de nomes, com nomes regionais, que na dúvida diz "não achei".
- Favoritas, ideia de refeição e palavras a evitar.

**O que faltava antes desta etapa:** receita com ingredientes e plano de dias.

## O que as fontes dizem

| Fonte | O que diz | O que muda no plano |
| --- | --- | --- |
| [Guia de cálculo de receitas da EuroFIR](https://www.eurofir.org/wp-admin/wp-content/uploads/2015/12/EUROFIR-RECIPE-GUIDELINE_FINAL.pdf) | Pesar a parte comestível e converter medidas caseiras em gramas. O peso muda ao cozinhar: peso pronto dividido pelo peso cru. Na fritura, contar só a gordura absorvida. O cálculo tem limites, e para rótulos recomenda-se laboratório | Somar os ingredientes e dividir pelas porções. Valor por 100 g só com o peso pronto informado. Dizer sempre que é estimativa |
| [Teste de 5 apps com pais que trabalham](https://doi.org/10.2196/22990), 2021 | 67 pessoas testaram 2 apps cada, por 4 semanas. Elas comparavam o tempo poupado com o esforço de usar. O app que mais pedia digitação teve a pior nota de facilidade | Pouca digitação. Só o nome é obrigatório, e cada parte funciona sem as outras |
| [Estudo-piloto de um app de compras](https://doi.org/10.3390/nu10121967), 2018 | 51 pessoas terminaram 8 semanas. As compras melhoraram em relação ao início, mas **sem diferença** para quem recebeu uma orientação presencial. O peso não mudou | Não prometer emagrecimento nem alimentação melhor |
| [Guia Alimentar para a População Brasileira](https://bvsms.saude.gov.br/bvs/publicacoes/guia_alimentar_populacao_brasileira_2ed.pdf) | Recomenda planejar as compras, organizar a despensa e definir antes o cardápio da semana. A licença não permite uso comercial | Apoia a ideia. Não copiar textos, receitas nem fotos |
| [Lei 9.610/1998](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm), arts. 7º e 8º | Protege textos, fotos e a seleção de uma coletânea. Não protege métodos em si. Não cita receitas | Não importar receitas de sites, livros ou vídeos. As da parte 4 têm texto próprio |
| [Lei 8.234/1991](https://www.planalto.gov.br/ccivil_03/leis/1989_1994/l8234.htm), art. 3º | Reserva ao nutricionista a assistência nutricional a pessoas em consultório e a prescrição de dietas a enfermos. Não fala de aplicativos | A semana começa vazia e é a pessoa que preenche. O app não monta dieta |
| [RDC 727/2022 da Anvisa](https://antigo.anvisa.gov.br/documents/10181/6503668/(1)RDC_727_2022_COMP.pdf/8167fbac-395a-4189-ab43-024e4d3aa667), Anexo III | Lista os alimentos que mais causam alergia, como trigo, crustáceos, ovos, amendoim, soja e leite. Vale para rótulos | O app não declara uma receita "sem" nada. Só o rótulo de cada produto informa |

Dos dois estudos, li só os resumos.

## Parte 1: lista de compras

- Fica em Nutrição, ao lado de "O que tenho em casa". As duas listas são **separadas**: uma é o que falta, a outra é o que há.
- A pessoa escreve ou dita vários itens, com a mesma conferência antes de guardar. Só o nome é obrigatório.
- Ao tocar em "Acabou" na lista de casa, aparece **"Pôr nas compras"**. Nada entra sozinho.
- No mercado, um toque marca o item como "no carrinho". Funciona sem internet, com botões grandes.
- **Guardar em casa:** ao terminar, a pessoa vê os itens marcados, escolhe o local e confirma. Ela ajusta a quantidade que comprou de verdade. O que não foi marcado continua na lista.
- Se um item da lista já existe em casa, o app avisa: "Você anotou que tem arroz, 2 kg". Não retira da lista por conta própria.
- Dá para enviar a lista como texto por outro app, como o WhatsApp, só quando a pessoa tocar. Sem lista compartilhada entre contas.

**Somar quantidades**

- Mesmo alimento e mesma unidade somam: 500 g + 1 kg = 1,5 kg.
- Gramas, mililitros e unidades **nunca** se misturam. "Ovos: 6 unidades" e "ovos: 200 g" aparecem como duas linhas.
- Item sem quantidade não vira zero nem um. Aparece "arroz, 500 g, e mais uma quantidade não informada".
- Nomes parecidos, como arroz e arroz integral, ficam separados.
- O app não converte xícara ou colher em gramas e não adivinha o tamanho da embalagem.

**Limites:** 200 itens nas compras e mais 200 em casa, com as mesmas regras de nome e quantidade.

**Como ficou**

- **Um item, duas listas:** compras e casa usam a mesma tabela, e o item só muda de situação: falta, no carrinho, em casa ou acabou. Assim, guardar em casa não cria uma cópia. Por isso não foi preciso outra migração além da `20270102120000_pantry_items`, ainda não aplicada no banco da Beta. O servidor ganhou as situações `buy` e `cart`.
- **Soma:** junta singular e plural, como ovo e ovos, na mesma unidade. Não mexe no que já está no carrinho. Antes de anotar, mostra o total e quanto foi acrescentado.
- **Sem quantidade:** em vez da frase proposta acima, o item sem quantidade fica em uma linha própria. É mais simples de marcar e não inventa um total.
- **Já tem em casa:** o aviso mostra a quantidade e, se for o caso, que a data do rótulo já passou.
- **Guardar em casa:** o local já vem escolhido quando o mesmo item foi guardado antes. Nos outros, a pessoa escolhe. Dá para desfazer logo depois.
- **Dois aparelhos:** vale a mudança mais recente. Uma marcação antiga que chega atrasada não devolve ao carrinho o que já foi para casa.
- **Meus dados:** o arquivo separa `itensEmCasa` e `listaDeCompras`.

**Conferido:** testes automáticos e ensaio no navegador com contas fictícias, sem servidor, com resposta perdida, segunda conta e letra 60% maior. **Falta:** o celular, o ditado e o envio como texto, que abre a janela do Android.

## Parte 2: minhas receitas

- Cada receita tem nome, ingredientes, porções que rende e, se quiser, modo de preparo e tempo.
- O ingrediente é um alimento da TACO com gramas ou só texto, como "sal a gosto".
- **Valores por porção:** soma dos ingredientes dividida pelas porções. Se um ingrediente não tem valor, o nutriente aparece como **não informado**, com o nome do que faltou. Nunca como zero.
- A pessoa pode marcar um ingrediente como "não conta nos valores", por exemplo sal ou água. A escolha é dela e fica visível.
- **Cru ou cozido:** a tela lembra de usar o alimento no estado em que foi pesado. Com o peso pronto informado, o app também calcula por 100 g.
- **Fritura:** a tela pede só o óleo que ficou no alimento. Se a pessoa não souber, as gorduras e calorias ficam com o aviso "pode ser menor do que o real".
- **Fazer para mais pessoas:** mudar as porções ajusta as quantidades só naquela hora, sem alterar a receita.
- **Registrar no diário** abre o rascunho com uma porção. Nada é salvo sozinho.
- **Pôr nas compras:** mostra o que já há em casa e o que não foi achado. A pessoa marca o que quer levar.
- A receita também entra em "O que cabe agora?", com as mesmas regras de metas e palavras a evitar.
- Receita com palavra evitada continua guardada, com um aviso, e não aparece nas ideias.

**Limites:** 100 receitas, 30 ingredientes e 4.000 letras no preparo. Sem foto nesta parte.

Mudar uma receita não altera refeições já registradas.

**Como ficou**

- **Escrever ou ditar os ingredientes:** o app separa o texto em itens, entende colher, xícara e frações, como "1 e 1/2 xícara de leite", e mostra tudo para conferir antes de acrescentar.
- **Ligar à tabela é escolha da pessoa.** O app sugere alimentos de nome parecido, mas não liga sozinho, porque cru, cozido e frito têm valores diferentes.
- **Medida caseira não vira gramas sozinha.** Para contar nos valores, a pessoa informa o peso daquela colher, xícara ou unidade. Sem isso, o valor fica "não informado", com o motivo.
- **Sal e água:** um botão marca todos como "não conta". Nada é marcado sem o toque.
- **Fritura sem quantidade:** a receita mostra o aviso, a porção registrada no diário leva "sem contar o óleo da fritura" e ela não entra em "O que cabe agora?".
- **Registrar:** em porções ou, com o peso pronto, em gramas. Abre o rascunho do diário, com a origem na tabela.
- **Pôr nas compras:** usa as quantidades da tela, já ajustadas às pessoas. O que há em casa sem data passada vem desmarcado. Unidades são arredondadas para cima, e colheres e xícaras vão sem quantidade.
- **Ideias:** uma receita já registrada não aparece duas vezes. As palavras a evitar leem também os ingredientes que não contam nos valores.
- **Dois aparelhos:** se a mesma receita mudou nos dois, as duas ficam e um aviso explica. Excluir uma receita que mudou em outro aparelho não a apaga.
- **Rascunho:** uma receita fechada pela metade pode ser continuada ou descartada.
- **Servidor:** rota `/nutrition/recipes` e migração `20270102180000_recipes`, que só cria uma tabela e ainda não foi aplicada no banco da Beta. Sem ela, o botão fica escondido.

**Conferido:** testes automáticos, com contas refeitas a partir da tabela, e ensaio no navegador com contas fictícias: criar, mudar porções, compras, diário, sem servidor, resposta perdida, conflito, rascunho, desfazer, segunda conta e letra 60% maior. As palavras a evitar foram conferidas só nos testes automáticos. **Falta:** o celular e o ditado. Nenhum nutricionista revisou os cálculos.

## Parte 3: minha semana

- Sete dias, com café, almoço, lanche e jantar. Começa **vazia**. A pessoa coloca receitas, favoritas ou só um texto, como "almoço fora".
- O app não preenche a semana, não escolhe por ela e não diz que a semana está certa ou errada.
- Planejado não é comido: só entra no diário quando a pessoa tocar em "Comi isso" e conferir o rascunho.
- Dia que passou sem registro não vira falha, nem cobrança, nem acúmulo.
- Repetir a semana anterior é um toque, com revisão antes de salvar.
- O total planejado do dia aparece só se a pessoa pedir, ao lado das metas dela, sem cor de erro. Com meta abaixo do [limite que o nutricionista definir](FIT_SPHERE_ADAPTIVE_NUTRITION_PLAN.md#aviso-de-meta-muito-baixa), ele não aparece.

**Gerar compras da semana**

1. O app soma os ingredientes das receitas dos dias escolhidos.
2. Compara com a lista de casa. Só desconta quando o nome é o mesmo, a unidade é a mesma e a quantidade foi informada. Nos outros casos, diz "você anotou que tem, confira".
3. Item com data passada não conta como disponível.
4. Mostra tudo para revisar: preciso de 1 kg, tenho 400 g, comprar 600 g. Nada entra antes de confirmar.
5. Se a lista de casa ou a semana mudar depois, o app avisa "algo mudou" e oferece refazer a conta. O que foi digitado à mão ou já está no carrinho não se perde.

**Como ficou**

- **Porções:** em cada receita, a pessoa diz quantas porções vai comer e quantas vai comprar e preparar. Assim a conta serve para a família, e sobra de outro dia entra com 0.
- **Soma sempre a partir de hoje:** em vez de marcar dias soltos, a pessoa escolhe até que dia somar. Com dias soltos, o arroz de casa poderia ser prometido a dois dias ao mesmo tempo.
- **Desconto:** além do que há em casa, a conta desconta o que já está nas compras ou no carrinho. Refazer a conta não repete itens. Itens em outra unidade ou sem quantidade vêm desmarcados, com "Confira se basta".
- **Arredondamento:** só no fim, e para cima nas unidades. Colheres e xícaras não entram na soma.
- **Favoritas e textos** não têm ingredientes. A tela avisa quais favoritas ficaram fora da conta.
- **Algo mudou:** o aviso diz o que pode faltar e de que a semana pede menos. O app não diminui nem tira nada das compras. Registrar uma refeição ou guardar as compras em casa não gera aviso. Essa comparação fica só no aparelho onde a conta foi feita.
- **Comi isso:** aparece de hoje para trás e abre o rascunho. A marca de registrado pode ser retirada, sem mexer no diário.
- **Repetir:** traz da semana anterior o que ainda não está planejado, com revisão. Dias que já passaram ficam de fora.
- **Receita excluída:** o plano guarda o nome, sem inventar valores, e avisa que ela saiu das compras.
- **Limites:** 15 itens por dia, de 8 semanas atrás até 4 à frente. Planos com mais de 60 dias são apagados da conta, porque o histórico é o diário.
- **Servidor:** rota `/nutrition/menu` e migração `20270102210000_menu_items`, que só cria uma tabela e ainda não foi aplicada no banco da Beta. Sem ela, o botão fica escondido.

**Conferido:** testes automáticos, com somas refeitas à mão, e ensaio no navegador com contas fictícias: planejar, gerar compras, refazer a conta, registrar, repetir, sem servidor, resposta perdida, desfazer, segunda conta e letra 60% maior. O desconto com data passada e as refeições favoritas foram conferidos só nos testes automáticos. **Falta:** o celular.

## Parte 4: receitas prontas do app

- Um conjunto pequeno, de 12 a 20 receitas comuns no Brasil, com texto próprio e ingredientes da TACO. Sem fotos copiadas.
- Ficam escondidas do público até um nutricionista revisar, como já acontece com as aulas.
- Cada receita mostra a origem, a data e quem revisou.
- Não recebem selo de saudável, emagrecedora, sem glúten, sem lactose ou segura para alergia.
- Temperos, tempo e temperatura de preparo de carnes, ovos e peixes também precisam de revisão, por segurança.

**IA para criar receitas: não recomendo agora.** Ela pode errar quantidade, tempo de cozimento e ingrediente que a pessoa evita. Só faria sentido depois do teste da IA de refeições, com revisão antes de salvar e sem prometer segurança.

## Segurança e cuidado

- **Alergia:** o aviso fixo continua. As palavras a evitar leem só o texto e não protegem contra alergia.
- **Conservação:** o app não diz por quanto tempo a comida pronta dura nem se pode congelar. Isso depende de revisão profissional.
- **Relação com a comida:** sem pontos, sequência de dias, culpa ou lembrete por padrão.
- **Conta da lista:** o resultado é ajuda para comprar, não garantia de que dá para preparar.

## Dados e funcionamento

- Tudo funciona sem internet e é enviado depois, em filas próprias, para que uma falha não atrase treino ou diário.
- Compras e semana: se dois aparelhos mudarem o mesmo item, vale a mudança mais recente, e item retirado não volta por causa de um envio atrasado.
- Receita mudada em dois aparelhos: o app guarda as duas versões, a segunda como cópia, para não perder texto.
- Um "guardar em casa" interrompido não pode duplicar o item nem perdê-lo. É o ponto mais delicado da parte 1, porque mexe em duas listas, e terá teste próprio.
- Cada pessoa vê só os próprios dados. Entram em "Baixar meus dados", na exclusão da conta e no aviso de dados não enviados.
- Nomes, preparo e anotações não vão para registros técnicos do servidor.
- A política de privacidade precisa citar os três itens. A base legal fica para a revisão jurídica.
- As partes 2 e 3 terão migrações que só acrescentam tabelas. A ordem é banco, API e app, e o recurso fica escondido enquanto o servidor não o conhecer.

## O que este plano não faz

- Não compara preços, não compra, não recebe comissão e não liga a mercados.
- Não importa receita por link, foto ou vídeo.
- Não divide listas com a família. Exigiria convites e permissões, e pode ser planejado junto com a Fase 4.
- Não publica receitas para outras pessoas.
- Não muda metas, treinos nem o ajuste de calorias.

## Aceite

| Parte | Como saber que funciona |
| --- | --- |
| 1 | Anotar, marcar e guardar em casa em modo avião; fechar à força no meio sem perder nem duplicar; somar g com kg e manter unidades separadas; item sem quantidade explicado; duas contas isoladas; exportar e excluir; letra grande sem cortes |
| 2 | Valores conferidos à mão em receitas de exemplo; ingrediente sem valor aparece como não informado; mudar porções não altera a receita; registrar só depois de conferir; receita mudada em dois aparelhos sem perder texto; palavra evitada fora das ideias |
| 3 | Soma da semana igual à conta à mão; desconto só com nome, unidade e quantidade iguais; item vencido não conta; lista de casa alterada depois avisa e não apaga o que foi digitado; planejado não entra no diário sozinho |
| 4 | Nenhuma receita sem revisão aparece ao público; valores iguais aos da tabela; nenhum selo de saúde ou alergia |

Isso atende à linha 17 da [matriz de aceite](FIT_SPHERE_ACCEPTANCE.md): planejar receitas e consolidar compras, estoque alterado e conversão de unidades, restrições, listas separadas e quantidades. Entendi "separar listas" como manter casa e compras separadas, e cada conta isolada. Também faltam o teste no celular e a sua revisão.

## Decisões do responsável

1. Parte 1 aprovada em 02/01/2027, só no computador.
2. Uma única lista de compras por conta, confirmada em 02/01/2027.
3. Parte 2 aprovada em 02/01/2027, só no computador.
4. Parte 3 aprovada em 02/01/2027, só no computador.
5. Deixar as receitas prontas para depois de haver um nutricionista, e a IA fora desta etapa.
