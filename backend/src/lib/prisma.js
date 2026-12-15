import { PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";

// Uma única instância evita abrir múltiplos pools durante o hot reload local.
const prisma = new PrismaClient();

export default prisma;
