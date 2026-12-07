// Tokens aleatórios (links públicos e sessões). Só o hash vai para o banco.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** 32 bytes de crypto.randomBytes em base64url: 43 caracteres, 256 bits de entropia. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Formato de um token gerado por generateToken (recusa cedo valores que não podem ser tokens). */
export function isTokenFormat(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

/**
 * SHA-256 do token. Como o token tem 256 bits aleatórios, um hash rápido basta (não há o que adivinhar),
 * e permite buscar pelo hash com índice único.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Comparação em tempo constante de dois hashes hexadecimais. */
export function sameHash(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb);
}

/** Para logs: nunca o token inteiro. */
export function maskToken(token: string): string {
  return token.length > 6 ? `${token.slice(0, 4)}…` : "…";
}
