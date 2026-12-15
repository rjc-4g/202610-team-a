import { prisma } from "@/lib/prisma";

// DB 接続確認用
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", db: "connected" });
  } catch (error) {
    console.error(error);
    return Response.json({ status: "error", db: "disconnected" }, { status: 500 });
  }
}
