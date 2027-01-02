import { TrainToday } from "../components/TrainToday";
import { CheckInCard } from "../components/CheckIn";
import { Image } from "react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { randomUUID } from "expo-crypto";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { dayOf, incomplete, totals } from "../utils/meals";
import { ConsentCard } from "../components/ConsentCard";
import { Btn } from "../components/PlanEditor";
import { weighings, weighNow, type Weighing } from "../utils/body";
import { granted } from "../utils/consents";
import { availableLessons } from "../services/academy";
import type { AuthUser } from "../types/auth";

import {colors as C} from "../theme";

export function DashboardScreen({
  token, training,
  user,
  onOpenNutrition,
  onOpenWorkouts,
  onProgress,
  onCheckIn,
  onPanel,
  onLearn,
  onAsk,
  onOpenReminders,
  onLogout
}: {
  training: import("../services/training").TrainingService;
  token: string;
  user: AuthUser;
  onOpenNutrition: () => void;
  onProgress: () => void;
  onCheckIn: () => void;
  onPanel: () => void;
  onLearn: () => void;
  onAsk: () => void;
  onOpenWorkouts: () => void;
  onOpenReminders: () => void;
  onLogout: () => void;
}) {
  const today = dayOf(new Date());
  const [, redraw] = useState(0);
  const [book, setBook] = useState(() => training.body.read());
  const weightEntries = useMemo(() => weighings(book.rows), [book]);
  const canWeigh = granted("body", book.consent);
  const [dailyLoading, setDailyLoading] = useState(true);
  const [weightLoading, setWeightLoading] = useState(true);
  const [dailyError, setDailyError] = useState("");
  const [weightError, setWeightError] = useState("");
  const [weightInput, setWeightInput] = useState("");
  const [showConsent, setShowConsent] = useState(false);
  const weightSyncing = useRef(false);
  const [weightMessage, setWeightMessage] = useState("");

  const loadDaily = useCallback(async () => {
    setDailyLoading(true);
    setDailyError("");
    try {
      await training.meals.refresh();
    } catch {
      setDailyError("Atualização indisponível. Exibindo a cópia deste aparelho.");
    } finally {
      setDailyLoading(false);
    }
  }, [training]);

  const loadWeight = useCallback(async () => {
    if (weightSyncing.current) return;
    weightSyncing.current = true;
    setWeightLoading(true);
    setWeightError("");
    try {
      await training.refreshBody();
    } catch {
      setWeightError("Atualização indisponível. Exibindo a cópia deste aparelho.");
    } finally {
      weightSyncing.current = false;
      setWeightLoading(false);
    }
  }, [training]);

  useEffect(() => {
    void loadDaily();
    void loadWeight();
    // Without a connection the card keeps using the device copy.
    training.checkIn.refresh().catch(() => {});
    return training.listen(() => {
      setBook(training.body.read());
      redraw((n) => n + 1);
    });
  }, [loadDaily, loadWeight, training]);

  const handleSaveWeight = () => {
    try {
      training.body.record({ ...weighNow(randomUUID(), weightInput), action: "add" });
      setBook(training.body.read());
      setWeightInput("");
      setWeightMessage("Pesagem salva.");
      void loadWeight();
    } catch (cause) {
      setWeightMessage(cause instanceof Error ? cause.message : "Não foi possível salvar sua pesagem.");
    }
  };

  const handleAuthorize = () => {
    try {
      training.body.accept();
      setBook(training.body.read());
      setShowConsent(false);
      setWeightMessage("");
      void loadWeight();
    } catch {
      setWeightMessage("Não foi possível salvar neste aparelho. Confira o espaço disponível.");
    }
  };

  // The diary copy follows changes made in this session. The account data covers the first opening.
  const goals = training.meals.read().goals ?? {
    calories: numericGoal(user.calorieGoal),
    proteinGrams: numericGoal(user.proteinGoalG),
    carbohydratesGrams: numericGoal(user.carbohydrateGoalG),
    fatGrams: numericGoal(user.fatGoalG),
    water: null,
  };
  const caloriesGoal = goals.calories;
  const water = training.meals.waterOn(today);
  const meals = training.meals.onDay(today);
  const known = training.meals.known(today);
  // Without the account's answer an empty list is not the same as an empty day.
  const ready = known || !!meals.length;
  const consumed = totals(meals);
  const calories = consumed.calories.sum;
  const gaps = incomplete(consumed);
  const macro = (key: "proteinGrams" | "carbohydratesGrams" | "fatGrams") => (!ready ? null : meals.length ? consumed[key].sum : 0);
  const firstName = user.name.trim().split(/\s+/)[0] || "Olá";

  return (
    <View style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={C.background} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.topBar}>
            <View style={styles.brand}>
              <Image accessibilityLabel="Fit Sphere" source={require("../../assets/fitsphere-icon.png")} style={{width:36,height:36,borderRadius:10}}/>
              <View><Text style={styles.brandName}>FIT SPHERE</Text></View>
            </View>
            <View style={styles.headerActions}>
              <Pressable onPress={onOpenReminders} style={({ pressed }) => [styles.remindersButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Configurar lembretes de refeições, água, treinos e check-in">
                <Text style={styles.remindersGlyph}>◷</Text><Text style={styles.remindersLabel}>LEMBRETES</Text>
              </Pressable>
              <Pressable onPress={onLogout} style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]} accessibilityRole="button">
                <Text style={styles.logoutText}>PERFIL</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.greetingRow}>
            <View style={styles.greetingCopy}>
              <Text style={styles.kicker}>{formatLongDate(today)}</Text>
              <Text style={styles.greeting}>Olá, {firstName}.</Text>

            </View>
            <View style={styles.liveBadge}><View style={styles.liveDot} /><Text style={styles.liveText}>HOJE</Text></View>
          </View>

          <TrainToday db={training} token={token} reminders={onOpenReminders}/>
          <CheckInCard db={training} open={onCheckIn}/>
          <Pressable accessibilityRole="button" onPress={onPanel} style={({ pressed }) => [styles.weightCard, { marginTop: 12, marginBottom: 20 }, pressed && styles.pressed]}><Text style={styles.kicker}>PAINEL DO DIA   ↗</Text><Text style={styles.actionTitle}>Treino, sono, check-in, refeições e água</Text></Pressable>
          <View style={styles.sectionHeading}>
            <View><Text style={styles.sectionTitle}>Nutrição de hoje</Text><Text style={styles.sectionSub}>Ingestão registrada no diário alimentar</Text></View>
            <Pressable onPress={onOpenNutrition} style={styles.textLink}><Text style={styles.textLinkLabel}>Ver diário  ↗</Text></Pressable>
          </View>

          {dailyError ? <ErrorPanel message={dailyError} onRetry={() => void loadDaily()} /> : null}
          <View style={styles.calorieCard}>
            <View style={styles.calorieHeader}>
              <View><Text style={styles.cardEyebrow}>CALORIAS CONSUMIDAS</Text><Text style={styles.calorieValue}>{!ready || (meals.length && calories === null) ? "—" : formatInteger(calories ?? 0)}<Text style={styles.calorieUnit}> kcal</Text></Text></View>

            </View>
            {!!caloriesGoal && <View style={styles.calorieProgressTrack}><View style={[styles.calorieProgressFill, { width: `${Math.min(100, ((calories ?? 0) / caloriesGoal) * 100)}%` }]} /></View>}
            <View style={styles.calorieFoot}>
              <Text style={styles.calorieFootText}>{!ready ? (dailyLoading ? "Carregando…" : "Resumo indisponível") : consumed.calories.missing ? "Calorias incompletas" : caloriesGoal ? `${formatInteger(Math.max(0, caloriesGoal - (calories ?? 0)))} kcal restantes` : "Meta calórica não configurada"}</Text>
              <Text style={styles.calorieTarget}>{caloriesGoal ? `META ${formatInteger(caloriesGoal)} KCAL` : ""}</Text>
            </View>
          </View>

          <View style={styles.macroGrid}>
            <MacroCard label="PROTEÍNA" value={macro("proteinGrams")} goal={goals.proteinGrams} accent={C.green} />
            <MacroCard label="CARBOIDRATOS" value={macro("carbohydratesGrams")} goal={goals.carbohydratesGrams} accent={C.orange} />
            <MacroCard label="GORDURAS" value={macro("fatGrams")} goal={goals.fatGrams} accent={C.blue} />
          </View>
          {!!gaps && <Text style={[styles.weightMessage, styles.pendingMessage]}>{gaps}</Text>}
          <Pressable onPress={onOpenNutrition} style={styles.emptyNutrition} accessibilityRole="button" accessibilityLabel="Abrir a água no diário">
            <View style={styles.emptyNutritionCopy}><Text style={styles.emptyNutritionTitle}>Água: {known || water.length ? formatInteger(water.reduce((a, x) => a + x.ml, 0)) + " ml" : "—"}</Text>{!!goals.water && <Text style={styles.emptyNutritionSub}>Meta {formatInteger(goals.water)} ml</Text>}</View>
            <Text style={styles.textLinkLabel}>Registrar  ↗</Text>
          </Pressable>
          {known && !meals.length ? (
            <Pressable onPress={onOpenNutrition} style={styles.emptyNutrition}>
              <View style={styles.emptyNutritionGlyph}><Text style={styles.emptyNutritionPlus}>＋</Text></View>
              <View style={styles.emptyNutritionCopy}><Text style={styles.emptyNutritionTitle}>Nenhuma refeição registrada</Text><Text style={styles.emptyNutritionSub}>Adicione uma refeição para atualizar seus totais.</Text></View>
              <Text style={styles.textLinkLabel}>↗</Text>
            </Pressable>
          ) : null}

          <View style={[styles.sectionHeading, styles.weightSectionHeading]}>
            <View><Text style={styles.sectionTitle}>Evolução de peso</Text><Text style={styles.sectionSub}>Pesagens registradas no seu histórico</Text></View>
            <View style={styles.weightUnitBadge}><Text style={styles.weightUnitText}>KG</Text></View>
          </View>
          {weightError ? <ErrorPanel message={weightError} onRetry={() => void loadWeight()} /> : null}
          <View style={styles.weightCard}>
            {weightLoading && !weightEntries.length ? <View style={styles.weightLoading}><ActivityIndicator color={C.green} /><Text style={styles.sectionSub}>Carregando seu histórico...</Text></View> : weightEntries.length === 0 ? (
              <View style={styles.noWeightData}>
                <View style={styles.scaleIcon}><Text style={styles.scaleIconText}>↗</Text></View>
                <Text style={styles.noWeightTitle}>Seu gráfico começa na primeira pesagem</Text>
                <Text style={styles.noWeightText}>Registre seu peso para visualizar a evolução ao longo do tempo. Nenhum dado foi estimado.</Text>
              </View>
            ) : (
              <>
                <View style={styles.weightSummary}>
                  <View><Text style={styles.cardEyebrow}>PESO MAIS RECENTE</Text><Text style={styles.latestWeight}>{formatWeight(weightEntries[weightEntries.length - 1].weightKg)}<Text style={styles.latestWeightUnit}> kg</Text></Text><Text style={styles.weightDate}>{formatShortDate(weightEntries[weightEntries.length - 1].measuredAt)}</Text></View>
                  <WeightDelta entries={weightEntries} />
                </View>
                <WeightBarChart entries={weightEntries.slice(-7)} />
                <Text style={styles.chartCaption}>ÚLTIMAS {Math.min(7, weightEntries.length)} PESAGENS · ESCALA AJUSTADA ÀS MEDIÇÕES</Text>
              </>
            )}
          </View>

          <View style={styles.addWeightCard}>
            <View style={styles.addWeightCopy}><Text style={styles.addWeightTitle}>Registrar pesagem</Text><Text style={styles.addWeightSub}>{canWeigh ? "Use uma condição parecida a cada medição." : "Para guardar seu peso, o app precisa da sua autorização."}</Text></View>
            {canWeigh ? <View style={styles.weightInputRow}>
              <View style={styles.weightInputWrap}><TextInput
                value={weightInput}
                onChangeText={(value) => { setWeightInput(value.replace(/[^\d.,]/g, "")); setWeightMessage(""); }}
                placeholder="Ex.: 78,4"
                placeholderTextColor="#718077"
                keyboardType="decimal-pad"
                returnKeyType="done"
                maxLength={6}
                style={styles.weightInput}
                accessibilityLabel="Peso em quilogramas"
              /><Text style={styles.weightInputUnit}>kg</Text></View>
              <Pressable onPress={handleSaveWeight} disabled={!weightInput} style={({ pressed }) => [styles.saveWeightButton, pressed && styles.pressed, !weightInput && styles.disabled]} accessibilityRole="button">
                <Text style={styles.saveWeightText}>Salvar pesagem</Text>
              </Pressable>
            </View> : showConsent ? <View style={styles.consentArea}>
              <ConsentCard purpose="body" go={handleAuthorize} note="Sem autorizar, você continua usando os treinos normalmente." />
              <Btn t="Agora não" go={() => setShowConsent(false)} />
            </View> : <Btn t="Ler e decidir" on off={weightLoading} go={() => setShowConsent(true)} />}
            {!!book.queue.length && <Text style={[styles.weightMessage, styles.pendingMessage]}>{book.queue.length === 1 ? "1 alteração salva neste aparelho aguarda" : `${book.queue.length} alterações salvas neste aparelho aguardam`} {book.refused ? "sua autorização" : "sincronização"}.</Text>}
            {weightMessage ? <Text style={[styles.weightMessage, weightMessage.startsWith("Pesagem salva") ? styles.successMessage : styles.errorMessage]}>{weightMessage}</Text> : null}
          </View>

          <View style={styles.sectionHeading}>
            <View><Text style={styles.sectionTitle}>Continue no ritmo</Text><Text style={styles.sectionSub}>Acesse seus registros e sessões</Text></View>
          </View>
          <Pressable accessibilityRole="button" onPress={onProgress} style={[styles.weightCard,{marginBottom:12}]}><Text style={styles.kicker}>MINHA EVOLUÇÃO   ↗</Text><Text style={styles.actionTitle}>Histórico, recordes e Fit Sphere Body</Text></Pressable>
          {!!availableLessons.length && <Pressable accessibilityRole="button" onPress={onLearn} style={({ pressed }) => [styles.weightCard, { marginBottom: 12 }, pressed && styles.pressed]}><Text style={styles.kicker}>APRENDER   ↗</Text><Text style={styles.actionTitle}>Aulas curtas de treino, alimentação e descanso</Text></Pressable>}
          {!!availableLessons.length && <Pressable accessibilityRole="button" onPress={onAsk} style={({ pressed }) => [styles.weightCard, { marginBottom: 12 }, pressed && styles.pressed]}><Text style={styles.kicker}>PERGUNTE AO FIT SPHERE   ↗</Text><Text style={styles.actionTitle}>Busque nas aulas, nos exercícios e nos seus registros</Text></Pressable>}
          <View style={styles.actionsRow}>
            <Pressable onPress={onOpenNutrition} style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}>
              <View style={styles.actionIconNutrition}><Text style={styles.actionIconText}>＋</Text></View>
              <Text style={styles.actionTitle}>Registrar refeição</Text><Text style={styles.actionSub}>Diário alimentar</Text>
              <Text style={styles.actionArrow}>↗</Text>
            </Pressable>
            <Pressable onPress={onOpenWorkouts} style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}>
              <View style={styles.actionIconWorkout}><Text style={styles.actionIconText}>↗</Text></View>
              <Text style={styles.actionTitle}>Abrir treinos</Text><Text style={styles.actionSub}>Séries e progressão</Text>
              <Text style={styles.actionArrow}>↗</Text>
            </Pressable>
          </View>
          <Text style={styles.footer}>DADOS BASEADOS NOS REGISTROS DA SUA CONTA</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function MacroCard({ label, value, goal, accent }: { label: string; value: number | null; goal: number | null; accent: string }) {
  const progress = value !== null && goal ? Math.min(100, (value / goal) * 100) : 0;
  return (
    <View style={styles.macroCard}>
      <View style={[styles.macroDot, { backgroundColor: accent }]} />
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>{value === null ? "—" : formatWeight(value)}<Text style={styles.macroUnit}> g</Text></Text>
      {goal !== null && value !== null && <View style={styles.macroTrack}><View style={[styles.macroFill, { backgroundColor: accent, width: `${progress}%` }]} /></View>}
      <Text style={styles.macroGoal}>{goal ? `META ${formatWeight(goal)} g` : "SEM META"}</Text>
    </View>
  );
}

function WeightDelta({ entries }: { entries: Weighing[] }) {
  if (entries.length < 2) return <View style={styles.deltaPill}><Text style={styles.deltaPillText}>1ª PESAGEM</Text></View>;
  const delta = entries[entries.length - 1].weightKg - entries[0].weightKg;
  return <View style={[styles.deltaPill, delta < 0 && styles.deltaPillDown]}><Text style={[styles.deltaPillText, delta < 0 && styles.deltaTextDown]}>{delta > 0 ? "+" : ""}{formatWeight(delta)} kg</Text><Text style={styles.deltaCaption}>VS. 1ª MEDIÇÃO</Text></View>;
}

function WeightBarChart({ entries }: { entries: Weighing[] }) {
  const weights = entries.map((entry) => entry.weightKg);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const range = max - min || Math.max(1, min * 0.015);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chartScroll}>
      <View style={styles.chartArea}>
        <View style={styles.chartScale}><Text style={styles.scaleLabel}>{formatWeight(max)} kg</Text><View style={styles.scaleRule} /><Text style={styles.scaleLabel}>{formatWeight(min)} kg</Text></View>
        <View style={styles.chartBars}>
          {entries.map((entry, index) => {
            const relative = max === min ? 0.5 : (entry.weightKg - min) / range;
            const barHeight = 40 + relative * 90;
            const isLatest = index === entries.length - 1;
            return (
              <View key={entry.id} style={styles.chartItem}>
                <Text style={[styles.chartValue, isLatest && styles.chartValueLatest]}>{formatWeight(entry.weightKg)}</Text>
                <View style={styles.barSpace}><View style={[styles.weightBar, { height: barHeight, backgroundColor: isLatest ? C.green : "#43513F" }]} /></View>
                <Text style={[styles.chartDate, isLatest && styles.chartDateLatest]}>{formatChartDate(entry.measuredAt)}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <View style={styles.errorPanel}><Text style={styles.errorPanelText}>{message}</Text><Pressable onPress={onRetry}><Text style={styles.retryText}>Tentar novamente</Text></Pressable></View>;
}

function numericGoal(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function formatLongDate(dateKey: string) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${dateKey}T12:00:00Z`)).toUpperCase();
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

function formatChartDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(new Date(value));
}

function formatInteger(value: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(Math.round(value));
}

function formatWeight(value: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value);
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: C.background },
  content: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 36 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.green, alignItems: "center", justifyContent: "center" },
  brandMarkText: { color: C.background, fontSize: 22, fontWeight: "900", fontStyle: "italic" },
  brandName: { color: C.text, fontSize: 13, letterSpacing: 1, fontWeight: "900" },
  brandSub: { color: C.muted, fontSize: 10, letterSpacing: 0.8, marginTop: 2 },
  logoutButton: { minHeight: 38, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.border },
  logoutText: { color: C.muted, fontSize: 11, letterSpacing: 0.6, fontWeight: "900" },
  remindersButton: { minHeight: 38, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  remindersGlyph: { color: C.green, fontSize: 14, fontWeight: "900" },
  remindersLabel: { color: C.text, fontSize: 10, fontWeight: "900", letterSpacing: 0.4 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.6 },
  greetingRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginTop: 24, marginBottom: 20 },
  greetingCopy: { flex: 1, paddingRight: 8 },
  kicker: { color: C.green, fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  greeting: { color: C.text, fontSize: 26, lineHeight: 32, letterSpacing: -0.5, fontWeight: "900", marginTop: 6 },
  subGreeting: { color: C.muted, fontSize: 13, marginTop: 4, lineHeight: 18 },
  liveBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#1E2B18", borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
  liveText: { color: C.green, fontSize: 10, fontWeight: "900", letterSpacing: 0.6 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sectionTitle: { color: C.text, fontSize: 16, fontWeight: "900" },
  sectionSub: { color: C.muted, fontSize: 12, marginTop: 2 },
  textLink: { paddingVertical: 6, paddingLeft: 8 },
  textLinkLabel: { color: C.green, fontSize: 12, fontWeight: "900" },
  calorieCard: { backgroundColor: C.surface, borderRadius: 14, padding: 14 },
  calorieHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  cardEyebrow: { color: C.muted, fontSize: 10, letterSpacing: 1, fontWeight: "900" },
  calorieValue: { color: C.text, fontSize: 28, fontWeight: "900", letterSpacing: -0.8, marginTop: 6 },
  calorieUnit: { fontSize: 13, letterSpacing: 0, fontWeight: "800" },
  calorieIcon: { borderRadius: 10, borderWidth: 1, borderColor: "#7B9F4D", paddingHorizontal: 10, paddingVertical: 6 },
  calorieIconText: { color: "#304326", fontSize: 10, fontWeight: "900", letterSpacing: 0.7 },
  calorieProgressTrack: { height: 6, backgroundColor: C.border, borderRadius: 3, marginTop: 14, overflow: "hidden" },
  calorieProgressFill: { height: 6, borderRadius: 3, backgroundColor: C.orange },
  calorieFoot: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  calorieFootText: { color: C.muted, fontSize: 11, fontWeight: "800" },
  calorieTarget: { color: C.muted, fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
  macroGrid: { flexDirection: "row", gap: 10, marginTop: 10 },
  macroCard: { flex: 1, minWidth: 0, backgroundColor: C.surface, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 12 },
  macroDot: { width: 6, height: 6, borderRadius: 3, marginBottom: 8 },
  macroLabel: { color: C.muted, fontSize: 9, letterSpacing: 0.4, fontWeight: "900" },
  macroValue: { color: C.text, fontSize: 18, fontWeight: "900", marginTop: 6 },
  macroUnit: { color: C.muted, fontSize: 11, fontWeight: "700" },
  macroTrack: { height: 4, backgroundColor: C.raised, borderRadius: 2, marginTop: 10, overflow: "hidden" },
  macroFill: { height: 4, borderRadius: 2 },
  macroGoal: { color: C.muted, fontSize: 9, fontWeight: "800", marginTop: 6 },
  emptyNutrition: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, marginTop: 10 },
  emptyNutritionGlyph: { width: 32, height: 32, borderRadius: 10, backgroundColor: C.greenDark, alignItems: "center", justifyContent: "center" },
  emptyNutritionPlus: { color: C.green, fontSize: 18, fontWeight: "800" },
  emptyNutritionCopy: { flex: 1 },
  emptyNutritionTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  emptyNutritionSub: { color: C.muted, fontSize: 11, marginTop: 2 },
  weightSectionHeading: { marginTop: 24 },
  weightUnitBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: "#17242B" },
  weightUnitText: { color: C.blue, fontSize: 10, fontWeight: "900", letterSpacing: 0.7 },
  weightCard: { backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16 },
  weightLoading: { minHeight: 160, alignItems: "center", justifyContent: "center", gap: 10 },
  noWeightData: { alignItems: "center", paddingVertical: 16, paddingHorizontal: 12 },
  scaleIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: "#17242B", alignItems: "center", justifyContent: "center" },
  scaleIconText: { color: C.blue, fontSize: 18, fontWeight: "900" },
  noWeightTitle: { color: C.text, fontSize: 14, textAlign: "center", fontWeight: "900", marginTop: 12 },
  noWeightText: { color: C.muted, fontSize: 12, lineHeight: 18, textAlign: "center", maxWidth: 280, marginTop: 6 },
  weightSummary: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  latestWeight: { color: C.text, fontSize: 30, fontWeight: "900", letterSpacing: -0.5, marginTop: 4 },
  latestWeightUnit: { color: C.muted, fontSize: 12, letterSpacing: 0 },
  weightDate: { color: C.muted, fontSize: 11, marginTop: 3 },
  deltaPill: { alignItems: "flex-end", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: "#202E1A" },
  deltaPillDown: { backgroundColor: "#192932" },
  deltaPillText: { color: C.green, fontSize: 12, fontWeight: "900" },
  deltaTextDown: { color: C.blue },
  deltaCaption: { color: C.muted, fontSize: 9, letterSpacing: 0.4, fontWeight: "800", marginTop: 3 },
  chartScroll: { minWidth: "100%" },
  chartArea: { minWidth: "100%", flexDirection: "row", height: 170, borderTopWidth: 1, borderTopColor: C.border, paddingTop: 10 },
  chartScale: { width: 48, height: 125, justifyContent: "space-between", paddingBottom: 2 },
  scaleLabel: { color: C.muted, fontSize: 10 },
  scaleRule: { position: "absolute", left: 0, right: -600, top: 62, borderTopWidth: 1, borderStyle: "dashed", borderColor: C.border },
  chartBars: { flexDirection: "row", flex: 1, minWidth: 0, justifyContent: "space-around", alignItems: "flex-end", height: 150, paddingBottom: 15 },
  chartItem: { width: 42, height: 150, alignItems: "center", justifyContent: "flex-end" },
  chartValue: { color: C.muted, fontSize: 10, fontWeight: "800", marginBottom: 4 },
  chartValueLatest: { color: C.green },
  barSpace: { height: 122, justifyContent: "flex-end", alignItems: "center" },
  weightBar: { width: 16, borderTopLeftRadius: 6, borderTopRightRadius: 6, minHeight: 8 },
  chartDate: { color: C.muted, fontSize: 9, marginTop: 6 },
  chartDateLatest: { color: C.green, fontWeight: "900" },
  chartCaption: { color: C.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.5, textAlign: "center", marginTop: 6 },
  addWeightCard: { padding: 16, backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.border, marginTop: 12, marginBottom: 24 },
  consentArea: { gap: 10 },
  addWeightCopy: { marginBottom: 12 },
  addWeightTitle: { color: C.text, fontSize: 14, fontWeight: "900" },
  addWeightSub: { color: C.muted, fontSize: 12, marginTop: 3 },
  weightInputRow: { flexDirection: "row", gap: 10 },
  weightInputWrap: { flex: 1, minHeight: 48, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: C.border, backgroundColor: C.background, borderRadius: 10, paddingHorizontal: 12 },
  weightInput: { flex: 1, minHeight: 46, color: C.text, fontSize: 15 },
  weightInputUnit: { color: C.muted, fontSize: 12, fontWeight: "800" },
  saveWeightButton: { minWidth: 120, paddingHorizontal: 14, minHeight: 48, borderRadius: 10, backgroundColor: C.green, alignItems: "center", justifyContent: "center" },
  saveWeightText: { color: C.background, fontSize: 12, fontWeight: "900" },
  weightMessage: { fontSize: 11, lineHeight: 16, marginTop: 8 },
  successMessage: { color: C.green },
  pendingMessage: { color: C.muted },
  errorMessage: { color: C.red },
  errorPanel: { padding: 12, borderRadius: 10, borderWidth: 1, borderColor: "#663936", backgroundColor: "#321D1D", marginBottom: 10 },
  errorPanelText: { color: "#FFC2BD", fontSize: 11, lineHeight: 16 },
  retryText: { color: C.green, fontSize: 11, fontWeight: "900", marginTop: 6 },
  actionsRow: { flexDirection: "row", gap: 10 },
  actionCard: { flex: 1, minHeight: 120, padding: 14, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  actionIconNutrition: { width: 32, height: 32, borderRadius: 10, backgroundColor: C.greenDark, alignItems: "center", justifyContent: "center" },
  actionIconWorkout: { width: 32, height: 32, borderRadius: 10, backgroundColor: "#17242B", alignItems: "center", justifyContent: "center" },
  actionIconText: { color: C.green, fontSize: 16, fontWeight: "900" },
  actionTitle: { color: C.text, fontSize: 13, fontWeight: "900", marginTop: 12 },
  actionSub: { color: C.muted, fontSize: 11, marginTop: 3 },
  actionArrow: { position: "absolute", right: 12, bottom: 12, color: C.green, fontSize: 14, fontWeight: "900" },
  footer: { color: "#68766D", fontSize: 9, fontWeight: "800", letterSpacing: 0.7, textAlign: "center", marginTop: 24 }
});
