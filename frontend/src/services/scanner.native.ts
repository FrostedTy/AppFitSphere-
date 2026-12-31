import { CameraView } from "expo-camera";
import { Platform } from "react-native";

/** Google's reader opens on its own screen, so the app neither asks for the camera nor receives images. */
export const canScan = () => Platform.OS === "android" && CameraView.isModernBarcodeScannerAvailable;

/** The number read, or null when the person closes the reader. */
export function scanBarcode(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const reading = CameraView.onModernBarcodeScanned(({ data }) => finish(() => resolve(data)));
    const finish = (end: () => void) => {
      reading.remove();
      end();
    };
    CameraView.launchScanner({ barcodeTypes: ["ean13", "ean8", "upc_a", "itf14"] }).then(
      // The number comes in an event sent just before this. The wait is a safety net.
      () => setTimeout(() => finish(() => resolve(null)), 2000),
      (error: { code?: string; message?: string }) =>
        finish(() =>
          /cancel/i.test(error?.code + " " + error?.message)
            ? resolve(null)
            : reject(Error("Não foi possível abrir o leitor. Digite os números do código.")),
        ),
    );
  });
}
