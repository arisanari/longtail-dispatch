import { connection } from "next/server";
import { getTokenOnchain } from "@/lib/solana";

type Params = { params: Promise<{ mint: string }> };

export async function GET(_request: Request, { params }: Params) {
  await connection();
  try {
    const { mint } = await params;
    if (!mint || mint.length < 32) {
      return Response.json({ error: "Invalid mint address" }, { status: 400 });
    }

    const { data, cached } = await getTokenOnchain(mint);
    return Response.json(
      { cached, fetchedAt: new Date().toISOString(), ...data },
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
