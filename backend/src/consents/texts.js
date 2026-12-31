// Archive of every text people accepted, by purpose and version. It is the proof of what was shown.
// After release never edit a version: add the next one here and in frontend/src/utils/consents.ts.
export const consentTexts = {
  body: {
    1: `Autorizo o Fit Sphere a guardar meu peso, minhas medidas corporais e as observações que eu escrever, neste aparelho e na minha conta, para mostrar minha evolução.
Esses dados podem revelar informações de saúde. Eles não são enviados à IA nem mostrados a outros usuários.
Posso retirar esta autorização quando quiser e escolher se as medidas já salvas são apagadas. O restante do app continua funcionando sem ela.`,
  },
  meal_ai: {
    1: `Autorizo o Fit Sphere a enviar a descrição e a foto das minhas refeições à IA do Google (Gemini), que pode processá-las fora do Brasil, para estimar calorias e nutrientes.
Dependendo do plano contratado, o Google pode usar esse conteúdo para melhorar os próprios produtos, inclusive com leitura por pessoas. Não inclua rostos, documentos nem informações de saúde.
O Fit Sphere guarda a descrição e a estimativa, não a foto. Posso retirar esta autorização quando quiser; novos envios param, e o que já foi enviado não volta.`,
  },
  sleep: {
    1: `Autorizo o Fit Sphere a guardar meus horários de sono e como avaliei cada noite, neste aparelho e na minha conta, para mostrar meu histórico.
Esses dados podem revelar informações de saúde. Eles não são enviados à IA nem mostrados a outros usuários.
Posso retirar esta autorização quando quiser e escolher se os registros já salvos são apagados. O restante do app continua funcionando sem ela.`,
  },
  check_in: {
    1: `Autorizo o Fit Sphere a guardar o que eu informar sobre disposição, cansaço, estresse e recuperação, neste aparelho e na minha conta, para mostrar meu histórico.
Esses dados podem revelar informações de saúde. Eles não são enviados à IA nem mostrados a outros usuários.
Posso retirar esta autorização quando quiser e escolher se os registros já salvos são apagados. O restante do app continua funcionando sem ela.`,
  },
};
