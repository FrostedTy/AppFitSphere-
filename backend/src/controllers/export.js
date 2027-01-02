import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma.js";
import { consentTexts } from "../consents/texts.js";
import { asyncHandler } from "../lib/http.js";
import { found } from "./workouts.controller.js";

// Decimal columns would otherwise become text in the file.
const plain = (x) =>
  Prisma.Decimal.isDecimal(x)
    ? x.toNumber()
    : x instanceof Date || x === null || typeof x !== "object"
      ? x
      : Array.isArray(x)
        ? x.map(plain)
        : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plain(v)]));

const omit = { userId: true };
const templates = {
  omit,
  orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  include: {
    exercises: {
      orderBy: { order: "asc" },
      include: { exercise: { select: { name: true } }, sets: { orderBy: { setNumber: "asc" } } },
    },
  },
};

export const exportAccount = asyncHandler(async (req, res) => {
  const { userId } = req.auth;
  const where = { userId };
  // A single snapshot, so the parts of the file agree with each other.
  const data = await prisma.$transaction(
    async (tx) => ({
      conta: found(
        await tx.user.findUnique({ where: { id: userId }, omit: { passwordHash: true, trainingOptions: true } }),
      ),
      perfilEPreferencias: (
        await tx.user.findUnique({ where: { id: userId }, select: { trainingOptions: true } })
      ).trainingOptions,
      autorizacoes: (await tx.consent.findMany({ where, omit, orderBy: { recordedAt: "asc" } })).map((x) => ({
        ...x,
        text: consentTexts[x.purpose]?.[x.version] ?? null,
      })),
      medidas: await tx.bodyWeightEntry.findMany({ where, omit, orderBy: { measuredAt: "asc" } }),
      refeicoes: await tx.meal.findMany({ where, omit, orderBy: { consumedAt: "asc" } }),
      refeicoesFavoritas: await tx.favoriteMeal.findMany({ where, omit, orderBy: { createdAt: "asc" } }),
      agua: await tx.waterEntry.findMany({ where, omit, orderBy: { consumedAt: "asc" } }),
      diasCompletos: (await tx.completeDay.findMany({ where, omit, orderBy: { day: "asc" } })).map((x) => ({
        ...x,
        day: x.day.toISOString().slice(0, 10),
      })),
      ajustesDeCalorias: await tx.calorieAdjustment.findMany({ where, omit, orderBy: { createdAt: "asc" } }),
      itensEmCasa: await tx.pantryItem.findMany({
        where: { ...where, state: { notIn: ["buy", "cart"] } },
        omit,
        orderBy: [{ decidedAt: "asc" }, { id: "asc" }],
      }),
      listaDeCompras: await tx.pantryItem.findMany({
        where: { ...where, state: { in: ["buy", "cart"] } },
        omit,
        orderBy: [{ decidedAt: "asc" }, { id: "asc" }],
      }),
      receitas: await tx.recipe.findMany({ where, omit: { userId: true, rev: true }, orderBy: [{ name: "asc" }, { id: "asc" }] }),
      semanaPlanejada: await tx.menuItem.findMany({ where, omit, orderBy: [{ day: "asc" }, { id: "asc" }] }),
      sono: await tx.sleepEntry.findMany({ where, omit, orderBy: { wokeAt: "asc" } }),
      checkIns: (await tx.checkIn.findMany({ where, omit, orderBy: { day: "asc" } })).map((x) => ({
        ...x,
        day: x.day.toISOString().slice(0, 10),
      })),
      usoDaIa: await tx.aiUsage.findMany({ where, omit }),
      exerciciosProprios: await tx.exercise.findMany({
        where: { ownerId: userId },
        omit: { ownerId: true, searchTerms: true },
        orderBy: { createdAt: "asc" },
      }),
      favoritos: await tx.exerciseFavorite.findMany({
        where,
        omit,
        include: { exercise: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      }),
      fichas: await tx.trainingPlan.findMany({
        where,
        omit,
        include: { workouts: templates },
        orderBy: { updatedAt: "asc" },
      }),
      modelosAvulsos: await tx.workoutTemplate.findMany({ where: { userId, planId: null }, ...templates }),
      ajustesDeCarga: await tx.loadAdjustment.findMany({
        where,
        omit,
        include: { exercise: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      }),
      trocasDeDia: await tx.dayChange.findMany({
        where,
        omit,
        include: { template: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      }),
      treinos: await tx.workout.findMany({
        where,
        omit,
        orderBy: { createdAt: "asc" },
        include: {
          exercises: { orderBy: { order: "asc" }, include: { sets: { orderBy: { setNumber: "asc" } } } },
        },
      }),
      acessos: await tx.authSession.findMany({ where, omit, orderBy: { expiresAt: "asc" } }),
      operacoesRegistradas: await tx.mutationReceipt.count({ where }),
    }),
    { isolationLevel: "RepeatableRead", maxWait: 10000, timeout: 60000 },
  );
  res.json({
    formato: "fit-sphere-dados",
    versao: 1,
    geradoEm: new Date(),
    leiame:
      "Dados que o servidor do Fit Sphere guarda da sua conta. Horários em UTC, pesos em quilos e medidas em centímetros. " +
      "Nas refeições e metas, valor nulo quer dizer não informado. A água está em mililitros. " +
      "Os dias completos são os que você marcou ou desmarcou no diário, com a data da decisão. " +
      "Em conta, avoidFoods são as palavras que você pediu para evitar nas ideias de refeição. " +
      "Os ajustes de calorias são os que você confirmou, com a intenção, a meta antes, a sugerida e a salva. " +
      "Em itens em casa, have é o que você tem, finished o que acabou e removed o que você excluiu, sem o conteúdo. Na lista de compras, buy é o que falta e cart o que está no carrinho. " +
      "O local é fridge, geladeira, freezer ou cupboard, armário. A data do rótulo é a que você digitou. " +
      "Nas receitas, count diz se o ingrediente conta nos valores: yes, no ou fry, fritura sem saber quanto ficou. " +
      "As unidades são g, ml, un, tbsp, colher de sopa, dessert, colher de sobremesa, tsp, colher de chá, cup, xícara, glass, copo, clove, dente, slice, fatia e pinch, pitada. " +
      "Na semana planejada, planned é o que você pretende comer, eaten o que você já registrou no diário e removed o que você excluiu, sem o conteúdo. Portions são as porções que você pretende comer e cook as que pretende preparar. " +
      "No sono, a diferença de fuso está em minutos e a qualidade vai de 1, muito ruim, a 5, muito boa. " +
      "Nos check-ins, disposição, cansaço, estresse e recuperação vão de 1, o mínimo, a 5, o máximo. " +
      "Os ajustes de carga são as sugestões que você salvou na ficha, com o valor antes e depois. " +
      "As trocas de dia são as que você aceitou pela sugestão da semana. Os dias vão de 1, segunda, a 7, domingo. " +
      "Não inclui a senha nem as chaves de acesso, guardadas apenas como código irreversível, e resume os registros técnicos de envio à quantidade. " +
      "Fotos corporais e lembretes ficam só no aparelho.",
    ...plain(data),
  });
});
