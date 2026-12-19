import { NextResponse } from "next/server";
import { listTelemetryHosts } from "@/lib/telemetry/provider-factory";
import { tierRoleSchema } from "@/lib/validation/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() || undefined;
  const rawTier = searchParams.get("tier")?.trim() || undefined;

  let tier: "APP" | "BACKEND" | "DATABASE" | "CUSTOM" | undefined;
  if (rawTier) {
    const parsedTier = tierRoleSchema.safeParse(rawTier.toUpperCase());
    if (!parsedTier.success) {
      return NextResponse.json(
        {
          error:
            "Invalid tier filter. Expected APP, BACKEND, DATABASE, or CUSTOM.",
        },
        { status: 400 },
      );
    }
    tier = parsedTier.data;
  }

  try {
    const envelope = await listTelemetryHosts({ query, tier });
    return NextResponse.json(envelope);
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch telemetry host inventory." },
      { status: 500 },
    );
  }
}
