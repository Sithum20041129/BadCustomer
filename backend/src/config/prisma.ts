import { PrismaNeonHttp } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";
import { env } from "./env";

function buildDatabaseUrl(rawUrl: string): string {
  if (!rawUrl || rawUrl.includes("connect_timeout=")) {
    return rawUrl;
  }
  const separator = rawUrl.includes("?") ? "&" : "?";
  return `${rawUrl}${separator}connect_timeout=15`;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

let activeClient: PrismaClient | undefined = globalForPrisma.prisma;

function getOrCreateNodeClient(): PrismaClient {
  if (!activeClient) {
    activeClient = new PrismaClient({
      datasources: {
        db: {
          url: buildDatabaseUrl(env.DATABASE_URL),
        },
      },
      log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
    if (env.NODE_ENV !== "production") {
      globalForPrisma.prisma = activeClient;
    }
  }
  return activeClient;
}

/**
 * Initializes Prisma with the Neon HTTP driver adapter for Cloudflare Workers.
 * Uses Neon's HTTPS fetch endpoint (no raw TCP sockets or WebSocket pool setup).
 */
export function initWorkerPrisma(databaseUrl: string): PrismaClient {
  const adapter = new PrismaNeonHttp(databaseUrl, {});
  activeClient = new PrismaClient({ adapter });
  return activeClient;
}

/**
 * Shared PrismaClient proxy:
 * - In local Node.js / Express / Vitest: uses the standard singleton PrismaClient.
 * - In Cloudflare Workers: transparently delegates to the Neon HTTP PrismaClient.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = activeClient ?? getOrCreateNodeClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
