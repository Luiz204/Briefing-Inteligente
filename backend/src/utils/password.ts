// Senhas de administrador com Argon2id (parâmetros padrão do @node-rs/argon2: 19 MiB, 2 iterações, recomendados pela OWASP).
import { hash, verify } from "@node-rs/argon2";

export const MIN_PASSWORD_LENGTH = 12;

export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false; // hash corrompido ou em formato desconhecido
  }
}

/**
 * Hash de uma senha aleatória, usado para gastar o mesmo tempo quando o e-mail não existe
 * (o tempo de resposta não revela quais e-mails são de administradores).
 */
let hashFicticio: Promise<string> | null = null;
export function dummyPasswordHash(): Promise<string> {
  hashFicticio ??= hash(`nao-existe-${Math.random()}`);
  return hashFicticio;
}
