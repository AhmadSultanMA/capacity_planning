import { renderToBuffer } from "@react-pdf/renderer";
import {
  buildCapacityReportDocument,
  type CapacityReportDocumentProps,
} from "./CapacityReportDocument";

/**
 * Sanitizes a project name into a filesystem- and HTTP-header-safe slug
 * and returns `Capacity_Plan_<slug>_<YYYY-MM-DD>.pdf`.
 */
export function buildCapacityReportFilename(
  projectName: string,
  date: Date = new Date(),
): string {
  const slug =
    projectName
      .trim()
      .replace(/[^A-Za-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 60) || "Project";

  const yyyyMmDd = date.toISOString().slice(0, 10);
  return `Capacity_Plan_${slug}_${yyyyMmDd}.pdf`;
}

/**
 * Server-side renders the Executive Capacity Planning PDF report to a Node Buffer
 * using `@react-pdf/renderer` (no headless Chromium required).
 */
export async function generateCapacityReportPdf(
  props: CapacityReportDocumentProps,
): Promise<Buffer> {
  const documentElement = buildCapacityReportDocument(props);
  return renderToBuffer(documentElement);
}
