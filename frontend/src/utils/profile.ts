import type { Training } from "./local";
import { days, type Plan } from "./plans.ts";

export const goals = {
  hypertrophy: "Ganhar massa muscular",
  strength: "Ganhar força",
  endurance: "Ganhar resistência",
  conditioning: "Condicionamento geral",
  habit: "Manter a rotina",
};
export const places = { gym: "Academia", home: "Casa", outdoor: "Ao ar livre" };
export const levels = ["Iniciante", "Intermediário", "Avançado"];
export const durations = [30, 45, 60, 75, 90, 120];
// Available offline. A backend test keeps this list equal to the catalog.
export const equipmentNames = [
  "Barra reta",
  "Barra W",
  "Halteres",
  "Polia",
  "Máquina",
  "Smith",
  "Banco reto",
  "Banco inclinado",
  "Banco declinado",
  "Kettlebell",
  "Elástico",
  "Peso corporal",
  "Barra fixa",
  "Paralelas",
  "Anilhas",
  "Suspensão",
  "Bola suíça",
  "Bola medicinal",
  "Roda abdominal",
  "Banco romano",
  "Caixote",
  "Trenó",
  "Corda de pular",
  "Parede",
  "Banco Scott",
  "Rack",
  "Correntes",
  "Plataforma",
  "Barra hexagonal",
  "Cadeira",
  "Discos deslizantes",
  "Fixador de tornozelos",
  "GHD",
  "Prancha de supino",
  "Argolas",
  "Base landmine",
  "Triângulo",
];
export type Profile = {
  goal: keyof typeof goals | null;
  experience: string | null;
  days: number[];
  minutes: number | null;
  places: (keyof typeof places)[];
  // null means "not informed". An empty list means bodyweight only.
  equipment: string[] | null;
};
export type Remote = Profile & { version: number };
export const emptyProfile = (): Profile => ({
  goal: null,
  experience: null,
  days: [],
  minutes: null,
  places: [],
  equipment: null,
});
// Selection order must not look like a change.
export const clean = (x: Profile): Profile => ({
  goal: x.goal,
  experience: x.experience,
  days: [...x.days].sort((a, b) => a - b),
  minutes: x.minutes,
  places: [...x.places].sort(),
  equipment: x.equipment && [...x.equipment].sort(),
});
export const same = (a: Profile, b: Profile) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));

// Joins changes made on both sides since "base". "clash" means both changed the same answer differently.
export function merge(mine: Profile, base: Profile, theirs: Profile) {
  const [m, b, t] = [clean(mine), clean(base), clean(theirs)];
  const equal = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  let clash = false;
  const pick = <K extends keyof Profile>(k: K): Profile[K] => {
    if (equal(m[k], b[k])) return t[k];
    if (!equal(t[k], b[k]) && !equal(m[k], t[k])) clash = true;
    return m[k];
  };
  const value: Profile = {
    goal: pick("goal"),
    experience: pick("experience"),
    days: pick("days"),
    minutes: pick("minutes"),
    places: pick("places"),
    equipment: pick("equipment"),
  };
  return { value, clash };
}

export type Suggestion = {
  name: string;
  text: string;
  patch: Partial<Plan>;
  // "free" can be applied. "used" already matches. "filled" holds the person's own answer.
  state: "free" | "used" | "filled";
};
// Offered only while creating a plan. Nothing here replaces what the person already filled in.
export function suggestions(plan: Plan, profile: Profile): Suggestion[] {
  if (plan.id) return [];
  const list: Suggestion[] = [],
    wanted = clean(profile).days;
  const text = (name: string, value: string, field: "goal" | "description", content: string) =>
    list.push({
      name,
      text: value,
      patch: { [field]: content },
      state: plan[field] === content ? "used" : plan[field].trim() ? "filled" : "free",
    });
  if (wanted.length)
    list.push({
      name: "Dias",
      text: wanted.map((d) => days[d - 1]).join(", "),
      patch: { available: wanted },
      state:
        [...plan.available].sort().join() === wanted.join()
          ? "used"
          : plan.available.length || plan.workouts.some((w) => w.weekdays.length)
            ? "filled"
            : "free",
    });
  if (profile.goal) text("Objetivo", goals[profile.goal], "goal", goals[profile.goal]);
  if (profile.places.length) {
    const where = (Object.keys(places) as (keyof typeof places)[])
      .filter((k) => profile.places.includes(k))
      .map((k) => places[k])
      .join(", ");
    text("Local", where, "description", "Local de treino: " + where);
  }
  return list;
}

// One attempt at a time. A forced request made meanwhile runs right after it, without the retry delay.
export function oneAtATime(run: (pull: boolean) => Promise<void>, wait = 120000, now = Date.now) {
  let running: Promise<void> | undefined,
    next = false,
    again = 0;
  return function sync(force = false, pull = false): Promise<void> | undefined {
    if (running) {
      next ||= force;
      return running;
    }
    if (!force && now() < again) return;
    running = run(pull)
      .then(
        () => void (again = 0),
        () => void (again = now() + wait),
      )
      .then(() => {
        running = undefined;
        if (!next) return;
        next = false;
        return sync(true);
      });
    return running;
  };
}

type Job = { key: string; value: Profile; sent?: boolean };
// "base" is the last answer confirmed by the account. Books saved by older apps may not have it.
type Book = { value: Profile; version: number; queue: Job[]; base?: Profile; conflict?: Remote };
type Send = (body: Remote & { owner: string }, key: string) => Promise<{ version: number }>;

export function profileStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const read = (): Book => {
    const book = store.read<Book>("profile7") ?? { value: emptyProfile(), version: 0, queue: [] };
    return book.base || book.queue.length ? book : { ...book, base: book.value };
  };
  const write = (book: Book) => store.write("profile7", book);
  function save(input: Profile) {
    const book = read(),
      value = clean(input);
    if (same(value, book.value)) return;
    // A request already sent may have been applied. Keep it and replace only what was never sent.
    const queue = [...book.queue.filter((job) => job.sent), { key: uuid(), value }];
    write({ ...book, value, queue });
  }
  const accept = ({ version, ...value }: Remote): Book => ({
    value: clean(value),
    base: clean(value),
    version,
    queue: [],
  });
  async function drain(send: Send, load: () => Promise<Remote>) {
    for (let n = 0; n < 5; n++) {
      const book = read(),
        job = book.queue[0];
      if (!job || book.conflict) return;
      if (!job.sent) write({ ...book, queue: [{ ...job, sent: true }, ...book.queue.slice(1)] });
      let ack: { version: number };
      try {
        ack = await send({ ...job.value, owner, version: book.version }, job.key);
      } catch (error) {
        if ((error as { status?: number }).status !== 409) throw error;
        const remote = await load();
        const latest = read();
        if (latest.queue[0]?.key !== job.key) return;
        // Equal answers need no decision from the person.
        if (same(remote, latest.value)) {
          write(accept(remote));
          return;
        }
        const joined = latest.base && merge(latest.value, latest.base, remote);
        if (!joined || joined.clash) {
          write({ ...latest, conflict: remote });
          return;
        }
        // The refused request was not applied. Send the joined answers under a new key.
        const next = accept(remote);
        write(
          same(joined.value, next.value)
            ? next
            : { ...next, value: joined.value, queue: [{ key: uuid(), value: joined.value }] },
        );
        continue;
      }
      if (ack.version !== book.version + 1) throw Error("Confirmação inválida.");
      const latest = read();
      if (latest.queue[0]?.key !== job.key) return;
      write({ ...latest, base: job.value, version: ack.version, queue: latest.queue.slice(1) });
    }
  }
  async function pull(load: () => Promise<Remote>) {
    const before = read();
    if (before.queue.length) return;
    const remote = await load();
    if (JSON.stringify(read()) === JSON.stringify(before)) write(accept(remote));
  }
  function resolve(keep: "device" | "account") {
    const { value, conflict } = read();
    if (!conflict) return;
    write(
      keep === "account"
        ? accept(conflict)
        : { ...accept(conflict), value, queue: [{ key: uuid(), value }] },
    );
  }
  return { read, save, drain, pull, resolve };
}
