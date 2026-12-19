import { NextResponse } from "next/server";
import { calculateProjectForecast } from "@/lib/capacity/engine";
import { prisma } from "@/lib/db";
import { getTelemetrySnapshots } from "@/lib/telemetry/provider-factory";
import type { LookbackDays } from "@/lib/telemetry/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function normalizeLookbackDays(days: number): LookbackDays {
  if (days === 7 || days === 90) {
    return days;
  }
  return 30;
}

export async function POST(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  try {
    const existingProject = await prisma.project.findUnique({
      where: { id },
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

    if (!existingProject) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 },
      );
    }

    if (existingProject.servers.length === 0) {
      return NextResponse.json(
        { error: "Project has no servers to refresh." },
        { status: 400 },
      );
    }

    const hostEntityIds = Array.from(
      new Set(existingProject.servers.map((s) => s.hostEntityId)),
    );

    const envelope = await getTelemetrySnapshots({
      hostEntityIds,
      lookbackDays: normalizeLookbackDays(existingProject.lookbackDays),
      peakMetricMode: existingProject.peakMetricMode,
    });

    const snapshotByHostId = new Map(
      envelope.snapshots.map((snap) => [snap.hostEntityId, snap]),
    );

    let refreshedServerCount = 0;
    const unmatchedHostEntityIds: string[] = [];

    const updatedProject = await prisma.$transaction(async (tx) => {
      for (const server of existingProject.servers) {
        const snap = snapshotByHostId.get(server.hostEntityId);
        if (!snap) {
          unmatchedHostEntityIds.push(server.hostEntityId);
          continue;
        }

        refreshedServerCount += 1;

        // Update only observed telemetry fields; preserve tierRole, growth rates,
        // retentionYears, and all optional scheduler configuration fields.
        await tx.projectServer.update({
          where: { id: server.id },
          data: {
            hostname: snap.hostname,
            osType: snap.osType,
            installedCpuCores: snap.installedCpuCores,
            installedRamGb: snap.installedRamGb,
            cpuAvgPct: snap.cpuAvgPct,
            cpuPeakPct: snap.cpuPeakPct,
            ramAvgPct: snap.ramAvgPct,
            ramPeakPct: snap.ramPeakPct,
          },
        });

        // Preserve user-entered growthPct, retentionYears, and category for matching
        // auto-discovered mount labels, and leave all MANUAL_LOGICAL items untouched.
        const existingAutoDisksByLabel = new Map(
          server.storageItems
            .filter((item) => item.source !== "MANUAL_LOGICAL")
            .map((item) => [item.label.trim().toLowerCase(), item]),
        );

        await tx.serverStorageItem.deleteMany({
          where: {
            serverId: server.id,
            source: { not: "MANUAL_LOGICAL" },
          },
        });

        if (snap.disks.length > 0) {
          await tx.serverStorageItem.createMany({
            data: snap.disks.map((disk) => {
              const previous = existingAutoDisksByLabel.get(
                disk.mountLabel.trim().toLowerCase(),
              );
              return {
                serverId: server.id,
                source: disk.source,
                category: previous?.category ?? disk.suggestedCategory,
                label: disk.mountLabel,
                installedGb: disk.installedGb,
                usedAvgPct: disk.usedAvgPct,
                usedPeakPct: disk.usedPeakPct,
                growthPct: previous?.growthPct ?? server.storageGrowthPct,
                retentionYears:
                  previous?.retentionYears ?? server.retentionYears,
              };
            }),
          });
        }
      }

      if (refreshedServerCount > 0) {
        return tx.project.update({
          where: { id },
          data: {
            dataSource: envelope.dataSource,
            telemetryFetchedAt: new Date(envelope.fetchedAt),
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
      }

      return tx.project.findUniqueOrThrow({
        where: { id },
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

    const forecast = calculateProjectForecast(updatedProject);

    return NextResponse.json({
      project: updatedProject,
      forecast,
      dataSource: envelope.dataSource,
      ...(envelope.fallbackReason
        ? { fallbackReason: envelope.fallbackReason }
        : {}),
      fetchedAt: envelope.fetchedAt,
      refreshedServerCount,
      unmatchedHostEntityIds,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to refresh project telemetry." },
      { status: 500 },
    );
  }
}
