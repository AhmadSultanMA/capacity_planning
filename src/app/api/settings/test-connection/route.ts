import { NextResponse } from "next/server";
import {
  CryptoConfigError,
  CryptoDecryptionError,
  decryptToken,
} from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { DynatraceProvider } from "@/lib/telemetry/dynatrace-provider";
import { testConnectionSchema } from "@/lib/validation/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown = {};
  const rawText = await request.text();
  if (rawText.trim().length > 0) {
    try {
      body = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }
  }

  const parsed = testConnectionSchema.safeParse(body);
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

  try {
    const existing = await prisma.integrationSetting.findUnique({
      where: { id: "default" },
    });

    const effectiveBaseUrl =
      parsed.data.dynatraceBaseUrl ?? existing?.dynatraceBaseUrl ?? null;

    let effectiveToken = parsed.data.apiToken ?? null;
    if (!effectiveToken && existing?.encryptedApiToken) {
      try {
        effectiveToken = decryptToken(existing.encryptedApiToken);
      } catch (err) {
        const msg =
          err instanceof CryptoConfigError ||
          err instanceof CryptoDecryptionError
            ? "Stored API Token could not be decrypted. Verify APP_ENCRYPTION_KEY or re-enter the token."
            : "Failed to decrypt stored API Token.";

        return NextResponse.json(
          {
            ok: false,
            status: "FAILED",
            errorCode: "UNAUTHORIZED",
            httpStatus: null,
            message: msg,
            scopeHint:
              "Re-save your Dynatrace API Token after verifying APP_ENCRYPTION_KEY.",
            detectedHostCount: null,
            testedAt: new Date().toISOString(),
          },
          { status: 400 },
        );
      }
    }

    if (!effectiveBaseUrl || !effectiveToken) {
      return NextResponse.json(
        {
          ok: false,
          status: "FAILED",
          errorCode: "UNAUTHORIZED",
          httpStatus: null,
          message:
            "Both Dynatrace Base URL and API Token are required to test the connection.",
          scopeHint:
            "Enter a valid https:// Dynatrace Base URL and an API Token with 'entities.read' and 'metrics.read' scopes.",
          detectedHostCount: null,
          testedAt: new Date().toISOString(),
        },
        { status: 400 },
      );
    }

    const provider = new DynatraceProvider({
      baseUrl: effectiveBaseUrl,
      apiToken: effectiveToken,
    });

    const result = await provider.testConnection();

    await prisma.integrationSetting.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        providerMode: "DEMO",
        lastTestedAt: new Date(result.testedAt),
        lastTestStatus: result.status,
        lastTestMessage: result.message,
      },
      update: {
        lastTestedAt: new Date(result.testedAt),
        lastTestStatus: result.status,
        lastTestMessage: result.message,
      },
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Failed to execute Dynatrace connection test." },
      { status: 500 },
    );
  }
}
