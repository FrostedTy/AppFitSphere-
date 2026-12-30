// Browser preview only. Metro resolves save-file.native.ts for Android.
export type Save = (name: string, content: string) => void;
export async function chooseDestination(): Promise<Save | null> {
  return (name, content) => {
    const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
    const link = Object.assign(document.createElement("a"), { href: url, download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
}
