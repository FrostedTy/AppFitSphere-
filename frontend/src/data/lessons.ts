// Fit Sphere Academy. Our own words: the official guides cited here do not allow commercial reuse of their text.
// Every health statement needs a source that was opened and checked. Raise the version on any change to a lesson:
// that also cancels its review, and the app stops showing it outside test builds.
import type { Screen } from "../utils/navigation";

export const topics = { training: "Treino", food: "Alimentação", rest: "Descanso", app: "O app" } as const;
export type Topic = keyof typeof topics;
export type Source = {
  name: string;
  by: string;
  url: string;
  // What was actually read, and when.
  read: string;
  // What it says that the lesson uses, including its limits.
  says: string;
};
export type Lesson = {
  id: string;
  topic: Topic;
  title: string;
  version: number;
  updated: string;
  // Filled in only with a real professional opinion, for that exact version.
  review: { version: number; at: string } | null;
  idea: string;
  apply: string[];
  mistake: string;
  help: string;
  open?: { screen: Screen; label: string };
  sources: Source[];
};

const at = "02/01/2027",
  summary = "Resumo lido em " + at,
  part = "Trecho lido em " + at;
const europe = (id: string) => "https://europepmc.org/article/MED/" + id;
const acsm = {
  name: "Posição sobre treino de força para adultos saudáveis",
  by: "Colégio Americano de Medicina do Esporte (ACSM), 2026",
  url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/",
  read: summary,
};
const activity = {
  name: "Guia de Atividade Física para a População Brasileira",
  by: "Ministério da Saúde, 2021",
  url: "https://bvsms.saude.gov.br/bvs/publicacoes/guia_atividade_fisica_populacao_brasileira.pdf",
  read: part,
};
const diet = {
  name: "Guia Alimentar para a População Brasileira",
  by: "Ministério da Saúde, 2014",
  url: "https://bvsms.saude.gov.br/bvs/publicacoes/guia_alimentar_populacao_brasileira_2ed.pdf",
  read: part,
};
const label = {
  name: "Regras da tabela nutricional (RDC 429/2020)",
  by: "Anvisa, 2020",
  url: "https://bvsms.saude.gov.br/bvs/saudelegis/anvisa/2020/RDC_429_2020_.pdf",
  read: part,
};
const draft = { version: 1, updated: at, review: null };

export const lessons: Lesson[] = [
  {
    ...draft,
    id: "start",
    topic: "training",
    title: "Por onde começar",
    idea:
      "O melhor treino é o que você consegue repetir toda semana. Para quem está começando, poucos exercícios bem feitos valem mais do que uma ficha longa que não cabe na rotina.",
    apply: [
      "Escolha 2 ou 3 dias da semana que você consegue cumprir. Mais dias podem vir depois.",
      "Em cada treino, inclua um exercício de pernas, um de empurrar e um de puxar. Assim, os grandes músculos aparecem mais de uma vez na semana.",
      "Nas primeiras semanas, use cargas que permitam terminar cada série sem perder o controle do movimento.",
      "Some também atividades de que você gosta, como caminhar ou dançar. A referência oficial para adultos é de pelo menos 150 minutos por semana de atividade moderada, ou 75 de atividade vigorosa, e força em 2 dias ou mais.",
      "Ainda está longe disso? Qualquer quantidade já conta. Aumente aos poucos.",
    ],
    mistake: "Começar com muitos dias e muita carga, e parar na segunda semana. Um plano menor, mantido, leva mais longe.",
    help:
      "Se você tem alguma doença, lesão ou cirurgia recente, está grávida ou passou muito tempo sem se exercitar, converse com um profissional de saúde antes de começar. Um profissional de Educação Física pode montar e acompanhar seu treino.",
    open: { screen: "workouts", label: "Abrir treinos" },
    sources: [
      {
        ...activity,
        says: "Para adultos: 150 minutos de atividade moderada ou 75 de vigorosa por semana, fortalecimento em pelo menos 2 dias e aumento aos poucos.",
      },
      {
        ...acsm,
        says: "Reuniu 137 revisões. Treinar força melhora força e massa muscular em comparação com não treinar. Para força, 2 ou mais treinos por semana ajudaram mais.",
      },
    ],
  },
  {
    ...draft,
    id: "sets",
    topic: "training",
    title: "Séries, repetições e descanso",
    idea:
      "Repetição é fazer o movimento uma vez. Série é um grupo de repetições seguidas. O descanso entre as séries ajuda você a fazer a próxima com qualidade.",
    apply: [
      "Para ganhar massa, uma faixa comum é de 8 a 12 repetições, com cerca de 90 segundos de descanso. Ela é um ponto de partida, não uma regra fixa.",
      "Para ganhar força, usa-se mais carga, menos repetições e descansos mais longos.",
      "Conte as séries da semana, não só as do dia. Para massa, cerca de 10 séries por semana para cada grande músculo é uma boa referência. Quem começa pode fazer menos.",
      "Dividir essas séries em 2 ou 3 dias é uma escolha de rotina. Com o mesmo total, o resultado para massa tende a ser parecido.",
      "Não é preciso ir até a falha, quando o músculo não completa mais nenhuma repetição.",
    ],
    mistake: "Encurtar o descanso para terminar logo e perder repetições nas séries seguintes.",
    help: "Se você não sabe se está fazendo o movimento do jeito certo, peça a um profissional de Educação Física para observar.",
    open: { screen: "workouts", label: "Abrir treinos" },
    sources: [
      {
        ...acsm,
        says: "Para massa, 10 ou mais séries por semana ajudaram mais. Para força, cargas altas, em 2 a 3 séries. Ir até a falha não mudou os resultados de forma consistente.",
      },
      {
        name: "Modelos de progressão no treino de força",
        by: "ACSM, 2009. Atualizado em 2026",
        url: europe("19204579"),
        read: summary,
        says: "Indica a faixa de 8 a 12 repetições para iniciantes e descansos mais longos com cargas altas.",
      },
      {
        name: "Revisão sobre o descanso entre séries",
        by: "Singer e colegas, 2024",
        url: europe("39205815"),
        read: summary,
        says: "Pequena vantagem para massa com mais de 60 segundos, sem diferença clara acima de 90. São só 9 estudos.",
      },
      {
        name: "Revisão sobre quantas vezes treinar cada músculo",
        by: "Schoenfeld e colegas, 2019",
        url: europe("30558493"),
        read: summary,
        says: "Em 25 estudos, com o mesmo total de séries, treinar o músculo mais vezes na semana não mudou o ganho de massa.",
      },
    ],
  },
  {
    ...draft,
    id: "load",
    topic: "training",
    title: "Quando aumentar a carga",
    idea:
      "O músculo se adapta ao que você faz. Para continuar evoluindo, aumente o desafio aos poucos: mais repetições ou mais carga. Os dois caminhos funcionam.",
    apply: [
      "Escolha uma faixa, como de 8 a 12 repetições, e comece perto do número menor.",
      "Mantenha a carga e tente somar repetições, até chegar ao número maior em todas as séries.",
      "Conseguiu isso em 2 treinos seguidos? Suba um passo pequeno: em geral, 2 kg nos halteres e 2,5 kg em barras e máquinas.",
      "Com mais carga, é normal voltar para perto do número menor da faixa.",
      "Se o passo for grande para você, some mais repetições antes de subir. Isso é comum com pesos leves.",
    ],
    mistake: "Subir a carga e encurtar o movimento, ou usar impulso para conseguir. Anote a carga que você fez com controle.",
    help: "Se você não consegue aumentar há muitas semanas, um profissional de Educação Física pode rever o treino inteiro, e não só a carga.",
    open: { screen: "progress", label: "Ver minha evolução" },
    sources: [
      {
        name: "Modelos de progressão no treino de força",
        by: "ACSM, 2009. Atualizado em 2026",
        url: europe("19204579"),
        read: summary,
        says: "Sugere subir de 2% a 10% quando a pessoa passa da meta em 1 ou 2 repetições. Esperar 2 treinos é uma adaptação do Fit Sphere.",
      },
      {
        name: "Estudo sobre subir carga ou repetições",
        by: "Plotkin e colegas, 2022",
        url: europe("36199287"),
        read: summary,
        says: "Com 43 pessoas treinadas, por 8 semanas, os dois caminhos deram resultados parecidos nas pernas.",
      },
    ],
  },
  {
    ...draft,
    id: "warmup",
    topic: "training",
    title: "Aquecimento",
    idea:
      "Aquecer prepara o corpo para o treino e costuma ajudar no desempenho. Não precisa ser longo nem complicado.",
    apply: [
      "Comece com alguns minutos de movimento leve, como caminhar ou pedalar.",
      "Antes do primeiro exercício, faça uma ou duas séries dele com pouca carga. Vá chegando perto da carga do dia.",
      "Nos exercícios seguintes, uma série leve costuma bastar. Repita mais se trocar de região do corpo.",
      "Gosta de alongar parado antes do treino? Prefira menos de 60 segundos por músculo e faça movimentos leves depois.",
      "Marque essas séries como aquecimento no app, para que não se misturem com as de trabalho.",
    ],
    mistake: "Cansar no aquecimento. Ele deve deixar você pronto, não sem força para as séries principais.",
    help: "Se você precisa de um preparo especial por causa de uma lesão ou de uma doença, siga a orientação do profissional que acompanha você.",
    open: { screen: "workouts", label: "Abrir treinos" },
    sources: [
      {
        name: "Revisão sobre aquecimento e desempenho",
        by: "Fradkin e colegas, 2010",
        url: europe("19996770"),
        read: summary,
        says: "Em 32 estudos, o aquecimento melhorou 79% das medidas de desempenho. Os autores pedem estudos melhores.",
      },
      {
        name: "Revisão sobre aquecimento muscular",
        by: "Wilson e colegas, 2025",
        url: europe("39864808"),
        read: summary,
        says: "Músculo mais quente produz força mais rápido, mas a força máxima não mudou. Ainda não há acordo sobre o melhor aquecimento, e as séries leves desta aula são uma orientação prática.",
      },
      {
        name: "Revisão sobre alongamento antes do exercício",
        by: "Behm e colegas, 2016",
        url: europe("26642915"),
        read: summary,
        says: "Alongar parado por 60 segundos ou mais, por músculo, reduziu o desempenho em 4,6%. Abaixo disso, 1,1%. Com movimento depois, não houve efeito claro.",
      },
    ],
  },
  {
    ...draft,
    id: "missed",
    topic: "training",
    title: "Faltei ao treino, e agora?",
    idea:
      "Uma falta não apaga o que você construiu. O que conta é voltar, sem tentar pagar tudo de uma vez.",
    apply: [
      "Faltou um dia? Faça o treino em outro dia da semana ou siga para o próximo. Os dois caminhos servem.",
      "Não junte dois treinos inteiros no mesmo dia para compensar.",
      "Ficou até 3 semanas parado? Comece pela última carga, ou um pouco abaixo, e veja como se sente.",
      "Ficou mais tempo? Recomece mais leve, mesmo que pareça fácil, e suba aos poucos.",
      "O mesmo dia falha sempre? Talvez ele não caiba na sua rotina. Troque o dia, não a vontade de treinar.",
    ],
    mistake: "Voltar com a carga de antes da pausa para provar que não perdeu nada.",
    help: "Se você parou por doença, lesão ou cirurgia, volte só depois de conversar com o profissional de saúde que acompanha você.",
    open: { screen: "workouts", label: "Abrir treinos" },
    sources: [
      {
        name: "Revisão sobre força em atletas de contato",
        by: "McMaster e colegas, 2013",
        url: europe("23529287"),
        read: summary,
        says: "A força se manteve por até 3 semanas sem treino e caiu depois. Eram atletas de elite; em outras pessoas pode ser diferente.",
      },
      {
        name: "Revisão sobre parar de treinar",
        by: "Bosquet e colegas, 2013",
        url: europe("23347054"),
        read: summary,
        says: "Em 103 estudos, parar reduziu a força. O tamanho da perda mudou com a idade, o preparo e o tempo parado.",
      },
    ],
  },
  {
    ...draft,
    id: "energy",
    topic: "food",
    title: "O que são calorias e macronutrientes",
    idea:
      "Caloria é uma medida de energia. Ela vem principalmente de três nutrientes, os macronutrientes: carboidratos, proteínas e gorduras. Todos têm função no corpo, e nenhum é vilão.",
    apply: [
      "Cada grama de carboidrato ou de proteína tem cerca de 4 kcal. Cada grama de gordura tem cerca de 9 kcal.",
      "Por isso, um alimento pequeno pode ter bastante energia. Isso não o torna ruim.",
      "As calorias contam uma parte da história. Fibras, vitaminas e o quanto a comida satisfaz também importam.",
      "Na maior parte do tempo, prefira comida de verdade: arroz, feijão, frutas, verduras, ovos, carnes, leite e outros alimentos pouco processados.",
      "Contar calorias é opcional. Se isso deixa você ansioso ou com culpa, pare de contar. Os treinos continuam funcionando sem o diário.",
    ],
    mistake: "Escolher só pelo número de calorias e cortar um grupo inteiro de alimentos sem orientação.",
    help:
      "Um nutricionista pode definir o que faz sentido para você, principalmente se houver doença, gravidez, amamentação ou uma relação difícil com a comida.",
    open: { screen: "nutrition", label: "Abrir o diário" },
    sources: [
      {
        name: "Fatores para calcular a energia dos alimentos",
        by: "Organização das Nações Unidas para a Alimentação e a Agricultura (FAO)",
        url: "https://www.fao.org/4/y5022e/y5022e04.htm",
        read: part,
        says: "4 kcal por grama de proteína e de carboidrato, e 9 kcal por grama de gordura. São médias.",
      },
      {
        ...diet,
        says: "Recomenda basear a alimentação em alimentos in natura ou pouco processados e variar os alimentos.",
      },
    ],
  },
  {
    ...draft,
    id: "protein",
    topic: "food",
    title: "Proteína ao longo do dia",
    idea:
      "A proteína ajuda a formar e a recuperar os músculos. O total do dia parece pesar mais do que acertar um horário exato.",
    apply: [
      "Distribua a proteína nas refeições que você já faz, em vez de deixar quase tudo para uma só.",
      "Ovos, leite, iogurte, queijo, frango, carne e peixe são fontes comuns.",
      "Entre os vegetais, feijão, lentilha, grão-de-bico e soja ajudam. Arroz com feijão é uma combinação que se completa.",
      "Comer logo depois do treino pode ser prático, mas não é uma obrigação.",
      "Em estudos com adultos saudáveis que treinam força, passar de cerca de 1,6 g por quilo de peso por dia não trouxe ganho extra de massa. Isso descreve os estudos. Não é uma meta para você.",
    ],
    mistake: "Aumentar muito a proteína e deixar de lado frutas, verduras, feijão e cereais.",
    help:
      "A quantidade certa muda de pessoa para pessoa. Converse com um nutricionista ou médico, e não aumente por conta própria se você tem doença nos rins.",
    open: { screen: "nutrition", label: "Abrir o diário" },
    sources: [
      {
        name: "Revisão sobre proteína e treino de força",
        by: "Morton e colegas, 2018",
        url: europe("28698222"),
        read: summary,
        says: "Em 49 estudos com adultos saudáveis, acima de cerca de 1,6 g por quilo por dia não houve ganho extra de massa magra.",
      },
      {
        name: "Artigo sobre proteína por refeição",
        by: "Schoenfeld e Aragon, 2018",
        url: europe("29497353"),
        read: summary,
        says: "Sugere dividir a proteína em pelo menos 4 refeições. É uma interpretação dos autores, não um teste direto.",
      },
      {
        ...diet,
        says: "Alimentos de origem animal são boas fontes de proteína, e os vegetais se completam quando combinados.",
      },
    ],
  },
  {
    ...draft,
    id: "label",
    topic: "food",
    title: "Como ler um rótulo",
    idea:
      "O rótulo responde a três perguntas: do que o produto é feito, quanto tem em cada porção e se há muito açúcar adicionado, gordura saturada ou sódio.",
    apply: [
      "Comece pela lista de ingredientes. Ela vai do que aparece em maior quantidade para o que aparece em menor.",
      "Para comparar dois produtos, use a coluna de 100 g ou 100 ml. As porções podem ser diferentes.",
      "Para registrar o que você comeu, confira a porção e quantas porções há na embalagem.",
      "A lupa na frente avisa quando o produto é alto em açúcar adicionado, gordura saturada ou sódio. Use como informação, não como proibição.",
      "Muitos ingredientes, com nomes que você não usaria na cozinha, costumam indicar um produto ultraprocessado.",
    ],
    mistake: "Ler as calorias de uma porção como se fossem do pacote inteiro.",
    help:
      "Se você tem alergia, intolerância ou doença celíaca, leia sempre os avisos da própria embalagem e siga a orientação do seu médico. O app não confirma se um produto é seguro para você.",
    open: { screen: "nutrition", label: "Abrir o diário" },
    sources: [
      {
        ...label,
        says: "A tabela traz os valores por 100 g ou 100 ml e por porção, e o número de porções da embalagem.",
      },
      {
        name: "Perguntas e respostas sobre rotulagem nutricional",
        by: "Anvisa, atualizado em 2022",
        url: "https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2020/perguntas-e-respostas-rotulagem-nutricional",
        read: part,
        says: "A lupa vale para açúcares adicionados, gorduras saturadas e sódio acima dos limites definidos.",
      },
      {
        name: "Regras gerais de rótulos de alimentos (RDC 727/2022)",
        by: "Anvisa, 2022",
        url: "https://visa.jundiai.sp.gov.br/wp-content/uploads/2024/08/RDC_727_2022-rotulagem.pdf",
        read: part,
        says: "Os ingredientes aparecem em ordem decrescente de proporção. Há exceções, como misturas de frutas.",
      },
      {
        ...diet,
        says: "Muitos ingredientes, frequentemente cinco ou mais, e nomes pouco familiares indicam ultraprocessados.",
      },
    ],
  },
  {
    ...draft,
    id: "estimate",
    topic: "food",
    title: "Por que o registro nunca é exato",
    idea:
      "O diário é uma aproximação. Porções variam, receitas mudam e é fácil esquecer um item. Ele serve para perceber hábitos, não para acertar cada caloria.",
    apply: [
      "Registre do mesmo jeito todos os dias. Um método constante ajuda mais do que um dia perfeito.",
      "Olhe a média da semana, e não um dia isolado.",
      "Quando não souber um valor, deixe como não informado. O app mostra que falta, em vez de contar zero.",
      "Lembre que até o rótulo tem margem: a fiscalização aceita que o valor real de calorias passe do declarado em até 20%.",
      "Marque o dia como completo só quando registrou tudo.",
    ],
    mistake:
      "Descontar calorias da próxima refeição para corrigir uma diferença. Ela pode ser só do registro. Coma normalmente.",
    help: "Se registrar traz ansiedade, culpa ou vontade de comer cada vez menos, pare de registrar e converse com um nutricionista ou psicólogo.",
    open: { screen: "nutrition", label: "Abrir o diário" },
    sources: [
      {
        name: "Revisão sobre registros alimentares",
        by: "Burrows e colegas, 2019",
        url: europe("31920966"),
        read: summary,
        says: "Em 59 estudos com adultos, a maioria mostrou que as pessoas registram menos do que comem. A diferença variou muito.",
      },
      {
        name: "Revisão sobre erro no registro de energia",
        by: "McKenzie e colegas, 2021",
        url: europe("33564834"),
        read: summary,
        says: "Em 31 estudos, a diferença média ficou entre cerca de 315 e 820 kcal por dia, conforme o método. É uma média de grupos e não serve para corrigir o seu registro.",
      },
      { ...label, says: "Na fiscalização, a energia do alimento não pode passar de 20% acima do valor do rótulo." },
    ],
  },
  {
    ...draft,
    id: "sleep",
    topic: "rest",
    title: "Sono e treino",
    idea:
      "Dormir bem ajuda na disposição e no desempenho. Uma noite ruim acontece com todo mundo e não estraga o seu progresso.",
    apply: [
      "Tente dormir pelo menos 7 horas por noite. Algumas pessoas precisam de mais.",
      "Mantenha horários parecidos para deitar e acordar, também no fim de semana.",
      "Diminua a luz e as telas perto da hora de dormir.",
      "Evite café e outras bebidas com cafeína nas 6 horas antes de deitar.",
      "Dormiu pouco? Você pode treinar mais leve, fazer menos séries ou deixar para outro dia. A escolha é sua.",
    ],
    mistake: "Cortar o sono toda semana para encaixar mais um treino.",
    help:
      "Ronco frequente, cansaço durante o dia ou dificuldade para dormir que não passa merecem uma conversa com um profissional de saúde.",
    open: { screen: "sleep", label: "Abrir o registro de sono" },
    sources: [
      {
        name: "Dia Mundial do Sono 2026",
        by: "Biblioteca Virtual em Saúde, Ministério da Saúde, 2026",
        url: "https://bvsms.saude.gov.br/durma-bem-viva-melhor-13-3-dia-mundial-do-sono-2026/",
        read: part,
        says: "Pelo menos 7 horas por noite, horários regulares, menos luz e telas, e cafeína só até 6 horas antes de dormir. Ronco, cansaço e insônia são motivos para procurar ajuda.",
      },
      {
        name: "Revisão sobre perder sono e desempenho",
        by: "Craven e colegas, 2022",
        url: europe("35708888"),
        read: summary,
        says: "Dormir 6 horas ou menos antes do exercício reduziu o desempenho em cerca de 7,6%, em média, com muita variação. Quase 9 em cada 10 participantes eram homens.",
      },
    ],
  },
  {
    ...draft,
    id: "weight",
    topic: "rest",
    title: "Por que o peso muda de um dia para o outro",
    idea:
      "O peso de um dia mistura músculo, gordura, água e a comida que ainda está no corpo. Por isso ele sobe e desce sem que você tenha ganhado ou perdido gordura.",
    apply: [
      "Se quiser se pesar, faça isso em condições parecidas: mesma balança e mesmo período do dia.",
      "Compare médias de semanas, e não dois dias seguidos.",
      "Subiu depois do fim de semana? É comum, e costuma baixar durante a semana.",
      "Mudou a quantidade de carboidrato? O corpo guarda parte dele nos músculos junto com água, e isso aparece na balança.",
      "O peso é só uma medida. Força, disposição e como a roupa veste também mostram mudanças.",
    ],
    mistake: "Comer menos ou treinar em dobro por causa de um número maior na balança naquele dia.",
    help:
      "Se o peso muda rápido sem explicação, procure um profissional de saúde. Se a balança atrapalha o seu dia, você pode deixar de se pesar. O app funciona sem isso.",
    open: { screen: "progress", label: "Ver minha evolução" },
    sources: [
      {
        name: "Estudo sobre o ritmo semanal do peso",
        by: "Orsama e colegas, 2014",
        url: europe("24504358"),
        read: summary,
        says: "Em 80 adultos, o peso tendeu a subir no fim de semana e a cair nos dias úteis. Os autores consideram essa variação normal.",
      },
      {
        name: "Estudo sobre água e glicogênio no músculo",
        by: "Fernández-Elías e colegas, 2015",
        url: europe("25911631"),
        read: summary,
        says: "Cada grama de glicogênio, a reserva de carboidrato, foi guardado com pelo menos 3 g de água. Foram só 9 pessoas treinadas.",
      },
    ],
  },
  {
    ...draft,
    id: "app",
    topic: "app",
    title: "O que o Fit Sphere calcula e o que ele não sabe",
    idea:
      "O app organiza o que você registra e faz contas com isso. Ele não enxerga o que ficou de fora e não conhece a sua saúde.",
    apply: [
      "Ele soma refeições, água, séries e cargas, e mostra seu histórico. A conta é tão boa quanto o registro.",
      "O que você não informou aparece como não informado, nunca como zero.",
      "A média da semana alimentar só aparece com pelo menos 4 dias completos em 7. Com menos, ela enganaria.",
      "As metas de calorias e nutrientes são suas. O app não escolhe um número inicial por você.",
      "Muita coisa funciona sem internet. Os registros ficam no aparelho e são enviados quando a conexão volta.",
    ],
    mistake: "Tratar um número do app como avaliação da sua saúde. Ele só descreve o que foi registrado.",
    help: "Decisões sobre doença, lesão, remédio ou dieta são para um profissional de saúde. O app não avalia nada disso.",
    open: { screen: "panel", label: "Abrir o painel do dia" },
    sources: [],
  },
];
