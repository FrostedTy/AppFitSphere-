// Context is provided by trusted domain code. There is no AI or remote call.
const known = (e) => e.pattern && e.muscleGroup && e.movement && e.kind && e.equipment?.length;
const visible = (e, userId) => e && !e.archivedAt && (e.official || (userId && e.ownerId === userId));
export function rankAlternatives(origin, candidates, context) {
  const {
    userId,
    available,
    excluded = [],
    restricted = [],
    unavailable = [],
    favorites = [],
    avoidPatterns = [],
    preferredEquipment = [],
    allowedDifficulties,
    goalPatterns = [],
    requireSameTracking = false,
  } = context;
  if (!userId || !visible(origin, userId) || !known(origin) || context.needsReview) return [];
  const denied = new Set([origin.id, ...excluded, ...restricted, ...unavailable]);
  return candidates
    .flatMap((e) => {
      if (
        !visible(e, userId) ||
        denied.has(e.id) ||
        !known(e) ||
        avoidPatterns.includes(e.pattern) ||
        avoidPatterns.includes(e.biomechanics?.secondaryPattern) ||
        (allowedDifficulties && !allowedDifficulties.includes(e.difficulty)) ||
        (available && e.equipment.some((k) => k !== "Peso corporal" && !available.includes(k))) ||
        (requireSameTracking && origin.tracking !== e.tracking) ||
        origin.muscleGroup !== e.muscleGroup
      )
        return [];
      const same = origin.pattern === e.pattern;
      const compatible = same && origin.kind === e.kind && origin.movement === e.movement;
      const reasons = ["Mesmo foco principal"];
      const differences = [];
      let score = 0;
      for (const [key, weight, label] of [
        ["pattern", 12, "Padrão"],
        ["movement", 6, "Movimento"],
        ["kind", 5, "Tipo"],
        ["laterality", 2, "Lateralidade"],
        ["resistance", 2, "Resistência"],
        ["tracking", 2, "Registro"],
        ["difficulty", 1, "Dificuldade"],
      ]) {
        if (e[key] && e[key] === origin[key]) {
          score += weight;
          reasons.push(label + " semelhante");
        } else differences.push(label + ": " + (e[key] ?? "desconhecido"));
      }
      if (e.biomechanics?.stability !== origin.biomechanics?.stability)
        differences.push("Apoio diferente ou desconhecido");
      if (
        e.equipment.some((k) => !origin.equipment.includes(k)) ||
        origin.equipment.some((k) => !e.equipment.includes(k))
      )
        differences.push("Equipamento diferente");
      if (e.secondary?.some((k) => origin.secondary?.includes(k))) {
        score += 2;
        reasons.push("Há músculos secundários em comum");
      }
      if (goalPatterns.includes(e.pattern)) {
        score += 2;
        reasons.push("Padrão priorizado");
      }
      if (favorites.includes(e.id)) {
        score++;
        reasons.push("Favorito");
      }
      if (e.equipment.some((k) => preferredEquipment.includes(k))) {
        score++;
        reasons.push("Equipamento preferido");
      }
      return [
        {
          id: e.id,
          score,
          compatible,
          relation: compatible ? "Padrão semelhante" : "Foco semelhante, execução diferente",
          reasons,
          differences,
          requiresLoadReview: true,
        },
      ];
    })
    .sort(
      (a, b) => Number(b.compatible) - Number(a.compatible) || b.score - a.score || a.id.localeCompare(b.id),
    );
}
