import React from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors as c } from "../theme";

export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background },
  body: { padding: 16, gap: 14, paddingBottom: 48 },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  bar: { padding: 14, borderColor: c.border, borderBottomWidth: 1, gap: 8 },
  card: {
    backgroundColor: c.surface,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: c.border,
    gap: 12,
  },
  button: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 13,
    paddingVertical: 10,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 13,
    backgroundColor: c.raised,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: c.text,
    fontSize: 16,
    borderWidth: 1,
    borderRadius: 12,
    borderColor: c.border,
    backgroundColor: c.background,
  },
  title: { color: c.text, fontWeight: "900", fontSize: 25 },
  h: { color: c.text, fontSize: 18, fontWeight: "800" },
  tag: { color: c.green, fontSize: 12, fontWeight: "900", letterSpacing: 1.3 },
  muted: { color: c.muted, fontSize: 14, lineHeight: 20 },
  text: { color: c.text, fontSize: 15, fontWeight: "600" },
  grow: { flexGrow: 1, flexBasis: 120, gap: 6 },
});
export function Btn({
  t,
  go,
  on = false,
  off = false,
  danger = false,
  label,
}: {
  t: string;
  go: () => void;
  on?: boolean;
  off?: boolean;
  danger?: boolean;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? t}
      accessibilityState={{ disabled: off, selected: on }}
      disabled={off}
      onPress={go}
      style={({ pressed }) => [
        s.button,
        on && { backgroundColor: c.green, borderColor: c.green },
        { opacity: off ? 0.44 : pressed ? 0.72 : 1 },
      ]}
    >
      <Text style={[s.text, { color: on ? c.background : danger ? c.red : c.text, textAlign: "center" }]}>
        {t}
      </Text>
    </Pressable>
  );
}
export function Field({
  label,
  value,
  change,
  max = 2000,
  num = false,
}: {
  label: string;
  value?: string | null;
  change: (x: string) => void;
  max?: number;
  num?: boolean;
}) {
  return (
    <View style={num ? s.grow : { gap: 6 }}>
      <Text style={s.muted}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={String(value ?? "")}
        style={s.input}
        keyboardType={num ? "decimal-pad" : "default"}
        maxLength={max}
        onChangeText={change}
        multiline={!num && max > 120}
      />
    </View>
  );
}
