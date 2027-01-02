import React, { useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, ScrollView, Text, View } from "react-native";
import { Dictate } from "../components/Dictate";
import { MealEditor } from "../components/MealEditor";
import { Btn, Field, s } from "../components/PlanEditor";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { appended } from "../utils/dictation";
import { credit, foods, type Food } from "../utils/foods";
import { linkable } from "../utils/home-match";
import { completeNote, dayOf, macroKeys, macros } from "../utils/meals";
import {
  amountText,
  atHome,
  contentOf,
  draftOf,
  entries,
  finished,
  labelState,
  lookFirst,
  matches,
  MAX_NAME,
  MAX_NOTE,
  MAX_TYPED,
  openedText,
  placeKeys,
  places,
  units,
  type Draft,
  type Item,
  type Place,
  type Unit,
} from "../utils/pantry";

const number = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(n);
const problem = (e: unknown) =>
  e instanceof Error ? e.message : "Não foi possível salvar neste aparelho. Confira o espaço disponível.";

function Choice<K extends string>({ list, value, pick, label }: { list: [K, string][]; value: K; pick: (x: K) => void; label: string }) {
  return (
    <View style={s.row}>
      {list.map(([id, name]) => (
        <Btn key={id} t={name} label={label + ": " + name} on={value === id} go={() => pick(id)} />
      ))}
    </View>
  );
}
const placeList = placeKeys.map((k): [Place, string] => [k, places[k]]);
const unitList = (Object.keys(units) as Unit[]).map((k): [Unit, string] => [k, k === "un" ? "unidades" : k]);

function FoodLink({ draft, set }: { draft: Draft; set: (x: Partial<Draft>) => void }) {
  const linked = foods.find((x) => x.id === draft.foodId);
  const { exact, rows } = linked ? { exact: false, rows: [] } : linkable(draft.name);
  if (!linked && (!exact || !rows.length)) return null;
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
          <Btn t="Tirar ligação" label={"Tirar ligação com " + linked.name} go={() => set({ foodId: null })} />
        </>
      ) : (
        rows.map((x) => <Btn key={x.id} t={x.name} label={"Ligar a " + x.name} go={() => set({ foodId: Number(x.id) })} />)
      )}
    </View>
  );
}

function Editor({
  item,
  today,
  touched,
  save,
  remove,
  close,
}: {
  item: Item;
  today: string;
  touched: (x: boolean) => void;
  // Throws with what has to be corrected.
  save: (draft: Draft) => void;
  remove: () => void;
  close: () => void;
}) {
  const [first] = useState(() => draftOf(item)),
    [draft, change] = useState(first),
    [error, fail] = useState("");
  const dirty = JSON.stringify(draft) !== JSON.stringify(first);
  useEffect(() => touched(dirty), [dirty]);
  const set = (x: Partial<Draft>) => {
    change((old) => ({ ...old, ...x }));
    fail("");
  };
  return (
    <View style={s.card}>
      <Text style={s.tag}>EDITAR ITEM</Text>
      <Field label="Nome" value={draft.name} max={MAX_NAME} change={(name) => set({ name })} />
      <Choice label="Mudar este item para" list={placeList} value={draft.place} pick={(place) => set({ place })} />
      <Field label="Quantidade (opcional)" value={draft.amount} max={9} num change={(amount) => set({ amount })} />
      <Choice label="Unidade" list={unitList} value={draft.unit} pick={(unit) => set({ unit })} />
      <Field
        label="Data escrita no rótulo (opcional). Use DD/MM/AAAA ou MM/AAAA"
        value={draft.label}
        max={10}
        change={(label) => set({ label })}
      />
      {draft.openedOn ? (
        <View style={{ gap: 8 }}>
          <Text style={s.text}>{openedText(draft.openedOn)}</Text>
          <Btn t="Não está aberto" go={() => set({ openedOn: null })} />
        </View>
      ) : (
        <Btn t="Abri hoje" label="Marcar que abri hoje" go={() => set({ openedOn: today })} />
      )}
      <Field label="Anotação (opcional)" value={draft.note} max={MAX_NOTE} change={(note) => set({ note })} />
      <FoodLink draft={draft} set={set} />
      {!!error && (
        <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 15 }}>
          {error}
        </Text>
      )}
      <Btn
        t="Salvar item"
        on
        go={() => {
          try {
            save(draft);
          } catch (e) {
            fail(problem(e));
          }
        }}
      />
      <View style={s.row}>
        <Btn t="Cancelar" label="Cancelar a edição" go={close} />
        <Btn t="Excluir" label={"Excluir " + item.name} danger go={remove} />
      </View>
    </View>
  );
}

function Line({
  item,
  today,
  place,
  refused,
  finish,
  edit,
  eat,
}: {
  item: Item;
  today: string;
  place?: boolean;
  refused?: string;
  finish: () => void;
  edit: () => void;
  // Only for an item linked to the table.
  eat?: () => void;
}) {
  const label = labelState(item.labelDate, today),
    amount = amountText(item);
  return (
    <View style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}>
      <Text style={s.h}>{item.name}</Text>
      {(place || !!amount) && <Text style={s.text}>{[place && places[item.place], amount].filter(Boolean).join(" · ")}</Text>}
      <Text style={label.soon ? { color: c.orange, fontSize: 14, lineHeight: 20 } : s.muted}>{label.text}</Text>
      {!!item.openedOn && <Text style={s.muted}>{openedText(item.openedOn)}</Text>}
      {!!item.note && <Text style={s.muted}>{item.note}</Text>}
      {!!refused && (
        <Text style={{ color: c.red, fontSize: 14, lineHeight: 20 }}>Não foi aceito pela conta: {refused} Edite ou exclua.</Text>
      )}
      <View style={s.row}>
        <Btn t="Acabou" label={"Acabou: " + item.name} go={finish} />
        <Btn t="Editar" label={"Editar " + item.name} go={edit} />
        {/* A past date does not count as available. */}
        {eat && !label.past && <Btn t="Pôr no diário" label={"Pôr no diário: " + item.name} go={eat} />}
      </View>
    </View>
  );
}

/** What the person says is at home. Nothing here tells whether a food is good to eat. */
export function PantryScreen({ db, back }: { db: TrainingService; back: () => void }) {
  const [, redraw] = useState(0),
    [typed, type] = useState(""),
    [place, pickPlace] = useState<Place>("fridge"),
    [repeat, includeRepeated] = useState(false),
    [listening, listen] = useState(false);
  const [shown, filter] = useState<Place | "all">("all"),
    [query, search] = useState("");
  const [editing, edit] = useState<Item | null>(null),
    [dirty, touch] = useState(false),
    [leaving, leave] = useState(false),
    [eating, eat] = useState<Food | null>(null);
  const [message, say] = useState(""),
    [undo, offer] = useState<Item | null>(null),
    [error, fail] = useState(""),
    [offline, setOffline] = useState(false),
    [busy, lock] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const today = dayOf(new Date()),
    book = db.pantry.read(),
    items = atHome(book.items),
    first = lookFirst(book.items, today),
    gone = finished(book.items);
  async function refresh() {
    lock(true);
    try {
      await db.pantry.refresh();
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
  const unsaved = !!typed.trim() || dirty;
  // An old message must not stay next to a new one, or wait here until the next visit.
  const quiet = () => {
    say("");
    offer(null);
    fail("");
  };
  // This screen stays mounted, so an open editor would still be there on the next visit.
  const drop = () => {
    type("");
    close();
    leave(false);
    quiet();
    back();
  };
  const exit = () => {
    Keyboard.dismiss();
    if (unsaved && !leaving) {
      leave(true);
      scroll.current?.scrollTo({ y: 0, animated: false });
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
  const change = (action: () => void, done: string, before?: Item) => {
    quiet();
    try {
      action();
      say(done);
      offer(before ?? null);
      return true;
    } catch (e) {
      fail(problem(e));
      return false;
    }
  };
  const close = () => {
    edit(null);
    touch(false);
  };

  // Removed on another device while it was being edited.
  const lost = !!editing && !items.some((x) => x.id === editing.id);
  useEffect(() => {
    if (!lost) return;
    close();
    quiet();
    fail("O item que você editava foi tirado da lista em outro aparelho.");
  }, [lost]);

  let list: ReturnType<typeof entries> = [];
  if (typed.trim()) list = entries(typed, book.items, place);
  const fresh = repeat ? list : list.filter((x) => !x.repeated),
    repeated = list.filter((x) => x.repeated).length;
  const add = () => {
    Keyboard.dismiss();
    if (
      change(
        () => db.pantry.add(fresh, place),
        (fresh.length === 1 ? "1 item guardado" : fresh.length + " itens guardados") + " em " + places[place] + ".",
      )
    ) {
      type("");
      includeRepeated(false);
    }
  };
  const line = (item: Item, withPlace = false) => {
    const linked = foods.find((x) => x.id === item.foodId);
    return editing?.id === item.id ? (
      <Editor
        key={item.id}
        item={editing}
        today={today}
        touched={touch}
        close={close}
        save={(draft) => {
          db.pantry.edit(item.id, contentOf(draft));
          close();
          change(() => {}, "Item salvo.");
        }}
        remove={() => {
          if (change(() => db.pantry.remove(item.id), item.name + " foi excluído.", item)) close();
        }}
      />
    ) : (
      <Line
        key={item.id}
        item={item}
        today={today}
        place={withPlace}
        refused={book.queue.find((j) => j.id === item.id)?.refused}
        finish={() => change(() => db.pantry.finish(item.id), item.name + " saiu da lista.", item)}
        edit={() => {
          // Opening another would drop what was typed in this one.
          if (dirty) return fail("Salve ou cancele a edição de " + editing!.name + " antes de abrir outro item.");
          touch(false);
          edit(item);
        }}
        eat={linked && (() => eat(linked))}
      />
    );
  };
  const found = items.filter((x) => !query.trim() || matches(x, query));
  const groups = placeKeys
    .filter((k) => shown === "all" || shown === k)
    .map((k) => ({ k, rows: found.filter((x) => x.place === k && !first.includes(x)) }))
    .filter((x) => x.rows.length);
  const firstShown = first.filter((x) => found.includes(x) && (shown === "all" || shown === x.place));

  return (
    <View style={s.root}>
      <View style={s.bar}>
        <View style={s.row}>
          <Btn t="‹" label="Voltar" go={exit} />
          <View style={s.grow}>
            <Text style={s.tag}>NUTRIÇÃO</Text>
            <Text accessibilityRole="header" style={s.h}>
              O que tenho em casa
            </Text>
          </View>
        </View>
        {leaving && unsaved && (
          <View accessibilityLiveRegion="assertive" style={{ gap: 8 }}>
            <Text style={s.text}>Há algo digitado que ainda não foi salvo.</Text>
            <View style={s.row}>
              <Btn t="Continuar aqui" on go={() => leave(false)} />
              <Btn
                t="Sair sem salvar"
                danger
                go={drop}
              />
            </View>
          </View>
        )}
        {!!message && (
          <View style={s.row}>
            <Text accessibilityLiveRegion="polite" style={[s.grow, { color: c.green, fontSize: 15 }]}>
              {message}
            </Text>
            {undo && (
              <Btn
                t="Desfazer"
                label={"Desfazer: " + undo.name + " volta para a lista"}
                go={() => change(() => db.pantry.restore(undo), undo.name + " voltou para a lista.")}
              />
            )}
          </View>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
            {error}
          </Text>
        )}
        {!!book.queue.length && (
          <Text style={{ color: c.orange, fontSize: 14 }}>
            {book.queue.length === 1
              ? "1 alteração salva neste aparelho aguarda envio."
              : book.queue.length + " alterações salvas neste aparelho aguardam envio."}
          </Text>
        )}
      </View>
      <ScrollView ref={scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {offline && (
          <View style={{ gap: 8 }}>
            <Text style={s.muted}>Não foi possível atualizar agora. Você vê a cópia deste aparelho e pode continuar usando.</Text>
            <Btn t={busy ? "Atualizando…" : "Tentar novamente"} off={busy} go={() => void refresh()} />
          </View>
        )}
        <View style={s.card}>
          <Text style={s.tag}>GUARDAR ITENS</Text>
          <Field
            label="O que você tem? Separe por vírgula, por exemplo: ovos, 2 kg de arroz, leite"
            value={typed}
            max={MAX_TYPED}
            change={(x) => {
              type(x);
              leave(false);
              fail("");
            }}
          />
          <Dictate
            label="Ditar os itens. Diga vírgula entre um e outro"
            add={(text) => type((old) => appended(old, text, MAX_TYPED))}
            live={listen}
          />
          <Choice label="Guardar em" list={placeList} value={place} pick={pickPlace} />
          {!!list.length && (
            <View style={{ gap: 6 }}>
              <Text style={s.muted}>Confira antes de guardar em {places[place]}:</Text>
              {list.map((x, i) => (
                <Text key={i} style={x.repeated && !repeat ? s.muted : s.text}>
                  • {x.name}
                  {x.amount !== null ? " · " + amountText(x) : ""}
                  {x.repeated ? (repeat ? " · repetido" : " · já está na lista, não será repetido") : ""}
                </Text>
              ))}
              {!!repeated && (
                <Btn
                  t={repeat ? "Não repetir" : "Guardar também os repetidos"}
                  go={() => includeRepeated(!repeat)}
                />
              )}
            </View>
          )}
          <Btn
            t={fresh.length > 1 ? "Guardar " + fresh.length + " itens" : "Guardar"}
            on
            off={!fresh.length || listening}
            go={add}
          />
        </View>

        {!!items.length && (
          <>
            <Choice
              label="Mostrar"
              list={[["all", "Tudo (" + items.length + ")"], ...placeKeys.map((k): [Place, string] => [k, places[k] + " (" + items.filter((x) => x.place === k).length + ")"])]}
              value={shown}
              pick={filter}
            />
            {(items.length > 10 || !!query) && <Field label="Procurar na lista" value={query} max={60} change={search} />}
          </>
        )}
        {!!firstShown.length && (
          <View style={[s.card, { borderColor: c.orange }]}>
            <Text style={[s.tag, { color: c.orange }]}>OLHE PRIMEIRO</Text>
            <Text style={s.muted}>Pela data que você digitou, já passou ou faltam até 3 dias.</Text>
            {firstShown.map((x) => line(x, true))}
          </View>
        )}
        {groups.map(({ k, rows }) => (
          <View key={k} style={s.card}>
            <Text accessibilityRole="header" style={s.tag}>
              {places[k].toUpperCase()}
            </Text>
            {rows.map((x) => line(x))}
          </View>
        ))}
        {!items.length && <Text style={s.muted}>Sua lista está vazia. Só o nome é obrigatório.</Text>}
        {!!items.length && !groups.length && !firstShown.length && <Text style={s.muted}>Nenhum item aqui.</Text>}

        {!!gone.length && (
          <View style={s.card}>
            <Text style={s.tag}>ACABOU HÁ POUCO</Text>
            <Text style={s.muted}>Comprou de novo? O item volta só com o nome e o local.</Text>
            {gone.map((x) => (
              <View key={x.id} style={{ gap: 6 }}>
                <Text style={s.text}>
                  {x.name} · {places[x.place]}
                </Text>
                <View style={s.row}>
                  <Btn
                    t="Comprei de novo"
                    label={"Comprei de novo: " + x.name}
                    go={() => change(() => db.pantry.again(x.id), x.name + " voltou para a lista.")}
                  />
                  <Btn
                    t="Esquecer"
                    label={"Esquecer " + x.name}
                    go={() => change(() => db.pantry.remove(x.id), x.name + " foi esquecido.")}
                  />
                </View>
              </View>
            ))}
          </View>
        )}
        <View style={s.card}>
          <Text style={s.tag}>SOBRE ESTA LISTA</Text>
          <Text style={s.muted}>
            O app não sabe se um alimento está bom para comer. Ele só compara a data que você digitou. Confira o rótulo e
            como o alimento foi guardado.
          </Text>
          <Text style={s.muted}>
            A lista fica neste aparelho e na sua conta. Registrar uma refeição não muda as quantidades daqui.
          </Text>
        </View>
      </ScrollView>
      {eating && (
        <MealEditor
          food={eating}
          day={today}
          rows={db.meals.read().rows}
          favorites={db.meals.read().favorites}
          close={() => eat(null)}
          save={(dish, at, source, adjusted) => {
            // Errors stay inside the editor, with what was typed.
            db.meals.add(dish, at, source, adjusted);
            eat(null);
            quiet();
            say("Refeição salva no diário. Sua lista não mudou." + completeNote(db.meals.read().completeDays, [dayOf(at)]));
          }}
        />
      )}
    </View>
  );
}
