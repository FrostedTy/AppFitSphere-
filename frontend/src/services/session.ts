import type { AuthUser } from "../types/auth";
export type Tokens = { user?: AuthUser; accessToken: string; refreshToken: string; requestId: string };

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Dependencies = {
  read: () => Promise<Tokens | null>;
  write: (tokens: Tokens | null) => Promise<void>;
  renew: (tokens: Tokens) => Promise<Omit<Tokens, "requestId">>;
  revoke: (refreshToken: string) => Promise<void>;
  uuid: () => string;
};

// Screens keep a stable handle. A delayed response must never switch accounts.
export function createSessionStore(deps: Dependencies) {
  let current: Tokens | null = null;
  let handle: string | null = null;
  let pending: Promise<void> | undefined;
  let writing = Promise.resolve();
  let expired: (code?: string, user?: AuthUser) => void = () => {};
  const persist = (value: Tokens | null) => {
    writing = writing.catch(() => {}).then(() => deps.write(value));
    return writing;
  };
  const invalid = () => new ApiError(401, "SESSION_REVOKED", "Sessão encerrada. Entre novamente.");
  async function clear(code?: string) {
    const user = current?.user;
    current = null;
    handle = null;
    pending = undefined;
    expired(code, user);
    await persist(null);
  }
  async function rotate(previous: Tokens) {
    try {
      const response = await deps.renew(previous);
      if (current !== previous) throw invalid();
      const next = {
        user: previous.user,
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
        requestId: deps.uuid(),
      };
      await persist(next);
      if (current === previous) current = next;
    } catch (error) {
      if (current === previous && error instanceof ApiError && error.status === 401) await clear();
      throw error;
    }
  }
  return {
    onExpired(listener: (code?: string, user?: AuthUser) => void) {
      expired = listener;
    },
    async restore() {
      const saved = await deps.read();
      if (!current && saved) {
        current = saved;
        handle = saved.accessToken;
      }
      return handle;
    },
    cachedUser() {
      return current?.user;
    },
    async login(accessToken: string, refreshToken: string, user?: AuthUser) {
      const next = { ...(user ? { user } : {}), accessToken, refreshToken, requestId: deps.uuid() };
      await persist(next);
      current = next;
      handle = accessToken;
      pending = undefined;
    },
    // The account no longer exists on the server, so there is nothing to revoke.
    forget: () => clear(),
    async logout() {
      const old = current;
      await Promise.all([clear(), old ? deps.revoke(old.refreshToken) : Promise.resolve()]);
    },
    async request<T>(key: string, send: (access: string) => Promise<T>): Promise<T> {
      if (!current || key !== handle) throw invalid();
      const previous = current;
      try {
        return await send(previous.accessToken);
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401 || key !== handle) throw error;
        if (previous === current) {
          if (error.code !== "TOKEN_EXPIRED") {
            await clear(error.code);
            throw error.code === "ACCOUNT_DELETED" ? error : invalid();
          }
          if (!pending) {
            const job = rotate(previous).finally(() => {
              if (pending === job) pending = undefined;
            });
            pending = job;
          }
          await pending;
        }
        if (!current || key !== handle) throw invalid();
        const retried = current;
        try {
          return await send(retried.accessToken);
        } catch (retryError) {
          if (current === retried && retryError instanceof ApiError && retryError.status === 401)
            await clear(retryError.code);
          throw retryError;
        }
      }
    },
  };
}
