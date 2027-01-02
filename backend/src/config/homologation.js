// Local check only. Do not log, return or derive a target from untrusted connection strings.
export function checkHomologation(env) {
  const deny = () => {
    throw Error("Homologação bloqueada. Confira o ambiente, o banco e as credenciais isoladas.");
  };
  // A key alone is refused: it may have been pasted here by mistake. Removing the key is enough to turn the AI off.
  if (env.GEMINI_API_KEY && env.HOMOLOGATION_AI !== "true")
    throw Error("Homologação bloqueada. A chave da IA só é aceita com HOMOLOGATION_AI=true.");
  const host = env.HOMOLOGATION_DB_HOST;
  if (
    env.FIT_SPHERE_ENV !== "homologation" ||
    env.NODE_ENV !== "production" ||
    !host ||
    !/^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/.test(host) ||
    host.includes("-pooler.") ||
    host.includes("..") ||
    env.NUTRITION_AI_MODE === "mock" ||
    env.CORS_ORIGIN?.trim()
  )
    deny();
  for (const [value, expected] of [
    [env.DIRECT_URL, host],
    [env.DATABASE_URL, host.replace(".", "-pooler.")],
  ]) {
    let url;
    try {
      url = new URL(value);
    } catch {
      deny();
    }
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      url.hostname !== expected ||
      url.username !== "fitsphere_beta" ||
      !url.password ||
      url.pathname !== "/fitsphere_homologation" ||
      url.hash ||
      (url.port && url.port !== "5432") ||
      url.searchParams.getAll("sslmode").length !== 1 ||
      url.searchParams.get("sslmode") !== "require" ||
      [...url.searchParams.keys()].some(
        (k) => !["sslmode", "channel_binding", "connection_limit", "pool_timeout"].includes(k),
      )
    )
      deny();
  }
}
