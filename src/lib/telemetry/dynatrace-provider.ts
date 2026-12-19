import { roundToDecimals } from "@/lib/capacity/rounding";
import { normalizeDynatraceBaseUrl } from "@/lib/validation/settings";
import type {
  PeakMetricMode,
  SuggestedTierRole,
  TelemetryConnectionErrorCode,
  TelemetryConnectionTestResult,
  TelemetryDiskCategory,
  TelemetryDiskSnapshot,
  TelemetryFetchFn,
  TelemetryHostSnapshot,
  TelemetryHostSummary,
  TelemetryListHostsOptions,
  TelemetryProvider,
  TelemetrySnapshotRequest,
} from "./types";

const BYTES_PER_GB = 1024 ** 3;
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_ENTITY_PAGES = 5;
const HOST_ENTITY_FIELDS =
  "+properties.cpuCores,+properties.logicalCpuCores,+properties.osType,+tags,+managementZones";

const TOKEN_PATTERN_REGEX = /dt0c01\.[A-Za-z0-9._-]+/g;

export interface DynatraceProviderOptions {
  baseUrl: string;
  apiToken: string;
  timeoutMs?: number;
  fetchFn?: TelemetryFetchFn;
}

interface DynatraceTagPayload {
  key?: string;
  value?: string;
  stringRepresentation?: string;
}

interface DynatraceManagementZonePayload {
  id?: string;
  name?: string;
}

interface DynatraceHostEntityPayload {
  entityId?: string;
  displayName?: string;
  properties?: {
    cpuCores?: number;
    logicalCpuCores?: number;
    memoryTotal?: number;
    osType?: string;
  };
  tags?: DynatraceTagPayload[];
  managementZones?: DynatraceManagementZonePayload[];
}

interface DynatraceEntitiesResponse {
  totalCount?: number;
  nextPageKey?: string;
  entities?: DynatraceHostEntityPayload[];
}

interface DynatraceMetricSeriesEntry {
  dimensions?: string[];
  dimensionMap?: Record<string, string>;
  timestamps?: number[];
  values?: Array<number | null>;
}

interface DynatraceMetricResultEntry {
  metricId?: string;
  data?: DynatraceMetricSeriesEntry[];
}

interface DynatraceMetricsQueryResponse {
  nextPageKey?: string;
  result?: DynatraceMetricResultEntry[];
}

export class DynatraceApiError extends Error {
  public readonly statusCode: number | null;
  public readonly errorCode: TelemetryConnectionErrorCode;

  constructor(
    message: string,
    errorCode: TelemetryConnectionErrorCode,
    statusCode: number | null = null,
  ) {
    super(message);
    this.name = "DynatraceApiError";
    this.errorCode = errorCode;
    this.statusCode = statusCode;
  }
}

function bytesToGb(bytes: number): number {
  return roundToDecimals(bytes / BYTES_PER_GB, 2);
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return roundToDecimals(Math.min(100, Math.max(0, value)), 2);
}

function normalizeUtilizationPair(
  rawAvg: number | undefined,
  rawPeak: number | undefined,
): { avgPct: number; peakPct: number } {
  const avgPct = clampPct(rawAvg ?? 0);
  const candidatePeak = rawPeak !== undefined ? clampPct(rawPeak) : avgPct;
  return {
    avgPct,
    peakPct: Math.max(avgPct, candidatePeak),
  };
}

function positiveNumberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

export function inferSuggestedTierRole(
  hostname: string,
  tags: string[],
): SuggestedTierRole {
  const haystack = `${hostname} ${tags.join(" ")}`.toLowerCase();

  if (
    /(?:^|[\W_])(db|database|pgdb|postgres|postgresql|oradb|oracle|mssql|sqlsrv|mysql|mariadb|redis|mongo)(?:$|[\W_])/.test(
      haystack,
    )
  ) {
    return "DATABASE";
  }

  if (
    /(?:^|[\W_])(backend|be|worker|batch|settlement|scoring|payroll|engine|queue|processor)(?:$|[\W_])/.test(
      haystack,
    )
  ) {
    return "BACKEND";
  }

  if (
    /(?:^|[\W_])(app|web|portal|fe|frontend|gw|gateway|nginx|iis)(?:$|[\W_])/.test(
      haystack,
    )
  ) {
    return "APP";
  }

  return "APP";
}

export function inferDiskCategory(mountLabel: string): TelemetryDiskCategory {
  const lower = mountLabel.toLowerCase();

  if (lower.includes("backup") || lower.includes("rman") || lower.includes("bak")) {
    return "BACKUP";
  }
  if (lower.includes("audit") || lower.includes("archivelog") || lower.includes("fra")) {
    return "AUDIT";
  }
  if (
    lower.includes("/log") ||
    lower.includes("\\log") ||
    lower.includes("logs") ||
    lower.includes("wal")
  ) {
    return "LOG";
  }
  if (
    lower.includes("postgres") ||
    lower.includes("oradata") ||
    lower.includes("mssql") ||
    lower.includes("mysql") ||
    lower.includes("dbdata") ||
    lower.includes("database")
  ) {
    return "DB_DATA";
  }
  if (
    lower.includes("doc") ||
    lower.includes("spool") ||
    lower.includes("upload") ||
    lower.includes("media")
  ) {
    return "DOCUMENT";
  }

  return "OS_MOUNT";
}

function extractFirstFiniteScalar(
  values: Array<number | null> | undefined,
): number | undefined {
  if (!Array.isArray(values)) {
    return undefined;
  }
  for (let i = values.length - 1; i >= 0; i -= 1) {
    const val = values[i];
    if (typeof val === "number" && Number.isFinite(val)) {
      return val;
    }
  }
  return undefined;
}

function escapeEntityIdLiteral(entityId: string): string {
  const trimmed = entityId.trim();
  if (!trimmed) {
    throw new DynatraceApiError(
      "Host entityId must not be empty.",
      "INVALID_RESPONSE",
    );
  }
  return `"${trimmed.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export class DynatraceProvider implements TelemetryProvider {
  public readonly dataSource = "DYNATRACE" as const;

  readonly #baseUrl: string;
  readonly #apiToken: string;
  readonly #timeoutMs: number;
  readonly #fetchFn?: TelemetryFetchFn;

  constructor(options: DynatraceProviderOptions) {
    this.#baseUrl = normalizeDynatraceBaseUrl(options.baseUrl);
    const trimmedToken = options.apiToken.trim();
    if (!trimmedToken) {
      throw new Error("Dynatrace API Token must be a non-empty string.");
    }
    this.#apiToken = trimmedToken;
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#fetchFn = options.fetchFn;
  }

  #sanitizeText(text: string): string {
    return text
      .split(this.#apiToken)
      .join("[REDACTED_TOKEN]")
      .replace(TOKEN_PATTERN_REGEX, "[REDACTED_TOKEN]");
  }

  async #requestJson<T>(pathWithQuery: string, contextLabel: string): Promise<T> {
    const url = `${this.#baseUrl}${pathWithQuery}`;
    const fetchImpl = this.#fetchFn ?? globalThis.fetch;

    let response: Response;
    try {
      response = await fetchImpl(url, {
        method: "GET",
        headers: {
          Authorization: `Api-Token ${this.#apiToken}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(this.#timeoutMs),
        cache: "no-store",
      });
    } catch (err) {
      const errorName = err instanceof Error ? err.name : "";
      const rawMsg =
        err instanceof Error ? this.#sanitizeText(err.message) : "Unknown network error";

      if (errorName === "TimeoutError" || errorName === "AbortError") {
        throw new DynatraceApiError(
          `Dynatrace request timed out after ${Math.round(this.#timeoutMs / 1000)}s while querying ${contextLabel}.`,
          "TIMEOUT",
          null,
        );
      }

      throw new DynatraceApiError(
        `Network or TLS error connecting to Dynatrace (${contextLabel}): ${rawMsg}`,
        "TLS_OR_NETWORK_ERROR",
        null,
      );
    }

    if (!response.ok) {
      if (response.status === 401) {
        throw new DynatraceApiError(
          `Dynatrace authentication failed (HTTP 401) on ${contextLabel}.`,
          "UNAUTHORIZED",
          401,
        );
      }

      if (response.status === 403) {
        throw new DynatraceApiError(
          `Dynatrace access denied (HTTP 403) on ${contextLabel}: missing required API token scope.`,
          "FORBIDDEN_MISSING_SCOPE",
          403,
        );
      }

      throw new DynatraceApiError(
        `Dynatrace returned HTTP ${response.status} on ${contextLabel}.`,
        "HTTP_ERROR",
        response.status,
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new DynatraceApiError(
        `Dynatrace returned non-JSON payload on ${contextLabel}.`,
        "INVALID_RESPONSE",
        response.status,
      );
    }
  }

  #mapHostEntity(entity: DynatraceHostEntityPayload): TelemetryHostSummary | null {
    const entityId = entity.entityId?.trim();
    if (!entityId) {
      return null;
    }

    const displayName = entity.displayName?.trim() || entityId;
    const props = entity.properties;
    const osType =
      typeof props?.osType === "string" && props.osType.trim().length > 0
        ? props.osType.trim().toUpperCase()
        : null;

    const installedCpuCores =
      positiveNumberOrNull(props?.logicalCpuCores) ??
      positiveNumberOrNull(props?.cpuCores);

    const rawMemBytes = positiveNumberOrNull(props?.memoryTotal);
    const installedRamGb =
      rawMemBytes !== null ? Math.max(0.5, bytesToGb(rawMemBytes)) : null;

    const tags = (entity.tags ?? [])
      .map((tag) => {
        if (tag.stringRepresentation && tag.stringRepresentation.trim()) {
          return tag.stringRepresentation.trim();
        }
        if (tag.key && tag.value) {
          return `${tag.key.trim()}:${tag.value.trim()}`;
        }
        return tag.key?.trim() ?? "";
      })
      .filter((t) => t.length > 0);

    const managementZones = (entity.managementZones ?? [])
      .map((mz) => mz.name?.trim() ?? "")
      .filter((name) => name.length > 0);

    const suggestedTierRole = inferSuggestedTierRole(displayName, tags);

    return {
      hostEntityId: entityId,
      hostname: displayName,
      displayName,
      osType,
      installedCpuCores,
      installedRamGb,
      tags,
      managementZones,
      suggestedTierRole,
    };
  }

  public async listHosts(
    options?: TelemetryListHostsOptions,
  ): Promise<TelemetryHostSummary[]> {
    const collected: TelemetryHostSummary[] = [];
    let nextPageKey: string | undefined;
    let pageCount = 0;

    do {
      const path = nextPageKey
        ? `/api/v2/entities?nextPageKey=${encodeURIComponent(nextPageKey)}`
        : `/api/v2/entities?entitySelector=${encodeURIComponent('type("HOST")')}&fields=${encodeURIComponent(HOST_ENTITY_FIELDS)}&pageSize=100`;

      const payload = await this.#requestJson<DynatraceEntitiesResponse>(
        path,
        "host entities",
      );

      for (const rawEntity of payload.entities ?? []) {
        const mapped = this.#mapHostEntity(rawEntity);
        if (mapped) {
          collected.push(mapped);
        }
      }

      nextPageKey = payload.nextPageKey;
      pageCount += 1;
    } while (nextPageKey && pageCount < MAX_ENTITY_PAGES);

    const normalizedQuery = options?.query?.trim().toLowerCase() ?? "";
    const tierFilter = options?.tier;

    return collected.filter((host) => {
      if (tierFilter && host.suggestedTierRole !== tierFilter) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const searchable = [
        host.hostEntityId,
        host.hostname,
        host.osType ?? "",
        host.suggestedTierRole,
        ...host.tags,
        ...host.managementZones,
      ];

      return searchable.some((item) =>
        item.toLowerCase().includes(normalizedQuery),
      );
    });
  }

  public async getHostSnapshots(
    request: TelemetrySnapshotRequest,
  ): Promise<TelemetryHostSnapshot[]> {
    const uniqueHostIds = Array.from(
      new Set(request.hostEntityIds.map((id) => id.trim()).filter(Boolean)),
    );

    if (uniqueHostIds.length === 0) {
      return [];
    }

    const entityIdSelector = `type("HOST"),entityId(${uniqueHostIds.map(escapeEntityIdLiteral).join(",")})`;
    const peakAgg = this.#resolvePeakAggregation(request.peakMetricMode);

    const cpuAvgId = "builtin:host.cpu.usage:avg";
    const cpuPeakId = `builtin:host.cpu.usage:${peakAgg}`;
    const memTotalId = "builtin:host.mem.total:avg";
    const memAvgId = "builtin:host.mem.usage:avg";
    const memPeakId = `builtin:host.mem.usage:${peakAgg}`;
    const diskUsedId = "builtin:host.disk.used:avg";
    const diskAvailId = "builtin:host.disk.avail:avg";
    const diskAvgPctId = "builtin:host.disk.usedPct:avg";
    const diskPeakPctId = `builtin:host.disk.usedPct:${peakAgg}`;

    const metricSelector = [
      cpuAvgId,
      cpuPeakId,
      memTotalId,
      memAvgId,
      memPeakId,
      diskUsedId,
      diskAvailId,
      diskAvgPctId,
      diskPeakPctId,
    ].join(",");

    const entitiesPath = `/api/v2/entities?entitySelector=${encodeURIComponent(entityIdSelector)}&fields=${encodeURIComponent(HOST_ENTITY_FIELDS)}&pageSize=100`;
    const initialMetricsPath = `/api/v2/metrics/query?metricSelector=${encodeURIComponent(metricSelector)}&from=${encodeURIComponent(`now-${request.lookbackDays}d`)}&resolution=Inf&entitySelector=${encodeURIComponent(entityIdSelector)}`;

    const [entitiesPayload, firstMetricsPage] = await Promise.all([
      this.#requestJson<DynatraceEntitiesResponse>(
        entitiesPath,
        "selected host entities",
      ),
      this.#requestJson<DynatraceMetricsQueryResponse>(
        initialMetricsPath,
        "host telemetry metrics",
      ),
    ]);

    const allMetricResults: DynatraceMetricResultEntry[] = [
      ...(firstMetricsPage.result ?? []),
    ];
    let metricsNextPageKey = firstMetricsPage.nextPageKey;
    let metricsPageCount = 1;

    while (metricsNextPageKey && metricsPageCount < MAX_ENTITY_PAGES) {
      const nextPage = await this.#requestJson<DynatraceMetricsQueryResponse>(
        `/api/v2/metrics/query?nextPageKey=${encodeURIComponent(metricsNextPageKey)}`,
        "host telemetry metrics (next page)",
      );
      allMetricResults.push(...(nextPage.result ?? []));
      metricsNextPageKey = nextPage.nextPageKey;
      metricsPageCount += 1;
    }

    const hostSummaryById = new Map<string, TelemetryHostSummary>();
    for (const rawEntity of entitiesPayload.entities ?? []) {
      const summary = this.#mapHostEntity(rawEntity);
      if (summary) {
        hostSummaryById.set(summary.hostEntityId, summary);
      }
    }

    interface HostMetricAccumulator {
      cpuAvg?: number;
      cpuPeak?: number;
      memTotalBytes?: number;
      memAvg?: number;
      memPeak?: number;
      disks: Map<
        string,
        {
          mountLabel: string;
          usedBytes?: number;
          availBytes?: number;
          usedAvgPct?: number;
          usedPeakPct?: number;
        }
      >;
    }

    const metricsByHost = new Map<string, HostMetricAccumulator>();
    const getOrCreateAcc = (hostId: string): HostMetricAccumulator => {
      let existing = metricsByHost.get(hostId);
      if (!existing) {
        existing = { disks: new Map() };
        metricsByHost.set(hostId, existing);
      }
      return existing;
    };

    for (const metricResult of allMetricResults) {
      const metricId = metricResult.metricId ?? "";
      for (const series of metricResult.data ?? []) {
        const scalar = extractFirstFiniteScalar(series.values);
        if (scalar === undefined) {
          continue;
        }

        const hostId =
          series.dimensionMap?.["dt.entity.host"] ??
          series.dimensions?.find((d) => d.startsWith("HOST-")) ??
          series.dimensions?.[0];

        if (!hostId) {
          continue;
        }

        const acc = getOrCreateAcc(hostId);

        if (metricId.startsWith(cpuAvgId)) {
          acc.cpuAvg = scalar;
        } else if (metricId.startsWith(cpuPeakId)) {
          acc.cpuPeak = scalar;
        } else if (metricId.startsWith(memTotalId)) {
          acc.memTotalBytes = scalar;
        } else if (metricId.startsWith(memAvgId)) {
          acc.memAvg = scalar;
        } else if (metricId.startsWith(memPeakId)) {
          acc.memPeak = scalar;
        } else if (metricId.startsWith("builtin:host.disk.")) {
          const diskKey =
            series.dimensionMap?.["dt.entity.disk"] ??
            series.dimensionMap?.["dt.os.mountpoint"] ??
            series.dimensions?.[1] ??
            "disk-0";

          const resolvedLabel =
            series.dimensionMap?.["dt.entity.disk.name"] ??
            series.dimensionMap?.["dt.os.mountpoint"] ??
            series.dimensions?.[1] ??
            diskKey;

          let diskEntry = acc.disks.get(diskKey);
          if (!diskEntry) {
            diskEntry = { mountLabel: resolvedLabel };
            acc.disks.set(diskKey, diskEntry);
          } else if (
            diskEntry.mountLabel.startsWith("DISK-") &&
            !resolvedLabel.startsWith("DISK-")
          ) {
            diskEntry.mountLabel = resolvedLabel;
          }

          if (metricId.startsWith(diskUsedId)) {
            diskEntry.usedBytes = scalar;
          } else if (metricId.startsWith(diskAvailId)) {
            diskEntry.availBytes = scalar;
          } else if (metricId.startsWith(diskAvgPctId)) {
            diskEntry.usedAvgPct = scalar;
          } else if (metricId.startsWith(diskPeakPctId)) {
            diskEntry.usedPeakPct = scalar;
          }
        }
      }
    }

    const snapshots: TelemetryHostSnapshot[] = [];

    for (const hostId of uniqueHostIds) {
      const summary = hostSummaryById.get(hostId);
      const acc = metricsByHost.get(hostId);
      if (!summary && !acc) {
        continue;
      }

      const hostname = summary?.hostname ?? hostId;
      const osType = summary?.osType ?? null;
      const suggestedTierRole = summary?.suggestedTierRole ?? "APP";

      const installedCpuCores = Math.max(
        1,
        roundToDecimals(summary?.installedCpuCores ?? 1, 2),
      );

      const memGbFromMetric =
        acc?.memTotalBytes !== undefined && acc.memTotalBytes > 0
          ? bytesToGb(acc.memTotalBytes)
          : null;
      const installedRamGb = Math.max(
        0.5,
        roundToDecimals(memGbFromMetric ?? summary?.installedRamGb ?? 1, 2),
      );

      const cpu = normalizeUtilizationPair(acc?.cpuAvg, acc?.cpuPeak);
      const ram = normalizeUtilizationPair(acc?.memAvg, acc?.memPeak);

      const disks: TelemetryDiskSnapshot[] = [];
      for (const diskEntry of acc?.disks.values() ?? []) {
        const usedBytes = Math.max(0, diskEntry.usedBytes ?? 0);
        const availBytes = Math.max(0, diskEntry.availBytes ?? 0);
        const totalBytes = usedBytes + availBytes;
        const installedGb = totalBytes > 0 ? bytesToGb(totalBytes) : 0;

        if (installedGb <= 0) {
          continue;
        }

        const derivedAvgPct =
          diskEntry.usedAvgPct ??
          (totalBytes > 0 ? (usedBytes / totalBytes) * 100 : 0);
        const usage = normalizeUtilizationPair(
          derivedAvgPct,
          diskEntry.usedPeakPct,
        );

        disks.push({
          mountLabel: diskEntry.mountLabel,
          source: "DYNATRACE_DISK",
          suggestedCategory: inferDiskCategory(diskEntry.mountLabel),
          installedGb,
          usedAvgPct: usage.avgPct,
          usedPeakPct: usage.peakPct,
        });
      }

      snapshots.push({
        hostEntityId: hostId,
        hostname,
        osType,
        suggestedTierRole,
        installedCpuCores,
        installedRamGb,
        cpuAvgPct: cpu.avgPct,
        cpuPeakPct: cpu.peakPct,
        ramAvgPct: ram.avgPct,
        ramPeakPct: ram.peakPct,
        disks,
      });
    }

    return snapshots;
  }

  public async testConnection(): Promise<TelemetryConnectionTestResult> {
    const testedAt = new Date().toISOString();

    try {
      const entitiesProbe = await this.#requestJson<DynatraceEntitiesResponse>(
        `/api/v2/entities?entitySelector=${encodeURIComponent('type("HOST")')}&pageSize=1`,
        "entities.read scope probe",
      );

      await this.#requestJson<DynatraceMetricsQueryResponse>(
        `/api/v2/metrics/query?metricSelector=${encodeURIComponent("builtin:host.cpu.usage:avg")}&from=now-1h&resolution=Inf`,
        "metrics.read scope probe",
      );

      const detectedHostCount =
        typeof entitiesProbe.totalCount === "number"
          ? entitiesProbe.totalCount
          : (entitiesProbe.entities?.length ?? 0);

      return {
        ok: true,
        status: "CONNECTED",
        errorCode: "OK",
        httpStatus: 200,
        message: `Connected to Dynatrace Environment API v2 (${detectedHostCount} host entities accessible).`,
        scopeHint: null,
        detectedHostCount,
        testedAt,
      };
    } catch (err) {
      if (err instanceof DynatraceApiError) {
        const scopeHint =
          err.errorCode === "UNAUTHORIZED"
            ? "Verify that the API Token is valid, active, and has not expired."
            : err.errorCode === "FORBIDDEN_MISSING_SCOPE"
              ? "Grant both 'entities.read' (Read entities) and 'metrics.read' (Read metrics) scopes on the Dynatrace API Token."
              : err.errorCode === "TLS_OR_NETWORK_ERROR"
                ? "Verify network reachability to the Dynatrace Base URL. If using an internal corporate CA, configure NODE_EXTRA_CA_CERTS."
                : null;

        return {
          ok: false,
          status: "FAILED",
          errorCode: err.errorCode,
          httpStatus: err.statusCode,
          message: this.#sanitizeText(err.message),
          scopeHint,
          detectedHostCount: null,
          testedAt,
        };
      }

      const fallbackMessage =
        err instanceof Error
          ? this.#sanitizeText(err.message)
          : "Unexpected error while testing Dynatrace connection.";

      return {
        ok: false,
        status: "FAILED",
        errorCode: "TLS_OR_NETWORK_ERROR",
        httpStatus: null,
        message: fallbackMessage,
        scopeHint: null,
        detectedHostCount: null,
        testedAt,
      };
    }
  }

  #resolvePeakAggregation(mode: PeakMetricMode): "max" | "percentile(95)" {
    return mode === "P95" ? "percentile(95)" : "max";
  }
}
