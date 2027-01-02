import { randomUUID } from "expo-crypto";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import NetInfo from "@react-native-community/netinfo";
import { apiRequest } from "./api";
import { storage } from "./local";
import { pages } from "./history";
import { bodyStore, type BodyRow } from "../utils/body";
import { isDecision } from "../utils/consented";
import type { Consent, Purpose } from "../utils/consents";
import { checkInStore, type CheckIn, type Question } from "../utils/check-in";
import { sleepStore, type SleepRow } from "../utils/sleep";
import { loadConsent } from "./consents";
import { blockStore } from "../utils/blocks";
import { mealStore } from "../utils/meals";
import { pantryStore } from "../utils/pantry";
import { recipeStore } from "../utils/recipes";
import { menuStore, snapshot, type Snapshot } from "../utils/menu";
import { readDiary, readMenu, readPantry, readRecipes, sendDiary, sendMenu, sendPantry, sendRecipe } from "./nutrition";
import { oneAtATime, profileStore, type Remote } from "../utils/profile";
import { onReconnect, syncOpen, training } from "../utils/local";
import { restDeadline, unsavedInputs, type Run, type Cache } from "../utils/execution";
import type { Plan, Pref } from "../utils/plans";
import { loadStore, type Answer } from "../utils/progression";
import { weekStore } from "../utils/week";
import { toggleRead, type Read } from "../utils/academy";
import type { Lesson } from "../data/lessons";
import { loadCatalog } from "./catalog";
import { getOpenWorkouts, getWorkout } from "./workouts";

export function connect(owner: string, token: string) {
  const store = training(storage, owner, randomUUID);
  const body = bodyStore(store, owner, randomUUID);
  const profile = profileStore(store, owner, randomUUID);
  const meals = mealStore(store, owner, randomUUID);
  const pantry = pantryStore(store, owner, randomUUID);
  const recipes = recipeStore(store, owner, randomUUID);
  const menu = menuStore(store, owner, randomUUID);
  const sleep = sleepStore(store, owner, randomUUID);
  const checkIn = checkInStore(store, owner, randomUUID);
  const listeners = new Set<() => void>();
  const publish = () => listeners.forEach((l) => l());
  let planRevision = 0,
    viewing = 0;
  let running: Promise<void> | undefined,
    attempts = 0,
    again = 0,
    message = "",
    closed = false;
  function restoreAlert() {
    if (closed || Platform.OS === "web") return;
    const settings = store.read<typeof defaultSettings>("settings") ?? defaultSettings;
    const current = settings.alerts ? store.list().find((x) => !x.run.ended)?.run : undefined;
    void notify(restDeadline(current, settings.alerts), settings.sound).catch(() => {
      message = "Confira os alertas do dispositivo.";
      publish();
    });
  }
  const flush = async (force = false) => {
    if (closed || running || (!force && Date.now() < again)) return running;
    running = (async () => {
      let failed = false;
      for (const session of store.list().reverse()) {
        if (closed) break;
        if (!session.pending.length || session.conflict) continue;
        try {
          await store.drain(session.run.id, (body, idempotencyKey) =>
            apiRequest("/api/v1/execution", { token, body, method: "PUT", idempotencyKey }),
          );
          const { planId } = session.run.source ?? {};
          if (planId && session.run.ended && !store.get(session.run.id)?.pending.length)
            void refreshLoads(planId).catch(() => {});
        } catch (e) {
          failed = true;
          message = (e as Error).message;
          if (!store.get(session.run.id)?.conflict) break;
        }
      }
      if (!closed && body.read().queue.length)
        try {
          await body.drain(async (data, idempotencyKey) => {
            if (closed) throw Error("Conta encerrada.");
            try {
              return await apiRequest<{ id: string; action: string }>(isDecision(data) ? "/api/v1/consents" : "/api/v1/progress/body", {
                token,
                body: data,
                method: "PUT",
                idempotencyKey,
              });
            } catch (e) {
              if (data.action === "remove" && (e as { status?: number }).status === 404) {
                const remaining = await pages<{ id: string }>("body", token);
                if (!remaining.some((x) => x.id === data.id)) return { id: data.id, action: data.action };
              }
              throw e;
            }
          });
        } catch {
          failed = true;
          message = "Medidas locais aguardam confirmação.";
        }
      if (failed) {
        attempts++;
        again = Date.now() + Math.min(120000, 2000 * 2 ** Math.min(6, attempts));
      } else {
        attempts = 0;
        again = 0;
        message = "";
      }
    })()
      .catch((e) => {
        message = e.message;
      })
      .finally(() => {
        running = undefined;
        publish();
      });
    return running;
  };
  // Separate from workouts: a profile failure must never delay sending sets.
  const loadProfile = () => apiRequest<Remote>("/api/v1/plans/profile", { token });
  const attemptProfile = oneAtATime(async (pull) => {
    if (closed) return;
    try {
      await profile.drain(
        (body, idempotencyKey) =>
          apiRequest("/api/v1/plans/profile/save", { token, body, method: "PUT", idempotencyKey }),
        loadProfile,
      );
      if (pull) await profile.pull(loadProfile);
    } finally {
      // After a failure the screen shows the pending state. Local answers stay available.
      publish();
    }
  });
  function syncProfile(force = false, pull = false) {
    if (closed || (!pull && !profile.read().queue.length)) return;
    return attemptProfile(force, pull);
  }
  // Also separate: meals waiting to be sent never hold workouts or measurements.
  const attemptMeals = oneAtATime(async () => {
    if (closed) return;
    try {
      await meals.drain((op, key) => {
        if (closed) throw Error("Conta encerrada.");
        return sendDiary(token, op, key);
      });
    } finally {
      publish();
    }
  });
  function syncMeals(force = false) {
    if (!closed && meals.read().queue.length) return attemptMeals(force);
  }
  // The device copy changes first. Sending happens right after, when there is a connection.
  function changeMeals(change: () => void) {
    change();
    publish();
    void syncMeals(true);
  }
  // The list of what is at home has its own queue, so it never holds the diary.
  const attemptPantry = oneAtATime(async () => {
    if (closed) return;
    try {
      await pantry.drain((op, key) => {
        if (closed) throw Error("Conta encerrada.");
        return sendPantry(token, op, key);
      });
    } finally {
      publish();
    }
  });
  function syncPantry(force = false) {
    if (!closed && pantry.read().queue.length) return attemptPantry(force);
  }
  const changePantry =
    <A extends unknown[]>(change: (...args: A) => void) =>
    (...args: A) => {
      change(...args);
      publish();
      void syncPantry(true);
    };
  // Recipes too: a long text that fails must not hold the shopping list.
  const attemptRecipes = oneAtATime(async () => {
    if (closed) return;
    try {
      await recipes.drain((op, key) => {
        if (closed) throw Error("Conta encerrada.");
        return sendRecipe(token, op, key);
      });
      // Both versions were kept, so the one from the other device is shown right away too.
      if (recipes.read().notice && !closed) await recipes.pull(() => readRecipes(token));
    } finally {
      publish();
    }
  });
  function syncRecipes(force = false) {
    if (!closed && recipes.read().queue.length) return attemptRecipes(force);
  }
  const changeRecipes =
    <A extends unknown[], R>(change: (...args: A) => R) =>
    (...args: A) => {
      const result = change(...args);
      publish();
      void syncRecipes(true);
      return result;
    };
  const attemptMenu = oneAtATime(async () => {
    if (closed) return;
    try {
      await menu.drain((op, key) => {
        if (closed) throw Error("Conta encerrada.");
        return sendMenu(token, op, key);
      });
    } finally {
      publish();
    }
  });
  function syncMenu(force = false) {
    if (!closed && menu.read().queue.length) return attemptMenu(force);
  }
  const changeMenu =
    <A extends unknown[]>(change: (...args: A) => void) =>
    (...args: A) => {
      change(...args);
      publish();
      void syncMenu(true);
    };
  // Sleep and check-in have their own queues too, so a failure here never holds workouts.
  function recovery<R>(
    local: {
      read: () => { queue: unknown[] };
      accept: () => void;
      revoke: (erase: boolean) => void;
      drain: (
        send: (op: { id: string; action: string }, key: string) => Promise<{ id: string; action: string }>,
      ) => Promise<void>;
      pull: (load: () => Promise<R[]>, consent: () => Promise<Consent | null>) => Promise<void>;
    },
    purpose: Purpose,
    resource: "sleep" | "check-ins",
  ) {
    const attempt = oneAtATime(async () => {
      if (closed) return;
      try {
        await local.drain((body, idempotencyKey) => {
          if (closed) throw Error("Conta encerrada.");
          return apiRequest(isDecision(body) ? "/api/v1/consents" : "/api/v1/progress/" + resource, {
            token,
            body,
            method: "PUT",
            idempotencyKey,
          });
        });
      } finally {
        publish();
      }
    });
    function sync(force = false) {
      if (!closed && local.read().queue.length) return attempt(force);
    }
    function change(run: () => void) {
      run();
      publish();
      void sync(true);
    }
    return {
      sync,
      change,
      accept: () => change(local.accept),
      revoke: (erase: boolean) => change(() => local.revoke(erase)),
      // Fails without a connection. The screen keeps showing the device copy.
      async refresh() {
        await sync(true);
        if (closed) return;
        await local.pull(
          () => pages<R>(resource, token, 200),
          () => loadConsent(purpose, token),
        );
        publish();
      },
    };
  }
  const sleeping = recovery<SleepRow>(sleep, "sleep", "sleep"),
    checking = recovery<CheckIn>(checkIn, "check_in", "check-ins");
  const blocks = blockStore(store, {
    async ready() {
      await syncProfile(true);
      return !closed && !profile.read().queue.length;
    },
    load: () => apiRequest<Pref>("/api/v1/plans/preferences", { token }),
    async save(body) {
      await apiRequest("/api/v1/plans/preferences/save", {
        token,
        body,
        method: "PUT",
        idempotencyKey: randomUUID(),
      });
      // Saving raised the version shared with the profile.
      await syncProfile(true, true);
    },
  });
  // Next-load suggestions. They never hold workouts: a failure keeps the copy of this device.
  const loads = loadStore(
    store,
    {
      load: (planId) => apiRequest<Answer>("/api/v1/plans/" + planId + "/progression", { token }),
      send: (path, body, idempotencyKey, method) =>
        apiRequest("/api/v1/plans" + path, { token, body, method, idempotencyKey }),
    },
    randomUUID,
    (planId, patch) => {
      const cache = store.read<Cache>("cache");
      if (cache)
        store.write("cache", { ...cache, plans: cache.plans.map((p) => (p.id === planId ? patch(p) : p)) });
      const launch = store.read<{ plan: Plan | null }>("launch-plan")?.plan;
      if (launch?.id === planId) store.write("launch-plan", { plan: patch(launch) });
      planRevision++;
    },
  );
  const thenPublish = <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
    async (...args: A) => {
      try {
        return await fn(...args);
      } finally {
        publish();
      }
    };
  const refreshLoads = thenPublish(loads.refresh);
  const week = weekStore(store);
  const syncAll = (force = false) => {
    void syncProfile(force);
    void syncMeals(force);
    void syncPantry(force);
    void syncRecipes(force);
    void syncMenu(force);
    void sleeping.sync(force);
    void checking.sync(force);
    return flush(force);
  };
  // Resolves when every queue has made an attempt, including those that never hold workouts.
  const sendAll = async () => {
    await Promise.all([
      flush(true),
      syncProfile(true),
      syncMeals(true),
      syncPantry(true),
      syncRecipes(true),
      syncMenu(true),
      sleeping.sync(true),
      checking.sync(true),
    ]);
  };
  // Used by the home screen and Fit Sphere Body: send what is waiting, then read the account.
  const refreshBody = async () => {
    await syncAll(true);
    await body.pull(
      () => pages<BodyRow>("body", token),
      () => loadConsent("body", token),
    );
    publish();
  };
  // A session on screen or with typed values never changes under the person.
  const refreshOpen = async () => {
    if (closed || viewing) return;
    await syncOpen(
      store,
      async () => (await getOpenWorkouts(token)).items,
      (id) => getWorkout(token, id),
      (local) => closed || viewing > 0 || (!!local && unsavedInputs(local.run, store.read).length > 0),
    );
    publish();
  };
  function view() {
    viewing++;
    return () => {
      viewing--;
    };
  }
  let timer: ReturnType<typeof setTimeout>;
  const record = (run: Run) => {
    const result = store.record(run);
    publish();
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), 900);
    return result;
  };
  async function download() {
    const plans: Plan[] = [];
    let suggests = true;
    for (let offset = 0; ; offset += 50) {
      const rows = await apiRequest<Plan[]>("/api/v1/plans?limit=50&offset=" + offset, { token });
      for (const p of rows)
        if (!p.archivedAt) {
          plans.push(await apiRequest<Plan>("/api/v1/plans/" + p.id, { token }));
          if (!suggests) continue;
          // Optional: without it, the plan still works offline.
          await loads.refresh(p.id!).catch(() => {});
          suggests = loads.read(p.id!)?.status === "ready";
        }
      if (rows.length < 50) break;
    }
    const moves: Cache["moves"] = [];
    for (let offset = 0; ; offset += 100) {
      const page = await loadCatalog(token, "limit=100&offset=" + offset);
      moves.push(...page.items);
      if (offset + 100 >= page.page.total) break;
    }
    const cache = { plans, moves, at: Date.now() };
    store.write("cache", cache);
    publish();
    return cache;
  }
  return {
    ...store,
    body,
    refreshBody,
    refreshOpen,
    view,
    profile: {
      read: profile.read,
      save(value: Parameters<typeof profile.save>[0]) {
        profile.save(value);
        publish();
        void syncProfile(true);
      },
      resolve(keep: Parameters<typeof profile.resolve>[0]) {
        profile.resolve(keep);
        publish();
        void syncProfile(true);
      },
      refresh: () => syncProfile(true, true),
    },
    blocks,
    loads: {
      read: loads.read,
      refused: loads.refused,
      refresh: refreshLoads,
      save: thenPublish(loads.save),
      undo: thenPublish(loads.undo),
      step: thenPublish(loads.step),
      moveDay: thenPublish(loads.moveDay),
      undoDay: thenPublish(loads.undoDay),
      refuse(...args: Parameters<typeof loads.refuse>) {
        loads.refuse(...args);
        publish();
      },
    },
    // What the person chose about the week. It stays in this device.
    week: {
      read: week.read,
      choose(...args: Parameters<typeof week.choose>) {
        week.choose(...args);
        publish();
      },
      keep(...args: Parameters<typeof week.keep>) {
        week.keep(...args);
        publish();
      },
      close(id: string) {
        week.close(id);
        publish();
      },
    },
    sleep: {
      read: sleep.read,
      accept: sleeping.accept,
      revoke: sleeping.revoke,
      refresh: sleeping.refresh,
      record: (...args: Parameters<typeof sleep.record>) => sleeping.change(() => sleep.record(...args)),
      remove: (id: string) => sleeping.change(() => sleep.remove(id)),
    },
    checkIn: {
      read: checkIn.read,
      on: checkIn.on,
      hidden: () => checkIn.hidden(),
      hide() {
        checkIn.hide();
        publish();
      },
      accept: checking.accept,
      revoke: checking.revoke,
      refresh: checking.refresh,
      answer: (day: string, key: Question, value: number | null) =>
        checking.change(() => checkIn.answer(day, key, value)),
      remove: (day: string) => checking.change(() => checkIn.remove(day)),
    },
    meals: {
      read: meals.read,
      onDay: meals.onDay,
      known: meals.known,
      waterOn: meals.waterOn,
      drink: (...args: Parameters<typeof meals.drink>) => changeMeals(() => meals.drink(...args)),
      undrink: (id: string) => changeMeals(() => meals.undrink(id)),
      correctWater: (...args: Parameters<typeof meals.correctWater>) =>
        changeMeals(() => meals.correctWater(...args)),
      setGoals: (...args: Parameters<typeof meals.setGoals>) => changeMeals(() => meals.setGoals(...args)),
      setAvoid: (...args: Parameters<typeof meals.setAvoid>) => changeMeals(() => meals.setAvoid(...args)),
      markDay: (...args: Parameters<typeof meals.markDay>) => changeMeals(() => meals.markDay(...args)),
      add: (...args: Parameters<typeof meals.add>) => changeMeals(() => meals.add(...args)),
      edit: (...args: Parameters<typeof meals.edit>) => changeMeals(() => meals.edit(...args)),
      remove: (id: string) => changeMeals(() => meals.remove(id)),
      toggleFavorite: (dish: Parameters<typeof meals.toggleFavorite>[0]) =>
        changeMeals(() => meals.toggleFavorite(dish)),
      // Fails without a connection. The screen keeps showing the device copy.
      async refresh(day?: string) {
        await syncMeals(true);
        if (closed) return;
        const load = (range: Parameters<typeof readDiary>[1]) => readDiary(token, range);
        await meals.pull(load);
        if (day) await meals.pull(load, day);
        publish();
      },
    },
    pantry: {
      read: pantry.read,
      add: changePantry(pantry.add),
      edit: changePantry(pantry.edit),
      finish: changePantry(pantry.finish),
      again: changePantry(pantry.again),
      remove: changePantry(pantry.remove),
      restore: changePantry(pantry.restore),
      buy: changePantry(pantry.buy),
      move: changePantry(pantry.move),
      need: changePantry(pantry.need),
      store: changePantry(pantry.store),
      // Fails without a connection. The screen keeps showing the device copy.
      async refresh() {
        await syncPantry(true);
        if (closed) return;
        try {
          await pantry.pull(() => readPantry(token));
        } catch (e) {
          // This server does not know the list yet, so it stays hidden.
          if ((e as { status?: number }).status !== 404 || pantry.read().ready) throw e;
        }
        publish();
      },
    },
    recipes: {
      read: recipes.read,
      keep: changeRecipes(recipes.keep),
      remove: changeRecipes(recipes.remove),
      restore: changeRecipes(recipes.restore),
      understood: changeRecipes(recipes.understood),
      async refresh() {
        await syncRecipes(true);
        if (closed) return;
        try {
          await recipes.pull(() => readRecipes(token));
        } catch (e) {
          // This server does not know recipes yet, so they stay hidden.
          if ((e as { status?: number }).status !== 404 || recipes.read().ready) throw e;
        }
        publish();
      },
    },
    // The plan of what to eat. Nothing here enters the diary by itself.
    menu: {
      read: menu.read,
      add: changeMenu(menu.add),
      edit: changeMenu(menu.edit),
      mark: changeMenu(menu.mark),
      remove: changeMenu(menu.remove),
      restore: changeMenu(menu.restore),
      // What the last shopping sum asked for. It stays in this device.
      last: () => store.read<Snapshot>("menu-shop"),
      summed(today: string, until: string) {
        store.write("menu-shop", snapshot(menu.read().items, recipes.read().items, pantry.read().items, today, until));
        publish();
      },
      async refresh() {
        await syncMenu(true);
        if (closed) return;
        try {
          await menu.pull(() => readMenu(token));
        } catch (e) {
          // This server does not know the plan yet, so it stays hidden.
          if ((e as { status?: number }).status !== 404 || menu.read().ready) throw e;
        }
        publish();
      },
    },
    lessons: {
      read: () => store.read<Read>("lessons") ?? {},
      toggle(lesson: Lesson) {
        const next = toggleRead(store.read<Read>("lessons") ?? {}, lesson);
        store.write("lessons", next);
        return next;
      },
    },
    owner,
    resolve: (...args: Parameters<typeof store.resolve>) => {
      store.resolve(...args);
      restoreAlert();
      publish();
    },
    record,
    download,
    planRevision: () => planRevision,
    planChanged(plan: Plan | null) {
      store.write("launch-plan", { plan });
      planRevision++;
      publish();
    },
    flush: syncAll,
    sendAll,
    status: () => message,
    listen(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    watch() {
      closed = false;
      restoreAlert();
      void syncAll();
      const tick = setInterval(() => void syncAll(), 20000);
      const sub = AppState.addEventListener("change", (s) => {
        if (s === "active") void syncAll(true);
      });
      const network = NetInfo.addEventListener(
        onReconnect(() => {
          void syncProfile(true);
          void syncMeals(true);
          void syncPantry(true);
          void syncRecipes(true);
          void syncMenu(true);
          void sleeping.sync(true);
          void checking.sync(true);
          // Wait for an attempt already failing offline, then send without its accumulated delay.
          void Promise.resolve(running).then(() => {
            attempts = 0;
            return flush(true);
          });
        }),
      );
      return () => {
        closed = true;
        clearInterval(tick);
        clearTimeout(timer);
        sub.remove();
        network();
      };
    },
  };
}
export type TrainingService = ReturnType<typeof connect>;
export const defaultSettings = { auto: true, seconds: 90, alerts: false, sound: false };
const identifier = "fit-sphere-rest";
let alarm = Promise.resolve();
export function notify(end?: number, sound = false) {
  if (Platform.OS === "web") return Promise.resolve();
  alarm = alarm
    .catch(() => {})
    .then(async () => {
      await Notifications.cancelScheduledNotificationAsync(identifier);
      if (!end || end <= Date.now()) return;
      const channelId = sound ? "training-sound" : "training-quiet";
      if (Platform.OS === "android")
        await Notifications.setNotificationChannelAsync(channelId, {
          name: sound ? "Descanso com som" : "Descanso silencioso",
          importance: sound ? Notifications.AndroidImportance.HIGH : Notifications.AndroidImportance.LOW,
          enableVibrate: sound,
          sound: sound ? "default" : null,
        });
      if (!(await Notifications.getPermissionsAsync()).granted)
        throw Error("Ative a permissão de notificações para alertas.");
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: {
          title: "Fit Sphere",
          body: "Descanso encerrado",
          data: { restSound: sound },
          sound: sound ? "default" : false,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(end), channelId },
      });
    });
  return alarm;
}
export async function permitAlerts() {
  if (Platform.OS === "web") return false;
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("training-quiet", {
      name: "Descanso silencioso",
      importance: Notifications.AndroidImportance.LOW,
      enableVibrate: false,
      sound: null,
    });
  return (await Notifications.requestPermissionsAsync()).granted;
}
