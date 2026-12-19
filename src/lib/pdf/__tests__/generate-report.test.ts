import { describe, expect, it } from "vitest";
import { calculateProjectForecast } from "@/lib/capacity/engine";
import {
  buildCapacityReportFilename,
  generateCapacityReportPdf,
} from "@/lib/pdf/generate-report";

describe("Executive PDF Capacity Planning Report Generator (Batch 4.1)", () => {
  it("formats filename cleanly as Capacity_Plan_<slug>_<YYYY-MM-DD>.pdf", () => {
    const fixedDate = new Date("2026-12-19T08:00:00.000Z");
    const filename = buildCapacityReportFilename(
      "BSI Mobile & Digital Banking Gateway",
      fixedDate,
    );
    expect(filename).toBe(
      "Capacity_Plan_BSI_Mobile_Digital_Banking_Gateway_2026-12-19.pdf",
    );
  });

  it("renders a valid non-empty %PDF- buffer in under 5s for a multi-server project (mixed scheduler & non-scheduler)", async () => {
    const servers = [
      {
        id: "srv-app-1",
        hostEntityId: "HOST-DEMO-APP-01",
        hostname: "prod-mbank-app-01.internal",
        osType: "LINUX",
        tierRole: "APP" as const,
        installedCpuCores: 8,
        installedRamGb: 16,
        cpuAvgPct: 50,
        cpuPeakPct: 65,
        ramAvgPct: 55,
        ramPeakPct: 70,
        computeGrowthPct: 20,
        storageGrowthPct: 15,
        retentionYears: 1,
        hasScheduler: false,
        storageItems: [
          {
            source: "DEMO_DISK" as const,
            category: "OS_MOUNT" as const,
            label: "/",
            installedGb: 100,
            usedAvgPct: 42,
            usedPeakPct: 48,
            growthPct: 10,
            retentionYears: 1,
          },
        ],
      },
      {
        id: "srv-be-1",
        hostEntityId: "HOST-DEMO-BE-01",
        hostname: "prod-mbank-settlement-01.internal",
        osType: "LINUX",
        tierRole: "BACKEND" as const,
        installedCpuCores: 8,
        installedRamGb: 32,
        cpuAvgPct: 50,
        cpuPeakPct: 65,
        ramAvgPct: 58,
        ramPeakPct: 72,
        computeGrowthPct: 20,
        storageGrowthPct: 20,
        retentionYears: 3,
        hasScheduler: true,
        schedulerName: "EOD BI-FAST Settlement Batch",
        schedulerSchedule: "Daily 23:30 - 01:30 WIB",
        schedulerAlreadyInPeak: false,
        schedulerCpuCores: 2,
        schedulerRamGb: 6,
        storageItems: [
          {
            source: "DEMO_DISK" as const,
            category: "DOCUMENT" as const,
            label: "/data/settlement-spool",
            installedGb: 500,
            usedAvgPct: 54,
            usedPeakPct: 68,
            growthPct: 20,
            retentionYears: 3,
          },
        ],
      },
      {
        id: "srv-db-1",
        hostEntityId: "HOST-DEMO-DB-01",
        hostname: "prod-mbank-pgdb-01.internal",
        osType: "LINUX",
        tierRole: "DATABASE" as const,
        installedCpuCores: 16,
        installedRamGb: 64,
        cpuAvgPct: 44,
        cpuPeakPct: 62,
        ramAvgPct: 68,
        ramPeakPct: 78,
        computeGrowthPct: 18,
        storageGrowthPct: 25,
        retentionYears: 7,
        hasScheduler: true,
        schedulerName: "Nightly Vacuum Analyze",
        schedulerSchedule: "Daily 02:00 WIB",
        schedulerAlreadyInPeak: true,
        schedulerCpuCores: 4,
        schedulerRamGb: 8,
        storageItems: [
          {
            source: "DEMO_DISK" as const,
            category: "DB_DATA" as const,
            label: "/var/lib/postgresql/data",
            installedGb: 1000,
            usedAvgPct: 58,
            usedPeakPct: 66,
            growthPct: 25,
            retentionYears: 7,
          },
          {
            source: "MANUAL_LOGICAL" as const,
            category: "BACKUP" as const,
            label: "External NAS Encrypted DB Backup",
            installedGb: 2000,
            usedAvgPct: 52,
            usedPeakPct: 60,
            growthPct: 25,
            retentionYears: 7,
          },
        ],
      },
    ];

    const forecast = calculateProjectForecast({
      id: "demo-core-digital-banking",
      name: "BSI Mobile & Digital Banking Gateway",
      forecastYears: 3,
      cpuTargetPct: 80,
      ramTargetPct: 80,
      storageTargetPct: 70,
      servers,
    });

    const startMs = performance.now();
    const pdfBuffer = await generateCapacityReportPdf({
      project: {
        id: "demo-core-digital-banking",
        name: "BSI Mobile & Digital Banking Gateway",
        ownerUnit: "Digital Banking & Channel Operations",
        picAsp: "Rizky Pratama",
        picIog: "Hendra Wijaya",
        picIdg: "Siti Nurhaliza",
        picUser: "Ahmad Fauzi",
        forecastYears: 3,
        lookbackDays: 30,
        peakMetricMode: "MAX",
        dataSource: "DEMO",
        telemetryFetchedAt: new Date("2026-12-19T07:00:00.000Z"),
        cpuTargetPct: 80,
        ramTargetPct: 80,
        storageTargetPct: 70,
        notes: "3-year capacity review on 1-server baseline.",
      },
      forecast,
      generatedAt: new Date("2026-12-19T08:00:00.000Z"),
    });
    const elapsedMs = performance.now() - startMs;

    expect(Buffer.isBuffer(pdfBuffer)).toBe(true);
    expect(pdfBuffer.byteLength).toBeGreaterThan(1500);
    expect(pdfBuffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(elapsedMs).toBeLessThan(5000);
  });
});
