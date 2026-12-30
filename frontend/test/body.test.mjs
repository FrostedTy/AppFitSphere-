import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, webcrypto } from "node:crypto";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { sqlite, training } from "../src/utils/local.ts";
import { measurement, bodyStore, keys, reading, instant, weighNow, weighings } from "../src/utils/body.ts";
import { vault } from "../src/utils/vault.ts";
import { dayWeight, gap, newest, showDate, showTime } from "../src/utils/photos.ts";
const owner = randomUUID(),
  stamp = "2025-05-19 08:20";
function fixture(t) {
  const path = join(tmpdir(), randomUUID() + ".db");
  let db;
  function open(account = owner) {
    if (db?.isOpen) db.close();
    db = new DatabaseSync(path);
    return training(
      sqlite({
        execSync: (q) => db.exec(q),
        getFirstSync: (q, ...args) => db.prepare(q).get(...args),
        getAllSync: (q, ...args) => db.prepare(q).all(...args),
        runSync: (q, ...args) => db.prepare(q).run(...args),
      }),
      account,
      randomUUID,
    );
  }
  t.after(() => {
    db.close();
    unlinkSync(path);
  });
  return { path, open, fail: () => db.exec("PRAGMA query_only=ON") };
}
test("15 optional measurements, units, decimal comma, invalid dates and absent weight", () => {
  assert.equal(keys.length, 15);
  const row = measurement(randomUUID(), stamp, { waist: "78,51" }, "");
  assert.equal(row.weightKg, null);
  assert.equal(reading(row, "waist"), 78.51);
  for (const bad of [
    {},
    { weightKg: "19" },
    { waist: "0" },
    { armR: "1.123" },
    { weightKg: "100 kg" },
    { hips: "401" },
  ])
    assert.throws(() => measurement("x", stamp, bad, ""));
  assert.throws(() => instant("2025-02-29 10:22"));
  assert.throws(() => instant("2080-12-31 23:00"));
});
test("SQLite offline measurement survives restart, stale pull, missing ACK and deletion", async (t) => {
  const { open } = fixture(t);
  let db = bodyStore(open(), owner, randomUUID);
  const op = {
    ...measurement(randomUUID(), stamp, { weightKg: "75.23", armL: "30" }, "nota"),
    action: "add",
  };
  await db.pull(async () => {
    db.record(op);
    return [];
  });
  assert.throws(() => db.record({ ...op, id: randomUUID() }));
  const key = db.read().queue[0].key;
  await assert.rejects(db.drain(async () => ({ id: "other", action: "add" })));
  assert.equal(bodyStore(open(randomUUID()), "b", randomUUID).read().rows.length, 0);
  db = bodyStore(open(), owner, randomUUID);
  assert.equal(db.read().rows[0].weightKg, 75.23);
  await db.drain(async (x, k) => {
    assert.equal(k, key);
    assert.equal(x.owner, owner);
    return x;
  });
  db.record({ id: op.id, action: "remove" });
  await db.drain(async (x) => x);
  assert.deepEqual(db.read().rows, []);
  assert.deepEqual(db.read().queue, []);
});
test("conflict resolution requires unchanged version and retains unsent data across restart", async (t) => {
  const { open, fail } = fixture(t);
  let a = open();
  const r = { id: randomUUID(), items: [], started: 1, notes: "local", ended: null };
  a.record(r);
  await assert.rejects(
    a.drain(r.id, async () => {
      throw { status: 409 };
    }),
  );
  const before = a.get(r.id),
    remote = { ...r, ended: 5, notes: "server" };
  a.record({ ...r, notes: "new" });
  assert.throws(() => a.resolve(remote, 2, before));
  fail();
  assert.throws(() => a.resolve(remote, 2, a.get(r.id)));
  a = open();
  assert.ok(a.get(r.id).conflict);
  a.resolve(remote, 2, a.get(r.id));
  a = open();
  assert.deepEqual(a.get(r.id).run, remote);
  assert.equal(a.archives()[0].run.notes, "new");
  assert.equal(a.archives()[0].pending.length, 2);
  assert.throws(() => a.record(r));
  assert.equal(open(randomUUID()).archives().length, 0);
});
test("photo vault: AES-GCM file, account boundary, tamper rejection, deletion and failed index write", async (t) => {
  const { open, fail } = fixture(t);
  const keys = new Map(),
    path = (k) => join(tmpdir(), k + ".bin");
  const io = {
    async put(k, v) {
      const key = await webcrypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
        "encrypt",
        "decrypt",
      ]);
      keys.set(k, key);
      const iv = webcrypto.getRandomValues(new Uint8Array(12));
      const data = await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, key, v);
      writeFileSync(path(k), Buffer.concat([iv, Buffer.from(data)]));
    },
    async get(k) {
      const data = readFileSync(path(k));
      return new Uint8Array(
        await webcrypto.subtle.decrypt(
          { name: "AES-GCM", iv: data.subarray(0, 12) },
          keys.get(k),
          data.subarray(12),
        ),
      );
    },
    async erase(k) {
      keys.delete(k);
      if (existsSync(path(k))) unlinkSync(path(k));
    },
  };
  const photo = {
    id: randomUUID(),
    position: "Frontal",
    date: stamp,
    image: "synthetic-payload",
    note: "private",
  };
  const k = "body-" + owner + "-" + photo.id;
  let v = vault(open(), owner, io);
  await v.save(photo);
  assert.ok(!readFileSync(path(k)).includes("synthetic-payload"));
  const other = randomUUID();
  await assert.rejects(vault(open(other), other, io).read(photo.id));
  v = vault(open(), owner, io);
  assert.deepEqual(await v.read(photo.id), photo);
  const bytes = readFileSync(path(k));
  bytes[20] ^= 1;
  writeFileSync(path(k), bytes);
  await assert.rejects(v.read(photo.id));
  await v.remove(photo.id);
  assert.equal(keys.size, 0);
  assert.ok(!existsSync(path(k)));
  assert.deepEqual(v.ids(), []);
  fail();
  await assert.rejects(v.save(photo));
  assert.equal(keys.size, 0);
  assert.ok(!existsSync(path(k)));
});

test("SQLite history recovery reads 1500 stored snapshots after restart", (t) => {
  const { open } = fixture(t);
  const store = open();
  const ids = Array.from({ length: 1500 }, () => randomUUID());
  for (const id of ids)
    store.write("closed:" + id, {
      run: {
        id,
        items: [
          {
            sets: Array.from({ length: 16 }, (_, n) => ({
              id: String(n),
              done: true,
              data: { weightKg: 50, repetitions: 8, kind: "work" },
            })),
          },
        ],
      },
    });
  store.write("history6", { ids });
  const start = performance.now();
  const next = open();
  const rows = next.read("history6").ids.map((id) => next.read("closed:" + id));
  console.log("SQLite recovery 1500 snapshots ms", performance.now() - start);
  assert.equal(
    rows.reduce((a, x) => a + x.run.items[0].sets.length, 0),
    24000,
  );
});

test("deleting an unsent measurement does not publish it later", (t) => {
  const store = bodyStore(fixture(t).open(), owner, randomUUID);
  const op = { ...measurement(randomUUID(), stamp, { neck: "38" }, ""), action: "add" };
  store.record(op);
  store.record({ id: op.id, action: "remove" });
  assert.equal(store.read().queue.length, 0);
  assert.equal(store.read().rows.length, 0);
});

test("photo recovery preserves committed saves and retries interrupted deletion on SQLite restart", async (t) => {
  const { open } = fixture(t),
    committed = randomUUID(),
    orphan = randomUUID(),
    deleted = randomUUID();
  const db = open();
  db.write("photos6", [committed, deleted]);
  db.write("photos6-pending", { [committed]: "save", [orphan]: "save", [deleted]: "remove" });
  const erased = [];
  const io = {
    erase: async (name) => {
      erased.push(name);
    },
  };
  await vault(open(), owner, {
    erase: async () => {
      throw Error("storage");
    },
  })
    .recover()
    .then(
      () => assert.fail(),
      (e) => assert.match(e.message, /storage/),
    );
  const v = vault(open(), owner, io);
  await v.recover();
  assert.deepEqual(v.ids(), [committed]);
  await vault(open(), owner, io).recover();
  assert.deepEqual(
    erased,
    [orphan, deleted].map((id) => "body-" + owner + "-" + id),
  );
});

test("photo edit keeps one readable copy through failures and interruptions at every step", async (t) => {
  const { open } = fixture(t),
    id = randomUUID();
  const files = new Map();
  let broken = "";
  const io = {
    put: async (k, v) => {
      files.set(k, v);
      if (broken === "put") throw Error("storage");
    },
    get: async (k) => {
      if (!files.has(k)) throw Error("missing");
      return files.get(k);
    },
    erase: async (k) => {
      if (broken === "erase") throw Error("storage");
      files.delete(k);
    },
  };
  const photo = { id, date: "2025-05-19T11:20:00.000Z", position: "Frontal", note: "", image: "full", thumb: "small" };
  const change = { date: "2025-05-18T11:20:00.000Z", position: "Lateral", note: "nova" };
  let v = vault(open(), owner, io);
  await v.save(photo);
  await v.save({ ...photo, id: randomUUID() });
  const order = v.ids();
  await assert.rejects(v.edit(id, randomUUID(), { ...change, position: " " }));
  broken = "put";
  await assert.rejects(v.edit(id, randomUUID(), change));
  broken = "";
  assert.deepEqual(v.ids(), order);
  assert.deepEqual(await v.read(id), photo);
  assert.equal(files.size, 2);
  // Every index write is a point where the app can be killed. The next opening must find one copy.
  for (let step = 0; ; step++) {
    const db = open(),
      from = v.ids().at(-1),
      before = await v.read(from),
      next = randomUUID();
    let left = step,
      killed = false;
    const dying = {
      read: db.read,
      write: (...args) => {
        if (killed || left-- === 0) {
          killed = true;
          throw Error("killed");
        }
        db.write(...args);
      },
    };
    const stop = async (fn) => {
      if (killed) throw Error("killed");
      return fn();
    };
    await vault(dying, owner, {
      put: (k, x) => stop(() => io.put(k, x)),
      get: io.get,
      erase: (k) => stop(() => io.erase(k)),
    })
      .edit(from, next, change)
      .catch(() => {});
    v = vault(open(), owner, io);
    await v.recover();
    assert.equal(v.ids().length, 2);
    assert.equal(files.size, 2);
    const now = await v.read(v.ids().at(-1));
    assert.deepEqual(now, now.id === next ? { ...before, ...change, id: next } : before);
    if (!killed) {
      assert.equal(now.id, next);
      assert.ok(step >= 4);
      break;
    }
  }
  broken = "erase";
  const last = randomUUID();
  assert.equal((await v.edit(v.ids().at(-1), last, change)).id, last);
  assert.equal(files.size, 3);
  broken = "";
  await v.recover();
  assert.equal(files.size, 2);
  assert.equal((await v.read(last)).image, "full");
});

test("photo dates, calendar gap and weight of the same local day", () => {
  const at = (v) => instant(v);
  assert.equal(showDate(at("2025-05-19 08:20")), "19/05/2025");
  assert.equal(showTime(at("2025-05-19 08:20")), "19/05/2025 às 08:20");
  assert.equal(gap(at("2025-05-19 23:59"), at("2025-05-20 00:01")), "1 dia entre as fotos");
  assert.equal(gap(at("2025-05-19 00:01"), at("2025-05-19 23:59")), "No mesmo dia");
  assert.equal(gap(at("2025-03-01 10:00"), at("2025-01-01 22:00")), "59 dias entre as fotos");
  const rows = [
    { measuredAt: at("2025-05-20 00:05"), weightKg: 90 },
    { measuredAt: at("2025-05-19 20:00"), weightKg: 81 },
    { measuredAt: at("2025-05-19 12:00"), weightKg: null },
    { measuredAt: at("2025-05-19 07:00"), weightKg: 80 },
  ];
  assert.equal(dayWeight(rows, at("2025-05-19 12:01")), 80);
  assert.equal(dayWeight(rows, at("2025-05-19 23:50")), 81);
  assert.equal(dayWeight(rows, at("2025-05-18 12:00")), null);
  assert.deepEqual(newest([{ date: "a" }, { date: "" }, { date: "b" }]).map((x) => x.date), ["b", "a", ""]);
});

test("erasing an account removes its rows, file traces and photos, and ignores late writes", async (t) => {
  const { open, path } = fixture(t);
  const other = randomUUID(),
    [saved, orphan] = [randomUUID(), randomUUID()];
  open(other).write("cache", "keep");
  const db = open();
  db.write("cache", "trace-of-private-content".repeat(500));
  db.write("photos6", [saved]);
  db.write("photos6-pending", { [orphan]: "save" });
  const names = [];
  const io = { erase: async (name) => void names.push(name) };
  await vault(db, owner, io).destroy();
  assert.deepEqual(
    names,
    [saved, orphan].map((id) => "body-" + owner + "-" + id),
  );
  db.erase();
  db.write("cache", "late");
  for (const file of [path, path + "-wal"])
    if (existsSync(file)) assert.ok(!readFileSync(file).includes("trace-of-private-content"));
  assert.equal(open().read("cache"), null);
  assert.deepEqual(open().read("photos6"), null);
  assert.equal(open(other).read("cache"), "keep");
});

const refusal = async () => {
  throw Object.assign(Error("consent"), { status: 403, code: "CONSENT_REQUIRED" });
};
const entry = () => ({ ...measurement(randomUUID(), stamp, { neck: "38" }, ""), action: "add" });
const actions = (store) => store.read().queue.map((j) => j.op.action);
test("consent decisions survive restart offline and keep their order", (t) => {
  const { open } = fixture(t);
  let store = bodyStore(open(), owner, randomUUID);
  store.accept();
  store.record(entry());
  store.revoke(false);
  store.accept();
  store = bodyStore(open(), owner, randomUUID);
  assert.deepEqual(actions(store), ["accept", "add", "revoke", "accept"]);
  assert.ok(store.read().consent.at);
  store.revoke(true);
  assert.equal(store.read().rows.length, 0);
  assert.deepEqual(actions(store), ["accept", "revoke", "accept", "revoke"]);
});
test("home screen weighing: comma, limits, same-minute entries and offline queue after consent", (t) => {
  const { open } = fixture(t);
  let store = bodyStore(open(), owner, randomUUID);
  for (const bad of ["", " ", "19,99", "500,01", "78,456", "7,8,4"])
    assert.throws(() => weighNow(randomUUID(), bad));
  store.accept();
  const row = weighNow(randomUUID(), "78,4");
  assert.ok(Math.abs(Date.now() - Date.parse(row.measuredAt)) < 5000);
  store.record({ ...row, action: "add" });
  store.record({ ...row, id: randomUUID(), weightKg: 79, measuredAt: new Date(Date.parse(row.measuredAt) + 1).toISOString(), action: "add" });
  store.record(entry());
  store = bodyStore(open(), owner, randomUUID);
  assert.deepEqual(actions(store), ["accept", "add", "add", "add"]);
  assert.deepEqual(weighings(store.read().rows).map((x) => x.weightKg), [78.4, 79]);
  assert.deepEqual(weighings(store.read().rows, 1).map((x) => x.weightKg), [79]);
});
test("a refused measurement stays on the device, can be deleted and stops being resent", async (t) => {
  const store = bodyStore(fixture(t).open(), owner, randomUUID);
  const op = entry();
  store.record(op);
  await store.drain(refusal);
  assert.ok(store.read().refused && store.read().rows.length === 1);
  await store.drain(() => assert.fail("resent"));
  store.record({ action: "remove", id: op.id });
  assert.deepEqual(actions(store), []);
});
test("deleting a measurement whose answer was lost cannot save it later", async (t) => {
  const store = bodyStore(fixture(t).open(), owner, randomUUID);
  const op = entry();
  store.record(op);
  await assert.rejects(store.drain(async () => { throw Error("lost"); }), /lost/);
  store.record({ action: "remove", id: op.id });
  await store.drain(refusal);
  store.accept();
  assert.deepEqual(actions(store), ["accept"]);
});
