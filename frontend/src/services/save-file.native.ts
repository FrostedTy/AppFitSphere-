import { Directory } from "expo-file-system";
import type { Save } from "./save-file";

// The person picks the folder in the system screen, so the app needs no storage permission.
export async function chooseDestination(): Promise<Save | null> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (e) {
    const { code, message } = e as { code?: string; message?: string };
    if (/cancel/i.test(code + " " + message)) return null;
    throw e;
  }
  return (name, content) => {
    const file = folder.createFile(name, "application/json");
    try {
      file.write(content);
    } catch (e) {
      // An incomplete file could be mistaken for the whole data.
      file.delete();
      throw e;
    }
  };
}
