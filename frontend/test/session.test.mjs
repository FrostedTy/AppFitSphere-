import test from "node:test";
import assert from "node:assert/strict";
import { createSessionStore, ApiError } from "../src/services/session.ts";

const expired = new ApiError(401, "TOKEN_EXPIRED", "expired");
function fixture() {
  const state = { saved: null, count: 0 };
  const deps = {
    read: async () => state.saved,
    write: async (v) => {
      state.saved = v;
    },
    uuid: () => crypto.randomUUID(),
    renew: async () => {
      state.count++;
      return { accessToken: "new", refreshToken: "rotated" };
    },
    revoke: async () => {},
  };
  return { state, deps, store: createSessionStore(deps) };
}
test("parallel requests share one rotation and retry once", async () => {
  const { store, state } = fixture();
  await store.login("old", "initial");
  const send = async (access) => {
    if (access === "old") throw expired;
    return access;
  };
  assert.deepEqual(await Promise.all([1, 2, 3].map(() => store.request("old", send))), ["new", "new", "new"]);
  assert.equal(state.count, 1);
  assert.equal(state.saved.refreshToken, "rotated");
});
for (const status of [0, 503])
  test("restore survives temporary failure " + status, async () => {
    const { store, state, deps } = fixture();
    await store.login("old", "initial");
    const restored = createSessionStore(deps);
    const key = await restored.restore();
    const original = state.saved;
    const fail = async () => {
      throw new ApiError(status, "TEMP", "unavailable");
    };
    await assert.rejects(restored.request(key, fail));
    deps.renew = fail;
    await assert.rejects(
      restored.request(key, async () => {
        throw expired;
      }),
    );
    assert.equal(state.saved, original);
  });
test("revocation clears storage and notifies UI", async () => {
  const { store, state } = fixture();
  let notified = false;
  store.onExpired(() => {
    notified = true;
  });
  await store.login("old", "initial");
  await assert.rejects(
    store.request("old", async () => {
      throw new ApiError(401, "SESSION_REVOKED", "revoked");
    }),
  );
  assert.ok(notified && state.saved === null);
});
test("logout prevents delayed renewal from restoring old account", async () => {
  const { store, state, deps } = fixture();
  await store.login("old", "initial");
  let resume;
  deps.renew = () =>
    new Promise((resolve) => {
      resume = resolve;
    });
  const request = store.request("old", async () => {
    throw expired;
  });
  await new Promise((resolve) => setImmediate(resolve));
  await store.logout();
  await store.login("other", "other-refresh");
  resume({ accessToken: "late", refreshToken: "unused" });
  await assert.rejects(request);
  assert.equal(state.saved.accessToken, "other");
});

for (const retried of [false, true])
  test("confirmed account deletion keeps its code and tells who left, retried " + retried, async () => {
    const { store, state } = fixture();
    const user = { id: "u" };
    let seen;
    store.onExpired((...args) => {
      seen = args;
    });
    await store.login("old", "initial", user);
    await assert.rejects(
      store.request("old", async (access) => {
        if (retried && access === "old") throw expired;
        throw new ApiError(401, "ACCOUNT_DELETED", "deleted");
      }),
      { code: "ACCOUNT_DELETED" },
    );
    assert.deepEqual(seen, ["ACCOUNT_DELETED", user]);
    assert.equal(state.saved, null);
  });
test("a wrong password keeps the session open", async () => {
  const { store, state } = fixture();
  await store.login("old", "initial");
  const wrong = async () => {
    throw new ApiError(403, "INVALID_PASSWORD", "wrong");
  };
  await assert.rejects(store.request("old", wrong), { code: "INVALID_PASSWORD" });
  assert.equal(state.saved.accessToken, "old");
  await store.forget();
  assert.equal(state.saved, null);
});
