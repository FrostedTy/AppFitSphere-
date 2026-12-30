import React from "react";
import { Text } from "react-native";
import { s } from "./PlanEditor";
import type { TrainingService } from "../services/training";
export const erasePhotos = async (_: TrainingService) => {};
export function PrivatePhotos(_: { db: TrainingService }) {
  return (
    <Text style={s.muted}>
      Fotos privadas ficam somente no aplicativo nativo deste aparelho. A versão web não recebe nem exibe
      imagens corporais.
    </Text>
  );
}
