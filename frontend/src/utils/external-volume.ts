import type { Data, Exercise } from "./execution";
export function external(i: Exercise, d: Data) {
  return (
    i.mode === "Carga e repetições" &&
    !d.bodyweight &&
    d.addedKg == null &&
    d.assistanceKg == null &&
    d.weightKg != null &&
    d.repetitions != null &&
    d.repetitions > 0
  );
}
