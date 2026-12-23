const { isTestService } = require("./target.cjs");

class HealthError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// A single anonymous probe serves concurrent requests. Retry the probe only.
function betaHealth(
  origin,
  {
    request = fetch,
    time = Date.now,
    delay = (ms) => new Promise((r) => setTimeout(r, ms)),
    timeout = 95000,
  } = {},
) {
  const url = origin + "/health";
  let pending,
    confirmedUntil = 0;
  async function probe() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await request(url, {
        redirect: "error",
        cache: "no-store",
        signal: controller.signal,
      });
      if (response.redirected || (response.url && response.url !== url))
        throw new HealthError(
          "CONFIG",
          "O endereço do servidor não corresponde à Beta.",
        );
      if (!response.ok)
        throw new HealthError(
          "UNAVAILABLE",
          "Servidor temporariamente indisponível. Tente novamente.",
        );
      const data = await response.json().catch(() => null);
      if (!data)
        throw new HealthError(
          "UNAVAILABLE",
          "O servidor ainda não retornou uma resposta válida.",
        );
      if (!isTestService(data))
        throw new HealthError(
          "CONFIG",
          "Este servidor não foi identificado como Fit Sphere Beta.",
        );
    } catch (error) {
      if (error instanceof HealthError) throw error;
      throw new HealthError(
        controller.signal.aborted ? "TIMEOUT" : "NETWORK",
        controller.signal.aborted
          ? "O servidor demorou a responder. Tente novamente."
          : "Não foi possível conectar. Verifique a rede.",
      );
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    invalidate() {
      confirmedUntil = 0;
    },
    confirm() {
      if (pending) return pending;
      if (time() < confirmedUntil) return Promise.resolve();
      pending = (async () => {
        for (let attempt = 0; ; attempt++) {
          try {
            await probe();
            confirmedUntil = time() + 30000;
            return;
          } catch (error) {
            if (attempt || error.code === "CONFIG") throw error;
            await delay(750);
          }
        }
      })().finally(() => {
        pending = undefined;
      });
      return pending;
    },
  };
}
module.exports = { betaHealth };
