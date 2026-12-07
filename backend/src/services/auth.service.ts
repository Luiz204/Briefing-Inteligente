// Login do administrador e sessões guardadas no servidor (revogáveis no logout).
import { AppError } from "../utils/app-error.js";
import { dummyPasswordHash, verifyPassword } from "../utils/password.js";
import { generateToken, hashToken, isTokenFormat } from "../utils/tokens.js";
import type { AdminPublic, AuthRepository } from "./auth.repository.js";

export interface AuthOptions {
  sessionTtlMs: number;
  now?: () => Date;
}

const CREDENCIAIS_INVALIDAS = () => new AppError("E-mail ou senha incorretos.", 401, "INVALID_CREDENTIALS");

export function createAuthService(repo: AuthRepository, opts: AuthOptions) {
  const agora = opts.now ?? (() => new Date());

  return {
    /** Mesma resposta e tempo parecido para e-mail inexistente e senha errada. */
    async login(email: string, password: string): Promise<{ token: string; admin: AdminPublic; expiresAt: Date }> {
      const admin = await repo.findAdminByEmail(email);
      if (!admin) {
        await verifyPassword(await dummyPasswordHash(), password);
        throw CREDENCIAIS_INVALIDAS();
      }
      if (!(await verifyPassword(admin.passwordHash, password))) throw CREDENCIAIS_INVALIDAS();

      const token = generateToken();
      const expiresAt = new Date(agora().getTime() + opts.sessionTtlMs);
      await repo.deleteExpiredSessions(agora());
      await repo.createSession({ tokenHash: hashToken(token), adminUserId: admin.id, expiresAt });
      return { token, admin: { id: admin.id, name: admin.name, email: admin.email }, expiresAt };
    },

    /** Administrador dono do token de sessão, ou null (ausente, malformado, inexistente ou expirado). */
    async authenticate(token: unknown): Promise<AdminPublic | null> {
      if (!isTokenFormat(token)) return null;
      const hash = hashToken(token);
      const sessao = await repo.findSession(hash);
      if (!sessao) return null;
      if (sessao.expiresAt <= agora()) {
        await repo.deleteSession(hash);
        return null;
      }
      return sessao.admin;
    },

    async logout(token: unknown): Promise<void> {
      if (isTokenFormat(token)) await repo.deleteSession(hashToken(token));
    },
  };
}
export type AuthService = ReturnType<typeof createAuthService>;
