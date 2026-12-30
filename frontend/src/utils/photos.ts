import { localTime, type BodyRow } from "./body.ts";
import type { Photo } from "./vault";
export const angles = ["Frontal", "Lateral", "Posterior"];
export type Shot = Omit<Photo, "image"> & { broken?: boolean };
const day = (iso: string) => localTime(new Date(iso)).slice(0, 10);
export const newest = <T extends { date: string }>(rows: T[]) =>
  [...rows].sort((a, b) => b.date.localeCompare(a.date));
export const showDate = (iso: string) => day(iso).split("-").reverse().join("/");
export const showTime = (iso: string) => showDate(iso) + " às " + localTime(new Date(iso)).slice(11);
// Only a weight recorded on the same local day counts. With several, the one closest to the photo.
export function dayWeight(rows: Pick<BodyRow, "measuredAt" | "weightKg">[], iso: string): number | null {
  const far = (x: { measuredAt: string }) => Math.abs(+new Date(x.measuredAt) - +new Date(iso));
  const same = rows.filter((x) => x.weightKg != null && day(x.measuredAt) === day(iso));
  return same.sort((a, b) => far(a) - far(b))[0]?.weightKg ?? null;
}
// Calendar days, so a daylight saving change or the time of the photo does not alter the count.
export function gap(a: string, b: string) {
  const at = (iso: string) => Date.parse(day(iso) + "T00:00:00Z");
  const days = Math.abs(at(b) - at(a)) / 86400000;
  return days === 0 ? "No mesmo dia" : days === 1 ? "1 dia entre as fotos" : days + " dias entre as fotos";
}
