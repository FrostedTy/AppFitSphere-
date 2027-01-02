import React, { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { colors as c } from "../theme";
import { forgetReminders } from "../services/reminders";
import { ApiError } from "../services/session";
import { notify, type TrainingService } from "../services/training";
import { unfinished } from "../utils/unsent";
import { Btn, s } from "./PlanEditor";
import { erasePhotos } from "./PrivatePhotos";

// Photos go first: their list lives in the same storage erased at the end.
export async function eraseDevice(db: TrainingService) {
  let complete = true;
  for (const step of [
    () => erasePhotos(db),
    () => forgetReminders(db.owner),
    () => notify(),
    async () => db.erase(),
  ])
    await step().catch(() => {
      complete = false;
    });
  return complete;
}

const contents = {
  account: [
    "Nome, e-mail e senha",
    "Treinos, fichas, exercícios próprios e favoritos",
    "Perfil de treino e preferências",
    "Peso, medidas e observações",
    "Refeições registradas e favoritas, água e metas",
    "Lista do que você tem em casa, lista de compras, receitas e semana planejada",
    "Registros de sono e check-ins",
    "Neste aparelho: fotos corporais, lembretes e cópias locais",
  ],
  device: [
    "Cópias locais de treinos, perfil, medidas, sono, check-ins, refeições, água, itens em casa, compras, receitas e semana planejada",
    "Fotos corporais, que só existem neste aparelho",
    "Lembretes",
  ],
};

export function AccountExit({
  kind,
  email,
  db,
  close,
  go,
}: {
  kind: "account" | "device";
  email: string;
  db: TrainingService;
  close: () => void;
  go: (password: string) => Promise<void>;
}) {
  const [password, setPassword] = useState(""),
    [show, setShow] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  const account = kind === "account";
  const waiting = unfinished(db);
  async function confirm() {
    lock(true);
    fail("");
    try {
      await go(password);
    } catch (e) {
      // Without a response the server may have finished, so the app must not claim either result.
      const unknown = e instanceof ApiError && (e.status >= 500 || e.code === "NETWORK");
      fail(
        unknown
          ? "Não foi possível confirmar a exclusão. Os dados deste aparelho foram mantidos. Verifique a internet e toque de novo: o app confere se a conta já foi excluída."
          : e instanceof Error
            ? e.message
            : "Não foi possível concluir.",
      );
      lock(false);
    }
  }
  const back = () => {
    if (!busy) close();
  };
  return (
    <Modal visible onRequestClose={back} animationType="slide">
      <SafeAreaProvider>
        <SafeAreaView style={s.root}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <View style={s.bar}>
              <View style={s.row}>
                <Btn t="‹" label="Voltar" off={busy} go={back} />
                <View style={s.grow}>
                  <Text style={s.tag}>FIT SPHERE / PERFIL</Text>
                  <Text accessibilityRole="header" style={s.h}>
                    {account ? "Excluir minha conta" : "Sair e apagar dados deste aparelho"}
                  </Text>
                </View>
              </View>
            </View>
            <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
              <Text style={s.text}>
                {account
                  ? "A exclusão é imediata e não pode ser desfeita."
                  : "Sua conta continua existindo. O que já foi enviado volta quando você entrar de novo."}
              </Text>
              <View style={s.card}>
                <Text style={s.tag}>SERÁ APAGADO</Text>
                {contents[kind].map((x) => (
                  <Text key={x} style={s.text}>
                    • {x}
                  </Text>
                ))}
              </View>
              {!account && waiting && (
                <Text style={{ color: c.orange, fontSize: 15 }}>
                  Há treinos, medidas, refeições, água, metas, itens em casa, compras, receitas, semana planejada, sono, check-ins ou perfil que ainda não foram enviados. Eles serão perdidos.
                </Text>
              )}
              {account && (
                <>
                  <Text style={s.muted}>
                    Outros aparelhos perdem o acesso, mas guardam a cópia local até você apagá-la neles. Fotos
                    na sua galeria não são alteradas.
                  </Text>
                  <Text style={s.muted}>Digite a senha de {email} para confirmar</Text>
                  <TextInput
                    accessibilityLabel="Senha para confirmar"
                    value={password}
                    onChangeText={setPassword}
                    style={s.input}
                    secureTextEntry={!show}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="current-password"
                    maxLength={72}
                    editable={!busy}
                  />
                  <Btn t={show ? "Ocultar senha" : "Exibir senha"} go={() => setShow(!show)} />
                </>
              )}
              {!!error && (
                <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
                  {error}
                </Text>
              )}
              <Btn
                t={busy ? "Apagando…" : account ? "Excluir conta definitivamente" : "Apagar e sair"}
                danger
                off={busy || (account && !password)}
                go={() => void confirm()}
              />
              <Btn t="Cancelar" on off={busy} go={back} />
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
