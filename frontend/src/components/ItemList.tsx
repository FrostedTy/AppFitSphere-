import React, { useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, Pressable, ScrollView, Text, View } from "react-native";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { placeKeys, places, units, type Place, type Unit } from "../utils/pantry";
import { credit, foods } from "../utils/foods";
import { linkable } from "../utils/home-match";
import { macroKeys, macros } from "../utils/meals";
import { Btn, Field, s } from "./PlanEditor";

export const problem = (e: unknown) =>
  e instanceof Error ? e.message : "Não foi possível salvar neste aparelho. Confira o espaço disponível.";

export function Choice<K extends string>({
  list,
  value,
  pick,
  label,
}: {
  list: [K, string][];
  value: K | null;
  pick: (x: K) => void;
  label: string;
}) {
  return (
    <View style={s.row}>
      {list.map(([id, name]) => (
        <Btn key={id} t={name} label={label + ": " + name} on={value === id} go={() => pick(id)} />
      ))}
    </View>
  );
}
/** A line to check or uncheck before confirming. */
export function CheckRow({
  on,
  toggle,
  title,
  label = title,
  children,
}: {
  on: boolean;
  toggle: () => void;
  title: string;
  label?: string;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-checked={on}
      accessibilityLabel={label}
      onPress={toggle}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 }}
    >
      <Text style={{ color: on ? c.green : c.muted, fontSize: 24 }}>{on ? "✓" : "○"}</Text>
      <View style={{ flex: 1 }}>
        <Text style={s.h}>{title}</Text>
        {children}
      </View>
    </Pressable>
  );
}
export const placeList = placeKeys.map((k): [Place, string] => [k, places[k]]);
export const unitList = (Object.keys(units) as Unit[]).map((k): [Unit, string] => [k, k === "un" ? "unidades" : k]);

type Extra = { t: string; label: string; go: () => void };
type Store<T> = { read: () => { queue: unknown[] }; refresh: () => Promise<void>; restore: (items: T[]) => void };
/** What the lists of home, shopping and recipes have in common: reading the account, messages, undo and leaving. */
export function useItemList<T extends { name: string }>({
  store,
  db,
  back,
  unsaved,
  clear,
  inner,
}: {
  store: Store<T>;
  db: TrainingService;
  back: () => void;
  unsaved: boolean;
  // Drops what was typed. The screens stay mounted, so it would still be there on the next visit.
  clear: () => void;
  // Closes something open inside the screen first, and tells whether it did.
  inner?: () => boolean;
}) {
  const [, redraw] = useState(0),
    [leaving, leave] = useState(false),
    [message, say] = useState(""),
    [undo, offer] = useState<T[] | null>(null),
    [extra, suggest] = useState<Extra | null>(null),
    [error, fail] = useState(""),
    [offline, setOffline] = useState(false),
    [busy, lock] = useState(false);
  const scroll = useRef<ScrollView>(null);
  async function refresh() {
    lock(true);
    try {
      await store.refresh();
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    const stop = db.listen(() => redraw((n) => n + 1));
    void refresh();
    return stop;
  }, [db]);
  // An old message must not stay next to a new one, or wait here until the next visit.
  const quiet = () => {
    say("");
    offer(null);
    suggest(null);
    fail("");
  };
  const drop = () => {
    clear();
    leave(false);
    quiet();
    back();
  };
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const exit = () => {
    Keyboard.dismiss();
    if (inner?.()) return;
    if (unsaved && !leaving) {
      leave(true);
      top();
    } else drop();
  };
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      exit();
      return true;
    });
    return () => handler.remove();
  });
  // Every change passes here, so a full device storage is reported instead of ignored.
  const change = (action: () => void, done: string, before?: T[], next?: Extra) => {
    quiet();
    try {
      action();
      say(done);
      offer(before ?? null);
      suggest(next ?? null);
      return true;
    } catch (e) {
      fail(problem(e));
      return false;
    }
  };
  const asking = leaving && unsaved;
  return { asking, leave, message, undo, extra, error, offline, busy, scroll, top, refresh, quiet, drop, exit, change, fail, store };
}
type List<T extends { name: string }> = ReturnType<typeof useItemList<T>>;

export function ListBar<T extends { name: string }>({ title, list }: { title: string; list: List<T> }) {
  const { undo, extra } = list,
    waiting = list.store.read().queue.length;
  return (
    <View style={s.bar}>
      <View style={s.row}>
        <Btn t="‹" label="Voltar" go={list.exit} />
        <View style={s.grow}>
          <Text style={s.tag}>NUTRIÇÃO</Text>
          <Text accessibilityRole="header" style={s.h}>
            {title}
          </Text>
        </View>
      </View>
      {list.asking && (
        <View accessibilityLiveRegion="assertive" style={{ gap: 8 }}>
          <Text style={s.text}>Há algo digitado que ainda não foi salvo.</Text>
          <View style={s.row}>
            <Btn t="Continuar aqui" on go={() => list.leave(false)} />
            <Btn t="Sair sem salvar" danger go={list.drop} />
          </View>
        </View>
      )}
      {!!list.message && (
        <View style={s.row}>
          <Text accessibilityLiveRegion="polite" style={[s.grow, { color: c.green, fontSize: 15 }]}>
            {list.message}
          </Text>
          {undo && (
            <Btn
              t="Desfazer"
              label={"Desfazer: " + undo.map((x) => x.name).join(", ")}
              go={() => list.change(() => list.store.restore(undo), "Desfeito.")}
            />
          )}
          {extra && <Btn {...extra} />}
        </View>
      )}
      {!!list.error && (
        <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
          {list.error}
        </Text>
      )}
      {!!waiting && (
        <Text style={{ color: c.orange, fontSize: 14 }}>
          {waiting === 1
            ? "1 alteração salva neste aparelho aguarda envio."
            : waiting + " alterações salvas neste aparelho aguardam envio."}
        </Text>
      )}
    </View>
  );
}
export function OfflineNote({ list: { offline, busy, refresh } }: { list: Pick<List<{ name: string }>, "offline" | "busy" | "refresh"> }) {
  if (!offline) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.muted}>Não foi possível atualizar agora. Você vê a cópia deste aparelho e pode continuar usando.</Text>
      <Btn t={busy ? "Atualizando…" : "Tentar novamente"} off={busy} go={() => void refresh()} />
    </View>
  );
}
const number = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(n);
/** The food of the table for a name. Only the person links it, because a similar name may be another food. */
export function FoodLink({
  name,
  foodId,
  set,
  search = false,
}: {
  name: string;
  foodId: number | null;
  set: (foodId: number | null) => void;
  // Also lets the person look for another name.
  search?: boolean;
}) {
  const [typed, type] = useState("");
  const linked = foods.find((x) => x.id === foodId);
  const { exact, rows } = linked ? { exact: false, rows: [] } : linkable(typed.trim() || name);
  const found = exact ? rows : [];
  if (!linked && !found.length && !search) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.muted}>Alimento parecido na tabela (opcional)</Text>
      {linked ? (
        <>
          <Text style={s.text}>{linked.name}</Text>
          <Text style={s.muted}>
            Em 100 g:{" "}
            {macroKeys
              .map((k) => macros[k].label.toLowerCase() + " " + (linked[k] === null ? "não informado" : number(linked[k]) + " " + macros[k].unit))
              .join(", ")}
            .
          </Text>
          <Text style={s.muted}>{credit}</Text>
          <Btn t="Tirar ligação" label={"Tirar ligação com " + linked.name} go={() => set(null)} />
        </>
      ) : (
        <>
          {found.map((x) => (
            <Btn
              key={x.id}
              t={x.name}
              label={"Ligar a " + x.name}
              go={() => {
                set(Number(x.id));
                type("");
              }}
            />
          ))}
          {search && (
            <>
              {!found.length && <Text style={s.muted}>Não achei esse nome na tabela.</Text>}
              <Field label="Buscar outro nome na tabela, por exemplo: arroz cozido" value={typed} max={60} change={type} />
            </>
          )}
        </>
      )}
    </View>
  );
}
export function Refused({ text }: { text?: string }) {
  if (!text) return null;
  return <Text style={{ color: c.red, fontSize: 14, lineHeight: 20 }}>Não foi aceito pela conta: {text} Edite ou exclua.</Text>;
}
