import { describe, expect, it } from "vitest";
import {
  CapacityValidationError,
  calculateComputeForecast,
  calculateProjectForecast,
  calculateServerForecast,
  calculateStorageItemForecast,
} from "@/lib/capacity/engine";
import {
  roundCpuSpec,
  roundRamSpec,
  roundStorageSpec,
  roundToDecimals,
} from "@/lib/capacity/rounding";

describe("Post-Release Capacity Forecast Engine (src/lib/capacity/engine.ts)", () => {
  describe("Mandatory Worked Verification Cases A, B, and C (PRD Section 3.6)", () => {
    it("Case A (No Scheduler): computes exact peak compounding, 11.232 required cores, 3.232 gap, and 12 Cores recommendation (fixing legacy Excel bug)", () => {
      const result = calculateComputeForecast({
        kind: "CPU",
        installed: 8,
        avgPct: 50,
        peakPct: 65,
        growthPct: 20,
        forecastYears: 3,
        targetPct: 80,
        hasScheduler: false,
      });

      expect(result.currentAvg).toBe(4);
      expect(result.currentPeak).toBe(5.2);
      expect(result.yearlyProjections).toEqual([
        { year: 1, avg: 4.8, peak: 6.24 },
        { year: 2, avg: 5.76, peak: 7.488 },
        { year: 3, avg: 6.912, peak: 8.9856 },
      ]);
      expect(result.horizonYearAvg).toBe(6.912);
      expect(result.horizonYearPeak).toBe(8.9856);
      expect(result.unobservedBatchLoad).toBe(0);
      expect(result.schedulerMode).toBe("NONE");

      // Exact required & gap + 2-decimal display check
      expect(result.required).toBe(11.232);
      expect(roundToDecimals(result.required, 2)).toBe(11.23);
      expect(result.gap).toBe(3.232);
      expect(roundToDecimals(result.gap, 2)).toBe(3.23);
      expect(result.status).toBe("UPGRADE_REQUIRED");
      expect(result.recommendedSpec).toBe(12);
      expect(result.actionLabel).toBe("Upgrade to 12 Cores");

      // Regression proof against legacy Excel bug `(Year3_Avg * Peak%) / Target%` (= 5.616 < 8)
      const legacyBuggyRequired = (result.horizonYearAvg * 0.65) / 0.8;
      expect(legacyBuggyRequired).toBeCloseTo(5.616, 6);
      expect(result.required).toBeGreaterThan(result.installed);
    });

    it("Case B (Unobserved Scheduler +2 Cores): divides batch load by target utilization (13.732 required -> 14 Cores)", () => {
      const result = calculateComputeForecast({
        kind: "CPU",
        installed: 8,
        avgPct: 50,
        peakPct: 65,
        growthPct: 20,
        forecastYears: 3,
        targetPct: 80,
        hasScheduler: true,
        schedulerAlreadyInPeak: false,
        schedulerLoad: 2,
      });

      expect(result.horizonYearPeak).toBe(8.9856);
      expect(result.unobservedBatchLoad).toBe(2);
      expect(result.schedulerMode).toBe("ADDITIVE_UNOBSERVED");

      // (8.9856 + 2) / 0.8 = 13.732 (includes target headroom on batch load, NOT 11.232 + 2 = 13.232)
      expect(result.required).toBe(13.732);
      expect(roundToDecimals(result.required, 2)).toBe(13.73);
      expect(result.gap).toBe(5.732);
      expect(roundToDecimals(result.gap, 2)).toBe(5.73);
      expect(result.status).toBe("UPGRADE_REQUIRED");
      expect(result.recommendedSpec).toBe(14);
      expect(result.actionLabel).toBe("Upgrade to 14 Cores");
    });

    it("Case C (Already-Captured Scheduler +2 Cores): prevents double-counting and matches Case A (11.232 cores -> 12 Cores)", () => {
      const result = calculateComputeForecast({
        kind: "CPU",
        installed: 8,
        avgPct: 50,
        peakPct: 65,
        growthPct: 20,
        forecastYears: 3,
        targetPct: 80,
        hasScheduler: true,
        schedulerAlreadyInPeak: true,
        schedulerLoad: 2,
      });

      expect(result.unobservedBatchLoad).toBe(0);
      expect(result.schedulerMode).toBe("INCLUDED_IN_PEAK");
      expect(result.required).toBe(11.232);
      expect(result.gap).toBe(3.232);
      expect(result.status).toBe("UPGRADE_REQUIRED");
      expect(result.recommendedSpec).toBe(12);
    });

    it("ignores non-zero stale schedulerLoad values when hasScheduler is false", () => {
      const serverResult = calculateServerForecast(
        {
          hostEntityId: "HOST-APP-01",
          hostname: "app-01.internal",
          tierRole: "APP",
          installedCpuCores: 8,
          installedRamGb: 16,
          cpuAvgPct: 50,
          cpuPeakPct: 65,
          ramAvgPct: 40,
          ramPeakPct: 50,
          computeGrowthPct: 20,
          storageGrowthPct: 20,
          hasScheduler: false,
          schedulerAlreadyInPeak: false,
          schedulerCpuCores: 10,
          schedulerRamGb: 32,
          storageItems: [],
        },
        {
          forecastYears: 3,
          cpuTargetPct: 80,
          ramTargetPct: 80,
          storageTargetPct: 70,
        },
      );

      expect(serverResult.hasScheduler).toBe(false);
      expect(serverResult.schedulerCpuCores).toBe(0);
      expect(serverResult.schedulerRamGb).toBe(0);
      expect(serverResult.cpu.unobservedBatchLoad).toBe(0);
      expect(serverResult.cpu.required).toBe(11.232);
    });
  });

  describe("Procurement rounding rules & IEEE-754 boundary safety", () => {
    it("rounds CPU, RAM, and Storage specs according to PRD procurement tiers", () => {
      // Zero gap -> Keep installed spec
      expect(roundCpuSpec(7.5, 8)).toBe(8);
      expect(roundRamSpec(16, 16)).toBe(16);
      expect(roundStorageSpec(90, 100)).toBe(100);

      // CPU: next even integer (min 2)
      expect(roundCpuSpec(1.2, 1)).toBe(2);
      expect(roundCpuSpec(8.01, 8)).toBe(10);
      expect(roundCpuSpec(11.232, 8)).toBe(12);

      // RAM: <= 32 step 4 (min 4), > 32 step 8
      expect(roundRamSpec(2.5, 2)).toBe(4);
      expect(roundRamSpec(17.1, 16)).toBe(20);
      expect(roundRamSpec(32, 24)).toBe(32);
      expect(roundRamSpec(32.1, 32)).toBe(40);
      expect(roundRamSpec(65, 64)).toBe(72);

      // Storage: < 100 step 10 (min 10), >= 100 step 50
      expect(roundStorageSpec(6, 5)).toBe(10);
      expect(roundStorageSpec(82, 50)).toBe(90);
      expect(roundStorageSpec(99.1, 80)).toBe(100);
      expect(roundStorageSpec(100, 80)).toBe(100);
      expect(roundStorageSpec(100.1, 100)).toBe(150);
      expect(roundStorageSpec(1210, 1000)).toBe(1250);
    });

    it("keeps status OK and avoids false upgrade when required equals installed exactly", () => {
      const exactBoundary = calculateComputeForecast({
        kind: "RAM",
        installed: 16,
        avgPct: 50,
        peakPct: 80,
        growthPct: 0,
        forecastYears: 3,
        targetPct: 80,
      });

      expect(exactBoundary.required).toBe(16);
      expect(exactBoundary.gap).toBe(0);
      expect(exactBoundary.status).toBe("OK");
      expect(exactBoundary.recommendedSpec).toBe(16);
      expect(exactBoundary.actionLabel).toBe("Keep Current Spec");
    });
  });

  describe("Storage forecasts, horizons (1-year & 5-year), and project-level rollups", () => {
    it("computes storage expansion accurately and preserves per-partition deficits in server summary", () => {
      const osDisk = calculateStorageItemForecast({
        source: "DEMO_DISK",
        category: "OS_MOUNT",
        label: "/",
        installedGb: 100,
        usedAvgPct: 30,
        usedPeakPct: 35,
        growthPct: 10,
        forecastYears: 3,
        storageTargetPct: 70,
      });
      // Year 3 peak = 35 * 1.331 = 46.585 -> required = 46.585 / 0.7 = 66.55 <= 100 -> OK
      expect(osDisk.status).toBe("OK");
      expect(osDisk.gapGb).toBe(0);
      expect(osDisk.recommendedSpecGb).toBe(100);
      expect(osDisk.actionLabel).toBe("Keep Current Spec");

      const server = calculateServerForecast(
        {
          hostEntityId: "HOST-DB-01",
          hostname: "db-01.internal",
          tierRole: "DATABASE",
          installedCpuCores: 16,
          installedRamGb: 64,
          cpuAvgPct: 20,
          cpuPeakPct: 30,
          ramAvgPct: 30,
          ramPeakPct: 40,
          computeGrowthPct: 10,
          storageGrowthPct: 20,
          storageItems: [
            {
              source: "DEMO_DISK",
              category: "OS_MOUNT",
              label: "/",
              installedGb: 100,
              usedAvgPct: 25,
              usedPeakPct: 35,
              growthPct: 0, // required = 50 GB (50 GB unused slack on OS root)
            },
            {
              source: "DEMO_DISK",
              category: "DB_DATA",
              label: "/var/lib/postgresql",
              installedGb: 100,
              usedAvgPct: 70,
              usedPeakPct: 84,
              growthPct: 0, // currentPeak = 84 -> required = 84 / 0.7 = 120 GB -> gap = 20 GB, recommended = 150 GB
            },
          ],
        },
        {
          forecastYears: 1,
          cpuTargetPct: 80,
          ramTargetPct: 80,
          storageTargetPct: 70,
        },
      );

      // Unused space on `/` must NOT mask the 20 GB shortage on `/var/lib/postgresql`
      expect(server.storageSummary.installedGb).toBe(200);
      expect(server.storageSummary.requiredGb).toBe(170);
      expect(server.storageSummary.gapGb).toBe(20);
      expect(server.storageSummary.recommendedSpecGb).toBe(250);
      expect(server.storageSummary.itemsNeedingExpansionCount).toBe(1);
      expect(server.storageSummary.status).toBe("EXPAND_STORAGE");
      expect(server.needsComputeUpgrade).toBe(false);
      expect(server.needsStorageExpansion).toBe(true);
      expect(server.overallStatus).toBe("ACTION_REQUIRED");
    });

    it("supports both 1-year and 5-year forecast horizons", () => {
      const oneYear = calculateComputeForecast({
        kind: "CPU",
        installed: 8,
        avgPct: 25,
        peakPct: 50,
        growthPct: 10,
        forecastYears: 1,
        targetPct: 80,
      });
      expect(oneYear.yearlyProjections).toHaveLength(1);
      expect(oneYear.horizonYearPeak).toBe(4.4);
      expect(oneYear.required).toBe(5.5);
      expect(oneYear.status).toBe("OK");

      const fiveYear = calculateComputeForecast({
        kind: "CPU",
        installed: 8,
        avgPct: 25,
        peakPct: 50,
        growthPct: 20,
        forecastYears: 5,
        targetPct: 80,
      });
      expect(fiveYear.yearlyProjections).toHaveLength(5);
      // 4 * (1.2^5) = 4 * 2.48832 = 9.95328 -> / 0.8 = 12.4416 -> 14 Cores
      expect(fiveYear.horizonYearPeak).toBe(9.95328);
      expect(fiveYear.required).toBe(12.4416);
      expect(fiveYear.recommendedSpec).toBe(14);
      expect(fiveYear.status).toBe("UPGRADE_REQUIRED");
    });

    it("rolls up multi-server project totals and action counts accurately", () => {
      const projectForecast = calculateProjectForecast({
        id: "proj-1",
        name: "Enterprise Core",
        forecastYears: 3,
        cpuTargetPct: 80,
        ramTargetPct: 80,
        storageTargetPct: 70,
        servers: [
          {
            // Healthy App server (no upgrade needed)
            hostEntityId: "HOST-1",
            hostname: "app-healthy-01",
            tierRole: "APP",
            installedCpuCores: 8,
            installedRamGb: 16,
            cpuAvgPct: 20,
            cpuPeakPct: 30,
            ramAvgPct: 25,
            ramPeakPct: 35,
            computeGrowthPct: 10,
            storageGrowthPct: 10,
            hasScheduler: false,
            storageItems: [
              {
                source: "DEMO_DISK",
                category: "OS_MOUNT",
                label: "/",
                installedGb: 100,
                usedAvgPct: 20,
                usedPeakPct: 30,
                growthPct: 10,
              },
            ],
          },
          {
            // Case B Backend server (needs CPU upgrade to 14 Cores)
            hostEntityId: "HOST-2",
            hostname: "be-batch-01",
            tierRole: "BACKEND",
            installedCpuCores: 8,
            installedRamGb: 32,
            cpuAvgPct: 50,
            cpuPeakPct: 65,
            ramAvgPct: 30,
            ramPeakPct: 40,
            computeGrowthPct: 20,
            storageGrowthPct: 10,
            hasScheduler: true,
            schedulerName: "Nightly Batch",
            schedulerAlreadyInPeak: false,
            schedulerCpuCores: 2,
            schedulerRamGb: 0,
            storageItems: [
              {
                source: "DEMO_DISK",
                category: "OS_MOUNT",
                label: "/",
                installedGb: 100,
                usedAvgPct: 25,
                usedPeakPct: 30,
                growthPct: 10,
              },
            ],
          },
        ],
      });

      expect(projectForecast.summary.serverCount).toBe(2);
      expect(projectForecast.summary.serversNeedingComputeUpgradeCount).toBe(1);
      expect(projectForecast.summary.serversNeedingStorageExpansionCount).toBe(
        0,
      );
      expect(projectForecast.summary.serversNeedingActionCount).toBe(1);
      expect(projectForecast.summary.overallStatus).toBe("ACTION_REQUIRED");

      expect(projectForecast.summary.totals.cpu.installed).toBe(16);
      expect(projectForecast.summary.totals.cpu.recommendedSpec).toBe(8 + 14);
      expect(projectForecast.summary.totals.cpu.gap).toBe(5.732);
      expect(projectForecast.summary.yearlyTotals).toHaveLength(3);
    });
  });

  describe("Validation guards on invalid inputs", () => {
    const validBase = {
      kind: "CPU" as const,
      installed: 8,
      avgPct: 40,
      peakPct: 60,
      growthPct: 20,
      forecastYears: 3,
      targetPct: 80,
    };

    it("throws CapacityValidationError when peakPct < avgPct", () => {
      expect(() =>
        calculateComputeForecast({ ...validBase, avgPct: 70, peakPct: 60 }),
      ).toThrow(CapacityValidationError);

      expect(() =>
        calculateStorageItemForecast({
          source: "DEMO_DISK",
          category: "OS_MOUNT",
          label: "/",
          installedGb: 100,
          usedAvgPct: 55,
          usedPeakPct: 50,
          growthPct: 15,
          forecastYears: 3,
          storageTargetPct: 70,
        }),
      ).toThrow(CapacityValidationError);
    });

    it("throws CapacityValidationError on installed <= 0, invalid targetPct, invalid forecastYears, or empty servers", () => {
      expect(() =>
        calculateComputeForecast({ ...validBase, installed: 0 }),
      ).toThrow(CapacityValidationError);
      expect(() =>
        calculateComputeForecast({ ...validBase, installed: -4 }),
      ).toThrow(CapacityValidationError);
      expect(() =>
        calculateComputeForecast({ ...validBase, targetPct: 0 }),
      ).toThrow(CapacityValidationError);
      expect(() =>
        calculateComputeForecast({ ...validBase, targetPct: 105 }),
      ).toThrow(CapacityValidationError);
      expect(() =>
        calculateComputeForecast({ ...validBase, forecastYears: 0 }),
      ).toThrow(CapacityValidationError);
      expect(() =>
        calculateComputeForecast({ ...validBase, forecastYears: 6 }),
      ).toThrow(CapacityValidationError);
      expect(() =>
        calculateComputeForecast({
          ...validBase,
          hasScheduler: true,
          schedulerLoad: -1,
        }),
      ).toThrow(CapacityValidationError);

      expect(() =>
        calculateServerForecast(
          {
            hostEntityId: "   ",
            hostname: "app-01",
            tierRole: "APP",
            installedCpuCores: 4,
            installedRamGb: 8,
            cpuAvgPct: 20,
            cpuPeakPct: 40,
            ramAvgPct: 20,
            ramPeakPct: 40,
            computeGrowthPct: 10,
            storageGrowthPct: 10,
          },
          {
            forecastYears: 3,
            cpuTargetPct: 80,
            ramTargetPct: 80,
            storageTargetPct: 70,
          },
        ),
      ).toThrow(CapacityValidationError);

      expect(() =>
        calculateProjectForecast({
          forecastYears: 3,
          cpuTargetPct: 80,
          ramTargetPct: 80,
          storageTargetPct: 70,
          servers: [],
        }),
      ).toThrow(CapacityValidationError);
    });
  });
});
