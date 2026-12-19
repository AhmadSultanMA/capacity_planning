import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import {
  CapacityValidationError,
  calculateProjectForecast,
} from "@/lib/capacity/engine";
import { prisma } from "@/lib/db";
import { projectSchema } from "@/lib/validation/project";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  try {
    const project = await prisma.project.findUnique({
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

    if (!project) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 },
      );
    }

    const forecast =
      project.servers.length > 0 ? calculateProjectForecast(project) : null;

    return NextResponse.json({ project, forecast });
  } catch (err) {
    if (err instanceof CapacityValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to load project details." },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params;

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
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.project.findUnique({
        where: { id },
        select: { id: true, telemetryFetchedAt: true },
      });

      if (!existing) {
        return null;
      }

      await tx.projectServer.deleteMany({
        where: { projectId: id },
      });

      return tx.project.update({
        where: { id },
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
          telemetryFetchedAt:
            input.telemetryFetchedAt ?? existing.telemetryFetchedAt,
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

    if (!updated) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 },
      );
    }

    const forecast = calculateProjectForecast(updated);
    return NextResponse.json({ project: updated, forecast });
  } catch (err) {
    if (err instanceof CapacityValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to update project." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  try {
    await prisma.project.delete({
      where: { id },
    });

    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2025"
    ) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { error: "Failed to delete project." },
      { status: 500 },
    );
  }
}
