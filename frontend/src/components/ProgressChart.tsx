import React, { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { Btn, s } from "./PlanEditor";
import { colors as c } from "../theme";
export const fmt = (x: number) => x.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export function Chart({
  points,
  title,
  open,
}: {
  title: string;
  points: { date: string; value: number }[];
  open?: (i: number) => void;
}) {
  const [page, setPage] = useState(0),
    [selected, select] = useState<number>();
  const current = Math.min(page, Math.max(0, Math.ceil(points.length / 6) - 1));
  const end = Math.max(0, points.length - current * 6),
    start = Math.max(0, end - 6),
    data = points.slice(start, end);
  const max = Math.max(1, ...data.map((x) => x.value));
  const k = selected != null && selected >= start && selected < end ? selected : end - 1;
  if (!points.length) return <Text style={s.muted}>Sem medições para este gráfico.</Text>;
  return (
    <View style={s.card}>
      <Text style={s.tag}>{title}</Text>
      <ScrollView horizontal contentContainerStyle={{ flexGrow: 1, gap: 4 }}>
        {data.map((p, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={p.date + " · " + fmt(p.value) + " " + title}
            accessibilityState={{ selected: k === i + start }}
            onPress={() => select(i + start)}
            style={{
              flex: 1,
              justifyContent: "flex-end",
              alignItems: "center",
              gap: 6,
              minWidth: 48,
              minHeight: 124,
            }}
          >
            <View
              style={{
                height: 100,
                justifyContent: "flex-end",
                width: "72%",
                backgroundColor: c.raised,
                borderRadius: 8,
              }}
            >
              <View
                style={{
                  height: (100 * p.value) / max,
                  borderRadius: 8,
                  backgroundColor: k === i + start ? c.green : "#699253",
                }}
              />
            </View>
            <Text style={[s.muted, { fontSize: 11 }]}>
              {k === i + start ? "✓ " : ""}
              {p.date.slice(0, 5)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {points[k] && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {points[k].date} · {fmt(points[k].value)} · {title}
        </Text>
      )}
      <Text style={s.muted}>Barras por registro, escala da página de 0 a {fmt(max)}. Sem interpolação.</Text>
      <View style={s.row}>
        {points.length > 6 && (
          <>
            <Btn t="‹ Antes" off={!start} go={() => setPage(current + 1)} />
            <Btn t="Depois ›" off={!current} go={() => setPage(current - 1)} />
          </>
        )}
        {open && points[k] && <Btn t="Ver registro" go={() => open(k)} />}
      </View>
    </View>
  );
}
