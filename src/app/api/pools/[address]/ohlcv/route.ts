import { connection } from "next/server";
import { getPoolOhlcv } from "@/lib/coingecko";

type Params = { params: Promise<{ address: string }> };

export async function GET(request: Request, { params }: Params) {
  await connection();
  try {
    const { address } = await params;
    const { searchParams } = new URL(request.url);
    const timeframeParam = searchParams.get("timeframe") || "minute";
    const timeframe =
      timeframeParam === "hour" || timeframeParam === "day"
        ? timeframeParam
        : "minute";
    const aggregate = Number(searchParams.get("aggregate") || "15");
    const limit = Number(searchParams.get("limit") || "96");

    const result = await getPoolOhlcv(
      address,
      timeframe,
      Number.isFinite(aggregate) ? aggregate : 15,
      Number.isFinite(limit) ? limit : 96,
    );

    return Response.json(
      {
        poolAddress: address,
        timeframe,
        ...result,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30",
        },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: message }, { status: 502 });
  }
}
