import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, View, Text, AppState } from "react-native";
import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import {
  AESEncryptionKey,
  AESKeySize,
  AESSealedData,
  aesEncryptAsync,
  aesDecryptAsync,
  randomUUID,
} from "expo-crypto";
import * as Secure from "expo-secure-store";
import { s, Btn, Field } from "./PlanEditor";
import { vault, type Photo } from "../utils/vault";
import { instant, localTime } from "../utils/body";
import type { TrainingService } from "../services/training";

const file = (id: string) => new File(Paths.document, id + ".bin");
const options = { keychainAccessible: Secure.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const aad = (id: string) => ({ additionalData: new TextEncoder().encode(id) });
function privateStore(db: TrainingService) {
  return vault(db, db.owner, {
    async put(id, data) {
      const key = await AESEncryptionKey.generate(AESKeySize.AES256);
      const encrypted = await aesEncryptAsync(data, key, {
        ...aad(id),
        nonce: { length: 12 },
        tagLength: 16,
      });
      await Secure.setItemAsync(id, await key.encoded("base64"), options);
      const f = file(id);
      f.create();
      f.write(await encrypted.combined());
      await aesDecryptAsync(AESSealedData.fromCombined(await f.bytes()), key, aad(id));
    },
    async get(id) {
      const raw = await Secure.getItemAsync(id);
      if (!raw) throw Error("Chave local indisponível.");
      return aesDecryptAsync(
        AESSealedData.fromCombined(await file(id).bytes()),
        await AESEncryptionKey.import(raw, "base64"),
        aad(id),
      );
    },
    async erase(id) {
      await Secure.deleteItemAsync(id);
      const f = file(id);
      if (f.exists) f.delete();
    },
  });
}
export const erasePhotos = (db: TrainingService) => privateStore(db).destroy();
async function pick(camera: boolean) {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted)
    throw Error("Câmera não autorizada.");
  const result = await (camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync)({
    mediaTypes: ["images"],
    exif: false,
    quality: 1,
  });
  if (result.canceled) return;
  const asset = result.assets[0];
  let output: string | undefined;
  try {
    const context = ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > 1440)
      context.resize(asset.width > asset.height ? { width: 1440 } : { height: 1440 });
    const picture = await context.renderAsync();
    const image = await picture.saveAsync({ compress: 0.8, format: SaveFormat.JPEG, base64: true });
    output = image.uri;
    return image.base64;
  } finally {
    for (const path of [output, asset.uri])
      if (path && path.startsWith(Paths.cache.uri.replace(/\/?$/, "/"))) {
        const f = new File(path);
        if (f.exists) f.delete();
      }
  }
}
export function PrivatePhotos({ db }: { db: TrainingService }) {
  const storage = useMemo(() => privateStore(db), [db]);
  // Kept with the photos, only on this device. Opening them still takes a tap each time.
  const [accepted, accept] = useState(() => db.read<{ version: number; at: string }>("photos-consent"));
  const [allowed, allow] = useState(false),
    [leaving, leave] = useState(false),
    [photos, set] = useState<Omit<Photo, "image">[]>([]),
    [selected, select] = useState<Photo[]>([]),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const [position, pos] = useState("Frontal"),
    [note, notes] = useState(""),
    [date, when] = useState(() => localTime()),
    [image, preview] = useState<string>(),
    [deleting, ask] = useState<string>();
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    const sub = AppState.addEventListener("change", (v) => {
      active.current = v === "active";
      if (!active.current) {
        select([]);
        preview(undefined);
      }
    });
    return () => {
      active.current = false;
      sub.remove();
    };
  }, []);
  async function task(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      await fn();
    } catch {
      fail("Falha ao acessar a foto. Confira data, permissão, chave e armazenamento local.");
    } finally {
      lock(false);
    }
  }
  async function list() {
    await storage.recover();
    const all = [];
    for (const id of storage.ids()) {
      try {
        const { image, ...p } = await storage.read(id);
        all.push(p);
      } catch {
        all.push({ id, date: "", position: "Arquivo indisponível", note: "" });
      }
    }
    set(all.sort((a, b) => b.date.localeCompare(a.date)));
  }
  return (
    <View style={s.card}>
      <Text style={s.tag}>FOTOS PRIVADAS</Text>
      <Text style={s.muted}>
        Apenas neste aparelho, sem envio nem backup em nuvem. Desinstalar ou perder a chave pode apagar o
        acesso. A galeria de origem e suas cópias ficam fora do app. Use apenas imagens que deseja manter
        aqui.
      </Text>
      {!!error && (
        <Text accessibilityRole="alert" style={s.text}>
          {error}
        </Text>
      )}
      {!allowed ? (
        <Btn
          t={accepted ? "Abrir minhas fotos" : "Concordo e quero abrir minhas fotos"}
          go={() =>
            void task(async () => {
              if (!accepted) {
                const value = { version: 1, at: new Date().toISOString() };
                db.write("photos-consent", value);
                accept(value);
              }
              allow(true);
              await list();
            })
          }
        />
      ) : (
        <>
          <View pointerEvents={busy ? "none" : "auto"} style={{ gap: 12 }}>
            {busy && <Text style={s.text}>Processando no aparelho…</Text>}
            <View style={s.row}>
              {["Selecionar", "Câmera"].map((t, i) => (
                <Btn
                  key={t}
                  t={t}
                  go={() =>
                    void task(async () => {
                      const data = await pick(!!i);
                      if (data && AppState.currentState === "active") preview(data);
                    })
                  }
                />
              ))}
            </View>
            {image && (
              <>
                <Image
                  accessibilityLabel="Prévia privada"
                  source={{ uri: "data:image/jpeg;base64," + image }}
                  resizeMode="contain"
                  style={{ height: 220 }}
                />
                <Field label="Data local · AAAA-MM-DD HH:MM" max={16} value={date} change={when} />
                <View style={s.row}>
                  {["Frontal", "Lateral", "Posterior"].map((x) => (
                    <Btn key={x} t={x} on={position === x} go={() => pos(x)} />
                  ))}
                </View>
                <Field label="Posição personalizada" max={40} value={position} change={pos} />
                <Field label="Nota privada" max={250} value={note} change={notes} />
                <Btn
                  t="Guardar foto no aparelho"
                  on
                  go={() =>
                    void task(async () => {
                      await storage.save({ id: randomUUID(), date: instant(date), position, note, image });
                      preview(undefined);
                      notes("");
                      await list();
                    })
                  }
                />
                <Btn t="Cancelar" go={() => preview(undefined)} />
              </>
            )}
            <Text style={s.h}>Escolha até duas datas</Text>
            {!photos.length && <Text style={s.muted}>Sem fotos locais nesta conta.</Text>}
            <View style={s.row}>
              {selected.map((p) => (
                <View key={p.id} style={s.grow}>
                  <Image
                    accessibilityLabel={p.position}
                    source={{ uri: "data:image/jpeg;base64," + p.image }}
                    resizeMode="contain"
                    style={{ height: 240 }}
                  />
                  <Text style={s.muted}>
                    {localTime(new Date(p.date))} · {p.position}
                  </Text>
                </View>
              ))}
            </View>
            {photos.map((p) => (
              <View key={p.id} style={{ gap: 8 }}>
                <Btn
                  t={p.position + " " + (p.date ? localTime(new Date(p.date)) : "")}
                  on={selected.some((x) => x.id === p.id)}
                  go={() =>
                    void task(async () => {
                      if (selected.some((x) => x.id === p.id)) select(selected.filter((x) => x.id !== p.id));
                      else {
                        const full = await storage.read(p.id);
                        if (active.current) select([...selected.slice(-1), full]);
                      }
                    })
                  }
                />
                <Text style={s.muted}>{p.note}</Text>
                {deleting === p.id ? (
                  <>
                    <Btn
                      t="Confirmar exclusão definitiva"
                      danger
                      go={() =>
                        void task(async () => {
                          await storage.remove(p.id);
                          select([]);
                          ask(undefined);
                          await list();
                        })
                      }
                    />
                    <Btn t="Cancelar" go={() => ask(undefined)} />
                  </>
                ) : (
                  <Btn t="Excluir foto" danger go={() => ask(p.id)} />
                )}
              </View>
            ))}
            {leaving ? (
              <>
                <Text style={s.text}>Retirar a autorização apaga todas as fotos guardadas aqui.</Text>
                <Btn
                  t="Retirar e apagar fotos"
                  danger
                  go={() =>
                    void task(async () => {
                      await storage.destroy();
                      db.write("photos-consent", null);
                      select([]);
                      preview(undefined);
                      set([]);
                      leave(false);
                      accept(null);
                      allow(false);
                    })
                  }
                />
                <Btn t="Cancelar" go={() => leave(false)} />
              </>
            ) : (
              <Btn t="Retirar autorização" go={() => leave(true)} />
            )}
          </View>
        </>
      )}
    </View>
  );
}
