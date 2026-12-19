import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_PROJECT_ID = "demo-core-digital-banking";

async function main() {
  await prisma.integrationSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      providerMode: "DEMO",
      lastTestStatus: "UNCONFIGURED",
      defaultCpuTargetPct: 80,
      defaultRamTargetPct: 80,
      defaultStorageTargetPct: 70,
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.project.deleteMany({
      where: { id: DEMO_PROJECT_ID },
    });

    await tx.project.create({
      data: {
        id: DEMO_PROJECT_ID,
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
        telemetryFetchedAt: new Date(),
        cpuTargetPct: 80,
        ramTargetPct: 80,
        storageTargetPct: 70,
        notes:
          "Demo post-release 3-year capacity plan featuring mixed tiers (App without scheduler, Backend with unobserved EOD batch scheduler, and Database with multi-category physical & logical storage).",
        servers: {
          create: [
            {
              hostEntityId: "HOST-DEMO-APP-01",
              hostname: "prod-mbank-app-01.internal",
              osType: "LINUX",
              tierRole: "APP",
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
              schedulerAlreadyInPeak: false,
              schedulerCpuCores: 0,
              schedulerRamGb: 0,
              storageItems: {
                create: [
                  {
                    source: "DEMO_DISK",
                    category: "OS_MOUNT",
                    label: "/",
                    installedGb: 100,
                    usedAvgPct: 42,
                    usedPeakPct: 48,
                    growthPct: 10,
                    retentionYears: 1,
                  },
                  {
                    source: "DEMO_DISK",
                    category: "LOG",
                    label: "/var/log/mbank",
                    installedGb: 200,
                    usedAvgPct: 50,
                    usedPeakPct: 62,
                    growthPct: 15,
                    retentionYears: 1,
                  },
                ],
              },
            },
            {
              hostEntityId: "HOST-DEMO-BE-01",
              hostname: "prod-mbank-settlement-01.internal",
              osType: "LINUX",
              tierRole: "BACKEND",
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
              schedulerName: "EOD BI-FAST & QRIS Settlement Batch",
              schedulerSchedule: "Daily 23:30 - 01:30 WIB",
              schedulerAlreadyInPeak: false,
              schedulerCpuCores: 2,
              schedulerRamGb: 6,
              storageItems: {
                create: [
                  {
                    source: "DEMO_DISK",
                    category: "OS_MOUNT",
                    label: "/",
                    installedGb: 100,
                    usedAvgPct: 38,
                    usedPeakPct: 45,
                    growthPct: 10,
                    retentionYears: 3,
                  },
                  {
                    source: "DEMO_DISK",
                    category: "DOCUMENT",
                    label: "/data/settlement-spool",
                    installedGb: 500,
                    usedAvgPct: 54,
                    usedPeakPct: 68,
                    growthPct: 20,
                    retentionYears: 3,
                  },
                ],
              },
            },
            {
              hostEntityId: "HOST-DEMO-DB-01",
              hostname: "prod-mbank-pgdb-01.internal",
              osType: "LINUX",
              tierRole: "DATABASE",
              installedCpuCores: 16,
              installedRamGb: 64,
              cpuAvgPct: 44,
              cpuPeakPct: 62,
              ramAvgPct: 68,
              ramPeakPct: 78,
              computeGrowthPct: 18,
              storageGrowthPct: 25,
              retentionYears: 7,
              hasScheduler: false,
              schedulerAlreadyInPeak: false,
              schedulerCpuCores: 0,
              schedulerRamGb: 0,
              storageItems: {
                create: [
                  {
                    source: "DEMO_DISK",
                    category: "OS_MOUNT",
                    label: "/",
                    installedGb: 100,
                    usedAvgPct: 35,
                    usedPeakPct: 40,
                    growthPct: 8,
                    retentionYears: 7,
                  },
                  {
                    source: "DEMO_DISK",
                    category: "DB_DATA",
                    label: "/var/lib/postgresql/data",
                    installedGb: 1000,
                    usedAvgPct: 58,
                    usedPeakPct: 66,
                    growthPct: 25,
                    retentionYears: 7,
                  },
                  {
                    source: "DEMO_DISK",
                    category: "LOG",
                    label: "/pg_wal",
                    installedGb: 300,
                    usedAvgPct: 35,
                    usedPeakPct: 52,
                    growthPct: 20,
                    retentionYears: 1,
                  },
                  {
                    source: "MANUAL_LOGICAL",
                    category: "AUDIT",
                    label: "Compliance Audit Trail Tablespace",
                    installedGb: 400,
                    usedAvgPct: 60,
                    usedPeakPct: 65,
                    growthPct: 25,
                    retentionYears: 7,
                  },
                  {
                    source: "MANUAL_LOGICAL",
                    category: "BACKUP",
                    label: "External NAS Encrypted DB Backup",
                    installedGb: 2000,
                    usedAvgPct: 52,
                    usedPeakPct: 60,
                    growthPct: 25,
                    retentionYears: 7,
                  },
                ],
              },
            },
          ],
        },
      },
    });
  });

  console.log(`Seeded Demo capacity plan project (${DEMO_PROJECT_ID}).`);
}

main()
  .catch((error: unknown) => {
    console.error("Failed to seed database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
