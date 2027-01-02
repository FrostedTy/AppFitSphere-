type Queue = { read: () => { queue: unknown[] } };
type Local = {
  list: () => { pending: unknown[]; run: { ended: number | null } }[];
  body: Queue;
  meals: Queue;
  pantry: Queue;
  recipes: Queue;
  menu: Queue;
  sleep: Queue;
  checkIn: Queue;
  profile: Queue;
};
// One place for every screen that warns before leaving, erasing or exporting. A new queue goes here.
export const unsent = (db: Local) =>
  db.list().some((x) => x.pending.length > 0) ||
  [db.body, db.meals, db.pantry, db.recipes, db.menu, db.sleep, db.checkIn, db.profile].some((x) => x.read().queue.length > 0);
// Leaving also interrupts a workout still open, even when all of it was already sent.
export const unfinished = (db: Local) => unsent(db) || db.list().some((x) => !x.run.ended);
