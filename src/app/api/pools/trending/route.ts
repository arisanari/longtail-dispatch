import { connection } from "next/server";
import { getTrendingLongTail } from "@/lib/coingecko";

export async function GET() {
  await connection();
  try {
    const feed = await getTrendingLongTail();
    return Response.json(feed, {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: message }, { status: 502 });
  }
}
