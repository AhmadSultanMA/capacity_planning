import {
  cleanFloat,
  roundCpuSpec,
  roundRamSpec,
  roundStorageSpec,
} from "./rounding";
import type {
  CapacityPolicyInput,
  CapacityProjectInput,
  CapacityServerInput,
  ComputeForecastInput,
  ComputeResourceForecast,
  OverallActionStatus,
  ProjectForecastResult,
  ProjectResourceRollup,
  ProjectYearlyTotalPoint,
  SchedulerImpactMode,
  ServerForecastResult,
  ServerStorageSummary,
  StorageForecastInput,
  StorageItemForecast,
  YearlyProjectionPoint,
} from "./types";

export class CapacityValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CapacityValidationError";
  }
}

function assertValidForecastYears(forecastYears: number): void {
  if (
    !Number.isInteger(forecastYears) ||
    forecastYears < 1 ||
    forecastYears > 5
  ) {
    throw new CapacityValidationError(
      `Invalid forecastYears (${String(forecastYears)}): must be an integer between 1 and 5.`,
    );
  }
}

function assertValidTargetPct(targetPct: number, label: string): void {
  if (!Number.isFinite(targetPct) || targetPct <= 0 || targetPct > 100) {
    throw new CapacityValidationError(
      `Invalid ${label} (${String(targetPct)}): must be in (0, 100].`,
    );
  }
}

function assertValidInstalled(installed: number, label: string): void {
  if (!Number.isFinite(installed) || installed <= 0) {
    throw new CapacityValidationError(
      `Invalid ${label} (${String(installed)}): must be greater than 0.`,
    );
  }
}

function assertValidUtilizationPair(
  avgPct: number,
  peakPct: number,
  label: string,
): void {
  if (!Number.isFinite(avgPct) || avgPct < 0 || avgPct > 100) {
    throw new CapacityValidationError(
      `Invalid ${label} avgPct (${String(avgPct)}): must be between 0 and 100.`,
    );
  }
  if (!Number.isFinite(peakPct) || peakPct < 0 || peakPct > 100) {
    throw new CapacityValidationError(
      `Invalid ${label} peakPct (${String(peakPct)}): must be between 0 and 100.`,
    );
  }
  if (peakPct < avgPct) {
    throw new CapacityValidationError(
      `Invalid ${label} utilization: peakPct (${peakPct}%) must be greater than or equal to avgPct (${avgPct}%).`,
    );
  }
}

function assertValidGrowthPct(growthPct: number, label: string): void {
  if (!Number.isFinite(growthPct) || growthPct < 0 || growthPct > 500) {
    throw new CapacityValidationError(
      `Invalid ${label} (${String(growthPct)}): must be between 0 and 500.`,
    );
  }
}

function resolveSchedulerImpact(
  hasScheduler: boolean | undefined,
  schedulerAlreadyInPeak: boolean | undefined,
  schedulerLoad: number | undefined,
  label: string,
): { mode: SchedulerImpactMode; unobservedBatchLoad: number } {
  if (!hasScheduler) {
    return { mode: "NONE", unobservedBatchLoad: 0 };
  }

  const rawLoad = schedulerLoad ?? 0;
  if (!Number.isFinite(rawLoad) || rawLoad < 0) {
    throw new CapacityValidationError(
      `Invalid ${label} (${String(rawLoad)}): scheduler load cannot be negative.`,
    );
  }

  if (schedulerAlreadyInPeak) {
    return { mode: "INCLUDED_IN_PEAK", unobservedBatchLoad: 0 };
  }

  return {
    mode: "ADDITIVE_UNOBSERVED",
    unobservedBatchLoad: cleanFloat(rawLoad),
  };
}

/**
 * Pure, deterministic Post-Release compute capacity forecast (CPU or RAM)
 * on a 1-server baseline with target-utilization headroom applied to both
 * compounded peak demand and unobserved batch scheduler loads.
 */
export function calculateComputeForecast(
  input: ComputeForecastInput,
): ComputeResourceForecast {
  const {
    kind,
    installed,
    avgPct,
    peakPct,
    growthPct,
    forecastYears,
    targetPct,
    hasScheduler,
    schedulerAlreadyInPeak,
    schedulerLoad,
  } = input;

  assertValidForecastYears(forecastYears);
  assertValidInstalled(installed, `${kind} installed capacity`);
  assertValidUtilizationPair(avgPct, peakPct, kind);
  assertValidGrowthPct(growthPct, `${kind} growthPct`);
  assertValidTargetPct(targetPct, `${kind} targetPct`);

  const { mode: schedulerMode, unobservedBatchLoad } = resolveSchedulerImpact(
    hasScheduler,
    schedulerAlreadyInPeak,
    schedulerLoad,
    `${kind} schedulerLoad`,
  );

  const rawCurrentAvg = installed * (avgPct / 100);
  const rawCurrentPeak = installed * (peakPct / 100);
  const growthMultiplierBase = 1 + growthPct / 100;

  const yearlyProjections: YearlyProjectionPoint[] = [];
  let rawHorizonAvg = rawCurrentAvg;
  let rawHorizonPeak = rawCurrentPeak;

  for (let year = 1; year <= forecastYears; year += 1) {
    const compoundFactor = Math.pow(growthMultiplierBase, year);
    const rawYearAvg = rawCurrentAvg * compoundFactor;
    const rawYearPeak = rawCurrentPeak * compoundFactor;

    yearlyProjections.push({
      year,
      avg: cleanFloat(rawYearAvg),
      peak: cleanFloat(rawYearPeak),
    });

    if (year === forecastYears) {
      rawHorizonAvg = rawYearAvg;
      rawHorizonPeak = rawYearPeak;
    }
  }

  const currentAvg = cleanFloat(rawCurrentAvg);
  const currentPeak = cleanFloat(rawCurrentPeak);
  const horizonYearAvg = cleanFloat(rawHorizonAvg);
  const horizonYearPeak = cleanFloat(rawHorizonPeak);

  const required = cleanFloat(
    (rawHorizonPeak + unobservedBatchLoad) / (targetPct / 100),
  );
  const gap = Math.max(0, cleanFloat(required - installed));
  const status = gap > 0 ? "UPGRADE_REQUIRED" : "OK";

  const unit = kind === "CPU" ? "Cores" : "GB";
  const recommendedSpec =
    kind === "CPU"
      ? roundCpuSpec(required, installed, gap)
      : roundRamSpec(required, installed, gap);

  const actionLabel =
    gap === 0 ? "Keep Current Spec" : `Upgrade to ${recommendedSpec} ${unit}`;

  return {
    kind,
    unit,
    installed: cleanFloat(installed),
    avgPct: cleanFloat(avgPct),
    peakPct: cleanFloat(peakPct),
    growthPct: cleanFloat(growthPct),
    targetPct: cleanFloat(targetPct),
    currentAvg,
    currentPeak,
    yearlyProjections,
    horizonYearAvg,
    horizonYearPeak,
    unobservedBatchLoad,
    schedulerMode,
    required,
    gap,
    recommendedSpec,
    status,
    actionLabel,
  };
}

/**
 * Pure, deterministic Post-Release capacity forecast for a single disk mount
 * or logical storage item.
 */
export function calculateStorageItemForecast(
  input: StorageForecastInput,
): StorageItemForecast {
  const {
    id,
    source,
    category,
    label,
    installedGb,
    usedAvgPct,
    usedPeakPct,
    growthPct,
    forecastYears,
    storageTargetPct,
    retentionYears,
  } = input;

  const trimmedLabel = label.trim();
  if (!trimmedLabel) {
    throw new CapacityValidationError("Storage item label must not be empty.");
  }

  assertValidForecastYears(forecastYears);
  assertValidInstalled(installedGb, `Storage (${trimmedLabel}) installedGb`);
  assertValidUtilizationPair(
    usedAvgPct,
    usedPeakPct,
    `Storage (${trimmedLabel})`,
  );
  assertValidGrowthPct(growthPct, `Storage (${trimmedLabel}) growthPct`);
  assertValidTargetPct(storageTargetPct, "storageTargetPct");

  const rawCurrentAvg = installedGb * (usedAvgPct / 100);
  const rawCurrentPeak = installedGb * (usedPeakPct / 100);
  const growthMultiplierBase = 1 + growthPct / 100;

  const yearlyProjections: YearlyProjectionPoint[] = [];
  let rawHorizonAvg = rawCurrentAvg;
  let rawHorizonPeak = rawCurrentPeak;

  for (let year = 1; year <= forecastYears; year += 1) {
    const compoundFactor = Math.pow(growthMultiplierBase, year);
    const rawYearAvg = rawCurrentAvg * compoundFactor;
    const rawYearPeak = rawCurrentPeak * compoundFactor;

    yearlyProjections.push({
      year,
      avg: cleanFloat(rawYearAvg),
      peak: cleanFloat(rawYearPeak),
    });

    if (year === forecastYears) {
      rawHorizonAvg = rawYearAvg;
      rawHorizonPeak = rawYearPeak;
    }
  }

  const currentAvgGb = cleanFloat(rawCurrentAvg);
  const currentPeakGb = cleanFloat(rawCurrentPeak);
  const horizonYearAvgGb = cleanFloat(rawHorizonAvg);
  const horizonYearPeakGb = cleanFloat(rawHorizonPeak);

  const requiredGb = cleanFloat(rawHorizonPeak / (storageTargetPct / 100));
  const gapGb = Math.max(0, cleanFloat(requiredGb - installedGb));
  const status = gapGb > 0 ? "EXPAND_STORAGE" : "OK";
  const recommendedSpecGb = roundStorageSpec(requiredGb, installedGb, gapGb);
  const actionLabel =
    gapGb === 0 ? "Keep Current Spec" : `Expand to ${recommendedSpecGb} GB`;

  return {
    id,
    source,
    category,
    label: trimmedLabel,
    installedGb: cleanFloat(installedGb),
    usedAvgPct: cleanFloat(usedAvgPct),
    usedPeakPct: cleanFloat(usedPeakPct),
    growthPct: cleanFloat(growthPct),
    targetPct: cleanFloat(storageTargetPct),
    retentionYears: retentionYears ?? null,
    currentAvgGb,
    currentPeakGb,
    yearlyProjections,
    horizonYearAvgGb,
    horizonYearPeakGb,
    requiredGb,
    gapGb,
    recommendedSpecGb,
    status,
    actionLabel,
  };
}

function summarizeServerStorage(
  items: StorageItemForecast[],
  forecastYears: number,
): ServerStorageSummary {
  const yearlyProjections: YearlyProjectionPoint[] = [];

  for (let year = 1; year <= forecastYears; year += 1) {
    const avgSum = items.reduce(
      (sum, item) => sum + item.yearlyProjections[year - 1].avg,
      0,
    );
    const peakSum = items.reduce(
      (sum, item) => sum + item.yearlyProjections[year - 1].peak,
      0,
    );
    yearlyProjections.push({
      year,
      avg: cleanFloat(avgSum),
      peak: cleanFloat(peakSum),
    });
  }

  const installedGb = cleanFloat(
    items.reduce((sum, item) => sum + item.installedGb, 0),
  );
  const currentAvgGb = cleanFloat(
    items.reduce((sum, item) => sum + item.currentAvgGb, 0),
  );
  const currentPeakGb = cleanFloat(
    items.reduce((sum, item) => sum + item.currentPeakGb, 0),
  );
  const horizonYearAvgGb = cleanFloat(
    items.reduce((sum, item) => sum + item.horizonYearAvgGb, 0),
  );
  const horizonYearPeakGb = cleanFloat(
    items.reduce((sum, item) => sum + item.horizonYearPeakGb, 0),
  );
  const requiredGb = cleanFloat(
    items.reduce((sum, item) => sum + item.requiredGb, 0),
  );
  // Sum per-item gaps and recommended specs so slack on one partition (e.g. `/`)
  // never masks a capacity deficit on another partition (e.g. `/var/lib/postgresql`).
  const gapGb = cleanFloat(items.reduce((sum, item) => sum + item.gapGb, 0));
  const recommendedSpecGb = cleanFloat(
    items.reduce((sum, item) => sum + item.recommendedSpecGb, 0),
  );
  const itemsNeedingExpansionCount = items.filter(
    (item) => item.gapGb > 0,
  ).length;
  const status = gapGb > 0 ? "EXPAND_STORAGE" : "OK";
  const actionLabel =
    gapGb === 0 ? "Keep Current Spec" : `Expand to ${recommendedSpecGb} GB`;

  return {
    itemCount: items.length,
    itemsNeedingExpansionCount,
    installedGb,
    currentAvgGb,
    currentPeakGb,
    yearlyProjections,
    horizonYearAvgGb,
    horizonYearPeakGb,
    requiredGb,
    gapGb,
    recommendedSpecGb,
    status,
    actionLabel,
  };
}

/**
 * Computes CPU, RAM, per-storage-item, and total storage forecasts for a single server.
 */
export function calculateServerForecast(
  server: CapacityServerInput,
  policy: CapacityPolicyInput,
): ServerForecastResult {
  if (!server.hostEntityId || server.hostEntityId.trim().length === 0) {
    throw new CapacityValidationError("Server hostEntityId must not be empty.");
  }
  if (!server.hostname || server.hostname.trim().length === 0) {
    throw new CapacityValidationError("Server hostname must not be empty.");
  }

  assertValidForecastYears(policy.forecastYears);
  assertValidTargetPct(policy.cpuTargetPct, "cpuTargetPct");
  assertValidTargetPct(policy.ramTargetPct, "ramTargetPct");
  assertValidTargetPct(policy.storageTargetPct, "storageTargetPct");
  assertValidGrowthPct(server.storageGrowthPct, "server storageGrowthPct");

  const hasScheduler = Boolean(server.hasScheduler);
  const schedulerAlreadyInPeak = hasScheduler
    ? Boolean(server.schedulerAlreadyInPeak)
    : false;
  const schedulerCpuCores = hasScheduler ? (server.schedulerCpuCores ?? 0) : 0;
  const schedulerRamGb = hasScheduler ? (server.schedulerRamGb ?? 0) : 0;

  const cpu = calculateComputeForecast({
    kind: "CPU",
    installed: server.installedCpuCores,
    avgPct: server.cpuAvgPct,
    peakPct: server.cpuPeakPct,
    growthPct: server.computeGrowthPct,
    forecastYears: policy.forecastYears,
    targetPct: policy.cpuTargetPct,
    hasScheduler,
    schedulerAlreadyInPeak,
    schedulerLoad: schedulerCpuCores,
  });

  const ram = calculateComputeForecast({
    kind: "RAM",
    installed: server.installedRamGb,
    avgPct: server.ramAvgPct,
    peakPct: server.ramPeakPct,
    growthPct: server.computeGrowthPct,
    forecastYears: policy.forecastYears,
    targetPct: policy.ramTargetPct,
    hasScheduler,
    schedulerAlreadyInPeak,
    schedulerLoad: schedulerRamGb,
  });

  const rawStorageItems = server.storageItems ?? [];
  const storageItems = rawStorageItems.map((item) =>
    calculateStorageItemForecast({
      id: item.id,
      source: item.source,
      category: item.category,
      label: item.label,
      installedGb: item.installedGb,
      usedAvgPct: item.usedAvgPct,
      usedPeakPct: item.usedPeakPct,
      growthPct: item.growthPct ?? server.storageGrowthPct,
      forecastYears: policy.forecastYears,
      storageTargetPct: policy.storageTargetPct,
      retentionYears: item.retentionYears ?? server.retentionYears ?? null,
    }),
  );

  const storageSummary = summarizeServerStorage(
    storageItems,
    policy.forecastYears,
  );

  const needsComputeUpgrade = cpu.gap > 0 || ram.gap > 0;
  const needsStorageExpansion = storageSummary.gapGb > 0;
  const needsAnyAction = needsComputeUpgrade || needsStorageExpansion;
  const overallStatus: OverallActionStatus = needsAnyAction
    ? "ACTION_REQUIRED"
    : "OK";

  return {
    serverId: server.id,
    hostEntityId: server.hostEntityId,
    hostname: server.hostname,
    osType: server.osType ?? null,
    tierRole: server.tierRole,
    customTierLabel:
      server.tierRole === "CUSTOM" ? (server.customTierLabel ?? null) : null,
    retentionYears: server.retentionYears ?? null,
    hasScheduler,
    schedulerName: hasScheduler ? (server.schedulerName ?? null) : null,
    schedulerSchedule: hasScheduler ? (server.schedulerSchedule ?? null) : null,
    schedulerAlreadyInPeak,
    schedulerCpuCores: cleanFloat(schedulerCpuCores),
    schedulerRamGb: cleanFloat(schedulerRamGb),
    schedulerMode: cpu.schedulerMode,
    cpu,
    ram,
    storageItems,
    storageSummary,
    needsComputeUpgrade,
    needsStorageExpansion,
    needsAnyAction,
    overallStatus,
  };
}

function sumRollup(
  items: {
    installed: number;
    currentAvg: number;
    currentPeak: number;
    horizonYearPeak: number;
    required: number;
    gap: number;
    recommendedSpec: number;
  }[],
): ProjectResourceRollup {
  return {
    installed: cleanFloat(items.reduce((s, x) => s + x.installed, 0)),
    currentAvg: cleanFloat(items.reduce((s, x) => s + x.currentAvg, 0)),
    currentPeak: cleanFloat(items.reduce((s, x) => s + x.currentPeak, 0)),
    horizonYearPeak: cleanFloat(
      items.reduce((s, x) => s + x.horizonYearPeak, 0),
    ),
    required: cleanFloat(items.reduce((s, x) => s + x.required, 0)),
    gap: cleanFloat(items.reduce((s, x) => s + x.gap, 0)),
    recommendedSpec: cleanFloat(
      items.reduce((s, x) => s + x.recommendedSpec, 0),
    ),
  };
}

/**
 * Computes full Post-Release forecasts for every server in a project and rolls up
 * project-wide installed, projected, required, gap, and recommended capacities.
 */
export function calculateProjectForecast(
  project: CapacityProjectInput,
): ProjectForecastResult {
  assertValidForecastYears(project.forecastYears);
  assertValidTargetPct(project.cpuTargetPct, "cpuTargetPct");
  assertValidTargetPct(project.ramTargetPct, "ramTargetPct");
  assertValidTargetPct(project.storageTargetPct, "storageTargetPct");

  if (!Array.isArray(project.servers) || project.servers.length === 0) {
    throw new CapacityValidationError(
      "Project must include at least one server to compute a capacity forecast.",
    );
  }

  const policy: CapacityPolicyInput = {
    forecastYears: project.forecastYears,
    cpuTargetPct: cleanFloat(project.cpuTargetPct),
    ramTargetPct: cleanFloat(project.ramTargetPct),
    storageTargetPct: cleanFloat(project.storageTargetPct),
  };

  const servers = project.servers.map((server) =>
    calculateServerForecast(server, policy),
  );

  const serversNeedingComputeUpgradeCount = servers.filter(
    (s) => s.needsComputeUpgrade,
  ).length;
  const serversNeedingStorageExpansionCount = servers.filter(
    (s) => s.needsStorageExpansion,
  ).length;
  const serversNeedingActionCount = servers.filter(
    (s) => s.needsAnyAction,
  ).length;

  const cpuRollup = sumRollup(
    servers.map((s) => ({
      installed: s.cpu.installed,
      currentAvg: s.cpu.currentAvg,
      currentPeak: s.cpu.currentPeak,
      horizonYearPeak: s.cpu.horizonYearPeak,
      required: s.cpu.required,
      gap: s.cpu.gap,
      recommendedSpec: s.cpu.recommendedSpec,
    })),
  );

  const ramRollup = sumRollup(
    servers.map((s) => ({
      installed: s.ram.installed,
      currentAvg: s.ram.currentAvg,
      currentPeak: s.ram.currentPeak,
      horizonYearPeak: s.ram.horizonYearPeak,
      required: s.ram.required,
      gap: s.ram.gap,
      recommendedSpec: s.ram.recommendedSpec,
    })),
  );

  const storageRollup = sumRollup(
    servers.map((s) => ({
      installed: s.storageSummary.installedGb,
      currentAvg: s.storageSummary.currentAvgGb,
      currentPeak: s.storageSummary.currentPeakGb,
      horizonYearPeak: s.storageSummary.horizonYearPeakGb,
      required: s.storageSummary.requiredGb,
      gap: s.storageSummary.gapGb,
      recommendedSpec: s.storageSummary.recommendedSpecGb,
    })),
  );

  const yearlyTotals: ProjectYearlyTotalPoint[] = [];
  for (let year = 1; year <= policy.forecastYears; year += 1) {
    const idx = year - 1;
    yearlyTotals.push({
      year,
      cpuAvgCores: cleanFloat(
        servers.reduce((s, srv) => s + srv.cpu.yearlyProjections[idx].avg, 0),
      ),
      cpuPeakCores: cleanFloat(
        servers.reduce((s, srv) => s + srv.cpu.yearlyProjections[idx].peak, 0),
      ),
      ramAvgGb: cleanFloat(
        servers.reduce((s, srv) => s + srv.ram.yearlyProjections[idx].avg, 0),
      ),
      ramPeakGb: cleanFloat(
        servers.reduce((s, srv) => s + srv.ram.yearlyProjections[idx].peak, 0),
      ),
      storageAvgGb: cleanFloat(
        servers.reduce(
          (s, srv) => s + srv.storageSummary.yearlyProjections[idx].avg,
          0,
        ),
      ),
      storagePeakGb: cleanFloat(
        servers.reduce(
          (s, srv) => s + srv.storageSummary.yearlyProjections[idx].peak,
          0,
        ),
      ),
    });
  }

  return {
    projectId: project.id,
    projectName: project.name,
    policy,
    servers,
    summary: {
      serverCount: servers.length,
      serversNeedingActionCount,
      serversNeedingComputeUpgradeCount,
      serversNeedingStorageExpansionCount,
      overallStatus: serversNeedingActionCount > 0 ? "ACTION_REQUIRED" : "OK",
      totals: {
        cpu: cpuRollup,
        ram: ramRollup,
        storage: storageRollup,
      },
      yearlyTotals,
    },
  };
}
