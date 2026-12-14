import { connection } from "next/server";

/**
 * Placeholder for an external TTS engine (ElevenLabs / OpenAI / etc.).
 * Keys must live server-side only — never expose them to the client.
 * Returns 501 until a provider + env key are configured.
 */
export async function POST() {
  await connection();
  return Response.json(
    {
      error:
        "External TTS is not configured yet. Use the browser speech provider, or set a server-side TTS key and implement this route.",
      provider: null,
    },
    { status: 501 },
  );
}
