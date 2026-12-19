import { NextResponse } from "next/server";
import { CryptoConfigError, encryptToken, maskToken } from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { updateSettingsSchema } from "@/lib/validation/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SafeSettingsResponse {
  providerMode: "DEMO" | "DYNATRACE";
  effectiveDataSource: "DEMO" | "DYNATRACE";
  fallbackReason: string | null;
  dynatraceBaseUrl: string | null;
  hasApiToken: boolean;
  tokenHint: string | null;
  lastTestedAt: string | null;
  lastTestStatus: "UNCONFIGURED" | "CONNECTED" | "FAILED";
  lastTestMessage: string | null;
  defaultCpuTargetPct: number;
  defaultRamTargetPct: number;
  defaultStorageTargetPct: number;
}

function serializeSetting(
  setting: {
    providerMode: "DEMO" | "DYNATRACE";
    dynatraceBaseUrl: string | null;
    encryptedApiToken: string | null;
    tokenHint: string | null;
    lastTestedAt: Date | null;
    lastTestStatus: "UNCONFIGURED" | "CONNECTED" | "FAILED";
    lastTestMessage: string | null;
    defaultCpuTargetPct: number;
    defaultRamTargetPct: number;
    defaultStorageTargetPct: number;
  } | null,
): SafeSettingsResponse {
  const providerMode = setting?.providerMode ?? "DEMO";
  const dynatraceBaseUrl = setting?.dynatraceBaseUrl ?? null;
  const hasApiToken = Boolean(setting?.encryptedApiToken);
  const isLiveReady =
    providerMode === "DYNATRACE" && Boolean(dynatraceBaseUrl) && hasApiToken;

  const fallbackReason =
    providerMode === "DYNATRACE" && !isLiveReady
      ? "Dynatrace mode is selected, but Base URL or API Token is incomplete. Operating in Demo Mode."
      : null;

  return {
    providerMode,
    effectiveDataSource: isLiveReady ? "DYNATRACE" : "DEMO",
    fallbackReason,
    dynatraceBaseUrl,
    hasApiToken,
    tokenHint: setting?.tokenHint ?? null,
    lastTestedAt: setting?.lastTestedAt
      ? setting.lastTestedAt.toISOString()
      : null,
    lastTestStatus: setting?.lastTestStatus ?? "UNCONFIGURED",
    lastTestMessage: setting?.lastTestMessage ?? null,
    defaultCpuTargetPct: setting?.defaultCpuTargetPct ?? 80,
    defaultRamTargetPct: setting?.defaultRamTargetPct ?? 80,
    defaultStorageTargetPct: setting?.defaultStorageTargetPct ?? 70,
  };
}

export async function GET() {
  try {
    const setting = await prisma.integrationSetting.findUnique({
      where: { id: "default" },
    });
    return NextResponse.json(serializeSetting(setting));
  } catch {
    return NextResponse.json(
      { error: "Failed to load integration settings." },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path,
          code: issue.code,
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const hasExplicitBaseUrl =
    typeof body === "object" &&
    body !== null &&
    Object.prototype.hasOwnProperty.call(body, "dynatraceBaseUrl");

  try {
    const existing = await prisma.integrationSetting.findUnique({
      where: { id: "default" },
    });

    let nextEncryptedToken = existing?.encryptedApiToken ?? null;
    let nextTokenHint = existing?.tokenHint ?? null;
    let credentialsChanged = false;

    if (input.clearApiToken) {
      nextEncryptedToken = null;
      nextTokenHint = null;
      credentialsChanged = true;
    } else if (input.apiToken) {
      try {
        nextEncryptedToken = encryptToken(input.apiToken);
      } catch (err) {
        const message =
          err instanceof CryptoConfigError
            ? err.message
            : "Failed to encrypt API token on server.";
        return NextResponse.json({ error: message }, { status: 500 });
      }
      nextTokenHint = maskToken(input.apiToken);
      credentialsChanged = true;
    }

    const nextBaseUrl = hasExplicitBaseUrl
      ? input.dynatraceBaseUrl
      : (existing?.dynatraceBaseUrl ?? null);

    if (nextBaseUrl !== (existing?.dynatraceBaseUrl ?? null)) {
      credentialsChanged = true;
    }

    if (input.providerMode === "DYNATRACE" && !nextEncryptedToken) {
      return NextResponse.json(
        {
          error:
            "A Dynatrace API Token is required when switching provider mode to DYNATRACE.",
        },
        { status: 400 },
      );
    }

    const resetTestMetadata =
      credentialsChanged ||
      (input.providerMode === "DEMO" && !nextEncryptedToken);

    const saved = await prisma.integrationSetting.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        providerMode: input.providerMode,
        dynatraceBaseUrl: nextBaseUrl,
        encryptedApiToken: nextEncryptedToken,
        tokenHint: nextTokenHint,
        lastTestStatus: "UNCONFIGURED",
        lastTestedAt: null,
        lastTestMessage: null,
        defaultCpuTargetPct: input.defaultCpuTargetPct,
        defaultRamTargetPct: input.defaultRamTargetPct,
        defaultStorageTargetPct: input.defaultStorageTargetPct,
      },
      update: {
        providerMode: input.providerMode,
        dynatraceBaseUrl: nextBaseUrl,
        encryptedApiToken: nextEncryptedToken,
        tokenHint: nextTokenHint,
        ...(resetTestMetadata
          ? {
              lastTestStatus: "UNCONFIGURED",
              lastTestedAt: null,
              lastTestMessage: null,
            }
          : {}),
        defaultCpuTargetPct: input.defaultCpuTargetPct,
        defaultRamTargetPct: input.defaultRamTargetPct,
        defaultStorageTargetPct: input.defaultStorageTargetPct,
      },
    });

    return NextResponse.json(serializeSetting(saved));
  } catch {
    return NextResponse.json(
      { error: "Failed to save integration settings." },
      { status: 500 },
    );
  }
}
