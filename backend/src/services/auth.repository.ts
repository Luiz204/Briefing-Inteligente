// Acesso a administradores e sessões: banco (Prisma) e memória (testes).
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "../generated/prisma/client.js";

export interface AdminPublic {
  id: string;
  name: string;
  email: string;
}
export interface AdminWithHash extends AdminPublic {
  passwordHash: string;
}
export interface SessionRecord {
  expiresAt: Date;
  admin: AdminPublic;
}

export interface AuthRepository {
  findAdminByEmail(email: string): Promise<AdminWithHash | null>;
  createSession(data: { tokenHash: string; adminUserId: string; expiresAt: Date }): Promise<void>;
  findSession(tokenHash: string): Promise<SessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteExpiredSessions(now: Date): Promise<void>;
}

const adminPublico = { id: true, name: true, email: true } as const;

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findAdminByEmail(email: string) {
    return this.prisma.adminUser.findUnique({ where: { email }, select: { ...adminPublico, passwordHash: true } });
  }
  async createSession(data: { tokenHash: string; adminUserId: string; expiresAt: Date }) {
    await this.prisma.adminSession.create({ data });
  }
  async findSession(tokenHash: string) {
    const s = await this.prisma.adminSession.findUnique({ where: { tokenHash }, select: { expiresAt: true, adminUser: { select: adminPublico } } });
    return s ? { expiresAt: s.expiresAt, admin: s.adminUser } : null;
  }
  async deleteSession(tokenHash: string) {
    await this.prisma.adminSession.deleteMany({ where: { tokenHash } });
  }
  async deleteExpiredSessions(now: Date) {
    await this.prisma.adminSession.deleteMany({ where: { expiresAt: { lte: now } } });
  }
}

export class InMemoryAuthRepository implements AuthRepository {
  readonly admins: AdminWithHash[] = [];
  readonly sessions = new Map<string, { adminUserId: string; expiresAt: Date }>();

  addAdmin(a: Omit<AdminWithHash, "id">): AdminWithHash {
    const admin = { id: randomUUID(), ...a };
    this.admins.push(admin);
    return admin;
  }
  async findAdminByEmail(email: string) {
    return this.admins.find((a) => a.email === email) ?? null;
  }
  async createSession(d: { tokenHash: string; adminUserId: string; expiresAt: Date }) {
    this.sessions.set(d.tokenHash, { adminUserId: d.adminUserId, expiresAt: d.expiresAt });
  }
  async findSession(tokenHash: string) {
    const s = this.sessions.get(tokenHash);
    const a = s && this.admins.find((x) => x.id === s.adminUserId);
    return s && a ? { expiresAt: s.expiresAt, admin: { id: a.id, name: a.name, email: a.email } } : null;
  }
  async deleteSession(tokenHash: string) {
    this.sessions.delete(tokenHash);
  }
  async deleteExpiredSessions(now: Date) {
    for (const [k, s] of this.sessions) if (s.expiresAt <= now) this.sessions.delete(k);
  }
}
