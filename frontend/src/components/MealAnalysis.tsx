import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { analyzeNutrition } from "../services/nutrition";
import { prepareMealPhoto, type MealPhoto } from "../services/meal-photo";
import { decideMealAi, loadConsent } from "../services/consents";
import type { MealHistoryItem } from "../types/nutrition";
import { granted, type Consent } from "../utils/consents";
import { colors as C } from "../theme";
import { ConsentCard } from "./ConsentCard";
import { Btn } from "./PlanEditor";

// Shown only when the server has an AI. Needs a connection and the person's authorization.
export function MealAnalysis({ owner, token, saved }: { owner: string; token: string; saved: () => void }) {
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<MealPhoto | null>(null);
  const [result, setResult] = useState<MealHistoryItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // undefined: not known yet, because the answer comes from the account.
  const [consent, setConsent] = useState<Consent | null>();
  const [consentBusy, setConsentBusy] = useState(false);
  const [consentError, setConsentError] = useState("");
  const allowed = granted("meal_ai", consent);

  const updateConsent = async (action: () => Promise<Consent | null>) => {
    setConsentBusy(true);
    setConsentError("");
    try {
      setConsent(await action());
    } catch (cause) {
      setConsentError(cause instanceof Error ? cause.message : "Não foi possível conferir sua autorização.");
    } finally {
      setConsentBusy(false);
    }
  };
  useEffect(() => { void updateConsent(() => loadConsent("meal_ai", token)); }, [token]);


  const selectPhoto = async (source: "camera" | "library") => {
    setError("");
    try {
      const permission = Platform.OS === "web"
        ? { granted: true }
        : source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError(source === "camera"
          ? "Permita o acesso à câmera para fotografar sua refeição."
          : "Permita o acesso às fotos para escolher uma imagem da refeição.");
        return;
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        allowsEditing: false,
        // Full quality here; prepareMealPhoto compresses once.
        quality: 1,
        exif: false
      };
      const selection = source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

      if (selection.canceled || !selection.assets[0]) return;
      try {
        setPhoto(await prepareMealPhoto(selection.assets[0].uri));
      } catch {
        setError("Não foi possível preparar a foto. Nada foi enviado. Tente outra imagem.");
        return;
      }
      setResult(null);
    } catch {
      setError("Não foi possível abrir a câmera ou a galeria. Verifique as permissões do dispositivo.");
    }
  };

  const runAnalysis = async () => {
    if (!photo && !description.trim()) {
      setError("Envie uma foto ou descreva o que você comeu.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const savedMeal = await analyzeNutrition(token, { description, photo });
      setResult(savedMeal);
      saved();
    } catch (cause) {
      if ((cause as { code?: string }).code === "CONSENT_REQUIRED") setConsent(null);
      setError(cause instanceof Error ? cause.message : "Não foi possível analisar essa refeição.");
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => {
    setDescription("");
    setPhoto(null);
    setResult(null);
    setError("");
  };

  if (result) return <ResultCard result={result} onAgain={startOver} />;
  return (
    <View>
      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Adicione uma foto</Text>
        <Text style={styles.optionalLabel}>OPCIONAL</Text>
      </View>

      {photo ? (
        <View style={styles.photoPreview}>
          <Image source={{ uri: photo.uri }} style={styles.previewImage} resizeMode="cover" />
          <View style={styles.photoOverlay}>
            <View style={styles.photoFilePill}><View style={styles.photoDot} /><Text style={styles.photoFileText} numberOfLines={1}>Foto da refeição</Text></View>
            <Pressable disabled={busy} onPress={() => { setPhoto(null); setResult(null); }} accessibilityRole="button" accessibilityLabel="Remover foto" style={styles.removePhoto}>
              <Text style={styles.removePhotoText}>×</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.photoActions}>
          <Pressable disabled={busy} onPress={() => void selectPhoto("camera")} style={({ pressed }) => [styles.photoAction, pressed && styles.pressed, busy && styles.buttonDisabled]} accessibilityRole="button">
            <View style={[styles.photoIcon, styles.cameraIcon]}><Text style={styles.cameraGlyph}>◉</Text></View>
            <Text style={styles.photoActionTitle}>Tirar foto</Text>
            <Text style={styles.photoActionCaption}>Use a câmera</Text>
          </Pressable>
          <Pressable disabled={busy} onPress={() => void selectPhoto("library")} style={({ pressed }) => [styles.photoAction, pressed && styles.pressed, busy && styles.buttonDisabled]} accessibilityRole="button">
            <View style={[styles.photoIcon, styles.galleryIcon]}><Text style={styles.galleryGlyph}>▧</Text></View>
            <Text style={styles.photoActionTitle}>Escolher foto</Text>
            <Text style={styles.photoActionCaption}>Da sua galeria</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.orDivider}><View style={styles.rule} /><Text style={styles.orText}>OU CONTE PRA GENTE</Text><View style={styles.rule} /></View>

      <View style={styles.inputCard}>
        <View style={styles.inputHeader}>
          <Text style={styles.sectionTitle}>Descreva sua refeição</Text>
          <Text style={styles.textGlyph}>Aa</Text>
        </View>
        <TextInput
          value={description}
          onChangeText={(value) => { setDescription(value); setResult(null); }}
          placeholder={'Ex.: 200 g de frango, 150 g de arroz e uma concha de feijão'}
          placeholderTextColor="#718077"
          style={styles.mealInput}
          multiline
          textAlignVertical="top"
          maxLength={2000}
          editable={!busy}
          autoCorrect
          accessibilityLabel="Descreva os alimentos e as porções da refeição"
        />
        <Text style={styles.charCount}>{description.length}/2000</Text>
      </View>

      <View style={styles.tipRow}>
        <Text style={styles.tipIcon}>✦</Text>
        <Text style={styles.tipText}>Inclua as porções quando souber. Uma descrição precisa melhora a estimativa.</Text>
      </View>

      {error ? <InlineError message={error} /> : null}

      {consentError ? (
        <>
          <InlineError message={consentError} />
          <Btn t="Tentar novamente" off={consentBusy} go={() => void updateConsent(() => loadConsent("meal_ai", token))} />
        </>
      ) : null}
      {consent !== undefined && !allowed ? (
        <ConsentCard purpose="meal_ai" off={consentBusy} go={() => void updateConsent(() => decideMealAi(true, owner, token))} />
      ) : null}

      <Pressable
        onPress={() => void runAnalysis()}
        disabled={busy || !allowed}
        accessibilityState={{ disabled: busy || !allowed }}
        style={({ pressed }) => [styles.analyzeButton, pressed && !busy && styles.buttonPressed, (busy || !allowed) && styles.buttonDisabled]}
        accessibilityRole="button"
      >
        {busy ? <ActivityIndicator color={C.background} /> : (
          <><Text style={styles.sparkle}>✦</Text><Text style={styles.analyzeButtonText}>Analisar refeição</Text><Text style={styles.buttonArrow}>↗</Text></>
        )}
      </Pressable>
      {allowed ? (
        <>
          <Text style={styles.privacyNote}>A descrição e a foto vão para a IA do Google. O Fit Sphere não guarda a foto. Você autorizou em {new Date(consent!.at).toLocaleDateString("pt-BR")}.</Text>
          <Btn t="Retirar autorização" off={consentBusy || busy} go={() => void updateConsent(() => decideMealAi(false, owner, token))} />
        </>
      ) : null}
    </View>
  );
}

function InlineError({ message }: { message: string }) {
  return <View style={styles.errorBox} accessible accessibilityLabel={`Erro: ${message}`}><Text style={styles.errorMark}>!</Text><Text style={styles.errorText}>{message}</Text></View>;
}

function ResultCard({ result, onAgain }: { result: MealHistoryItem; onAgain: () => void }) {
  return (
    <View style={styles.resultWrap}>
      <View style={styles.resultHeader}>
        <View><Text style={styles.kicker}>SALVA NO SEU HISTÓRICO</Text><Text style={styles.resultTitle}>Análise pronta</Text></View>
        <View style={styles.resultCheck}><Text style={styles.resultCheckText}>✓</Text></View>
      </View>

      {result.analysisMode === "mock" ? (
        <View style={styles.mockNotice}><Text style={styles.mockNoticeTitle}>MODO SIMULADO — E2E</Text><Text style={styles.mockNoticeText}>Macros fixos para teste; não representam análise nutricional real.</Text></View>
      ) : null}

      <View style={styles.calorieCard}>
        <View><Text style={styles.macroLabel}>ENERGIA ESTIMADA</Text><Text style={styles.calorieValue}>{formatMacro(result.calories)}<Text style={styles.calorieUnit}> kcal</Text></Text></View>
        <View style={styles.flameBadge}><Text style={styles.flameText}>KCAL</Text></View>
      </View>

      <Text style={styles.macrosHeading}>Macronutrientes</Text>
      <View style={styles.macroGrid}>
        <MacroCard label="PROTEÍNA" value={result.proteinGrams} unit="g" color={C.green} />
        <MacroCard label="CARBOIDRATO" value={result.carbohydratesGrams} unit="g" color={C.orange} />
        <MacroCard label="GORDURA" value={result.fatGrams} unit="g" color={C.blue} />
      </View>

      <View style={styles.estimateNote}><Text style={styles.noteStar}>✦</Text><Text style={styles.estimateText}>Os valores são estimativas da IA e podem variar conforme o preparo e o tamanho real das porções.</Text></View>
      <Pressable onPress={onAgain} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]} accessibilityRole="button">
        <Text style={styles.secondaryButtonText}>Registrar outra refeição</Text><Text style={styles.secondaryArrow}>↗</Text>
      </Pressable>
    </View>
  );
}

function MacroCard({ label, value, unit, color }: { label: string; value: number; unit: string; color: string }) {
  return (
    <View style={styles.macroCard}>
      <View style={[styles.macroDot, { backgroundColor: color }]} />
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>{formatMacro(value)}<Text style={styles.macroUnit}> {unit}</Text></Text>
    </View>
  );
}

function formatMacro(value: number) {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value);
}

const styles = StyleSheet.create({
  kicker: { color: C.green, fontSize: 11, letterSpacing: 1.2, fontWeight: "800" },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sectionTitle: { color: C.text, fontSize: 16, fontWeight: "800" },
  optionalLabel: { color: C.muted, fontSize: 10, letterSpacing: 1, fontWeight: "800" },
  photoActions: { flexDirection: "row", gap: 12 },
  photoAction: { flex: 1, minHeight: 110, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, alignItems: "flex-start", justifyContent: "center" },
  pressed: { opacity: 0.72 },
  photoIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  cameraIcon: { backgroundColor: "#27351E" },
  galleryIcon: { backgroundColor: "#1E2E35" },
  cameraGlyph: { color: C.green, fontSize: 18 },
  galleryGlyph: { color: C.blue, fontSize: 18 },
  photoActionTitle: { color: C.text, fontSize: 13, fontWeight: "800" },
  photoActionCaption: { color: C.muted, fontSize: 11, marginTop: 2 },
  photoPreview: { height: 220, borderRadius: 14, borderWidth: 1, borderColor: C.border, overflow: "hidden", backgroundColor: C.surface },
  previewImage: { width: "100%", height: "100%" },
  photoOverlay: { position: "absolute", left: 12, right: 12, bottom: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  photoFilePill: { flexDirection: "row", gap: 8, alignItems: "center", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "rgba(11,16,14,0.88)", maxWidth: "80%" },
  photoDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
  photoFileText: { color: C.text, fontSize: 11, flexShrink: 1 },
  removePhoto: { width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(11,16,14,0.88)", alignItems: "center", justifyContent: "center" },
  removePhotoText: { color: C.text, fontSize: 20, fontWeight: "900" },
  orDivider: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 20, marginBottom: 14 },
  rule: { height: 1, flex: 1, backgroundColor: C.border },
  orText: { color: "#78867D", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  inputCard: { borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, borderRadius: 14, padding: 16 },
  inputHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  textGlyph: { color: C.green, fontSize: 16, fontWeight: "900" },
  mealInput: { minHeight: 100, color: C.text, fontSize: 14, lineHeight: 22, marginTop: 8 },
  charCount: { color: "#738078", fontSize: 10, textAlign: "right", marginTop: 6 },
  tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 12 },
  tipIcon: { color: C.green, fontSize: 12 },
  tipText: { color: C.muted, fontSize: 12, lineHeight: 18, flex: 1 },
  errorBox: { flexDirection: "row", gap: 8, padding: 12, backgroundColor: "#321D1D", borderRadius: 10, borderWidth: 1, borderColor: "#663936", marginTop: 12 },
  errorMark: { color: C.red, fontWeight: "900", fontSize: 14 },
  errorText: { color: "#FFC2BD", fontSize: 12, lineHeight: 18, flex: 1 },
  analyzeButton: { minHeight: 50, borderRadius: 12, paddingHorizontal: 16, backgroundColor: C.green, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 16 },
  buttonPressed: { transform: [{ scale: 0.985 }], opacity: 0.92 },
  buttonDisabled: { opacity: 0.65 },
  sparkle: { color: C.background, fontSize: 14 },
  analyzeButtonText: { color: C.background, fontWeight: "900", fontSize: 14 },
  buttonArrow: { color: C.background, fontSize: 16, fontWeight: "900" },
  privacyNote: { color: "#76837A", fontSize: 10, textAlign: "center", marginTop: 12, lineHeight: 15 },
  resultWrap: { marginTop: 4 },
  resultHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  resultTitle: { color: C.text, fontSize: 24, fontWeight: "900", marginTop: 4 },
  resultCheck: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#1B2B16", borderWidth: 1, borderColor: C.green, alignItems: "center", justifyContent: "center" },
  resultCheckText: { color: C.green, fontSize: 16, fontWeight: "900" },
  mockNotice: { padding: 12, marginBottom: 12, borderRadius: 12, borderWidth: 1, borderColor: C.orange, backgroundColor: "#302819" },
  mockNoticeTitle: { color: C.orange, fontSize: 10, letterSpacing: 0.8, fontWeight: "900" },
  mockNoticeText: { color: C.text, fontSize: 12, lineHeight: 18, marginTop: 4 },
  calorieCard: { minHeight: 110, borderRadius: 14, padding: 16, backgroundColor: C.green, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  macroLabel: { color: C.muted, fontSize: 10, letterSpacing: 1, fontWeight: "800" },
  calorieValue: { color: C.background, fontSize: 34, fontWeight: "900", letterSpacing: -1, marginTop: 4 },
  calorieUnit: { color: "#35442A", fontSize: 12, fontWeight: "800" },
  flameBadge: { borderRadius: 10, backgroundColor: "rgba(11,16,14,0.12)", paddingHorizontal: 12, paddingVertical: 8 },
  flameText: { color: C.background, fontWeight: "900", fontSize: 10, letterSpacing: 1 },
  macrosHeading: { color: C.text, fontSize: 16, fontWeight: "800", marginTop: 20, marginBottom: 10 },
  macroGrid: { flexDirection: "row", gap: 10 },
  macroCard: { flex: 1, minHeight: 90, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, padding: 12, justifyContent: "center" },
  macroDot: { width: 6, height: 6, borderRadius: 3, marginBottom: 8 },
  macroValue: { color: C.text, fontSize: 18, fontWeight: "900", marginTop: 6 },
  macroUnit: { color: C.muted, fontSize: 11, fontWeight: "700" },
  estimateNote: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 12, padding: 14, marginTop: 16, backgroundColor: C.surface },
  noteStar: { color: C.green, fontSize: 12 },
  estimateText: { color: C.muted, fontSize: 12, lineHeight: 18, flex: 1 },
  secondaryButton: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: C.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 16 },
  secondaryButtonText: { color: C.text, fontSize: 13, fontWeight: "800" },
  secondaryArrow: { color: C.green, fontWeight: "900", fontSize: 16 },
});
