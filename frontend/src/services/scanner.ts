/** Only the Android app reads codes with the camera. Everywhere else the number is typed. */
export const canScan = () => false;
export const scanBarcode = async (): Promise<string | null> => null;
