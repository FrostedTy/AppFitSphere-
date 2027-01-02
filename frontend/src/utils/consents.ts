// The server keeps the archive of accepted texts. A test requires these to match it word for word.
export const consents = {
  body: {
    version: 1,
    text: `Autorizo o Fit Sphere a guardar meu peso, minhas medidas corporais e as observações que eu escrever, neste aparelho e na minha conta, para mostrar minha evolução.
Esses dados podem revelar informações de saúde. Eles não são enviados à IA nem mostrados a outros usuários.
Posso retirar esta autorização quando quiser e escolher se as medidas já salvas são apagadas. O restante do app continua funcionando sem ela.`,
  },
  meal_ai: {
    version: 1,
    text: `Autorizo o Fit Sphere a enviar a descrição e a foto das minhas refeições à IA do Google (Gemini), que pode processá-las fora do Brasil, para estimar calorias e nutrientes.
Dependendo do plano contratado, o Google pode usar esse conteúdo para melhorar os próprios produtos, inclusive com leitura por pessoas. Não inclua rostos, documentos nem informações de saúde.
O Fit Sphere guarda a descrição e a estimativa, não a foto. Posso retirar esta autorização quando quiser; novos envios param, e o que já foi enviado não volta.`,
  },
  sleep: {
    version: 1,
    text: `Autorizo o Fit Sphere a guardar meus horários de sono e como avaliei cada noite, neste aparelho e na minha conta, para mostrar meu histórico.
Esses dados podem revelar informações de saúde. Eles não são enviados à IA nem mostrados a outros usuários.
Posso retirar esta autorização quando quiser e escolher se os registros já salvos são apagados. O restante do app continua funcionando sem ela.`,
  },
  check_in: {
    version: 1,
    text: `Autorizo o Fit Sphere a guardar o que eu informar sobre disposição, cansaço, estresse e recuperação, neste aparelho e na minha conta, para mostrar meu histórico.
Esses dados podem revelar informações de saúde. Eles não são enviados à IA nem mostrados a outros usuários.
Posso retirar esta autorização quando quiser e escolher se os registros já salvos são apagados. O restante do app continua funcionando sem ela.`,
  },
  calories: {
    version: 1,
    text: `Autorizo o Fit Sphere a usar meu peso, meu diário alimentar e meus dias completos para comparar minha evolução com a minha meta de calorias e sugerir pequenos ajustes nela. O cálculo é feito no servidor do app, por regras fixas.
Esses dados podem revelar informações de saúde. Eles não são enviados à IA nem mostrados a outros usuários. A sugestão é aproximada, não substitui nutricionista ou médico e só muda minha meta se eu confirmar.
Confirmo que tenho 18 anos ou mais e que nada desta lista se aplica a mim: gravidez, amamentação, transtorno alimentar atual ou passado, ou dieta por orientação de saúde.
Posso retirar esta autorização quando quiser e escolher se o histórico dos ajustes é apagado. As sugestões param na hora, e o restante do app continua funcionando sem ela.`,
  },
};
export type Purpose = keyof typeof consents;
export type Consent = { version: number; at: string };
// An older text no longer covers what the app does now.
export const granted = (purpose: Purpose, x?: Consent | null) => !!x && x.version >= consents[purpose].version;
