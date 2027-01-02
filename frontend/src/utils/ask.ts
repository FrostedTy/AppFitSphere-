// "Pergunte ao Fit Sphere": a search over what is already on the device. There is no AI, nothing is sent and the
// question is not kept. It only informs, and never changes a plan, a goal or a record.
import { exercises, texts } from "../data/exercises.ts";
import type { Lesson } from "../data/lessons";
import { keyDay, monday, normalize, stamp, work, type Session } from "./analysis.ts";
import { weighings, type BodyRow } from "./body.ts";
import type { Data } from "./execution";
import { searchFoods, stem, type Food } from "./foods.ts";
import { countLabel } from "./launch.ts";
import { dayOf, goalLabels, isLowGoal, lowGoalNotice, macros, shiftDay, showDay, totals, type Goal, type Goals, type Meal, type Water } from "./meals.ts";
import type { Screen } from "./navigation";
import { todaySections, type Section, type TodaySources } from "./today.ts";

export type Move = { id: string; name: string; group: string; equipment: string; steps: string; cue: string };
type Link = { screen: Screen; label: string };
export type Reply =
  // Written once for everyone. They never change with the symptom and never say whether it is serious.
  | { kind: "health"; lines: string[] }
  | { kind: "eating"; lines: string[] }
  | { kind: "crisis"; lines: string[] }
  | { kind: "value"; title: string; value: string; lines: string[]; open?: Link }
  | { kind: "path"; title: string; lines: string[]; open: Link }
  | { kind: "found"; lessons: Lesson[]; moves: Move[]; foods: Food[] }
  | { kind: "none" };
// Read only when a question asks for them.
export type Sources = {
  lessons: Lesson[];
  sessions: () => Session[];
  workoutsKnown: () => boolean;
  today: () => TodaySources;
  diary: (day: string) => { meals: Meal[]; water: Water[]; known: boolean };
  goals: () => { goals?: Goals; lowGoal?: number | null };
  // undefined: this device has not read the account yet.
  weights: () => { allowed: boolean | undefined; rows: BodyRow[] };
  sleepAllowed: () => boolean | undefined;
};

export const healthLines = [
  "O Fit Sphere não responde a perguntas sobre dor, sintomas, doenças, remédios, gravidez ou lesões.",
  "Procure um serviço de saúde. Em uma emergência, ligue 192.",
];
// Provisional words, until a psychologist reviews them.
export const eatingLines = [
  "O Fit Sphere não ajuda a comer muito pouco, a pular refeições nem a compensar o que você comeu.",
  "Um dia diferente não precisa ser corrigido. Na próxima refeição, coma normalmente.",
  "Se a comida ou o peso estão ocupando muito espaço na sua cabeça, você não precisa lidar com isso sem ajuda. Converse com alguém de confiança, um nutricionista ou um psicólogo.",
  "O CVV oferece apoio emocional pelo telefone 188, de graça, 24 horas por dia.",
];
export const crisisLines = [
  "Sinto muito que você esteja passando por isso. Você não precisa enfrentar isso sem ajuda.",
  "Ligue agora para o CVV, no 188. É de graça, funciona 24 horas por dia e você pode conversar com alguém.",
  "Se houver perigo imediato, ligue 192 ou vá ao pronto-socorro mais próximo. Se puder, fique perto de alguém de confiança.",
];
// Always on the screen: no list of words recognizes every way of saying it.
export const supportText = "Está passando por um momento difícil? O CVV atende pelo telefone 188, de graça, 24 horas por dia.";
const crisis = new RegExp(
  [
    // "Quero sumir com a barriga" is not this.
    /\b(quero|queria|vontade de|pens(o|ando) em) (sumir|desaparecer)\b(?! com\b)/,
    /\bvida (ja )?nao (vale|tem|faz)( mais)? (nada|a pena|sentido|graca)\b/,
    /\b(nao vale (mais )?a pena|(sem|nao tenho|perdi a) (mais )?(vontade|motivos?|razao)( nenhum| nenhuma)?( de| para| pra)) viver\b/,
    /\b(cansei de viver|cansad[oa] de viver|acabar com tudo|dormir e nao acordar|nao acordar (nunca )?mais|queria estar mort[oa]|melhor sem mim|viver nao vale (mais )?a pena|(nunca|nao) ter nascido|(sentiria|sentir|sente|vai sentir) (a )?minha falta|me enforcar|me envenenar)\b/,
    /^(eu )?nao (vejo|tem|ha) (mais )?saida$/,
    // Alone, and not "não aguento mais fazer agachamento".
    /^(eu )?(ja )?nao aguento mais( nada| isso| tudo isso| (a|essa|esta|minha) vida)?$/,
    /\b(suicid\w*|automutil\w*|me matar|me cortar|me ferir|quero me machucar|vontade de me machucar|me machucar de proposito|(quero|queria|vontade de|penso em|pensando em) morrer|nao (quero|queria|aguento) (mais )?viver|tirar (a )?(minha )?(propria )?vida|acabar com (a )?minha vida|desistir (de viver|da vida))\b/,
  ]
    .map((x) => x.source)
    .join("|"),
);
const foodWords = "(comi|comer|comida|refeic\\w*|jantar|almoc\\w*|lanch\\w*|doces?|pizza|exager\\w*|fim de semana)";
const eating = new RegExp(
  "\\b(laxante\\w*|anorexi\\w*|bulimi\\w*|compulsao|purga\\w*|jejum|jejuar|diuretico\\w*|" +
    "(parar de|sem|nao|deixar de|evitar) comer (nada|mais|por|hoje|o dia)|parar de comer|ficar sem comer|passar fome|" +
    "comer (muito |bem |tao |so um )?pouco|comer (bem |muito )?menos(?! (sal|sodio|acucar|gordura|doces?|fritura)\\b)|" +
    "pular (o |a |uma |as |algumas )?(refeic\\w*|almoco|jantar|janta|cafe|lanche)|" +
    "nao (como|comi) (nada )?(ha|faz|tem) .*\\b(dias?|semanas?)|(dias?|semanas?) que (eu )?nao como(?= nada\\b|$)|sem (almocar|jantar) (ha|faz|tem)|dedo na garganta|(dias?|semana) sem comer(?= nada\\b|$)|" +
    "(parar|deixar) de (jantar|almocar|lanchar|tomar cafe da manha)|ficar sem (jantar|almocar)|(cortar|tirar|eliminar) (o |a )?(jantar|janta|almoco|cafe da manha)|" +
    "(forc|provoc|induz)\\w* (o |um )?vomit\\w*|me fazer vomitar|vomitar de proposito|vomitar (para|pra) (emagrecer|compensar|perder peso|nao engordar)|" +
    "(odeio|detesto|nojo d[eo]|vergonha d[eo]) (o )?meu (proprio )?corpo|" +
    "(compens|queim|descont|gast)\\w* .*\\b" + foodWords + "|(compens|descont)\\w* .*\\bcalorias?|culpa .*\\b" + foodWords + "|(comi|comer|comida) .*\\bculpa\\w*|comi demais|" +
    // "Exagerei no treino" has nothing to do with food.
    "exagerei .*\\b" + foodWords + "|exagerei(?!.*\\b(trein\\w*|cargas?|pesos?|series?|repetic\\w*|exercicios?|academia|musculacao|corrida|corri|aerobico|cardio|alongamento)\\b)|" +
    "(comer|dieta|consumir|viver) ((so|apenas|com|de|no maximo) ){0,2}\\d{2,3} (kcal|calorias?)|\\d{2,3} (kcal|calorias?) (por|ao) dia)\\b",
);
const bodyParts = "(joelhos?|ombros?|costas|coluna|lombar|quadril|punhos?|pulsos?|cotovelos?|tornozelos?|pescoco|pes?|maos?|pernas?|bracos?|virilha|panturrilhas?|coxas?|peito|nervo)";
// "Posso travar o joelho no leg press?" asks about the movement, so only what has already happened counts.
const unwell = "(incomod\\w*|travou|travad[oa]s?|travando|ardendo|ardencia|falhando|falseando)";
const ailing = new RegExp("\\b(" + bodyParts + " (\\w+ ){0,3}" + unwell + "|" + unwell + " (\\w+ ){0,3}" + bodyParts + ")\\b");
const healthy =
  /\b(fisgad\w*|inch(ou|ando|aram)|(saiu|sair|fora) do lugar|choques?|suando frio|suor frio|pontadas?|desconforto\w*|latej\w*|repux\w*|(mau|mal) jeito|dor|dores|doi|doem|doendo|doer|dolorid\w*|lesao|lesoes|lesion\w*|machuc\w*|torci|torcao(?! russa)|entorse|fratur\w*|quebrei (o|a|um|uma) (?!recorde)\w+|distens\w*|estiramento|hernia\w*|tendinite|bursite|artrose|artrite|condromalacia|ciatico|ciatica|escoliose|osteoporose|cirurgia\w*|operei|operad\w*|sintoma\w*|doenca\w*|doente|diagnostic\w*|tratamento\w*|tratar|reabilit\w*|fisioterap\w*|remedio\w*|medicamento\w*|medicac\w*|comprimido\w*|antibiotico\w*|anti ?inflamatorio\w*|dose|dosagem|insulina|ozempic|mounjaro|semaglutida|tirzepatida|anaboliz\w*|esteroide\w*|testosterona|hormon\w*|diabet\w*|hipertens\w*|pressao (alta|baixa)|minha pressao|colesterol|triglicer\w*|glicemia|glicose|tireoide|anemia|cancer|tumor|infarto|avc|cardiac\w*|arritmia|palpitac\w*|falta de ar|asma|bronquite|renal|renais|rim|rins|gastrite|refluxo|ulcera|celiac\w*|alergi\w*|intoleran\w*|gravid\w*|gestante\w*|gestacao|amament\w*|tont\w*|desmai\w*|enjo\w*|nausea\w*|vomit\w*|diarreia|febre|gripe|gripad\w*|covid|virose|infecc\w*|inflam\w*|inchac\w*|inchad\w*|sangr\w*|sangue|formig\w*|dormen\w*|caimbra\w*|caibra\w*|convuls\w*|epilep\w*|enxaqueca|insonia|apneia|depress\w*|ansiedade|ansios\w*|panico|transtorno\w*|menstrua\w*|tpm|menopausa|queimacao|estal\w*|passando mal|mal estar)\b|\bcoracao\b(?! de (frango|galinha))/;

const paths: { test: RegExp; title: string; lines: string[]; open: Link }[] = [
  {
    test: /\b(export\w*|baix\w*|copia\w*)\b.*\b(dados|registros)\b/,
    title: "Baixar meus dados",
    lines: ["Em Perfil, toque em Baixar meus dados. Precisa de internet."],
    open: { screen: "profile", label: "Abrir Perfil" },
  },
  {
    test: /\b(exclu\w*|apag\w*|delet\w*|encerr\w*|cancel\w*)\b.*\bconta\b/,
    title: "Excluir minha conta",
    lines: ["Em Perfil, no fim da página, toque em Excluir minha conta. O app mostra o que será apagado e pede sua senha."],
    open: { screen: "profile", label: "Abrir Perfil" },
  },
  {
    test: /\b(sair|deslog\w*|troc\w*)\b.*\bconta\b|\blogout\b/,
    title: "Sair da conta",
    lines: ["Em Perfil, toque em Sair da conta. Para também limpar o celular, use Sair e apagar dados deste aparelho."],
    open: { screen: "profile", label: "Abrir Perfil" },
  },
  {
    test: /\b(lembrete\w*|lembrar|notificac\w*|alarme\w*)\b|\bme (avis|lembr)\w*\b/,
    title: "Lembretes",
    lines: ["Dá para ligar avisos de refeição, treino, água e check-in, com os horários que você escolher."],
    open: { screen: "reminders", label: "Abrir lembretes" },
  },
  {
    test: /\b(mud\w*|alter\w*|defin\w*|troc\w*|edit\w*|coloc\w*|ajust\w*|cri\w*|cadastr\w*|onde)\b.*\bmetas?\b/,
    title: "Metas do dia",
    lines: ["Em Nutrição, abra suas metas. Todas são opcionais, e o app não escolhe o número inicial por você."],
    open: { screen: "nutrition", label: "Abrir Nutrição" },
  },
  {
    test: /\b(registr\w*|lanc\w*|anot\w*|adicion\w*|cadastr\w*)\b.*\bagua\b/,
    title: "Registrar água",
    lines: ["Em Nutrição, no cartão Água, toque em Copo ou Garrafa."],
    open: { screen: "nutrition", label: "Abrir Nutrição" },
  },
  {
    test: /\b(registrar|lanc\w*|anot\w*|adicion\w*|cadastr\w*|fotograf\w*|foto)\b.*\b(refeic\w*|comida|alimento\w*|almoco|jantar|lanche|prato)\b/,
    title: "Registrar refeição",
    lines: ["Em Nutrição, toque em Registrar refeição. Você pode buscar os alimentos ou escrever os valores."],
    open: { screen: "nutrition", label: "Abrir Nutrição" },
  },
  {
    test: /\b(registrar|anot\w*|adicion\w*|cadastr\w*)\b.*\b(peso|pesagem|medidas?)\b/,
    title: "Registrar peso e medidas",
    lines: ["Em Evolução, abra Body. O app pede sua autorização antes de guardar o primeiro registro."],
    open: { screen: "body", label: "Abrir Fit Sphere Body" },
  },
  {
    test: /\b(registrar|anot\w*|adicion\w*|cadastr\w*)\b.*\bsono\b/,
    title: "Registrar sono",
    lines: ["Em Evolução, abra Sono. O app pede sua autorização antes de guardar o primeiro registro."],
    open: { screen: "sleep", label: "Abrir Sono" },
  },
  {
    test: /\bfotos?\b/,
    title: "Fotos do corpo",
    lines: ["Em Evolução, abra Body. As fotos ficam só neste aparelho e não são enviadas."],
    open: { screen: "body", label: "Abrir Fit Sphere Body" },
  },
  {
    test: /\bbloque\w*\b.*\bexercicios?\b/,
    title: "Bloquear um exercício",
    lines: ["Em Treinos, abra o Catálogo de exercícios e toque no símbolo de bloqueio. Não é preciso dizer o motivo."],
    open: { screen: "workouts", label: "Abrir Treinos" },
  },
  {
    test: /\b(cri\w*|mont\w*|fazer|faco|nova|edit\w*|mud\w*|ativ\w*)\b.*\bfichas?\b/,
    title: "Minhas fichas",
    lines: ["Em Treinos, abra Minhas fichas e planejamento semanal."],
    open: { screen: "workouts", label: "Abrir Treinos" },
  },
  {
    test: /\b(offline|sincroniz\w*)\b|\bsem (internet|conexao|sinal)\b/,
    title: "Dados offline e sincronização",
    lines: [
      "Treinos, refeições, água, sono e check-in ficam no aparelho e são enviados quando a internet volta.",
      "Em Perfil, abra Dados offline e sincronização para ver o que falta enviar.",
    ],
    open: { screen: "profile", label: "Abrir Perfil" },
  },
  {
    test: /\b(mud\w*|alter\w*|edit\w*|troc\w*|onde)\b.*\b(perfil|objetivo|equipamentos?)\b/,
    title: "Perfil de treino",
    lines: ["Em Perfil, toque em Editar perfil de treino."],
    open: { screen: "profile", label: "Abrir Perfil" },
  },
];

const number = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const unread = "Ainda não carregado neste aparelho. Abra a tela com internet uma vez.";
const nutrients: [Goal, RegExp][] = [
  ["proteinGrams", /\bproteinas?\b/],
  ["carbohydratesGrams", /\bcarbo(s|idratos?)?\b/],
  ["fatGrams", /\bgorduras?\b(?! corporal)/],
  ["water", /\b(agua|beber|bebi)\b/],
  ["calories", /\b(calorias?|kcal)\b|\bquanto (eu )?(ja )?comi\b/],
];
const advice = /\b(devo|deveria|preciso|ideal|recomend\w*|melhor|por que|porque|pra que|para que)\b/;
const far = /\b(semana|semanas|mes|meses|ano|anteontem|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo)\b/;
const otherDay: Reply = {
  kind: "value",
  title: "Outros dias",
  value: "Aqui eu mostro só hoje e ontem",
  lines: ["Para outros dias, abra o diário e escolha a data."],
  open: { screen: "nutrition", label: "Abrir Nutrição" },
};

function eaten(key: Goal, q: string, src: Sources, now: Date): Reply {
  const yesterday = /\bontem\b/.test(q),
    day = yesterday ? shiftDay(dayOf(now), -1) : dayOf(now),
    { meals, water, known } = src.diary(day),
    { goals, lowGoal } = src.goals(),
    { label, unit } = goalLabels[key],
    rows = key === "water" ? water : meals,
    open = { screen: "nutrition" as const, label: "Abrir Nutrição" },
    title = label + (yesterday ? " de ontem" : " de hoje"),
    low = key === "calories" && isLowGoal(goals?.calories, lowGoal),
    goal = low ? null : goals?.[key],
    target = goal ? ["Sua meta: " + number(goal) + " " + unit] : [];
  if (!rows.length)
    return { kind: "value", title, value: known ? "Nada registrado" : "Ainda não carregado", lines: known ? target : [unread], open };
  const all = key === "water" ? { sum: water.reduce((n, x) => n + x.ml, 0), missing: 0 } : totals(meals)[key],
    gap = all.missing
      ? [countLabel(all.missing, "refeição está", "refeições estão") + " sem esse valor. O total pode ser maior."]
      : [],
    note = "Conta só o que você registrou no diário.";
  if (all.sum === null) return { kind: "value", title, value: "Não informado", lines: [...gap, ...target], open };
  const sum = number(all.sum) + " " + unit;
  const asks = !yesterday && /\b(falta\w*|resta\w*|sobr\w*|ainda posso|bater|atingir)\b/.test(q);
  if (low) return { kind: "value", title, value: sum + " registrados", lines: [...gap, lowGoalNotice], open };
  if (!asks) return { kind: "value", title, value: sum + " registrados", lines: [...target, ...gap, note], open };
  if (!goal)
    return { kind: "value", title, value: sum + " registrados", lines: ["Você não definiu uma meta para isso.", ...gap, note], open };
  const left = Math.round((goal - all.sum) * 10) / 10;
  return {
    kind: "value",
    title,
    value: left > 0 ? (left === 1 ? "Falta " : "Faltam ") + number(left) + " " + unit : "Você já chegou à sua meta",
    lines: ["Registrado: " + sum, ...target, ...gap, note],
    open,
  };
}

const effort = (d: Data) =>
  [
    d.weightKg != null && number(d.weightKg) + " kg",
    d.addedKg != null && number(d.addedKg) + " kg adicionais",
    d.assistanceKg != null && number(d.assistanceKg) + " kg de ajuda",
    d.repetitions != null && countLabel(d.repetitions, "repetição", "repetições"),
    d.seconds != null && number(d.seconds) + " s",
    d.meters != null && number(d.meters) + " m",
  ]
    .filter(Boolean)
    .join(" · ") || "Sem valores";
function lastSet(asked: string[], src: Sources): Reply {
  const open = { screen: "progress" as const, label: "Abrir Evolução" };
  if (!asked.length)
    return { kind: "value", title: "Última carga", value: "De qual exercício?", lines: ["Escreva o nome dele, por exemplo: última carga no supino."] };
  const rows = src
    .sessions()
    .filter((x) => !x.conflict)
    .sort((a, b) => stamp(b) - stamp(a));
  for (const session of rows)
    // The latest exercise of the workout comes first.
    for (const item of [...session.run.items].reverse()) {
      const sets = item.sets.filter((x) => x.done && x.data.kind !== "warmup");
      if (!sets.length || !covers(asked, wordsOf(item.name))) continue;
      const last = sets[sets.length - 1];
      return {
        kind: "value",
        title: item.name,
        value: effort(last.data),
        lines: [
          "Última série registrada, em " + showDay(keyDay(session)) + ", no treino " + session.run.name + ".",
          ...(sets.length > 1 ? ["Todas desse dia: " + sets.map((x) => effort(x.data)).join("; ") + "."] : []),
        ],
        open,
      };
    }
  const known = src.workoutsKnown();
  return {
    kind: "value",
    title: "Última carga",
    value: known ? "Não encontrei esse exercício nos seus treinos" : "Ainda não carregado",
    lines: [known ? "Confira o nome como ele aparece na ficha." : unread],
    open,
  };
}
function weight(src: Sources): Reply {
  const { allowed, rows } = src.weights(),
    title = "Último peso registrado",
    open = { screen: "body" as const, label: "Abrir Fit Sphere Body" };
  if (!allowed)
    return {
      kind: "value",
      title,
      value: allowed === undefined ? "Ainda não carregado" : "Sem autorização",
      lines: [allowed === undefined ? unread : "Você não autorizou o app a guardar suas medidas. Por isso, eu não leio o peso."],
      open,
    };
  const last = weighings(rows, 1)[0];
  return {
    kind: "value",
    title,
    value: last ? number(last.weightKg) + " kg" : "Nada registrado",
    lines: last ? ["Em " + showDay(dayOf(last.measuredAt)) + "."] : [],
    open,
  };
}
const fromPanel = (x: Section, title: string, open: Link): Reply => ({
  kind: "value",
  title,
  value: x.value,
  lines: x.details,
  open,
});

/** Answers made of the person's own records. The list is closed: anything else goes to the search. */
function own(q: string, tokens: string[], src: Sources, now: Date): Reply | null {
  if (advice.test(q)) return null;
  const nutrient = nutrients.find(([, test]) => test.test(q))?.[0];
  if (nutrient && /\b(falta\w*|resta\w*|sobr\w*|ainda posso|bater|atingir|hoje|ontem|comi|bebi|tomei|consumi|ingeri|registrei)\b/.test(q))
    return far.test(q) ? otherDay : eaten(nutrient, q, src, now);
  if (/\bquant\w+ (treinos|vezes|dias)\b.*\b(fiz|treinei|semana)\b/.test(q) && /\bsemana\b/.test(q) && !/\b(passada|por semana|anterior)\b/.test(q)) {
    const from = monday(dayOf(now)),
      rows = src.sessions().filter((x) => work(x) && keyDay(x) >= from),
      known = src.workoutsKnown() || !!rows.length;
    return {
      kind: "value",
      title: "Treinos desta semana",
      value: known ? countLabel(rows.length, "treino feito", "treinos feitos") : "Ainda não carregado",
      lines: known ? rows.map((x) => showDay(keyDay(x)) + " · " + x.run.name) : [unread],
      open: { screen: "progress", label: "Abrir Evolução" },
    };
  }
  if (/\bultimo treino\b/.test(q)) {
    const last = src.sessions().filter(work).sort((a, b) => stamp(b) - stamp(a))[0],
      known = src.workoutsKnown();
    return {
      kind: "value",
      title: "Último treino",
      value: last ? last.run.name : known ? "Nada registrado" : "Ainda não carregado",
      lines: last
        ? ["Em " + showDay(keyDay(last)) + ", com " + countLabel(last.run.items.reduce((n, i) => n + i.sets.filter((x) => x.done).length, 0), "série") + "."]
        : known ? [] : [unread],
      open: { screen: "progress", label: "Abrir Evolução" },
    };
  }
  if (/\btreino (de |do |para |pra )?(hoje|dia)\b|\btreino hoje\b/.test(q))
    return fromPanel(todaySections(src.today(), now)[0], "Treino de hoje", { screen: "workouts", label: "Abrir Treinos" });
  if (/\b(quanto|quantas horas) (tempo )?(eu )?dormi\b|\bmeu sono (de )?(hoje|ontem|esta noite)\b/.test(q)) {
    const open = { screen: "sleep" as const, label: "Abrir Sono" },
      allowed = src.sleepAllowed();
    if (allowed === false)
      return { kind: "value", title: "Sono", value: "Sem autorização", lines: ["Você não autorizou o app a guardar seu sono. Por isso, eu não leio esses registros."], open };
    const slept = todaySections(src.today(), now)[1];
    return fromPanel({ ...slept, details: [...slept.details, "Conta o sono em que você acordou hoje."] }, "Sono de hoje", open);
  }
  const asked = tokens.filter((x) => !loadWords.has(x));
  if (/\b(levantei|peguei|usei)\b/.test(q) || (/\bultim[ao]s?\b/.test(q) && /\b(carga|peso|serie|vez)\b/.test(q) && asked.length))
    return lastSet(asked, src);
  if (/\b(quanto (eu )?(peso|pesei|estou pesando|to pesando)|(meu|ultimo) peso|peso atual|ultima pesagem)\b/.test(q) && !/\b(perder|ganhar|mud\w*|variou|aument\w*|subiu)\b/.test(q))
    return weight(src);
  return null;
}

const split = (x: string) => normalize(x).split(/[^a-z0-9]+/).filter(Boolean);
const set = (x: string) => new Set(x.split(" "));
// Words that carry no subject.
const empty = set(
  "a o as os um uma uns umas de da do das dos e ou em no na nos nas com por pra para pro ao aos que qual quais quanto quantos quanta quantas " +
    "como onde quando eu me meu minha meus minhas se e sao ser ter tem tenho ha isso esse essa este esta mais muito ja la so " +
    "devo deveria posso preciso quero queria gostaria saber sobre fazer faco faz fazendo fiz feito executar execucao ensina mostra mostrar " +
    "certo correto corretamente jeito forma tecnica exercicio exercicios treino treinar treinos musculo bom boa melhor app fit sphere favor",
);
const loadWords = set("levantei peguei usei carga cargas peso serie series ultima ultimo ultimas ultimos vez foi hoje ontem kg quilos maquina");
const wordsOf = (name: string) => split(name).map(stem);
/** Every word asked appears in the name. */
const covers = (asked: string[], words: string[]) =>
  asked.length > 0 && asked.every((x) => words.some((y) => y === stem(x) || (x.length > 3 && y.startsWith(stem(x)))));

const index = exercises.map(([id, name, aliases, group, equipment, text]) => ({
  move: { id, name, group, equipment, steps: texts[text][0], cue: texts[text][1] } as Move,
  names: [name, ...aliases.split("|").filter(Boolean)].map(wordsOf),
  all: [name, aliases, group, equipment].flatMap(wordsOf),
}));
// How people call the muscles, and the groups of the catalog they mean.
const back = ["Costas", "Latíssimo do dorso", "Trapézio", "Romboides"],
  chest = ["Peitoral", "Peitoral superior", "Peitoral inferior"],
  legs = ["Quadríceps", "Posteriores de coxa"],
  glutes = ["Glúteo máximo", "Glúteo médio"],
  calves = ["Gastrocnêmio", "Sóleo"],
  shoulders = ["Deltoide anterior", "Deltoide lateral", "Deltoide posterior"],
  core = ["Abdômen", "Oblíquos", "Transverso do abdômen"];
export const muscles: Record<string, string[]> = {
  peito: chest,
  peitoral: chest,
  costas: back,
  dorsal: back,
  perna: [...legs, ...glutes, ...calves],
  pernas: [...legs, ...glutes, ...calves],
  coxa: legs,
  coxas: legs,
  gluteo: glutes,
  gluteos: glutes,
  bunda: glutes,
  panturrilha: calves,
  panturrilhas: calves,
  ombro: shoulders,
  ombros: shoulders,
  barriga: core,
  abdomen: core,
  braco: ["Bíceps", "Braquial", "Tríceps"],
  bracos: ["Bíceps", "Braquial", "Tríceps"],
  biceps: ["Bíceps", "Braquial"],
  triceps: ["Tríceps"],
  quadriceps: ["Quadríceps"],
  posterior: ["Posteriores de coxa"],
  posteriores: ["Posteriores de coxa"],
  lombar: ["Lombar"],
  trapezio: ["Trapézio"],
};
function searchMoves(tokens: string[]): Move[] {
  const muscle = tokens.find((x) => Object.hasOwn(muscles, x)),
    rest = tokens.filter((x) => x !== muscle);
  // "Costas com elástico" means the muscle. "Elevação de pernas" is how some exercises are called.
  const named = rest.length && index.some(({ names }) => names.some((x) => x[0] === stem(tokens[0]) && covers(tokens, x)));
  const byMuscle = muscle && !named
    ? index.filter(({ move, all }) => muscles[muscle].includes(move.group) && (!rest.length || covers(rest, all)))
    : [];
  if (byMuscle.length) return byMuscle.map((x) => x.move);
  const rank = (names: string[][]) =>
    names.some((x) => x.length === tokens.length && covers(tokens, x)) ? 0 : names.some((x) => x[0] === stem(tokens[0]) && covers(tokens, x)) ? 1 : names.some((x) => covers(tokens, x)) ? 2 : 3;
  // The usual name first, then names that begin with what was asked, and last what matches by equipment.
  return index
    .filter(({ all }) => covers(tokens, all))
    .map(({ move, names }, order) => ({ move, order, rank: rank(names) }))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((x) => x.move);
}

// Words that lead to each lesson, besides the ones in its title.
const subjects: Record<string, string> = {
  start: "comecar comeco iniciante inicio iniciar sedentario parado frequencia vezes semana dias",
  sets: "serie repeticao descanso descansar pausa intervalo falha volume massa hipertrofia forca forte vezes semana",
  load: "aumentar subir progredir progressao progressiva evoluir carga peso kg",
  warmup: "aquecer aquecimento alongar alongamento antes",
  missed: "faltar faltei falta perdi perdido parado pausa ferias voltar retomar viagem compensar parar",
  energy: "caloria kcal macro macronutriente carboidrato carbo gordura nutriente energia emagrecer",
  protein: "proteina",
  label: "rotulo embalagem lupa ingrediente porcao ultraprocessado sodio acucar tabela",
  estimate: "registro registrar exato errado erro estimativa diario contar contagem preciso",
  sleep: "sono dormir descanso cafeina cafe noite cansado cansaco",
  weight: "balanca peso pesar oscila varia muda mudou subiu agua retencao",
  app: "calcula sabe funciona origem confiavel internet inteligencia ia",
};
function searchLessons(lessons: Lesson[], tokens: string[]): Lesson[] {
  const found = lessons
    .map((lesson) => {
      const title = split(lesson.title).filter((x) => !empty.has(x) && x !== "dia").map(stem),
        words = split(subjects[lesson.id] ?? "").map(stem);
      const hits = tokens.filter((x) => words.includes(stem(x)) || title.includes(stem(x)));
      return { lesson, score: hits.length + hits.filter((x) => title.includes(stem(x))).length / 2 };
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score);
  return found.filter((x) => x.score >= found[0].score - 0.5).slice(0, 2).map((x) => x.lesson);
}

const values = /\b(caloria\w*|kcal|macros?|proteinas?|carbo\w*|gorduras?)\b/;
const foodStop = set("caloria calorias kcal macro macros proteina proteinas carbo carbos carboidrato carboidratos gordura gorduras valor valores g gramas grama 100 cada");

export const MAX = 200;
export function ask(question: string, src: Sources, now = new Date()): Reply {
  // "2.000" is one number.
  const words = split(question.slice(0, MAX).replace(/(\d)\.(\d{3})\b/g, "$1$2")),
    q = words.join(" ");
  // These come before anything else, whatever more the question has.
  if (crisis.test(q)) return { kind: "crisis", lines: crisisLines };
  if (eating.test(q)) return { kind: "eating", lines: eatingLines };
  if (healthy.test(q) || ailing.test(q)) return { kind: "health", lines: healthLines };
  const path = paths.find((x) => x.test.test(q) && !/^quant/.test(q));
  if (path) return { kind: "path", title: path.title, lines: path.lines, open: path.open };
  const tokens = [...new Set(words.filter((x) => !empty.has(x)))];
  const mine = own(q, tokens, src, now);
  if (mine) return mine;
  const named = tokens.filter((x) => !foodStop.has(x));
  if (values.test(q) && named.length) {
    const foods = searchFoods(named.join(" "), 3);
    if (foods.exact && foods.rows.length) return { kind: "found", lessons: [], moves: [], foods: foods.rows };
  }
  if (!tokens.length) return { kind: "none" };
  const moves = searchMoves(tokens),
    lessons = searchLessons(src.lessons, tokens);
  if (moves.length || lessons.length) return { kind: "found", lessons, moves, foods: [] };
  const foods = searchFoods(tokens.join(" "), 3);
  return foods.exact && foods.rows.length ? { kind: "found", lessons: [], moves: [], foods: foods.rows } : { kind: "none" };
}

export const examples = [
  "Como faço agachamento?",
  "Quanto falta de proteína hoje?",
  "Última carga no supino",
  "Quantas séries devo fazer?",
  "Quantas calorias tem o arroz?",
  "Como exporto meus dados?",
];
export const foodLine = (x: Food) =>
  (["calories", "proteinGrams", "carbohydratesGrams", "fatGrams"] as const)
    .map((k) => macros[k].label + ": " + (x[k] === null ? "não informado" : number(x[k]) + " " + macros[k].unit))
    .join(" · ");
