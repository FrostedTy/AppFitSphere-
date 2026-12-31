import type { Food } from "./foods";
import { macroKeys, type Macro } from "./meals.ts";

export type Product = Record<Macro, number | null> & {
  code: string;
  name: string;
  unit: "g" | "ml";
  serving: number | null;
};
export type Lookup =
  | { status: "found"; product: Product }
  | { status: "not_found" | "store" | "busy" | "unavailable" };

/** EAN-8, UPC-A, EAN-13 or GTIN-14. The last digit confirms the others. */
export function barcodeOf(raw: string) {
  const code = raw.replace(/[\s.-]/g, "");
  if (!/^(\d{8}|\d{12,14})$/.test(code)) throw Error("Digite todos os números do código, de 8 a 14 dígitos.");
  const sum = [...code].reverse().reduce((total, x, i) => total + Number(x) * (i % 2 ? 3 : 1), 0);
  if (sum % 10) throw Error("Confira os números. O código digitado não é válido.");
  return code;
}
export const lookupMessages = {
  not_found: "Produto não encontrado. Volte e digite os valores da embalagem.",
  store: "Este código é interno da loja, como o de balança, e não identifica o produto. Busque o alimento pelo nome.",
  busy: "Há muitas consultas agora. Tente de novo em um minuto ou digite os valores da embalagem.",
  unavailable: "A consulta não está disponível agora. Tente mais tarde ou digite os valores da embalagem.",
};
export const isProduct = (x: Product | undefined): x is Product =>
  !!x &&
  typeof x.name === "string" &&
  (x.unit === "g" || x.unit === "ml") &&
  (x.serving === null || typeof x.serving === "number") &&
  macroKeys.every((k) => x[k] === null || typeof x[k] === "number");
export const foodOf = ({ code, ...product }: Product): Food => ({ ...product, id: code, source: "OPEN_FOOD_FACTS" });
