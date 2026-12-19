import { roundToDecimals } from "@/lib/capacity/rounding";
import type {
  LookbackDays,
  PeakMetricMode,
  SuggestedTierRole,
  TelemetryConnectionTestResult,
  TelemetryDiskCategory,
  TelemetryDiskSnapshot,
  TelemetryHostSnapshot,
  TelemetryHostSummary,
  TelemetryListHostsOptions,
  TelemetryProvider,
  TelemetrySnapshotRequest,
} from "./types";

interface DemoDiskSeed {
  mountLabel: string;
  suggestedCategory: TelemetryDiskCategory;
  installedGb: number;
  baseUsedAvgPct: number;
  baseUsedMaxPct: number;
}

interface DemoHostSeed {
  hostEntityId: string;
  hostname: string;
  osType: "LINUX" | "WINDOWS";
  suggestedTierRole: SuggestedTierRole;
  installedCpuCores: number;
  installedRamGb: number;
  tags: string[];
  managementZones: string[];
  baseCpuAvgPct: number;
  baseCpuMaxPct: number;
  baseRamAvgPct: number;
  baseRamMaxPct: number;
  disks: DemoDiskSeed[];
}

const DEMO_HOST_CATALOG: readonly DemoHostSeed[] = [
  {
    hostEntityId: "HOST-DEMO-APP-01",
    hostname: "prod-mbank-app-01.internal",
    osType: "LINUX",
    suggestedTierRole: "APP",
    installedCpuCores: 8,
    installedRamGb: 16,
    tags: ["app:mobile-banking", "tier:app", "env:prod"],
    managementZones: ["Prod - Digital Banking"],
    baseCpuAvgPct: 50,
    baseCpuMaxPct: 65,
    baseRamAvgPct: 55,
    baseRamMaxPct: 70,
    disks: [
      {
        mountLabel: "/",
        suggestedCategory: "OS_MOUNT",
        installedGb: 100,
        baseUsedAvgPct: 42,
        baseUsedMaxPct: 48,
      },
      {
        mountLabel: "/var/log/mbank",
        suggestedCategory: "LOG",
        installedGb: 200,
        baseUsedAvgPct: 50,
        baseUsedMaxPct: 62,
      },
    ],
  },
  {
    hostEntityId: "HOST-DEMO-BE-01",
    hostname: "prod-mbank-settlement-01.internal",
    osType: "LINUX",
    suggestedTierRole: "BACKEND",
    installedCpuCores: 8,
    installedRamGb: 32,
    tags: ["app:mobile-banking", "tier:backend", "workload:settlement", "env:prod"],
    managementZones: ["Prod - Digital Banking"],
    baseCpuAvgPct: 50,
    baseCpuMaxPct: 65,
    baseRamAvgPct: 58,
    baseRamMaxPct: 72,
    disks: [
      {
        mountLabel: "/",
        suggestedCategory: "OS_MOUNT",
        installedGb: 100,
        baseUsedAvgPct: 38,
        baseUsedMaxPct: 45,
      },
      {
        mountLabel: "/data/settlement-spool",
        suggestedCategory: "DOCUMENT",
        installedGb: 500,
        baseUsedAvgPct: 54,
        baseUsedMaxPct: 68,
      },
    ],
  },
  {
    hostEntityId: "HOST-DEMO-DB-01",
    hostname: "prod-mbank-pgdb-01.internal",
    osType: "LINUX",
    suggestedTierRole: "DATABASE",
    installedCpuCores: 16,
    installedRamGb: 64,
    tags: ["app:mobile-banking", "tier:database", "engine:postgresql", "env:prod"],
    managementZones: ["Prod - Digital Banking"],
    baseCpuAvgPct: 44,
    baseCpuMaxPct: 62,
    baseRamAvgPct: 68,
    baseRamMaxPct: 78,
    disks: [
      {
        mountLabel: "/",
        suggestedCategory: "OS_MOUNT",
        installedGb: 100,
        baseUsedAvgPct: 35,
        baseUsedMaxPct: 40,
      },
      {
        mountLabel: "/var/lib/postgresql/data",
        suggestedCategory: "DB_DATA",
        installedGb: 1000,
        baseUsedAvgPct: 58,
        baseUsedMaxPct: 66,
      },
      {
        mountLabel: "/pg_wal",
        suggestedCategory: "LOG",
        installedGb: 300,
        baseUsedAvgPct: 35,
        baseUsedMaxPct: 52,
      },
    ],
  },
  {
    hostEntityId: "HOST-DEMO-APP-02",
    hostname: "prod-cms-portal-01.internal",
    osType: "WINDOWS",
    suggestedTierRole: "APP",
    installedCpuCores: 4,
    installedRamGb: 16,
    tags: ["app:cash-management", "tier:app", "runtime:iis", "env:prod"],
    managementZones: ["Prod - Corporate Banking"],
    baseCpuAvgPct: 24,
    baseCpuMaxPct: 38,
    baseRamAvgPct: 36,
    baseRamMaxPct: 48,
    disks: [
      {
        mountLabel: "C:\\",
        suggestedCategory: "OS_MOUNT",
        installedGb: 120,
        baseUsedAvgPct: 44,
        baseUsedMaxPct: 50,
      },
      {
        mountLabel: "D:\\inetpub\\logs",
        suggestedCategory: "LOG",
        installedGb: 150,
        baseUsedAvgPct: 28,
        baseUsedMaxPct: 36,
      },
    ],
  },
  {
    hostEntityId: "HOST-DEMO-BE-02",
    hostname: "prod-cms-payroll-01.internal",
    osType: "WINDOWS",
    suggestedTierRole: "BACKEND",
    installedCpuCores: 8,
    installedRamGb: 32,
    tags: ["app:cash-management", "tier:backend", "workload:payroll", "env:prod"],
    managementZones: ["Prod - Corporate Banking"],
    baseCpuAvgPct: 41,
    baseCpuMaxPct: 64,
    baseRamAvgPct: 52,
    baseRamMaxPct: 69,
    disks: [
      {
        mountLabel: "C:\\",
        suggestedCategory: "OS_MOUNT",
        installedGb: 120,
        baseUsedAvgPct: 46,
        baseUsedMaxPct: 51,
      },
      {
        mountLabel: "E:\\PayrollSpool",
        suggestedCategory: "DOCUMENT",
        installedGb: 400,
        baseUsedAvgPct: 49,
        baseUsedMaxPct: 63,
      },
    ],
  },
  {
    hostEntityId: "HOST-DEMO-DB-02",
    hostname: "prod-cms-sqlsrv-01.internal",
    osType: "WINDOWS",
    suggestedTierRole: "DATABASE",
    installedCpuCores: 16,
    installedRamGb: 128,
    tags: ["app:cash-management", "tier:database", "engine:mssql", "env:prod"],
    managementZones: ["Prod - Corporate Banking"],
    baseCpuAvgPct: 62,
    baseCpuMaxPct: 84,
    baseRamAvgPct: 76,
    baseRamMaxPct: 89,
    disks: [
      {
        mountLabel: "C:\\",
        suggestedCategory: "OS_MOUNT",
        installedGb: 150,
        baseUsedAvgPct: 48,
        baseUsedMaxPct: 54,
      },
      {
        mountLabel: "F:\\MSSQL\\Data",
        suggestedCategory: "DB_DATA",
        installedGb: 2000,
        baseUsedAvgPct: 69,
        baseUsedMaxPct: 77,
      },
      {
        mountLabel: "G:\\MSSQL\\Backup",
        suggestedCategory: "BACKUP",
        installedGb: 1500,
        baseUsedAvgPct: 58,
        baseUsedMaxPct: 71,
      },
    ],
  },
  {
    hostEntityId: "HOST-DEMO-APP-03",
    hostname: "prod-financing-web-01.internal",
    osType: "LINUX",
    suggestedTierRole: "APP",
    installedCpuCores: 4,
    installedRamGb: 8,
    tags: ["app:consumer-financing", "tier:app", "env:prod"],
    managementZones: ["Prod - Financing & Retail"],
    baseCpuAvgPct: 22,
    baseCpuMaxPct: 35,
    baseRamAvgPct: 34,
    baseRamMaxPct: 45,
    disks: [
      {
        mountLabel: "/",
        suggestedCategory: "OS_MOUNT",
        installedGb: 80,
        baseUsedAvgPct: 36,
        baseUsedMaxPct: 41,
      },
      {
        mountLabel: "/var/log/nginx",
        suggestedCategory: "LOG",
        installedGb: 100,
        baseUsedAvgPct: 24,
        baseUsedMaxPct: 33,
      },
    ],
  },
  {
    hostEntityId: "HOST-DEMO-BE-03",
    hostname: "prod-financing-scoring-01.internal",
    osType: "LINUX",
    suggestedTierRole: "BACKEND",
    installedCpuCores: 12,
    installedRamGb: 32,
    tags: ["app:consumer-financing", "tier:backend", "workload:scoring", "env:prod"],
    managementZones: ["Prod - Financing & Retail"],
    baseCpuAvgPct: 59,
    baseCpuMaxPct: 82,
    baseRamAvgPct: 64,
    baseRamMaxPct: 79,
    disks: [
      {
        mountLabel: "/",
        suggestedCategory: "OS_MOUNT",
        installedGb: 100,
        baseUsedAvgPct: 40,
        baseUsedMaxPct: 47,
      },
      {
        mountLabel: "/data/financing-docs",
        suggestedCategory: "DOCUMENT",
        installedGb: 800,
        baseUsedAvgPct: 66,
        baseUsedMaxPct: 74,
      },
    ],
  },
  {
    hostEntityId: "HOST-DEMO-DB-03",
    hostname: "prod-core-oradb-01.internal",
    osType: "LINUX",
    suggestedTierRole: "DATABASE",
    installedCpuCores: 32,
    installedRamGb: 256,
    tags: ["app:core-ledger", "tier:database", "engine:oracle", "env:prod"],
    managementZones: ["Prod - Core Banking"],
    baseCpuAvgPct: 52,
    baseCpuMaxPct: 74,
    baseRamAvgPct: 72,
    baseRamMaxPct: 83,
    disks: [
      {
        mountLabel: "/",
        suggestedCategory: "OS_MOUNT",
        installedGb: 150,
        baseUsedAvgPct: 39,
        baseUsedMaxPct: 44,
      },
      {
        mountLabel: "/u01/app/oracle/oradata",
        suggestedCategory: "DB_DATA",
        installedGb: 4000,
        baseUsedAvgPct: 64,
        baseUsedMaxPct: 72,
      },
      {
        mountLabel: "/u02/fra_archivelog",
        suggestedCategory: "AUDIT",
        installedGb: 1200,
        baseUsedAvgPct: 47,
        baseUsedMaxPct: 68,
      },
    ],
  },
  {
    hostEntityId: "HOST-DEMO-APP-04",
    hostname: "prod-openbanking-gw-01.internal",
    osType: "LINUX",
    suggestedTierRole: "APP",
    installedCpuCores: 8,
    installedRamGb: 16,
    tags: ["app:open-banking", "tier:app", "gateway:kong", "env:prod"],
    managementZones: ["Prod - Digital Banking"],
    baseCpuAvgPct: 48,
    baseCpuMaxPct: 71,
    baseRamAvgPct: 46,
    baseRamMaxPct: 60,
    disks: [
      {
        mountLabel: "/",
        suggestedCategory: "OS_MOUNT",
        installedGb: 100,
        baseUsedAvgPct: 37,
        baseUsedMaxPct: 43,
      },
      {
        mountLabel: "/var/log/kong",
        suggestedCategory: "LOG",
        installedGb: 250,
        baseUsedAvgPct: 53,
        baseUsedMaxPct: 67,
      },
    ],
  },
];

function clampPct(value: number): number {
  return roundToDecimals(Math.min(100, Math.max(0, value)), 2);
}

/**
 * Deterministically scales baseline 30d/MAX percentages according to
 * `lookbackDays` (`7 | 30 | 90`) and `peakMetricMode` (`MAX | P95`),
 * preserving `0 <= avg <= peak <= 100`.
 */
function adjustUtilizationPair(
  baseAvg30d: number,
  baseMax30d: number,
  lookbackDays: LookbackDays,
  peakMetricMode: PeakMetricMode,
): { avgPct: number; peakPct: number } {
  const avgOffset = lookbackDays === 7 ? -1.0 : lookbackDays === 90 ? 1.5 : 0;
  const maxOffset = lookbackDays === 7 ? -3.0 : lookbackDays === 90 ? 4.0 : 0;

  const adjustedAvg = clampPct(baseAvg30d + avgOffset);
  const adjustedMax = clampPct(Math.max(adjustedAvg, baseMax30d + maxOffset));

  const rawPeak =
    peakMetricMode === "P95"
      ? adjustedAvg + (adjustedMax - adjustedAvg) * 0.78
      : adjustedMax;

  const adjustedPeak = clampPct(Math.max(adjustedAvg, rawPeak));

  return {
    avgPct: adjustedAvg,
    peakPct: adjustedPeak,
  };
}

export class DemoProvider implements TelemetryProvider {
  public readonly dataSource = "DEMO" as const;

  public async listHosts(
    options?: TelemetryListHostsOptions,
  ): Promise<TelemetryHostSummary[]> {
    const normalizedQuery = options?.query?.trim().toLowerCase() ?? "";
    const tierFilter = options?.tier;

    return DEMO_HOST_CATALOG.filter((host) => {
      if (tierFilter && host.suggestedTierRole !== tierFilter) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const searchableFields = [
        host.hostEntityId,
        host.hostname,
        host.osType,
        host.suggestedTierRole,
        ...host.tags,
        ...host.managementZones,
      ];

      return searchableFields.some((field) =>
        field.toLowerCase().includes(normalizedQuery),
      );
    }).map((host) => ({
      hostEntityId: host.hostEntityId,
      hostname: host.hostname,
      displayName: host.hostname,
      osType: host.osType,
      installedCpuCores: host.installedCpuCores,
      installedRamGb: host.installedRamGb,
      tags: [...host.tags],
      managementZones: [...host.managementZones],
      suggestedTierRole: host.suggestedTierRole,
    }));
  }

  public async getHostSnapshots(
    request: TelemetrySnapshotRequest,
  ): Promise<TelemetryHostSnapshot[]> {
    const requestedIds = new Set(request.hostEntityIds);
    const matchedHosts = DEMO_HOST_CATALOG.filter((host) =>
      requestedIds.has(host.hostEntityId),
    );

    return matchedHosts.map((host) => {
      const cpu = adjustUtilizationPair(
        host.baseCpuAvgPct,
        host.baseCpuMaxPct,
        request.lookbackDays,
        request.peakMetricMode,
      );
      const ram = adjustUtilizationPair(
        host.baseRamAvgPct,
        host.baseRamMaxPct,
        request.lookbackDays,
        request.peakMetricMode,
      );

      const disks: TelemetryDiskSnapshot[] = host.disks.map((disk) => {
        const usage = adjustUtilizationPair(
          disk.baseUsedAvgPct,
          disk.baseUsedMaxPct,
          request.lookbackDays,
          request.peakMetricMode,
        );

        return {
          mountLabel: disk.mountLabel,
          source: "DEMO_DISK",
          suggestedCategory: disk.suggestedCategory,
          installedGb: disk.installedGb,
          usedAvgPct: usage.avgPct,
          usedPeakPct: usage.peakPct,
        };
      });

      return {
        hostEntityId: host.hostEntityId,
        hostname: host.hostname,
        osType: host.osType,
        suggestedTierRole: host.suggestedTierRole,
        installedCpuCores: host.installedCpuCores,
        installedRamGb: host.installedRamGb,
        cpuAvgPct: cpu.avgPct,
        cpuPeakPct: cpu.peakPct,
        ramAvgPct: ram.avgPct,
        ramPeakPct: ram.peakPct,
        disks,
      };
    });
  }

  public async testConnection(): Promise<TelemetryConnectionTestResult> {
    return {
      ok: true,
      status: "CONNECTED",
      errorCode: "DEMO_MODE",
      httpStatus: null,
      message: `Demo Mode active (${DEMO_HOST_CATALOG.length} simulated enterprise hosts ready).`,
      scopeHint: null,
      detectedHostCount: DEMO_HOST_CATALOG.length,
      testedAt: new Date().toISOString(),
    };
  }
}
