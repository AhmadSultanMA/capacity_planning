import { NextResponse } from "next/server";
import {
  CapacityValidationError,
  calculateProjectForecast,
} from "@/lib/capacity/engine";
import { prisma } from "@/lib/db";
import {
  buildCapacityReportFilename,
  generateCapacityReportPdf,
} from "@/lib/pdf/generate-report";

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

    if (project.servers.length === 0) {
      return NextResponse.json(
        { error: "Project has no servers to export." },
        { status: 400 },
      );
    }

    const generatedAt = new Date();
    const forecast = calculateProjectForecast(project);
    const pdfBuffer = await generateCapacityReportPdf({
      project,
      forecast,
      generatedAt,
    });

    const filename = buildCapacityReportFilename(project.name, generatedAt);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(pdfBuffer.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof CapacityValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Failed to generate PDF capacity report." },
      { status: 500 },
    );
  }
}
