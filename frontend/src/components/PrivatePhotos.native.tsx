import React, { useMemo } from "react";
import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import {
  AESEncryptionKey,
  AESKeySize,
  AESSealedData,
  aesEncryptAsync,
  aesDecryptAsync,
} from "expo-crypto";
import * as Secure from "expo-secure-store";
import { PhotoGallery } from "./PhotoGallery";
import { vault } from "../utils/vault";
import type { BodyRow } from "../utils/body";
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
// The image tools leave plain copies in the cache. Nothing outside it is ever deleted here.
function discard(paths: (string | undefined)[]) {
  for (const path of paths)
    if (path && path.startsWith(Paths.cache.uri.replace(/\/?$/, "/"))) {
      const f = new File(path);
      if (f.exists) f.delete();
    }
}
async function jpeg(source: Parameters<typeof ImageManipulator.manipulate>[0], width?: number, height?: number) {
  const context = ImageManipulator.manipulate(source);
  if (width || height) context.resize({ width, height });
  const picture = await context.renderAsync();
  const { uri, base64 } = await picture.saveAsync({
    compress: 0.8,
    format: SaveFormat.JPEG,
    base64: true,
  });
  discard([uri]);
  return { picture, base64 };
}
const thumbWidth = 300;
const shrink = async (image: string) =>
  (await jpeg("data:image/jpeg;base64," + image, thumbWidth)).base64;
async function pick(camera: boolean) {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted)
    throw Error("Câmera não autorizada.");
  const result = await (camera ? Picker.launchCameraAsync : Picker.launchImageLibraryAsync)({
    mediaTypes: ["images"],
    exif: false,
    quality: 1,
  });
  if (result.canceled) return;
  const { uri, width, height } = result.assets[0];
  try {
    const large = Math.max(width, height) > 1440;
    const { picture, base64 } = await jpeg(
      uri,
      large && width > height ? 1440 : undefined,
      large && width <= height ? 1440 : undefined,
    );
    if (!base64) throw Error("Foto indisponível.");
    // A photo without a thumbnail still works, so its failure does not block saving.
    const thumb = await jpeg(picture, thumbWidth).catch(() => undefined);
    return { image: base64, thumb: thumb?.base64 };
  } finally {
    discard([uri]);
  }
}
export function PrivatePhotos({ db, rows }: { db: TrainingService; rows: BodyRow[] }) {
  const store = useMemo(() => privateStore(db), [db]);
  return <PhotoGallery db={db} rows={rows} store={store} pick={pick} shrink={shrink} />;
}
