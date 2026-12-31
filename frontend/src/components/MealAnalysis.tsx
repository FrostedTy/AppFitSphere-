import React, { useEffect, useRef, useState } from "react";
import { Image, Platform, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { decideMealAi, loadConsent } from "../services/consents";
import { prepareMealPhoto, type MealPhoto } from "../services/meal-photo";
import { estimateMeal } from "../services/nutrition";
import { ApiError } from "../services/session";
import { colors as c } from "../theme";
import { granted, type Consent } from "../utils/consents";
import type { Estimate } from "../utils/estimate";
import { appended } from "../utils/dictation";
import { ConsentCard } from "./ConsentCard";
import { Dictate } from "./Dictate";
import { Btn, Field, s } from "./PlanEditor";

export type EstimateRequest = { description: string; photo: MealPhoto | null };
const failed =
  "A estimativa não funcionou agora. O que você escreveu continua aqui. Tente de novo ou volte e digite os valores.";

/** Asks the AI for a draft. Needs a connection and the person's authorization, and saves nothing. */
export function MealAnalysis({
  owner,
  token,
  request,
  change,
  done,
  close,
}: {
  owner: string;
  token: string;
  // Kept by the editor, so leaving this step does not lose what was typed.
  request: EstimateRequest;
  change: (patch: Partial<EstimateRequest> | ((x: EstimateRequest) => Partial<EstimateRequest>)) => void;
  done: (estimate: Estimate) => void;
  close: () => void;
}) {
  const { description, photo } = request;
  const [busy, work] = useState(false),
    [error, fail] = useState(""),
    [listening, listen] = useState(false);
  // undefined: not known yet, because the answer comes from the account.
  const [consent, setConsent] = useState<Consent | null>(),
    [deciding, decide] = useState(false),
    [consentError, failConsent] = useState("");
  const allowed = granted("meal_ai", consent);
  // An answer that arrives after leaving this step is dropped.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);

  const updateConsent = async (action: () => Promise<Consent | null>) => {
    decide(true);
    failConsent("");
    try {
      setConsent(await action());
    } catch (e) {
      failConsent(e instanceof Error ? e.message : "Não foi possível conferir sua autorização.");
    } finally {
      decide(false);
    }
  };
  useEffect(() => void updateConsent(() => loadConsent("meal_ai", token)), [token]);

  const choose = async (source: "camera" | "library") => {
    fail("");
    try {
      const permission =
        Platform.OS === "web"
          ? { granted: true }
          : source === "camera"
            ? await ImagePicker.requestCameraPermissionsAsync()
            : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted)
        return fail(
          source === "camera"
            ? "Permita o acesso à câmera para fotografar sua refeição."
            : "Permita o acesso às fotos para escolher uma imagem da refeição.",
        );
      // Full quality here; prepareMealPhoto compresses once.
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: false, quality: 1, exif: false };
      const { canceled, assets } =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
      if (canceled || !assets[0]) return;
      try {
        change({ photo: await prepareMealPhoto(assets[0].uri) });
      } catch {
        fail("Não foi possível preparar a foto. Nada foi enviado. Tente outra imagem.");
      }
    } catch {
      fail("Não foi possível abrir a câmera ou a galeria. Verifique as permissões do dispositivo.");
    }
  };

  const run = async () => {
    if (!photo && !description.trim()) return fail("Escreva o que você comeu ou envie uma foto.");
    work(true);
    fail("");
    try {
      const estimate = await estimateMeal(token, request);
      if (!here.current) return;
      if (estimate.items.length) done(estimate);
      else fail("A IA não reconheceu nenhum alimento. Descreva com mais detalhes ou volte e digite os valores.");
    } catch (e) {
      if (!here.current) return;
      const known = e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 404;
      if (known && e.code === "CONSENT_REQUIRED") setConsent(null);
      fail(known ? e.message : failed);
    } finally {
      if (here.current) work(false);
    }
  };

  return (
    <>
      <Text style={s.muted}>
        A IA prepara um rascunho com cada alimento. Você confere e corrige antes de salvar no diário.
      </Text>
      <Field
        label="Descreva a refeição, por exemplo: 200 g de frango e uma concha de feijão"
        value={description}
        max={2000}
        change={(text) => {
          change({ description: text });
          fail("");
        }}
      />
      <Dictate
        off={busy}
        live={listen}
        add={(text) => {
          change((x) => ({ description: appended(x.description, text, 2000) }));
          fail("");
        }}
      />
      {photo ? (
        <View style={{ gap: 8 }}>
          <Image
            source={{ uri: photo.uri }}
            accessibilityLabel="Foto da refeição"
            style={{ width: "100%", height: 220, borderRadius: 12, backgroundColor: c.surface }}
            resizeMode="cover"
          />
          <Btn t="Remover foto" danger off={busy} go={() => change({ photo: null })} />
        </View>
      ) : (
        <View style={s.row}>
          <Btn t="Tirar foto" off={busy} go={() => void choose("camera")} />
          <Btn t="Escolher foto" off={busy} go={() => void choose("library")} />
        </View>
      )}
      {!!consentError && (
        <>
          <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 15 }}>
            {consentError}
          </Text>
          <Btn t="Tentar novamente" off={deciding} go={() => void updateConsent(() => loadConsent("meal_ai", token))} />
        </>
      )}
      {consent !== undefined && !allowed && (
        <ConsentCard purpose="meal_ai" off={deciding} go={() => void updateConsent(() => decideMealAi(true, owner, token))} />
      )}
      {!!error && (
        <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 15 }}>
          {error}
        </Text>
      )}
      <Btn t={busy ? "Estimando…" : "Estimar com IA"} on off={busy || listening || !allowed} go={() => void run()} />
      <Btn t="Voltar para a refeição" go={close} />
      {allowed && (
        <>
          <Text style={s.muted}>
            A descrição e a foto vão para a IA do Google. O Fit Sphere não guarda a foto. Você autorizou em{" "}
            {new Date(consent!.at).toLocaleDateString("pt-BR")}.
          </Text>
          <Btn
            t="Retirar autorização"
            off={deciding || busy}
            go={() => void updateConsent(() => decideMealAi(false, owner, token))}
          />
        </>
      )}
    </>
  );
}
