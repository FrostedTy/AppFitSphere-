const { isDedicatedOrigin } = require("../src/services/target.cjs");
const { approvedOrigin } = require("../homologation.json");
if (!isDedicatedOrigin(process.env.EXPO_PUBLIC_API_URL, approvedOrigin)) {
  console.error("Origem de homologação ausente, divergente ou não autorizada.");
  process.exitCode = 1;
} else console.log("Origem configurada. Ainda é preciso conferir o serviço e o banco isolados.");
