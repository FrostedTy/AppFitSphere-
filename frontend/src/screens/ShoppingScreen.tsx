import React, { useEffect, useState } from "react";
import { Keyboard, Pressable, ScrollView, Share, Text, View } from "react-native";
import { Dictate } from "../components/Dictate";
import { Choice, ListBar, OfflineNote, placeList, problem, Refused, unitList, useItemList } from "../components/ItemList";
import { Btn, Field, s } from "../components/PlanEditor";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { appended } from "../utils/dictation";
import { homeNotes } from "../utils/home-match";
import { dayOf } from "../utils/meals";
import {
  amountOf,
  amountText,
  contentOf,
  draftOf,
  MAX_NAME,
  MAX_NOTE,
  MAX_TYPED,
  placeFor,
  places,
  shareText,
  shopRows,
  toBuy,
  type Draft,
  type Item,
} from "../utils/pantry";

function Editor({
  item,
  touched,
  save,
  remove,
  close,
}: {
  item: Item;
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
      <Field label="Quantidade (opcional)" value={draft.amount} max={9} num change={(amount) => set({ amount })} />
      <Choice label="Unidade" list={unitList} value={draft.unit} pick={(unit) => set({ unit })} />
      <Field label="Anotação (opcional), por exemplo: marca" value={draft.note} max={MAX_NOTE} change={(note) => set({ note })} />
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
  note,
  refused,
  toggle,
  edit,
}: {
  item: Item;
  // What the person said that is already at home.
  note: string;
  refused?: string;
  toggle: () => void;
  edit: () => void;
}) {
  const done = item.state === "cart",
    amount = amountText(item);
  return (
    <View style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
      <View style={[s.row, { flexWrap: "nowrap" }]}>
        <Pressable
          accessibilityRole="checkbox"
          aria-checked={done}
          accessibilityLabel={item.name + (amount ? ", " + amount : "") + ", no carrinho"}
          onPress={toggle}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: 56,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            opacity: pressed ? 0.72 : 1,
          })}
        >
          <Text style={{ color: done ? c.green : c.muted, fontSize: 24 }}>{done ? "✓" : "○"}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[s.h, done && { color: c.muted, textDecorationLine: "line-through" }]}>{item.name}</Text>
            {!!amount && <Text style={s.text}>{amount}</Text>}
          </View>
        </Pressable>
        <Btn t="Editar" label={"Editar " + item.name} go={edit} />
      </View>
      {!!item.note && <Text style={s.muted}>{item.note}</Text>}
      {!done && !!note && <Text style={s.muted}>{note}</Text>}
      <Refused text={refused} />
    </View>
  );
}

/** What is missing at home. Storing what was bought moves each item to the other list. */
export function ShoppingScreen({ db, back }: { db: TrainingService; back: () => void }) {
  const [typed, type] = useState(""),
    [listening, listen] = useState(false),
    [editing, edit] = useState<Item | null>(null),
    [dirty, touch] = useState(false);
  // While storing, what the person changed in each item. Nothing is saved before the confirmation.
  const [storing, store] = useState<Record<string, Partial<Draft>> | null>(null);
  const book = db.pantry.read(),
    { buy, cart } = toBuy(book.items),
    notes = homeNotes(book.items, dayOf(new Date()));
  const close = () => {
    edit(null);
    touch(false);
  };
  const list = useItemList({
    store: db.pantry,
    db,
    back,
    unsaved: !!typed.trim() || dirty,
    clear: () => {
      type("");
      close();
      store(null);
    },
    inner: () => {
      if (!storing) return false;
      store(null);
      list.quiet();
      return true;
    },
  });
  const { change } = list;

  // Removed or stored on another device while it was being edited.
  const lost = !!editing && ![...buy, ...cart].some((x) => x.id === editing.id);
  useEffect(() => {
    if (!lost) return;
    close();
    list.quiet();
    list.fail("O item que você editava saiu da lista em outro aparelho.");
  }, [lost]);

  const rows = typed.trim() ? shopRows(typed, book.items) : [],
    useful = rows.filter((x) => !x.id || x.added);
  const add = () => {
    Keyboard.dismiss();
    if (change(() => db.pantry.buy(useful), useful.length === 1 ? "1 item na lista." : useful.length + " itens na lista.")) type("");
  };
  const line = (item: Item) =>
    editing?.id === item.id ? (
      <Editor
        key={item.id}
        item={editing}
        touched={touch}
        close={close}
        save={(draft) => {
          db.pantry.edit(item.id, contentOf(draft));
          close();
          change(() => {}, "Item salvo.");
        }}
        remove={() => {
          if (change(() => db.pantry.remove(item.id), item.name + " foi excluído.", [item])) close();
        }}
      />
    ) : (
      <Line
        key={item.id}
        item={item}
        note={notes(item.name)}
        refused={book.queue.find((j) => j.id === item.id)?.refused}
        toggle={() => {
          const next = item.state === "cart" ? "buy" : "cart";
          change(() => db.pantry.move(item.id, next), item.name + (next === "cart" ? " está no carrinho." : " voltou para a lista."));
        }}
        edit={() => {
          // Opening another would drop what was typed in this one.
          if (dirty) return list.fail("Salve ou cancele a edição de " + editing!.name + " antes de abrir outro item.");
          touch(false);
          edit(item);
        }}
      />
    );

  const draftFor = (item: Item): Draft => ({ ...draftOf(item), place: placeFor(item, book.items), ...storing?.[item.id] });
  const setDraft = (id: string, x: Partial<Draft>) => {
    store((old) => ({ ...old, [id]: { ...old?.[id], ...x } }));
    list.fail("");
  };
  const finish = () => {
    Keyboard.dismiss();
    const before = cart;
    const done = change(
      () =>
        db.pantry.store(
          cart.map((item) => {
            const { place, amount, unit } = draftFor(item);
            if (!place) throw Error("Escolha o local de " + item.name + ".");
            try {
              return { id: item.id, place, ...amountOf(amount, unit) };
            } catch (e) {
              throw Error(item.name + ": " + (e as Error).message);
            }
          }),
        ),
      cart.length === 1 ? "1 item guardado em casa." : cart.length + " itens guardados em casa.",
      before,
    );
    if (done) store(null);
    list.top();
  };

  return (
    <View style={s.root}>
      <ListBar title={storing ? "Guardar em casa" : "Lista de compras"} list={list} />
      <ScrollView ref={list.scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {storing ? (
          <>
            <Text style={s.text}>Confira o que você comprou. Cada item sai das compras e entra em O que tenho em casa.</Text>
            {cart.length > 1 && (
              <View style={s.card}>
                <Text style={s.muted}>Pôr todos no mesmo local</Text>
                <Choice
                  label="Todos em"
                  list={placeList}
                  value={null}
                  pick={(place) => cart.forEach((x) => setDraft(x.id, { place }))}
                />
              </View>
            )}
            {cart.map((item) => {
              const draft = draftFor(item);
              return (
                <View key={item.id} style={s.card}>
                  <Text style={s.h}>{item.name}</Text>
                  <Choice
                    label={"Guardar " + item.name + " em"}
                    list={placeList}
                    value={draft.place}
                    pick={(place) => setDraft(item.id, { place })}
                  />
                  <Field
                    label={"Quantidade de " + item.name + " (opcional)"}
                    value={draft.amount}
                    max={9}
                    num
                    change={(amount) => setDraft(item.id, { amount })}
                  />
                  <Choice label={"Unidade de " + item.name} list={unitList} value={draft.unit} pick={(unit) => setDraft(item.id, { unit })} />
                </View>
              );
            })}
            {!cart.length && <Text style={s.muted}>Nenhum item no carrinho.</Text>}
            <Text style={s.muted}>A data do rótulo é opcional. Você pode pôr depois, em O que tenho em casa.</Text>
            <Btn t={cart.length > 1 ? "Guardar " + cart.length + " itens" : "Guardar"} on off={!cart.length} go={finish} />
            <Btn t="Voltar para as compras" go={list.exit} />
          </>
        ) : (
          <>
            <OfflineNote list={list} />
            <View style={s.card}>
              <Text style={s.tag}>ANOTAR ITENS</Text>
              <Field
                label="O que falta? Separe por vírgula, por exemplo: 1 kg de arroz, café, 12 ovos"
                value={typed}
                max={MAX_TYPED}
                change={(x) => {
                  type(x);
                  list.leave(false);
                  list.fail("");
                }}
              />
              <Dictate
                label="Ditar as compras. Diga vírgula entre um item e outro"
                add={(text) => type((old) => appended(old, text, MAX_TYPED))}
                live={listen}
              />
              {!!rows.length && (
                <View style={{ gap: 6 }}>
                  <Text style={s.muted}>Confira antes de anotar:</Text>
                  {rows.map((x, i) => (
                    <View key={i}>
                      <Text style={x.id && !x.added ? s.muted : s.text}>
                        • {x.name}
                        {x.amount === null ? "" : " · " + amountText(x)}
                        {x.added ? " no total, com mais " + amountText({ amount: x.added, unit: x.unit }) : x.id ? " · já está na lista" : ""}
                      </Text>
                      {!!notes(x.name) && <Text style={s.muted}>{notes(x.name)}</Text>}
                    </View>
                  ))}
                </View>
              )}
              <Btn
                t={useful.length > 1 ? "Anotar " + useful.length + " itens" : "Anotar"}
                on
                off={!useful.length || listening}
                go={add}
              />
            </View>

            {!!cart.length && (
              <Btn
                t={"Guardar em casa (" + cart.length + ")"}
                label={"Guardar em casa o que está no carrinho: " + cart.length + (cart.length === 1 ? " item" : " itens")}
                on
                go={() => {
                  if (dirty) return list.fail("Salve ou cancele a edição de " + editing!.name + " antes de guardar.");
                  close();
                  list.quiet();
                  store({});
                  list.top();
                }}
              />
            )}
            {!!buy.length && (
              <View style={s.card}>
                <Text accessibilityRole="header" style={s.tag}>
                  FALTA COMPRAR ({buy.length})
                </Text>
                {buy.map(line)}
              </View>
            )}
            {!!cart.length && (
              <View style={s.card}>
                <Text accessibilityRole="header" style={s.tag}>
                  NO CARRINHO ({cart.length})
                </Text>
                {cart.map(line)}
              </View>
            )}
            {!buy.length && !cart.length && <Text style={s.muted}>Sua lista está vazia. Só o nome é obrigatório.</Text>}
            {!!buy.length && (
              <Btn
                t="Enviar como texto"
                label="Enviar a lista como texto por outro aplicativo. Você escolhe para quem"
                go={() => {
                  // Opens the system sheet. Nothing leaves the app before the person chooses where.
                  Share.share({ message: shareText(buy) }).catch(() => list.fail("Não foi possível abrir o envio neste aparelho."));
                }}
              />
            )}
            <View style={s.card}>
              <Text style={s.tag}>SOBRE ESTA LISTA</Text>
              <Text style={s.muted}>
                O app soma só o mesmo nome na mesma unidade. Ele não troca gramas por unidades e não sabe o tamanho da embalagem.
              </Text>
              <Text style={s.muted}>
                A lista fica neste aparelho e na sua conta. Ao enviar como texto, vão só os nomes e as quantidades do que falta comprar.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
