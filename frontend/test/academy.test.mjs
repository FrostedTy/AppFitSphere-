import { test } from "node:test";
import assert from "node:assert/strict";
import { lessons, topics } from "../src/data/lessons.ts";
import { byTopic, isReviewed, minutesOf, shown, toggleRead, wasRead, wasUpdated } from "../src/utils/academy.ts";
import { MIN_DAYS } from "../src/utils/food-week.ts";
import { ownsBack, parentOf, tabOf } from "../src/utils/navigation.ts";
import { training } from "../src/utils/local.ts";

const lesson = (id) => lessons.find((x) => x.id === id);
const textOf = (x) => [x.title, x.idea, ...x.apply, x.mistake, x.help].join("\n");

test("sem revisão da versão atual, a aula não aparece no app publicado", () => {
  const draft = lessons[0];
  const reviewed = { ...draft, review: { version: draft.version, at: "01/02/2027" } };
  const changed = { ...reviewed, version: draft.version + 1 };
  assert.deepEqual(shown([draft, reviewed, changed], false), [reviewed]);
  assert.equal(shown([draft, reviewed, changed], true).length, 3);
  assert.equal(isReviewed(changed), false);
  // No professional has reviewed anything yet. Change this on purpose, with the opinion in hand.
  assert.deepEqual(shown(lessons, false), []);
});

test("as 12 aulas estão completas, curtas e com fontes", () => {
  assert.equal(lessons.length, 12);
  assert.equal(new Set(lessons.map((x) => x.id)).size, 12);
  assert.deepEqual(byTopic(lessons).map((x) => [x.topic, x.rows.length]), [["training", 5], ["food", 4], ["rest", 2], ["app", 1]]);
  for (const x of lessons) {
    assert.ok(topics[x.topic] && x.idea && x.mistake && x.help && x.apply.length >= 4, x.id);
    assert.ok(minutesOf(x) <= 3, x.id + " passa de 3 minutos");
    // Only the lesson about the app itself has no outside source.
    assert.equal(x.sources.length > 0, x.topic !== "app", x.id);
    assert.equal(new Set(x.sources.map((y) => y.url)).size, x.sources.length, x.id);
    for (const y of x.sources) {
      assert.match(y.url, /^https:\/\//);
      assert.match(y.read, /^(Resumo|Trecho) lido em \d\d\/\d\d\/\d{4}$/);
      assert.ok(y.name && y.by && y.says, x.id);
    }
  }
});

test("a aula do app usa o mesmo mínimo de dias da semana alimentar", () => {
  assert.ok(textOf(lesson("app")).includes("pelo menos " + MIN_DAYS + " dias completos"));
});

test("as aulas não tratam, não prescrevem e não vendem", () => {
  for (const x of lessons)
    assert.doesNotMatch(textOf(x), /reabilita|suplement|jejum|\bcura\b|emagrec|garant|dose|whey|creatina/i, x.id);
});

test("já li fica por conta, só no aparelho, e perde a validade se a aula muda", () => {
  const rows = new Map();
  const disk = {
    read: (k) => rows.get(k) ?? null,
    write: (k, v) => rows.set(k, v),
    remove: (k) => rows.delete(k),
    keys: (p) => [...rows.keys()].filter((k) => k.startsWith(p)),
    clear: (p) => [...rows.keys()].filter((k) => k.startsWith(p)).forEach((k) => rows.delete(k)),
  };
  const a = training(disk, "a", () => "id"),
    b = training(disk, "b", () => "id"),
    x = lessons[0];
  a.write("lessons", toggleRead({}, x));
  assert.equal(wasRead(a.read("lessons"), x), true);
  assert.equal(b.read("lessons") ?? null, null);
  const newer = { ...x, version: x.version + 1 };
  assert.deepEqual([wasRead(a.read("lessons"), newer), wasUpdated(a.read("lessons"), newer)], [false, true]);
  assert.deepEqual(toggleRead(a.read("lessons"), newer), { [x.id]: newer.version });
  assert.deepEqual(toggleRead(a.read("lessons"), x), {});
});

test("Aprender abre pelo Início e cuida do próprio Voltar", () => {
  assert.equal(tabOf("learn"), "dashboard");
  assert.equal(parentOf("learn", false), "dashboard");
  assert.equal(ownsBack("learn"), true);
});
