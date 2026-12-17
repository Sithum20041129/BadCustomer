import { AsyncLocalStorage } from "node:async_hooks";
import { PrismaClient } from "@prisma/client";
import { env } from "./env";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const requestPrismaStorage = new AsyncLocalStorage<PrismaClient>();

let nodeClient: PrismaClient | undefined = globalForPrisma.prisma;

function getOrCreateNodeClient(): PrismaClient {
  if (!nodeClient) {
    nodeClient = new PrismaClient({
      log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
    if (env.NODE_ENV !== "production") {
      globalForPrisma.prisma = nodeClient;
    }
  }
  return nodeClient;
}

/**
 * Runs a Cloudflare Worker request handler with a request-scoped PrismaClient
 * stored in AsyncLocalStorage so promises are never shared across requests.
 */
export function runWithPrismaClient<T>(client: PrismaClient, fn: () => T): T {
  return requestPrismaStorage.run(client, fn);
}

/**
 * Shared PrismaClient proxy:
 * - In Cloudflare Workers: resolves the request-scoped WASM + Neon HTTP client from AsyncLocalStorage.
 * - In local Node.js / Express / Vitest: falls back to the standard singleton PrismaClient.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = requestPrismaStorage.getStore() ?? getOrCreateNodeClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
