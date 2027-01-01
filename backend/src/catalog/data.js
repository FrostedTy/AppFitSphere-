import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { z } from "zod";

export const source = Object.freeze({
  name: "Free Exercise DB",
  revision: "1970b4a8326c2e2f65d289aca7f9b7420fddf48e",
  license: "Unlicense",
  url: "https://github.com/yuhonas/free-exercise-db/tree/1970b4a8326c2e2f65d289aca7f9b7420fddf48e",
  date: "2026-12-15",
  version: 1,
});
// Written for this project. The prefix in "sourceKey" keeps them apart from the licensed release.
export const ownSource = Object.freeze({ name: "Fit Sphere", license: "Conteúdo próprio" });
export const sourceOf = (key) => (!key ? null : key.startsWith("fitsphere:") ? ownSource : source);
export const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export const terms = (name, english, ...aliases) => [
  ...new Set([name, english, ...aliases].filter(Boolean).map(normalize)),
];

const muscles = {
  peito: "Peitoral",
  sup: "Peitoral superior",
  inf: "Peitoral inferior",
  costas: "Costas",
  lat: "Latíssimo do dorso",
  trap: "Trapézio",
  rom: "Romboides",
  da: "Deltoide anterior",
  dl: "Deltoide lateral",
  dp: "Deltoide posterior",
  bi: "Bíceps",
  bra: "Braquial",
  brad: "Braquiorradial",
  tri: "Tríceps",
  ante: "Antebraços",
  quad: "Quadríceps",
  post: "Posteriores de coxa",
  glut: "Glúteo máximo",
  med: "Glúteo médio",
  adut: "Adutores",
  abdut: "Abdutores",
  gastro: "Gastrocnêmio",
  soleo: "Sóleo",
  abs: "Abdômen",
  ob: "Oblíquos",
  lomb: "Lombar",
  trans: "Transverso do abdômen",
  rot: "Manguito rotador",
  supra: "Supraespinal",
  ili: "Iliopsoas",
};
export const regions = {
  Peitoral: ["Peitoral", "Peitoral superior", "Peitoral inferior"],
  Costas: ["Costas", "Latíssimo do dorso", "Romboides", "Trapézio"],
  Ombros: ["Deltoide anterior", "Deltoide lateral", "Deltoide posterior", "Manguito rotador", "Supraespinal"],
  Braços: ["Bíceps", "Braquial", "Braquiorradial", "Tríceps", "Antebraços"],
  Glúteos: ["Glúteo máximo", "Glúteo médio"],
  Panturrilhas: ["Gastrocnêmio", "Sóleo"],
  Core: ["Abdômen", "Oblíquos", "Transverso do abdômen", "Lombar"],
};
const equipment = {
  br: "Barra reta",
  bw: "Barra W",
  ha: "Halteres",
  po: "Polia",
  ma: "Máquina",
  sm: "Smith",
  bn: "Banco reto",
  bi: "Banco inclinado",
  bd: "Banco declinado",
  kb: "Kettlebell",
  el: "Elástico",
  pc: "Peso corporal",
  bf: "Barra fixa",
  pa: "Paralelas",
  an: "Anilhas",
  su: "Suspensão",
  bo: "Bola suíça",
  mb: "Bola medicinal",
  ro: "Roda abdominal",
  rm: "Banco romano",
  cx: "Caixote",
  sl: "Trenó",
  cr: "Corda de pular",
  wa: "Parede",
  sc: "Banco Scott",
  rk: "Rack",
  co: "Correntes",
  pl: "Plataforma",
  tr: "Barra hexagonal",
  ca: "Cadeira",
  ds: "Discos deslizantes",
  fx: "Fixador de tornozelos",
  gh: "GHD",
  ta: "Prancha de supino",
  ar: "Argolas",
  la: "Base landmine",
  vg: "Triângulo",
};
const levels = { beginner: "Iniciante", intermediate: "Intermediário", expert: "Avançado" };
const sides = { B: "Bilateral", U: "Unilateral", A: "Alternado" };
const kinds = { C: "Composto", I: "Isolador", S: "Estabilizador", M: "Mobilidade" };
const load = (file) => JSON.parse(readFileSync(new URL("./" + file + ".json", import.meta.url), "utf8"));
const groups = ["upper", "arms", "legs", "core"].flatMap(load);
const own = load("home");
const unique = (xs) => new Set(xs).size === xs.length;
const labels = (dictionary) =>
  z
    .array(z.enum(Object.keys(dictionary)))
    .min(1)
    .refine(unique);
const text = z.string().trim().min(1);
const family = z
  .object({
    muscles: labels(muscles),
    kind: z.enum(Object.keys(kinds)),
    pattern: text,
    steps: text,
    cue: text,
    items: z
      .array(
        z
          .object({
            id: text,
            name: text,
            pt: text.max(120),
            aliases: z.array(text),
            equipment: labels(equipment),
            side: z.enum(Object.keys(sides)),
            level: z.enum(Object.keys(levels)),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
const primaryRules = {
  "Empurrar horizontal": ["peito", "tri"],
  "Puxar vertical": ["lat"],
  Agachamento: ["quad"],
  "Flexão de cotovelo": ["bi", "bra", "brad"],
  "Extensão de cotovelo": ["tri"],
  "Flexão plantar": ["gastro", "soleo"],
  "Extensão de joelho": ["quad"],
  "Flexão de joelho": ["post"],
  "Abdução de quadril": ["med", "abdut"],
  "Adução de quadril": ["adut"],
  "Abdução de ombro": ["dl"],
  "Dobradiça de quadril": ["post", "glut"],
  "Rotação de tronco": ["ob"],
};
function stableId(key) {
  const hex = createHash("sha256")
    .update("fitsphere:exercise:" + key)
    .digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    "8" + hex.slice(13, 16),
    "a" + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join("-");
}

function expand(g, item) {
  const [main, ...others] = g.muscles;
  const { id, name, pt, aliases, level, side } = item;
  const has = (k) => item.equipment.includes(k);
  const body = has("pc"),
    assisted = body && has("el"),
    weighted = body && has("an");
  const warmup = ["Jumping_Jacks", "Rope_Jumping", "Inchworm"].includes(id);
  const explosive = !warmup && (/Push Press|Swing|Slam|Chest Pass|Plyo/i.test(name) || g.pattern === "Salto");
  const mobility = g.kind === "M";
  const category = mobility
    ? "Mobilidade"
    : warmup
      ? "Aquecimento"
      : explosive || ["Burpees", "Farmers_Walk", "Sled_Push", "Pallof_Press", "Mountain_Climbers"].includes(id)
        ? "Funcional"
        : body
          ? "Calistenia"
          : "Musculação";
  const movement = mobility
    ? "Mobilidade"
    : g.kind === "S"
      ? "Isométrico"
      : explosive
        ? "Explosivo"
        : "Dinâmico";
  const tracking = ["Farmers_Walk", "Sled_Push"].includes(id)
    ? "Distância"
    : g.kind === "S" || ["Kneeling_Hip_Flexor", "Calf_Stretch_Hands_Against_Wall"].includes(id)
      ? "Tempo"
      : assisted
        ? "Assistência e repetições"
        : weighted
          ? "Carga adicional e repetições"
          : body
            ? "Peso corporal e repetições"
            : "Carga e repetições";
  const resistance = assisted
    ? "Assistida"
    : weighted
      ? "Corporal com carga"
      : body
        ? "Peso corporal"
        : has("po")
          ? "Cabo"
          : has("ma") || has("sm")
            ? "Guiada"
            : has("co") || (has("el") && has("br"))
              ? "Variável"
              : has("el")
                ? "Elástica"
                : "Livre";
  const biomechanics = {};
  if (id === "Wide-Grip_Lat_Pulldown" || id === "Pullups") biomechanics.secondaryPattern = "Adução de ombro";
  if (has("su") || has("ar")) biomechanics.stability = "Apoio móvel";
  if (has("sm")) biomechanics.path = "Barra guiada";
  if (has("br") && /Supino|Agachamento|Desenvolvimento/.test(pt) && !has("pc"))
    biomechanics.path = "Barra livre";
  return {
    id: stableId(id),
    official: true,
    sourceKey: id,
    catalogVersion: source.version,
    name: pt,
    english: name,
    aliases,
    searchTerms: terms(pt, name, ...aliases),
    muscleGroup: muscles[main],
    secondary: others.map((k) => muscles[k]),
    equipment: item.equipment.map((k) => equipment[k]),
    optionalEquipment: has("br") && !body ? ["Anilhas"] : [],
    difficulty: levels[level],
    laterality: sides[side],
    kind: kinds[g.kind],
    pattern: g.pattern,
    instructions: g.steps,
    cue: g.cue,
    category,
    movement,
    tracking,
    resistance,
    biomechanics,
  };
}
export function compile(input = [...groups, ...own], manifest = source) {
  if (JSON.stringify(manifest) !== JSON.stringify(source)) throw Error("Fonte ou licença não aprovada");
  const rows = z
    .array(family)
    .min(1)
    .parse(input)
    .flatMap((g) => {
      if (primaryRules[g.pattern] && !primaryRules[g.pattern].includes(g.muscles[0]))
        throw Error("Padrão incompatível com músculo primário: " + g.pattern);
      return g.items.map((item) => expand(g, item));
    });
  for (const key of ["id", "sourceKey", "name", "english"]) {
    const keys = rows.map((r) => normalize(r[key]));
    if (keys.includes("") || !unique(keys)) throw Error("Identificador ou nome duplicado: " + key);
  }
  return rows;
}
// Offline check of the selected (id, English name, difficulty) tuples against the pinned release.
const inventory = groups.flatMap((g) => g.items.map((i) => [i.id, i.name, i.level])).sort();
if (
  createHash("sha256").update(JSON.stringify(inventory)).digest("hex") !==
  "6d8dd69c5dca33c0b7f4be6f510c854bc8cc35649a6816581daec1770f4075f0"
)
  throw Error("Inventário diferente da revisão aprovada");
if (own.some((g) => g.items.some((i) => !i.id.startsWith("fitsphere:")))) throw Error("Origem própria sem prefixo");
export const catalog = compile();
const values = (key) => [...new Set(catalog.map((x) => x[key]))].sort((a, b) => a.localeCompare(b, "pt-BR"));
export const options = {
  muscleGroup: [...new Set([...Object.keys(regions), ...Object.values(muscles)])],
  secondary: Object.values(muscles),
  equipment: Object.values(equipment),
  category: values("category"),
  difficulty: Object.values(levels),
  pattern: [
    ...new Set(catalog.flatMap((e) => [e.pattern, e.biomechanics.secondaryPattern].filter(Boolean))),
  ].sort((a, b) => a.localeCompare(b, "pt-BR")),
  movement: values("movement"),
  kind: Object.values(kinds),
  scope: ["Oficiais", "Personalizados"],
};
