import { Platform } from "react-native";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";

// Only prepareMealPhoto creates this value, so an original picture cannot be sent by mistake.
declare const clean: unique symbol;
export type MealPhoto = { uri: string; [clean]: true };

const SIDE = 1600;

// The picker copies the camera data (place, date, phone model) even with "exif: false".
// Drawing the picture again keeps only the image. If it fails, nothing is sent.
export async function prepareMealPhoto(original: string): Promise<MealPhoto> {
  try {
    let picture = await ImageManipulator.manipulate(original).renderAsync();
    // More detail than this does not help the estimate and only spends mobile data.
    const { width, height } = picture;
    if (Math.max(width, height) > SIDE)
      picture = await ImageManipulator.manipulate(picture)
        .resize(width > height ? { width: SIDE } : { height: SIDE })
        .renderAsync();
    const { uri } = await picture.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
    return { uri } as MealPhoto;
  } finally {
    // Removes only the temporary copy made by the picker, never the gallery picture.
    if (Platform.OS !== "web" && original.startsWith(Paths.cache.uri.replace(/\/?$/, "/"))) {
      const copy = new File(original);
      if (copy.exists) copy.delete();
    }
  }
}
