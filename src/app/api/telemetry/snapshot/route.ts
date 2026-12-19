import { NextResponse } from "next/server";
import { z } from "zod";
import { getTelemetrySnapshots } from "@/lib/telemetry/provider-factory";
import {
  lookbackDaysSchema,
  peakMetricModeSchema,
} from "@/lib/validation/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const telemetrySnapshotBodySchema = z.object({
  hostEntityIds: z
    .array(z.string().trim().min(1, "Host entity ID cannot be empty"))
    .min(1, "At least one hostEntityId is required")
    .max(50, "At most 50 hosts can be queried in a single snapshot"),
  lookbackDays: lookbackDaysSchema.default(30),
  peakMetricMode: peakMetricModeSchema.default("MAX"),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = telemetrySnapshotBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  try {
    const envelope = await getTelemetrySnapshots(parsed.data);
    return NextResponse.json(envelope);
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch telemetry snapshot." },
      { status: 500 },
    );
  }
}
