import { PrismaClient } from "@prisma/client";
import { env } from "./env";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

let activeClient: PrismaClient | undefined = globalForPrisma.prisma;

function getOrCreateNodeClient(): PrismaClient {
  if (!activeClient) {
    activeClient = new PrismaClient({
      log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
    if (env.NODE_ENV !== "production") {
      globalForPrisma.prisma = activeClient;
    }
  }
  return activeClient;
}

/**
 * Allows the Cloudflare Worker entrypoint (`src/worker.ts`) to inject a
 * WASM + Neon HTTP PrismaClient without pulling `@prisma/client/wasm`
 * into local Node.js / Vitest code.
 */
export function setActivePrismaClient(client: PrismaClient): void {
  activeClient = client;
}

/**
 * Shared PrismaClient proxy:
 * - In local Node.js / Express / Vitest: uses the standard singleton PrismaClient.
 * - In Cloudflare Workers: transparently delegates to the injected WASM + Neon HTTP client.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = activeClient ?? getOrCreateNodeClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
