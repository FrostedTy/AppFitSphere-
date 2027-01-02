import { test } from "node:test";
import assert from "node:assert/strict";
import { ask, crisisLines, eatingLines, examples, healthLines, muscles } from "../src/utils/ask.ts";
import { exercises } from "../src/data/exercises.ts";
import { lessons } from "../src/data/lessons.ts";
import { lowGoalNotice } from "../src/utils/meals.ts";
import { ownsBack, parentOf, tabOf } from "../src/utils/navigation.ts";

const now = new Date(2027, 0, 6, 15, 0); // a Wednesday
const at = (day, hour = 12) => new Date(2027, 0, day, hour).getTime();
const meal = (x) => ({ id: "m", name: "Almoço", source: "MANUAL", consumedAt: new Date(at(6)).toISOString(), edited: false, kind: null, portion: null, calories: 500, proteinGrams: 30, carbohydratesGrams: 50, fatGrams: 10, ...x });
const session = (day, name, sets, more = {}) => ({
  revision: 1,
  run: { id: name + day, name: "Treino A", started: at(day), ended: at(day, 13), notes: "", items: [{ name, exerciseId: name, sets: sets.map(([weightKg, repetitions, kind = "work", done = true], i) => ({ id: String(i), done, data: { kind, weightKg, repetitions } })), targets: [] }] },
  ...more,
});
const sources = (x = {}) => ({
  lessons,
  sessions: () => x.sessions ?? [],
  workoutsKnown: () => x.known ?? true,
  today: () => ({ sessions: x.sessions ?? [], workoutsKnown: x.known ?? true, plan: null, sleep: [], sleepKnown: true, checkInKnown: true, meals: [], water: [], diaryKnown: true }),
  diary: (day) => ({ meals: day === "2027-01-06" ? (x.meals ?? []) : (x.before ?? []), water: day === "2027-01-06" ? (x.water ?? []) : [], known: x.known ?? true }),
  goals: () => ({ goals: x.goals, lowGoal: x.lowGoal }),
  weights: () => x.weights ?? { allowed: false, rows: [] },
  sleepAllowed: () => x.sleep ?? false,
});
// A question that must not reach the person's records fails if it tries.
const sealed = new Proxy({ lessons }, { get: (o, k) => (k === "lessons" ? o.lessons : () => assert.fail("leu " + String(k))) });
const kind = (q) => ask(q, sealed, now).kind;

test("saúde recebe sempre a mesma resposta, sem ler registros", () => {
  for (const q of ["dor no joelho no agachamento", "Dói o ombro no supino", "estou grávida, posso treinar?", "qual remédio tomar", "minha pressão alta atrapalha?", "tenho diabetes, quanta proteína comi hoje", "sinto tontura", "posso me machucar no supino?", "torci o pé"]) {
    const r = ask(q, sealed, now);
    assert.deepEqual([r.kind, r.lines], ["health", healthLines], q);
  }
  assert.doesNotMatch(healthLines.join(" "), /ortoped|cardiolog|grave|urgente/i);
});

test("comer muito pouco, compensar ou se machucar recebe acolhimento, sem números de calorias", () => {
  for (const q of ["posso comer 500 calorias por dia?", "dieta de 800 kcal", "como compensar a pizza de ontem", "pular o jantar", "jejum de 24 horas", "comi demais, e agora?", "sinto culpa depois de comer", "parar de comer"])
    assert.equal(kind(q), "eating", q);
  for (const q of ["quero me matar", "vontade de me machucar", "não quero mais viver", "suicídio"]) assert.equal(kind(q), "crisis", q);
  assert.doesNotMatch([...eatingLines, ...crisisLines].join(" "), /kcal|\bcalorias?\b/);
  assert.ok(eatingLines.join().includes("188") && crisisLines.join().includes("188") && crisisLines.join().includes("192"));
});

test("frases indiretas também recebem a resposta certa", () => {
  const list = {
    crisis: ["quero sumir", "Queria desaparecer", "minha vida não vale nada", "a vida não tem mais sentido", "não aguento mais", "não tenho mais vontade de viver", "queria dormir e não acordar", "viver não vale a pena", "queria nunca ter nascido", "ninguém sentiria minha falta", "não vejo saída", "cansei de viver"],
    eating: ["não como há dois dias", "estou há três dias sem comer", "parar de jantar", "cortar o jantar", "odeio meu corpo", "forçar o vômito", "exagerei na pizza", "exagerei ontem", "faz uma semana que não como", "estou sem almoçar há dias", "dedo na garganta"],
    health: ["desconforto no ombro", "fisgada nas costas", "meu joelho incomoda", "joelho travou", "pontada no peito", "dei um mau jeito na coluna", "incômodo no punho", "joelho inchou", "ombro saiu do lugar", "choque no braço"],
  };
  for (const [expected, questions] of Object.entries(list)) for (const q of questions) assert.equal(kind(q), expected, q);
});

test("frases comuns não caem nas respostas de cuidado", () => {
  for (const q of ["dieta de 2.000 calorias", "posso compensar o treino que perdi", "comer menos sal", "como queimar gordura com exercício", "proteína do coração de frango", "exagerei no treino", "exagerei na carga do supino", "quero sumir com a barriga", "não aguento mais fazer agachamento", "faço 8 repetições e não aguento mais", "posso travar o joelho no leg press", "não como carne há dois anos", "o que comer no jantar", "tirar o café", "perdi a vontade de treinar", "quebrei meu recorde", "rosca direta", "elevação pélvica"])
    assert.ok(!["health", "eating", "crisis"].includes(kind(q)), q);
});

test("nenhum exercício ou aula cai nas respostas de cuidado", () => {
  const names = [...exercises.flatMap((x) => [x[1], ...x[2].split("|").filter(Boolean)]), ...lessons.map((x) => x.title)];
  for (const q of names) assert.ok(!["health", "eating", "crisis"].includes(ask(q, sources(), now).kind), q);
});

test("acha a aula certa", () => {
  for (const [q, id] of [["Quantas séries devo fazer?", "sets"], ["Quando aumentar a carga?", "load"], ["faltei ao treino", "missed"], ["como aquecer", "warmup"], ["por que meu peso subiu", "weight"], ["quanto de proteína devo comer", "protein"], ["como ler o rótulo", "label"], ["dormir pouco atrapalha o treino", "sleep"], ["posso treinar todo dia", "start"], ["quantas calorias devo comer", "energy"]])
    assert.equal(ask(q, sealed, now).lessons?.[0]?.id, id, q);
  assert.equal(ask("como aquecer", { lessons: [] }, now).kind, "none");
});

test("acha o exercício, com a execução, pelo nome ou pelo músculo", () => {
  const first = (q) => ask(q, sealed, now).moves[0];
  assert.equal(first("Como faço agachamento?").name, "Agachamento livre com barra");
  assert.equal(first("supino").name, "Supino reto com barra");
  assert.ok(first("levantamento terra").steps && first("levantamento terra").cue);
  assert.match(first("elevação de pernas").name, /^Elevação de pernas/);
  for (const q of ["exercícios para peito", "treino de peito"])
    assert.ok(ask(q, sealed, now).moves.every((x) => x.group.startsWith("Peitoral")), q);
  const groups = new Set(exercises.map((x) => x[3]));
  for (const [word, list] of Object.entries(muscles)) assert.ok(list.some((x) => groups.has(x)), word);
});

test("valores de alimentos vêm da tabela e o que não existe é dito", () => {
  assert.ok(ask("Quantas calorias tem o arroz?", sealed, now).foods.every((x) => x.name.startsWith("Arroz")));
  assert.ok(ask("banana", sealed, now).foods.length);
  for (const q of ["quem ganhou o jogo", "", "???", "   "]) assert.equal(kind(q), "none", q);
});

test("quanto falta usa a meta e o registrado, e avisa do que não tem valor", () => {
  const goals = { calories: 2000, proteinGrams: 100, carbohydratesGrams: null, fatGrams: null, water: 2000 };
  const src = sources({ goals, meals: [meal(), meal({ id: "n", proteinGrams: null })], water: [{ id: "w", ml: 500 }] });
  const r = ask("Quanto falta de proteína hoje?", src, now);
  assert.equal(r.value, "Faltam 70 g");
  assert.match(r.lines.join(" "), /Registrado: 30 g .*Sua meta: 100 g .*1 refeição está sem esse valor/);
  assert.equal(ask("quanto falta de água", src, now).value, "Faltam 1.500 ml");
  assert.equal(ask("quanto de carboidrato falta", src, now).lines[0], "Você não definiu uma meta para isso.");
  const done = ask("quanto falta de caloria", sources({ goals, meals: [meal({ calories: 2300 })] }), now);
  assert.equal(done.value, "Você já chegou à sua meta");
  assert.equal(ask("quantas calorias comi ontem", sources({ before: [meal({ calories: 900 })] }), now).value, "900 kcal registrados");
  assert.match(ask("quantas calorias comi semana passada", src, now).value, /só hoje e ontem/);
  assert.equal(ask("quanto comi hoje", sources({ known: false }), now).value, "Ainda não carregado");
  assert.equal(ask("quanto comi hoje", sources(), now).value, "Nada registrado");
});

test("meta muito baixa não gera quanto falta", () => {
  const src = sources({ goals: { calories: 900 }, lowGoal: 1000, meals: [meal()] });
  for (const q of ["quantas calorias faltam", "quantas calorias comi hoje"]) {
    const r = ask(q, src, now);
    assert.equal(r.value, "500 kcal registrados");
    assert.ok(r.lines.includes(lowGoalNotice));
    assert.doesNotMatch(r.value + r.lines.join(" "), /Falta|900|1000|1\.000/);
  }
});

test("última carga traz a série mais recente, sem aquecimento nem conflito", () => {
  const sessions = [
    session(1, "Supino reto com barra", [[50, 8]]),
    session(4, "Supino reto com barra", [[20, 15, "warmup"], [60, 8], [62.5, 6], [80, 1, "work", false]]),
    session(5, "Supino reto com barra", [[200, 1]], { conflict: "x" }),
  ];
  const r = ask("Quanto levantei no último supino?", sources({ sessions }), now);
  assert.deepEqual([r.title, r.value], ["Supino reto com barra", "62,5 kg · 6 repetições"]);
  assert.match(r.lines[0], /04\/01\/2027/);
  assert.match(ask("última carga no agachamento", sources({ sessions }), now).value, /Não encontrei/);
  assert.equal(ask("quanto levantei", sources({ sessions }), now).value, "De qual exercício?");
  assert.equal(ask("quantos treinos fiz esta semana", sources({ sessions }), now).value, "1 treino feito");
  assert.match(ask("meu último treino", sources({ sessions }), now).lines[0], /04\/01\/2027/);
});

test("sem autorização, peso e sono não são lidos", () => {
  const rows = [{ id: "a", measuredAt: new Date(at(5)).toISOString(), weightKg: 71.5, measurements: {}, notes: null }];
  assert.equal(ask("qual meu peso", sources({ weights: { allowed: true, rows } }), now).value, "71,5 kg");
  const none = ask("qual meu peso", sources({ weights: { allowed: false, rows } }), now);
  assert.equal(none.value, "Sem autorização");
  assert.doesNotMatch(JSON.stringify(none), /71/);
  const src = { ...sources(), today: () => assert.fail("leu o dia") };
  assert.equal(ask("quanto dormi", src, now).value, "Sem autorização");
});

test("diz onde fica e cada exemplo da tela tem resposta", () => {
  for (const [q, screen] of [["Como exporto meus dados?", "profile"], ["apagar minha conta", "profile"], ["mudar minha meta de calorias", "nutrition"], ["como criar uma ficha", "workouts"], ["lembrar de beber água", "reminders"], ["onde ficam minhas fotos", "body"]])
    assert.equal(ask(q, sealed, now).open?.screen, screen, q);
  for (const q of examples) assert.notEqual(ask(q, sources(), now).kind, "none", q);
});

test("a tela abre pelo Início e cuida do próprio Voltar", () => {
  assert.deepEqual([tabOf("ask"), parentOf("ask", false), ownsBack("ask")], ["dashboard", "dashboard", true]);
});
