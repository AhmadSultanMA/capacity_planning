export type TelemetryDataSource = "DEMO" | "DYNATRACE";

export type LookbackDays = 7 | 30 | 90;

export type PeakMetricMode = "MAX" | "P95";

export type SuggestedTierRole = "APP" | "BACKEND" | "DATABASE" | "CUSTOM";

export type TelemetryDiskCategory =
  | "OS_MOUNT"
  | "DB_DATA"
  | "DOCUMENT"
  | "AUDIT"
  | "LOG"
  | "BACKUP"
  | "OTHER";

export type TelemetryDiskSource = "DYNATRACE_DISK" | "DEMO_DISK";

export type TelemetryFetchFn = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface TelemetryHostSummary {
  hostEntityId: string;
  hostname: string;
  displayName: string;
  osType: string | null;
  installedCpuCores: number | null;
  installedRamGb: number | null;
  tags: string[];
  managementZones: string[];
  suggestedTierRole: SuggestedTierRole;
}

export interface TelemetryDiskSnapshot {
  mountLabel: string;
  source: TelemetryDiskSource;
  suggestedCategory: TelemetryDiskCategory;
  installedGb: number;
  usedAvgPct: number;
  usedPeakPct: number;
}

export interface TelemetryHostSnapshot {
  hostEntityId: string;
  hostname: string;
  osType: string | null;
  suggestedTierRole: SuggestedTierRole;
  installedCpuCores: number;
  installedRamGb: number;
  cpuAvgPct: number;
  cpuPeakPct: number;
  ramAvgPct: number;
  ramPeakPct: number;
  disks: TelemetryDiskSnapshot[];
}

export interface TelemetryListHostsOptions {
  query?: string;
  tier?: SuggestedTierRole;
}

export interface TelemetrySnapshotRequest {
  hostEntityIds: string[];
  lookbackDays: LookbackDays;
  peakMetricMode: PeakMetricMode;
}

export type TelemetryConnectionErrorCode =
  | "OK"
  | "DEMO_MODE"
  | "UNAUTHORIZED"
  | "FORBIDDEN_MISSING_SCOPE"
  | "TIMEOUT"
  | "TLS_OR_NETWORK_ERROR"
  | "HTTP_ERROR"
  | "INVALID_RESPONSE";

export interface TelemetryConnectionTestResult {
  ok: boolean;
  status: "CONNECTED" | "FAILED";
  errorCode: TelemetryConnectionErrorCode;
  httpStatus: number | null;
  message: string;
  scopeHint: string | null;
  detectedHostCount: number | null;
  testedAt: string;
}

export interface TelemetryProvider {
  readonly dataSource: TelemetryDataSource;
  listHosts(
    options?: TelemetryListHostsOptions,
  ): Promise<TelemetryHostSummary[]>;
  getHostSnapshots(
    request: TelemetrySnapshotRequest,
  ): Promise<TelemetryHostSnapshot[]>;
  testConnection(): Promise<TelemetryConnectionTestResult>;
}

export interface TelemetryHostsEnvelope {
  dataSource: TelemetryDataSource;
  fallbackReason?: string;
  fetchedAt: string;
  hosts: TelemetryHostSummary[];
}

export interface TelemetrySnapshotsEnvelope {
  dataSource: TelemetryDataSource;
  fallbackReason?: string;
  fetchedAt: string;
  snapshots: TelemetryHostSnapshot[];
}
