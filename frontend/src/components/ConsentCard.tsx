import React from "react";
import { Text, View } from "react-native";
import { consents, type Purpose } from "../utils/consents";
import { Btn, s } from "./PlanEditor";

export function ConsentCard({
  purpose,
  go,
  off = false,
  note,
  children,
}: {
  purpose: Purpose;
  go: () => void;
  off?: boolean;
  note?: string;
  // Shown right above the button, for a confirmation it depends on.
  children?: React.ReactNode;
}) {
  return (
    <View style={s.card}>
      <Text style={s.tag}>SUA AUTORIZAÇÃO</Text>
      {consents[purpose].text.split("\n").map((x) => (
        <Text key={x} style={s.text}>
          {x}
        </Text>
      ))}
      {!!note && <Text style={s.muted}>{note}</Text>}
      {children}
      <Btn t="Li e autorizo" off={off} go={go} />
    </View>
  );
}
