// Verifica a API e a conexão com o banco.
import { prisma } from "../config/database.js";

export interface HealthStatus {
  status: "ok" | "degraded";
  uptimeSeconds: number;
  timestamp: string;
  database: "up" | "down";
}

export type DatabasePing = () => Promise<void>;

const pingPrisma: DatabasePing = async () => {
  await prisma.$queryRaw`SELECT 1`;
};

export async function getHealth(ping: DatabasePing = pingPrisma): Promise<HealthStatus> {
  let database: HealthStatus["database"] = "up";
  try {
    await ping();
  } catch {
    database = "down";
  }
  return {
    status: database === "up" ? "ok" : "degraded",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database,
  };
}
