import { NextResponse } from "next/server";
import {
  CapacityValidationError,
  calculateProjectForecast,
} from "@/lib/capacity/engine";
import { prisma } from "@/lib/db";
import { projectSchema } from "@/lib/validation/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim().toLowerCase() ?? "";

  try {
    const projects = await prisma.project.findMany({
      include: {
        servers: {
          include: {
            storageItems: {
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const filtered = query
      ? projects.filter((p) => {
          const fields = [
            p.name,
            p.ownerUnit,
            p.picAsp ?? "",
            p.picIog ?? "",
            p.picIdg ?? "",
            p.picUser ?? "",
          ];
          return fields.some((f) => f.toLowerCase().includes(query));
        })
      : projects;

    const summaries = filtered.map((project) => {
      if (project.servers.length === 0) {
        return {
          id: project.id,
          name: project.name,
          ownerUnit: project.ownerUnit,
          picAsp: project.picAsp,
          picIog: project.picIog,
          picIdg: project.picIdg,
          picUser: project.picUser,
          forecastYears: project.forecastYears,
          lookbackDays: project.lookbackDays,
          peakMetricMode: project.peakMetricMode,
          dataSource: project.dataSource,
          telemetryFetchedAt: project.telemetryFetchedAt
            ? project.telemetryFetchedAt.toISOString()
            : null,
          cpuTargetPct: project.cpuTargetPct,
          ramTargetPct: project.ramTargetPct,
          storageTargetPct: project.storageTargetPct,
          serverCount: 0,
          serversNeedingActionCount: 0,
          serversNeedingComputeUpgradeCount: 0,
          serversNeedingStorageExpansionCount: 0,
          overallStatus: "OK" as const,
          totals: null,
          createdAt: project.createdAt.toISOString(),
          updatedAt: project.updatedAt.toISOString(),
        };
      }

      const forecast = calculateProjectForecast(project);
      return {
        id: project.id,
        name: project.name,
        ownerUnit: project.ownerUnit,
        picAsp: project.picAsp,
        picIog: project.picIog,
        picIdg: project.picIdg,
        picUser: project.picUser,
        forecastYears: project.forecastYears,
        lookbackDays: project.lookbackDays,
        peakMetricMode: project.peakMetricMode,
        dataSource: project.dataSource,
        telemetryFetchedAt: project.telemetryFetchedAt
          ? project.telemetryFetchedAt.toISOString()
          : null,
        cpuTargetPct: project.cpuTargetPct,
        ramTargetPct: project.ramTargetPct,
        storageTargetPct: project.storageTargetPct,
        serverCount: forecast.summary.serverCount,
        serversNeedingActionCount: forecast.summary.serversNeedingActionCount,
        serversNeedingComputeUpgradeCount:
          forecast.summary.serversNeedingComputeUpgradeCount,
        serversNeedingStorageExpansionCount:
          forecast.summary.serversNeedingStorageExpansionCount,
        overallStatus: forecast.summary.overallStatus,
        totals: forecast.summary.totals,
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
      };
    });

    return NextResponse.json({ projects: summaries });
  } catch {
    return NextResponse.json(
      { error: "Failed to load capacity planning projects." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = projectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.issues,
      },
      { status: 400 },
    );
  }

  const input = parsed.data;

  try {
    const created = await prisma.$transaction(async (tx) => {
      return tx.project.create({
        data: {
          name: input.name,
          ownerUnit: input.ownerUnit,
          picAsp: input.picAsp,
          picIog: input.picIog,
          picIdg: input.picIdg,
          picUser: input.picUser,
          forecastYears: input.forecastYears,
          lookbackDays: input.lookbackDays,
          peakMetricMode: input.peakMetricMode,
          dataSource: input.dataSource,
          telemetryFetchedAt: input.telemetryFetchedAt ?? new Date(),
          cpuTargetPct: input.cpuTargetPct,
          ramTargetPct: input.ramTargetPct,
          storageTargetPct: input.storageTargetPct,
          notes: input.notes,
          servers: {
            create: input.servers.map((server) => ({
              hostEntityId: server.hostEntityId,
              hostname: server.hostname,
              osType: server.osType,
              tierRole: server.tierRole,
              customTierLabel: server.customTierLabel,
              installedCpuCores: server.installedCpuCores,
              installedRamGb: server.installedRamGb,
              cpuAvgPct: server.cpuAvgPct,
              cpuPeakPct: server.cpuPeakPct,
              ramAvgPct: server.ramAvgPct,
              ramPeakPct: server.ramPeakPct,
              computeGrowthPct: server.computeGrowthPct,
              storageGrowthPct: server.storageGrowthPct,
              retentionYears: server.retentionYears,
              hasScheduler: server.hasScheduler,
              schedulerName: server.schedulerName,
              schedulerSchedule: server.schedulerSchedule,
              schedulerAlreadyInPeak: server.schedulerAlreadyInPeak,
              schedulerCpuCores: server.schedulerCpuCores,
              schedulerRamGb: server.schedulerRamGb,
              storageItems: {
                create: server.storageItems.map((item) => ({
                  source: item.source,
                  category: item.category,
                  label: item.label,
                  installedGb: item.installedGb,
                  usedAvgPct: item.usedAvgPct,
                  usedPeakPct: item.usedPeakPct,
                  growthPct: item.growthPct,
                  retentionYears: item.retentionYears,
                })),
              },
            })),
          },
        },
        include: {
          servers: {
            include: {
              storageItems: {
                orderBy: { createdAt: "asc" },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      });
    });

    const forecast = calculateProjectForecast(created);
    return NextResponse.json({ project: created, forecast }, { status: 201 });
  } catch (err) {
    if (err instanceof CapacityValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to create capacity planning project." },
      { status: 500 },
    );
  }
}
