import { Business, User } from "@prisma/client";

export type AuthenticatedUser = User & {
  business: Business | null;
};

declare global {
  namespace Express {
    interface Request {
      currentUser?: AuthenticatedUser;
      rawBody?: Buffer;
    }
  }
}

export {};
