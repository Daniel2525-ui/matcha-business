import { connection } from "next/server";
import { loadShared } from "@/lib/db";

// Phones poll this every few seconds; it must never be cached or prerendered.
export async function GET() {
  await connection();
  try {
    return Response.json(await loadShared(), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("loadShared failed", e);
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
