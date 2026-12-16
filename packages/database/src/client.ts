// Loads the root .env before Prisma reads DATABASE_URL.
import "@tradefuel/shared-config";
import { PrismaClient } from "@prisma/client";

/** One client per process, shared across a service via import. */
export const prisma = new PrismaClient();
