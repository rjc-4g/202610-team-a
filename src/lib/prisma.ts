import { PrismaClient } from "@prisma/client";

// 開発サーバのホットリロードで接続が増えないよう、グローバルに 1 つだけ持つ
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
