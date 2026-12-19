export type ComputeResourceKind = "CPU" | "RAM";

export type ComputeActionStatus = "OK" | "UPGRADE_REQUIRED";
export type StorageActionStatus = "OK" | "EXPAND_STORAGE";
export type OverallActionStatus = "OK" | "ACTION_REQUIRED";

export type SchedulerImpactMode =
  | "NONE"
  | "INCLUDED_IN_PEAK"
  | "ADDITIVE_UNOBSERVED";

export type ServerTierRole = "APP" | "BACKEND" | "DATABASE" | "CUSTOM";

export type StorageItemSource =
  | "DYNATRACE_DISK"
  | "DEMO_DISK"
  | "MANUAL_LOGICAL";

export type StorageItemCategory =
  | "OS_MOUNT"
  | "DB_DATA"
  | "DOCUMENT"
  | "AUDIT"
  | "LOG"
  | "BACKUP"
  | "OTHER";

export interface CapacityPolicyInput {
  forecastYears: number;
  cpuTargetPct: number;
  ramTargetPct: number;
  storageTargetPct: number;
}

export interface ComputeForecastInput {
  kind: ComputeResourceKind;
  installed: number;
  avgPct: number;
  peakPct: number;
  growthPct: number;
  forecastYears: number;
  targetPct: number;
  hasScheduler?: boolean;
  schedulerAlreadyInPeak?: boolean;
  schedulerLoad?: number;
}

export interface StorageForecastInput {
  id?: string;
  source: StorageItemSource;
  category: StorageItemCategory;
  label: string;
  installedGb: number;
  usedAvgPct: number;
  usedPeakPct: number;
  growthPct: number;
  forecastYears: number;
  storageTargetPct: number;
  retentionYears?: number | null;
}

export interface CapacityStorageItemInput {
  id?: string;
  source: StorageItemSource;
  category: StorageItemCategory;
  label: string;
  installedGb: number;
  usedAvgPct: number;
  usedPeakPct: number;
  growthPct?: number;
  retentionYears?: number | null;
}

export interface CapacityServerInput {
  id?: string;
  hostEntityId: string;
  hostname: string;
  osType?: string | null;
  tierRole: ServerTierRole;
  customTierLabel?: string | null;
  installedCpuCores: number;
  installedRamGb: number;
  cpuAvgPct: number;
  cpuPeakPct: number;
  ramAvgPct: number;
  ramPeakPct: number;
  computeGrowthPct: number;
  storageGrowthPct: number;
  retentionYears?: number | null;
  hasScheduler?: boolean;
  schedulerName?: string | null;
  schedulerSchedule?: string | null;
  schedulerAlreadyInPeak?: boolean;
  schedulerCpuCores?: number;
  schedulerRamGb?: number;
  storageItems?: CapacityStorageItemInput[];
}

export interface CapacityProjectInput extends CapacityPolicyInput {
  id?: string;
  name?: string;
  servers: CapacityServerInput[];
}

export interface YearlyProjectionPoint {
  year: number;
  avg: number;
  peak: number;
}

export interface ComputeResourceForecast {
  kind: ComputeResourceKind;
  unit: "Cores" | "GB";
  installed: number;
  avgPct: number;
  peakPct: number;
  growthPct: number;
  targetPct: number;
  currentAvg: number;
  currentPeak: number;
  yearlyProjections: YearlyProjectionPoint[];
  horizonYearAvg: number;
  horizonYearPeak: number;
  unobservedBatchLoad: number;
  schedulerMode: SchedulerImpactMode;
  required: number;
  gap: number;
  recommendedSpec: number;
  status: ComputeActionStatus;
  actionLabel: string;
}

export interface StorageItemForecast {
  id?: string;
  source: StorageItemSource;
  category: StorageItemCategory;
  label: string;
  installedGb: number;
  usedAvgPct: number;
  usedPeakPct: number;
  growthPct: number;
  targetPct: number;
  retentionYears: number | null;
  currentAvgGb: number;
  currentPeakGb: number;
  yearlyProjections: YearlyProjectionPoint[];
  horizonYearAvgGb: number;
  horizonYearPeakGb: number;
  requiredGb: number;
  gapGb: number;
  recommendedSpecGb: number;
  status: StorageActionStatus;
  actionLabel: string;
}

export interface ServerStorageSummary {
  itemCount: number;
  itemsNeedingExpansionCount: number;
  installedGb: number;
  currentAvgGb: number;
  currentPeakGb: number;
  yearlyProjections: YearlyProjectionPoint[];
  horizonYearAvgGb: number;
  horizonYearPeakGb: number;
  requiredGb: number;
  gapGb: number;
  recommendedSpecGb: number;
  status: StorageActionStatus;
  actionLabel: string;
}

export interface ServerForecastResult {
  serverId?: string;
  hostEntityId: string;
  hostname: string;
  osType: string | null;
  tierRole: ServerTierRole;
  customTierLabel: string | null;
  retentionYears: number | null;
  hasScheduler: boolean;
  schedulerName: string | null;
  schedulerSchedule: string | null;
  schedulerAlreadyInPeak: boolean;
  schedulerCpuCores: number;
  schedulerRamGb: number;
  schedulerMode: SchedulerImpactMode;
  cpu: ComputeResourceForecast;
  ram: ComputeResourceForecast;
  storageItems: StorageItemForecast[];
  storageSummary: ServerStorageSummary;
  needsComputeUpgrade: boolean;
  needsStorageExpansion: boolean;
  needsAnyAction: boolean;
  overallStatus: OverallActionStatus;
}

export interface ProjectResourceRollup {
  installed: number;
  currentAvg: number;
  currentPeak: number;
  horizonYearPeak: number;
  required: number;
  gap: number;
  recommendedSpec: number;
}

export interface ProjectYearlyTotalPoint {
  year: number;
  cpuAvgCores: number;
  cpuPeakCores: number;
  ramAvgGb: number;
  ramPeakGb: number;
  storageAvgGb: number;
  storagePeakGb: number;
}

export interface ProjectForecastSummary {
  serverCount: number;
  serversNeedingActionCount: number;
  serversNeedingComputeUpgradeCount: number;
  serversNeedingStorageExpansionCount: number;
  overallStatus: OverallActionStatus;
  totals: {
    cpu: ProjectResourceRollup;
    ram: ProjectResourceRollup;
    storage: ProjectResourceRollup;
  };
  yearlyTotals: ProjectYearlyTotalPoint[];
}

export interface ProjectForecastResult {
  projectId?: string;
  projectName?: string;
  policy: CapacityPolicyInput;
  servers: ServerForecastResult[];
  summary: ProjectForecastSummary;
}
