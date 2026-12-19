import {
  CryptoConfigError,
  CryptoDecryptionError,
  decryptToken,
} from "@/lib/crypto";
import { prisma } from "@/lib/db";
import { DemoProvider } from "./demo-provider";
import { DynatraceApiError, DynatraceProvider } from "./dynatrace-provider";
import type {
  TelemetryDataSource,
  TelemetryFetchFn,
  TelemetryHostsEnvelope,
  TelemetryListHostsOptions,
  TelemetryProvider,
  TelemetrySnapshotRequest,
  TelemetrySnapshotsEnvelope,
} from "./types";

export interface StoredIntegrationSettingRecord {
  providerMode: "DEMO" | "DYNATRACE";
  dynatraceBaseUrl: string | null;
  encryptedApiToken: string | null;
}

export interface ProviderFactoryDependencies {
  loadSetting?: () => Promise<StoredIntegrationSettingRecord | null>;
  encryptionKeyOverride?: string;
  fetchFn?: TelemetryFetchFn;
  timeoutMs?: number;
}

export interface ResolvedTelemetryProvider {
  provider: TelemetryProvider;
  dataSource: TelemetryDataSource;
  fallbackReason?: string;
}

const TOKEN_REDACT_REGEX = /dt0c01\.[A-Za-z0-9._-]+/g;

function sanitizeFallbackReason(message: string): string {
  return message.replace(TOKEN_REDACT_REGEX, "[REDACTED_TOKEN]");
}

async function loadDefaultIntegrationSetting(): Promise<StoredIntegrationSettingRecord | null> {
  return prisma.integrationSetting.findUnique({
    where: { id: "default" },
    select: {
      providerMode: true,
      dynatraceBaseUrl: true,
      encryptedApiToken: true,
    },
  });
}

/**
 * Resolves the active `TelemetryProvider` from `IntegrationSetting` (`id = "default"`).
 * Returns `DynatraceProvider` ONLY when `providerMode === "DYNATRACE"` and valid
 * Base URL + decryptable API Token are present; otherwise falls back cleanly to `DemoProvider`.
 */
export async function resolveTelemetryProvider(
  deps?: ProviderFactoryDependencies,
): Promise<ResolvedTelemetryProvider> {
  const demoProvider = new DemoProvider();
  const loadSetting = deps?.loadSetting ?? loadDefaultIntegrationSetting;

  let setting: StoredIntegrationSettingRecord | null;
  try {
    setting = await loadSetting();
  } catch {
    return {
      provider: demoProvider,
      dataSource: "DEMO",
      fallbackReason:
        "Unable to load integration settings from database. Showing Demo Mode data.",
    };
  }

  if (!setting || setting.providerMode === "DEMO") {
    return {
      provider: demoProvider,
      dataSource: "DEMO",
    };
  }

  if (!setting.dynatraceBaseUrl || !setting.encryptedApiToken) {
    return {
      provider: demoProvider,
      dataSource: "DEMO",
      fallbackReason:
        "Dynatrace mode is selected, but Base URL or API Token is missing. Falling back to Demo Mode.",
    };
  }

  let decryptedToken: string;
  try {
    decryptedToken = decryptToken(
      setting.encryptedApiToken,
      deps?.encryptionKeyOverride,
    );
  } catch (err) {
    const reason =
      err instanceof CryptoConfigError || err instanceof CryptoDecryptionError
        ? "Stored Dynatrace API Token could not be decrypted (check APP_ENCRYPTION_KEY). Falling back to Demo Mode."
        : "Unexpected token decryption error. Falling back to Demo Mode.";

    return {
      provider: demoProvider,
      dataSource: "DEMO",
      fallbackReason: reason,
    };
  }

  try {
    const dynatraceProvider = new DynatraceProvider({
      baseUrl: setting.dynatraceBaseUrl,
      apiToken: decryptedToken,
      timeoutMs: deps?.timeoutMs,
      fetchFn: deps?.fetchFn,
    });

    return {
      provider: dynatraceProvider,
      dataSource: "DYNATRACE",
    };
  } catch (err) {
    const detail =
      err instanceof Error
        ? sanitizeFallbackReason(err.message)
        : "Invalid Dynatrace configuration.";

    return {
      provider: demoProvider,
      dataSource: "DEMO",
      fallbackReason: `${detail} Falling back to Demo Mode.`,
    };
  }
}

/**
 * Lists telemetry hosts from the resolved provider, automatically falling back to
 * `DemoProvider` with explicit `dataSource: "DEMO"` and `fallbackReason` if Live Dynatrace is unreachable.
 */
export async function listTelemetryHosts(
  options?: TelemetryListHostsOptions,
  deps?: ProviderFactoryDependencies,
): Promise<TelemetryHostsEnvelope> {
  const resolved = await resolveTelemetryProvider(deps);

  if (resolved.dataSource === "DEMO") {
    const hosts = await resolved.provider.listHosts(options);
    return {
      dataSource: "DEMO",
      ...(resolved.fallbackReason
        ? { fallbackReason: resolved.fallbackReason }
        : {}),
      fetchedAt: new Date().toISOString(),
      hosts,
    };
  }

  try {
    const hosts = await resolved.provider.listHosts(options);
    return {
      dataSource: "DYNATRACE",
      fetchedAt: new Date().toISOString(),
      hosts,
    };
  } catch (err) {
    const demoHosts = await new DemoProvider().listHosts(options);
    const reason =
      err instanceof DynatraceApiError
        ? `${sanitizeFallbackReason(err.message)} Falling back to Demo Mode.`
        : "Dynatrace host discovery failed. Falling back to Demo Mode.";

    return {
      dataSource: "DEMO",
      fallbackReason: reason,
      fetchedAt: new Date().toISOString(),
      hosts: demoHosts,
    };
  }
}

/**
 * Fetches host metric snapshots from the resolved provider, automatically falling back to
 * `DemoProvider` with explicit `dataSource: "DEMO"` and `fallbackReason` if Live Dynatrace fails.
 */
export async function getTelemetrySnapshots(
  request: TelemetrySnapshotRequest,
  deps?: ProviderFactoryDependencies,
): Promise<TelemetrySnapshotsEnvelope> {
  const resolved = await resolveTelemetryProvider(deps);

  if (resolved.dataSource === "DEMO") {
    const snapshots = await resolved.provider.getHostSnapshots(request);
    return {
      dataSource: "DEMO",
      ...(resolved.fallbackReason
        ? { fallbackReason: resolved.fallbackReason }
        : {}),
      fetchedAt: new Date().toISOString(),
      snapshots,
    };
  }

  try {
    const snapshots = await resolved.provider.getHostSnapshots(request);
    return {
      dataSource: "DYNATRACE",
      fetchedAt: new Date().toISOString(),
      snapshots,
    };
  } catch (err) {
    const demoSnapshots = await new DemoProvider().getHostSnapshots(request);
    const reason =
      err instanceof DynatraceApiError
        ? `${sanitizeFallbackReason(err.message)} Falling back to Demo Mode.`
        : "Dynatrace telemetry snapshot failed. Falling back to Demo Mode.";

    return {
      dataSource: "DEMO",
      fallbackReason: reason,
      fetchedAt: new Date().toISOString(),
      snapshots: demoSnapshots,
    };
  }
}
