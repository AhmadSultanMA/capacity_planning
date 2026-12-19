import React from "react";
import {
  Document,
  type DocumentProps,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { roundToDecimals } from "@/lib/capacity/rounding";
import type {
  ProjectForecastResult,
  ServerForecastResult,
} from "@/lib/capacity/types";

export interface CapacityReportProjectMeta {
  id: string;
  name: string;
  ownerUnit: string;
  picAsp: string | null;
  picIog: string | null;
  picIdg: string | null;
  picUser: string | null;
  forecastYears: number;
  lookbackDays: number;
  peakMetricMode: "MAX" | "P95";
  dataSource: "DEMO" | "DYNATRACE";
  telemetryFetchedAt: Date | string | null;
  cpuTargetPct: number;
  ramTargetPct: number;
  storageTargetPct: number;
  notes: string | null;
}

export interface CapacityReportDocumentProps {
  project: CapacityReportProjectMeta;
  forecast: ProjectForecastResult;
  generatedAt?: Date;
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingBottom: 42,
    paddingLeft: 34,
    paddingRight: 34,
    fontFamily: "Helvetica",
    fontSize: 8.5,
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },
  topChrome: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    borderStyle: "solid",
    paddingBottom: 6,
    marginBottom: 12,
  },
  topChromeTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#0f766e",
    textTransform: "uppercase",
  },
  topChromeMeta: {
    fontSize: 7.5,
    color: "#64748b",
  },
  headerCard: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderStyle: "solid",
    borderRadius: 4,
    backgroundColor: "#f8fafc",
    padding: 12,
    marginBottom: 12,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  reportTitle: {
    fontSize: 15,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    marginBottom: 2,
  },
  reportSubtitle: {
    fontSize: 9.5,
    color: "#334155",
  },
  badgeLive: {
    backgroundColor: "#d1fae5",
    borderWidth: 1,
    borderColor: "#6ee7b7",
    borderStyle: "solid",
    borderRadius: 3,
    paddingTop: 3,
    paddingBottom: 3,
    paddingLeft: 8,
    paddingRight: 8,
  },
  badgeLiveText: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#065f46",
  },
  badgeDemo: {
    backgroundColor: "#fef3c7",
    borderWidth: 1,
    borderColor: "#fcd34d",
    borderStyle: "solid",
    borderRadius: 3,
    paddingTop: 3,
    paddingBottom: 3,
    paddingLeft: 8,
    paddingRight: 8,
  },
  badgeDemoText: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#92400e",
  },
  metaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    borderStyle: "solid",
    paddingTop: 8,
  },
  metaCell: {
    width: "25%",
    marginBottom: 4,
    paddingRight: 8,
  },
  metaLabel: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 1,
  },
  metaValue: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  notesBox: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    borderStyle: "solid",
    fontSize: 8,
    color: "#334155",
  },
  section: {
    marginBottom: 14,
  },
  sectionHeader: {
    backgroundColor: "#0f766e",
    paddingTop: 5,
    paddingBottom: 5,
    paddingLeft: 8,
    paddingRight: 8,
    borderRadius: 3,
    marginBottom: 6,
  },
  sectionHeaderText: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#ffffff",
  },
  policyStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderStyle: "solid",
    borderRadius: 3,
    backgroundColor: "#f1f5f9",
    padding: 8,
    marginBottom: 12,
  },
  policyItem: {
    width: "24%",
  },
  table: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderStyle: "solid",
    borderRadius: 3,
  },
  tableHeaderRow: {
    flexDirection: "row",
    backgroundColor: "#e2e8f0",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    borderStyle: "solid",
    paddingTop: 5,
    paddingBottom: 5,
    paddingLeft: 4,
    paddingRight: 4,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    borderStyle: "solid",
    paddingTop: 4,
    paddingBottom: 4,
    paddingLeft: 4,
    paddingRight: 4,
  },
  tableFooterRow: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    paddingTop: 5,
    paddingBottom: 5,
    paddingLeft: 4,
    paddingRight: 4,
  },
  thText: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: "#334155",
    textTransform: "uppercase",
  },
  tdText: {
    fontSize: 7.8,
    color: "#0f172a",
  },
  tdBold: {
    fontSize: 7.8,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  tdSub: {
    fontSize: 6.8,
    color: "#64748b",
    marginTop: 1,
  },
  statusOk: {
    fontSize: 7.2,
    fontFamily: "Helvetica-Bold",
    color: "#065f46",
  },
  statusWarn: {
    fontSize: 7.2,
    fontFamily: "Helvetica-Bold",
    color: "#b45309",
  },
  statusCrit: {
    fontSize: 7.2,
    fontFamily: "Helvetica-Bold",
    color: "#be123c",
  },
  serverBlock: {
    marginBottom: 12,
  },
  serverBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderBottomWidth: 0,
    borderStyle: "solid",
    paddingTop: 5,
    paddingBottom: 5,
    paddingLeft: 8,
    paddingRight: 8,
  },
  serverBannerTitle: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  serverBannerMeta: {
    fontSize: 7.5,
    color: "#334155",
  },
  formulaBox: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderStyle: "solid",
    borderRadius: 3,
    backgroundColor: "#f8fafc",
    padding: 9,
    marginBottom: 12,
  },
  codeLine: {
    fontFamily: "Courier",
    fontSize: 7.5,
    color: "#0f172a",
    marginBottom: 2,
  },
  signOffGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  signOffBox: {
    width: "23.5%",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderStyle: "solid",
    borderRadius: 3,
    padding: 8,
  },
  signOffRole: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f766e",
    textTransform: "uppercase",
    marginBottom: 28,
  },
  signOffLine: {
    borderTopWidth: 1,
    borderTopColor: "#94a3b8",
    borderStyle: "solid",
    paddingTop: 4,
  },
  signOffName: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  signOffDate: {
    fontSize: 7,
    color: "#64748b",
    marginTop: 2,
  },
  footerChrome: {
    position: "absolute",
    bottom: 18,
    left: 34,
    right: 34,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    borderStyle: "solid",
    paddingTop: 5,
  },
  footerText: {
    fontSize: 7,
    color: "#64748b",
  },
});

function formatIsoDate(value: Date | string | null | undefined): string {
  if (!value) return "N/A";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

function formatSchedulerNote(server: ServerForecastResult): string {
  if (!server.hasScheduler || server.schedulerMode === "NONE") {
    return "No Scheduler";
  }
  const jobLabel = server.schedulerName ? `${server.schedulerName}` : "Batch";
  if (server.schedulerMode === "INCLUDED_IN_PEAK") {
    return `${jobLabel}: Included in Dynatrace Peak (0 Additive)`;
  }
  return `${jobLabel}: +${server.schedulerCpuCores}C / +${server.schedulerRamGb}GB Added`;
}

function formatServerStatusText(server: ServerForecastResult): string {
  if (!server.needsAnyAction) return "Keep Current Spec (OK)";
  if (server.needsComputeUpgrade && server.needsStorageExpansion) {
    return "Upgrade & Expand";
  }
  if (server.needsComputeUpgrade) return "Upgrade Required";
  return "Expand Storage";
}

export function buildCapacityReportDocument({
  project,
  forecast,
  generatedAt = new Date(),
}: CapacityReportDocumentProps): React.ReactElement<DocumentProps> {
  const isLive = project.dataSource === "DYNATRACE";
  const reportDateStr = generatedAt.toISOString().slice(0, 10);
  const years = Array.from(
    { length: project.forecastYears },
    (_, idx) => idx + 1,
  );

  // Dynamic column widths for Section 4 Per-Server Forecast Table (sums to 100%)
  // Fixed columns: Resource (20%), Installed (7%), Current (11%), Req (8%), Gap (8%), Rec (9%), Status (9%) = 72%
  // Remaining 28% split evenly across Year 1..N columns
  const yearColWidthPct: `${number}%` = `${roundToDecimals(28 / Math.max(1, years.length), 2)}%`;

  return (
    <Document
      title={`Capacity Planning Report - ${project.name}`}
      subject={`Post-Release ${project.forecastYears}-Year Infrastructure Capacity Forecast`}
      creator="Application Capacity Planning Platform"
    >
      <Page size="A4" orientation="landscape" style={styles.page} wrap>
        {/* Repeating Page Header */}
        <View style={styles.topChrome} fixed>
          <Text style={styles.topChromeTitle}>
            Executive Capacity Planning Report · {project.name}
          </Text>
          <Text style={styles.topChromeMeta}>
            {isLive ? "LIVE DYNATRACE TELEMETRY" : "DEMO / SIMULATED DATA"} ·
            Generated {reportDateStr}
          </Text>
        </View>

        {/* 1. Report Header & Metadata */}
        <View style={styles.headerCard} wrap={false}>
          <View style={styles.headerTopRow}>
            <View>
              <Text style={styles.reportTitle}>{project.name}</Text>
              <Text style={styles.reportSubtitle}>
                Owner Unit / Division: {project.ownerUnit}
              </Text>
            </View>
            <View style={isLive ? styles.badgeLive : styles.badgeDemo}>
              <Text
                style={isLive ? styles.badgeLiveText : styles.badgeDemoText}
              >
                {isLive
                  ? "DATA SOURCE: LIVE DYNATRACE API v2"
                  : "DATA SOURCE: DEMO / SIMULATED DATA"}
              </Text>
            </View>
          </View>

          <View style={styles.metaGrid}>
            <View style={styles.metaCell}>
              <Text style={styles.metaLabel}>Report Date</Text>
              <Text style={styles.metaValue}>{reportDateStr}</Text>
            </View>
            <View style={styles.metaCell}>
              <Text style={styles.metaLabel}>Forecast Horizon</Text>
              <Text style={styles.metaValue}>
                {project.forecastYears}{" "}
                {project.forecastYears === 1 ? "Year" : "Years"}
              </Text>
            </View>
            <View style={styles.metaCell}>
              <Text style={styles.metaLabel}>Lookback &amp; Peak Mode</Text>
              <Text style={styles.metaValue}>
                {project.lookbackDays} Days · {project.peakMetricMode}
              </Text>
            </View>
            <View style={styles.metaCell}>
              <Text style={styles.metaLabel}>Telemetry Snapshot Timestamp</Text>
              <Text style={styles.metaValue}>
                {formatIsoDate(project.telemetryFetchedAt)}
              </Text>
            </View>
          </View>

          {project.notes ? (
            <View style={styles.notesBox}>
              <Text>Notes &amp; Assumptions: {project.notes}</Text>
            </View>
          ) : null}
        </View>

        {/* 2. Executive Server Specification Summary (Procurement Table) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>
              1. Executive Server Specification Summary (Year{" "}
              {project.forecastYears} Target Procurement Specs)
            </Text>
          </View>

          <View style={styles.table}>
            <View style={styles.tableHeaderRow} wrap={false}>
              <View style={{ width: "20%" }}>
                <Text style={styles.thText}>Hostname &amp; Tier</Text>
              </View>
              <View style={{ width: "18%" }}>
                <Text style={styles.thText}>
                  CPU Cores (Inst -&gt; Req -&gt; Rec)
                </Text>
              </View>
              <View style={{ width: "18%" }}>
                <Text style={styles.thText}>
                  RAM GB (Inst -&gt; Req -&gt; Rec)
                </Text>
              </View>
              <View style={{ width: "19%" }}>
                <Text style={styles.thText}>
                  Storage GB (Inst -&gt; Req -&gt; Rec)
                </Text>
              </View>
              <View style={{ width: "14%" }}>
                <Text style={styles.thText}>Scheduler Impact</Text>
              </View>
              <View style={{ width: "11%" }}>
                <Text style={styles.thText}>Action Status</Text>
              </View>
            </View>

            {forecast.servers.map((srv) => (
              <View
                key={srv.hostEntityId}
                style={styles.tableRow}
                wrap={false}
              >
                <View style={{ width: "20%", paddingRight: 4 }}>
                  <Text style={styles.tdBold}>{srv.hostname}</Text>
                  <Text style={styles.tdSub}>
                    {srv.tierRole}
                    {srv.customTierLabel ? ` (${srv.customTierLabel})` : ""} ·{" "}
                    {srv.osType ?? "UNKNOWN"}
                  </Text>
                </View>

                <View style={{ width: "18%", paddingRight: 4 }}>
                  <Text style={styles.tdBold}>
                    {srv.cpu.installed} -&gt;{" "}
                    {roundToDecimals(srv.cpu.required, 2)} -&gt;{" "}
                    {srv.cpu.recommendedSpec} C
                  </Text>
                  <Text style={styles.tdSub}>
                    Gap: +{roundToDecimals(srv.cpu.gap, 2)} Cores
                  </Text>
                </View>

                <View style={{ width: "18%", paddingRight: 4 }}>
                  <Text style={styles.tdBold}>
                    {srv.ram.installed} -&gt;{" "}
                    {roundToDecimals(srv.ram.required, 2)} -&gt;{" "}
                    {srv.ram.recommendedSpec} GB
                  </Text>
                  <Text style={styles.tdSub}>
                    Gap: +{roundToDecimals(srv.ram.gap, 2)} GB
                  </Text>
                </View>

                <View style={{ width: "19%", paddingRight: 4 }}>
                  <Text style={styles.tdBold}>
                    {srv.storageSummary.installedGb} -&gt;{" "}
                    {roundToDecimals(srv.storageSummary.requiredGb, 1)} -&gt;{" "}
                    {srv.storageSummary.recommendedSpecGb} GB
                  </Text>
                  <Text style={styles.tdSub}>
                    Gap: +{roundToDecimals(srv.storageSummary.gapGb, 1)} GB
                  </Text>
                </View>

                <View style={{ width: "14%", paddingRight: 4 }}>
                  <Text style={styles.tdText}>{formatSchedulerNote(srv)}</Text>
                </View>

                <View style={{ width: "11%" }}>
                  <Text
                    style={
                      srv.needsComputeUpgrade
                        ? styles.statusCrit
                        : srv.needsStorageExpansion
                          ? styles.statusWarn
                          : styles.statusOk
                    }
                  >
                    {formatServerStatusText(srv)}
                  </Text>
                </View>
              </View>
            ))}

            {/* Project Rollup Footer */}
            <View style={styles.tableFooterRow} wrap={false}>
              <View style={{ width: "20%" }}>
                <Text style={styles.tdBold}>
                  PROJECT TOTAL ({forecast.summary.serverCount} Servers)
                </Text>
              </View>
              <View style={{ width: "18%" }}>
                <Text style={styles.tdBold}>
                  {forecast.summary.totals.cpu.installed} -&gt;{" "}
                  {roundToDecimals(forecast.summary.totals.cpu.required, 2)}{" "}
                  -&gt; {forecast.summary.totals.cpu.recommendedSpec} C
                </Text>
              </View>
              <View style={{ width: "18%" }}>
                <Text style={styles.tdBold}>
                  {forecast.summary.totals.ram.installed} -&gt;{" "}
                  {roundToDecimals(forecast.summary.totals.ram.required, 2)}{" "}
                  -&gt; {forecast.summary.totals.ram.recommendedSpec} GB
                </Text>
              </View>
              <View style={{ width: "19%" }}>
                <Text style={styles.tdBold}>
                  {forecast.summary.totals.storage.installed} -&gt;{" "}
                  {roundToDecimals(
                    forecast.summary.totals.storage.required,
                    1,
                  )}{" "}
                  -&gt; {forecast.summary.totals.storage.recommendedSpec} GB
                </Text>
              </View>
              <View style={{ width: "14%" }}>
                <Text style={styles.tdText}>
                  {forecast.summary.serversNeedingActionCount} need action
                </Text>
              </View>
              <View style={{ width: "11%" }}>
                <Text
                  style={
                    forecast.summary.overallStatus === "ACTION_REQUIRED"
                      ? styles.statusCrit
                      : styles.statusOk
                  }
                >
                  {forecast.summary.overallStatus === "ACTION_REQUIRED"
                    ? "ACTION REQUIRED"
                    : "ALL OK"}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* 3. Shared Policy Thresholds & Assumptions */}
        <View style={styles.policyStrip} wrap={false}>
          <View style={styles.policyItem}>
            <Text style={styles.metaLabel}>CPU Target Utilization</Text>
            <Text style={styles.metaValue}>
              {project.cpuTargetPct}% Max Ceiling
            </Text>
          </View>
          <View style={styles.policyItem}>
            <Text style={styles.metaLabel}>RAM Target Utilization</Text>
            <Text style={styles.metaValue}>
              {project.ramTargetPct}% Max Ceiling
            </Text>
          </View>
          <View style={styles.policyItem}>
            <Text style={styles.metaLabel}>Storage Target Utilization</Text>
            <Text style={styles.metaValue}>
              {project.storageTargetPct}% Max Ceiling
            </Text>
          </View>
          <View style={styles.policyItem}>
            <Text style={styles.metaLabel}>Baseline Topology Rule</Text>
            <Text style={styles.metaValue}>
              1-Server Baseline (No Auto HA Multiplier)
            </Text>
          </View>
        </View>

        {/* 4. Per-Server Detailed Year-by-Year Forecast (Year 1 .. Year N) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>
              2. Per-Server Detailed Year-by-Year Capacity Forecast (Year 1 to
              Year {project.forecastYears})
            </Text>
          </View>

          {forecast.servers.map((srv) => (
            <View key={srv.hostEntityId} style={styles.serverBlock}>
              <View style={styles.serverBanner} wrap={false}>
                <Text style={styles.serverBannerTitle}>
                  {srv.hostname} ({srv.tierRole}
                  {srv.customTierLabel ? `: ${srv.customTierLabel}` : ""} ·{" "}
                  {srv.osType ?? "UNKNOWN"})
                </Text>
                <Text style={styles.serverBannerMeta}>
                  {formatSchedulerNote(srv)}
                  {srv.schedulerSchedule ? ` [${srv.schedulerSchedule}]` : ""} ·
                  Retention:{" "}
                  {srv.retentionYears ? `${srv.retentionYears} Years` : "N/A"}
                </Text>
              </View>

              <View style={styles.table}>
                <View style={styles.tableHeaderRow} wrap={false}>
                  <View style={{ width: "20%" }}>
                    <Text style={styles.thText}>Resource / Mount</Text>
                  </View>
                  <View style={{ width: "7%" }}>
                    <Text style={styles.thText}>Inst.</Text>
                  </View>
                  <View style={{ width: "11%" }}>
                    <Text style={styles.thText}>Curr Avg/Peak</Text>
                  </View>
                  {years.map((yr) => (
                    <View key={yr} style={{ width: yearColWidthPct }}>
                      <Text style={styles.thText}>Y{yr} Peak</Text>
                    </View>
                  ))}
                  <View style={{ width: "8%" }}>
                    <Text style={styles.thText}>Required</Text>
                  </View>
                  <View style={{ width: "8%" }}>
                    <Text style={styles.thText}>Gap</Text>
                  </View>
                  <View style={{ width: "9%" }}>
                    <Text style={styles.thText}>Rec. Spec</Text>
                  </View>
                  <View style={{ width: "9%" }}>
                    <Text style={styles.thText}>Status</Text>
                  </View>
                </View>

                {/* CPU Row */}
                <View style={styles.tableRow} wrap={false}>
                  <View style={{ width: "20%" }}>
                    <Text style={styles.tdBold}>CPU (Cores)</Text>
                    <Text style={styles.tdSub}>
                      +{srv.cpu.growthPct}%/yr · Target {srv.cpu.targetPct}%
                    </Text>
                  </View>
                  <View style={{ width: "7%" }}>
                    <Text style={styles.tdText}>{srv.cpu.installed} C</Text>
                  </View>
                  <View style={{ width: "11%" }}>
                    <Text style={styles.tdText}>
                      {roundToDecimals(srv.cpu.currentAvg, 2)} /{" "}
                      {roundToDecimals(srv.cpu.currentPeak, 2)}
                    </Text>
                    <Text style={styles.tdSub}>
                      ({srv.cpu.avgPct}% / {srv.cpu.peakPct}%)
                    </Text>
                  </View>
                  {srv.cpu.yearlyProjections.map((pt) => (
                    <View key={pt.year} style={{ width: yearColWidthPct }}>
                      <Text style={styles.tdText}>
                        {roundToDecimals(pt.peak, 2)}
                      </Text>
                    </View>
                  ))}
                  <View style={{ width: "8%" }}>
                    <Text style={styles.tdBold}>
                      {roundToDecimals(srv.cpu.required, 2)} C
                    </Text>
                  </View>
                  <View style={{ width: "8%" }}>
                    <Text style={styles.tdText}>
                      {srv.cpu.gap > 0
                        ? `+${roundToDecimals(srv.cpu.gap, 2)}`
                        : "0"}
                    </Text>
                  </View>
                  <View style={{ width: "9%" }}>
                    <Text style={styles.tdBold}>
                      {srv.cpu.recommendedSpec} Cores
                    </Text>
                  </View>
                  <View style={{ width: "9%" }}>
                    <Text
                      style={
                        srv.cpu.status === "OK"
                          ? styles.statusOk
                          : styles.statusCrit
                      }
                    >
                      {srv.cpu.status === "OK" ? "OK" : "UPGRADE"}
                    </Text>
                  </View>
                </View>

                {/* RAM Row */}
                <View style={styles.tableRow} wrap={false}>
                  <View style={{ width: "20%" }}>
                    <Text style={styles.tdBold}>RAM (GB)</Text>
                    <Text style={styles.tdSub}>
                      +{srv.ram.growthPct}%/yr · Target {srv.ram.targetPct}%
                    </Text>
                  </View>
                  <View style={{ width: "7%" }}>
                    <Text style={styles.tdText}>{srv.ram.installed} GB</Text>
                  </View>
                  <View style={{ width: "11%" }}>
                    <Text style={styles.tdText}>
                      {roundToDecimals(srv.ram.currentAvg, 2)} /{" "}
                      {roundToDecimals(srv.ram.currentPeak, 2)}
                    </Text>
                    <Text style={styles.tdSub}>
                      ({srv.ram.avgPct}% / {srv.ram.peakPct}%)
                    </Text>
                  </View>
                  {srv.ram.yearlyProjections.map((pt) => (
                    <View key={pt.year} style={{ width: yearColWidthPct }}>
                      <Text style={styles.tdText}>
                        {roundToDecimals(pt.peak, 2)}
                      </Text>
                    </View>
                  ))}
                  <View style={{ width: "8%" }}>
                    <Text style={styles.tdBold}>
                      {roundToDecimals(srv.ram.required, 2)} GB
                    </Text>
                  </View>
                  <View style={{ width: "8%" }}>
                    <Text style={styles.tdText}>
                      {srv.ram.gap > 0
                        ? `+${roundToDecimals(srv.ram.gap, 2)}`
                        : "0"}
                    </Text>
                  </View>
                  <View style={{ width: "9%" }}>
                    <Text style={styles.tdBold}>
                      {srv.ram.recommendedSpec} GB
                    </Text>
                  </View>
                  <View style={{ width: "9%" }}>
                    <Text
                      style={
                        srv.ram.status === "OK"
                          ? styles.statusOk
                          : styles.statusCrit
                      }
                    >
                      {srv.ram.status === "OK" ? "OK" : "UPGRADE"}
                    </Text>
                  </View>
                </View>

                {/* Storage Mounts & Logical Items */}
                {srv.storageItems.map((item, idx) => (
                  <View
                    key={item.id ?? `${item.label}-${idx}`}
                    style={styles.tableRow}
                    wrap={false}
                  >
                    <View style={{ width: "20%", paddingRight: 3 }}>
                      <Text style={styles.tdText}>{item.label}</Text>
                      <Text style={styles.tdSub}>
                        {item.category} · +{item.growthPct}%/yr
                        {item.retentionYears
                          ? ` · ${item.retentionYears}y ret.`
                          : ""}
                      </Text>
                    </View>
                    <View style={{ width: "7%" }}>
                      <Text style={styles.tdText}>{item.installedGb} GB</Text>
                    </View>
                    <View style={{ width: "11%" }}>
                      <Text style={styles.tdText}>
                        {roundToDecimals(item.currentAvgGb, 1)} /{" "}
                        {roundToDecimals(item.currentPeakGb, 1)}
                      </Text>
                      <Text style={styles.tdSub}>
                        ({item.usedAvgPct}% / {item.usedPeakPct}%)
                      </Text>
                    </View>
                    {item.yearlyProjections.map((pt) => (
                      <View key={pt.year} style={{ width: yearColWidthPct }}>
                        <Text style={styles.tdText}>
                          {roundToDecimals(pt.peak, 1)}
                        </Text>
                      </View>
                    ))}
                    <View style={{ width: "8%" }}>
                      <Text style={styles.tdBold}>
                        {roundToDecimals(item.requiredGb, 1)} GB
                      </Text>
                    </View>
                    <View style={{ width: "8%" }}>
                      <Text style={styles.tdText}>
                        {item.gapGb > 0
                          ? `+${roundToDecimals(item.gapGb, 1)}`
                          : "0"}
                      </Text>
                    </View>
                    <View style={{ width: "9%" }}>
                      <Text style={styles.tdBold}>
                        {item.recommendedSpecGb} GB
                      </Text>
                    </View>
                    <View style={{ width: "9%" }}>
                      <Text
                        style={
                          item.status === "OK"
                            ? styles.statusOk
                            : styles.statusWarn
                        }
                      >
                        {item.status === "OK" ? "OK" : "EXPAND"}
                      </Text>
                    </View>
                  </View>
                ))}

                {/* Server Total Storage Row */}
                {srv.storageItems.length > 0 ? (
                  <View style={styles.tableFooterRow} wrap={false}>
                    <View style={{ width: "20%" }}>
                      <Text style={styles.tdBold}>
                        Total Storage ({srv.storageSummary.itemCount} items)
                      </Text>
                    </View>
                    <View style={{ width: "7%" }}>
                      <Text style={styles.tdBold}>
                        {srv.storageSummary.installedGb} GB
                      </Text>
                    </View>
                    <View style={{ width: "11%" }}>
                      <Text style={styles.tdBold}>
                        {roundToDecimals(srv.storageSummary.currentAvgGb, 1)} /{" "}
                        {roundToDecimals(srv.storageSummary.currentPeakGb, 1)}
                      </Text>
                    </View>
                    {srv.storageSummary.yearlyProjections.map((pt) => (
                      <View key={pt.year} style={{ width: yearColWidthPct }}>
                        <Text style={styles.tdBold}>
                          {roundToDecimals(pt.peak, 1)}
                        </Text>
                      </View>
                    ))}
                    <View style={{ width: "8%" }}>
                      <Text style={styles.tdBold}>
                        {roundToDecimals(srv.storageSummary.requiredGb, 1)} GB
                      </Text>
                    </View>
                    <View style={{ width: "8%" }}>
                      <Text style={styles.tdBold}>
                        {srv.storageSummary.gapGb > 0
                          ? `+${roundToDecimals(srv.storageSummary.gapGb, 1)}`
                          : "0"}
                      </Text>
                    </View>
                    <View style={{ width: "9%" }}>
                      <Text style={styles.tdBold}>
                        {srv.storageSummary.recommendedSpecGb} GB
                      </Text>
                    </View>
                    <View style={{ width: "9%" }}>
                      <Text
                        style={
                          srv.storageSummary.status === "OK"
                            ? styles.statusOk
                            : styles.statusWarn
                        }
                      >
                        {srv.storageSummary.status === "OK" ? "OK" : "EXPAND"}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>
          ))}
        </View>

        {/* 5. Formula Methodology Reference & PIC Sign-Off Block */}
        <View wrap={false}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>
              3. Formula Methodology Reference &amp; Stakeholder Sign-Off
            </Text>
          </View>

          <View style={styles.formulaBox}>
            <Text style={styles.codeLine}>
              Current_Avg = Installed * (Avg% / 100) | Current_Peak = Installed
              * (Peak% / 100)
            </Text>
            <Text style={styles.codeLine}>
              Year_y_Peak = Current_Peak * (1 + Growth% / 100)^y [y = 1 ..{" "}
              {project.forecastYears}]
            </Text>
            <Text style={styles.codeLine}>
              Unobserved_Batch = (hasScheduler &amp;&amp; !alreadyInPeak) ?
              Scheduler_Load : 0 [Double-count guard]
            </Text>
            <Text style={styles.codeLine}>
              Required_Compute = (Year_{project.forecastYears}_Peak +
              Unobserved_Batch) / (Target% / 100) | Required_Storage = Year_
              {project.forecastYears}_Peak / ({project.storageTargetPct}% / 100)
            </Text>
            <Text style={styles.codeLine}>
              Capacity_Gap = MAX(0, Required - Installed) | Rounding: CPU even
              cores (min 2); RAM 4GB (&lt;=32) / 8GB (&gt;32); Disk 10GB
              (&lt;100) / 50GB (&gt;=100)
            </Text>
          </View>

          <View style={styles.signOffGrid}>
            <View style={styles.signOffBox}>
              <Text style={styles.signOffRole}>Prepared / Reviewed - ASP</Text>
              <View style={styles.signOffLine}>
                <Text style={styles.signOffName}>
                  {project.picAsp || "______________________"}
                </Text>
                <Text style={styles.signOffDate}>PIC ASP · Date: ________</Text>
              </View>
            </View>

            <View style={styles.signOffBox}>
              <Text style={styles.signOffRole}>Reviewed - IOG</Text>
              <View style={styles.signOffLine}>
                <Text style={styles.signOffName}>
                  {project.picIog || "______________________"}
                </Text>
                <Text style={styles.signOffDate}>PIC IOG · Date: ________</Text>
              </View>
            </View>

            <View style={styles.signOffBox}>
              <Text style={styles.signOffRole}>Reviewed - IDG</Text>
              <View style={styles.signOffLine}>
                <Text style={styles.signOffName}>
                  {project.picIdg || "______________________"}
                </Text>
                <Text style={styles.signOffDate}>PIC IDG · Date: ________</Text>
              </View>
            </View>

            <View style={styles.signOffBox}>
              <Text style={styles.signOffRole}>Approved - User / Business</Text>
              <View style={styles.signOffLine}>
                <Text style={styles.signOffName}>
                  {project.picUser || "______________________"}
                </Text>
                <Text style={styles.signOffDate}>
                  PIC User · Date: ________
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Repeating Page Footer */}
        <View style={styles.footerChrome} fixed>
          <Text style={styles.footerText}>
            Application Capacity Planning Platform · 1-Server Baseline
            Post-Release Methodology
          </Text>
          <Text
            style={styles.footerText}
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}

export function CapacityReportDocument(
  props: CapacityReportDocumentProps,
): React.ReactElement<DocumentProps> {
  return buildCapacityReportDocument(props);
}
