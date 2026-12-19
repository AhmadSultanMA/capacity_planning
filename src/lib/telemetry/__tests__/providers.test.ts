import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { calculateServerForecast } from "@/lib/capacity/engine";
import { encryptToken } from "@/lib/crypto";
import { DemoProvider } from "@/lib/telemetry/demo-provider";
import { DynatraceProvider } from "@/lib/telemetry/dynatrace-provider";
import {
  getTelemetrySnapshots,
  listTelemetryHosts,
  resolveTelemetryProvider,
} from "@/lib/telemetry/provider-factory";
import type { TelemetryFetchFn } from "@/lib/telemetry/types";

const TEST_HEX_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const SECRET_DT_TOKEN = "dt0c01.TESTPUBLICID12345678.SUPERSECRETVALUE9876ZYXW";

const hostSummaryDtoSchema = z.object({
  hostEntityId: z.string().min(1),
  hostname: z.string().min(1),
  displayName: z.string().min(1),
  osType: z.string().nullable(),
  installedCpuCores: z.number().gt(0).nullable(),
  installedRamGb: z.number().gt(0).nullable(),
  tags: z.array(z.string()),
  managementZones: z.array(z.string()),
  suggestedTierRole: z.enum(["APP", "BACKEND", "DATABASE", "CUSTOM"]),
});

const hostSnapshotDtoSchema = z.object({
  hostEntityId: z.string().min(1),
  hostname: z.string().min(1),
  osType: z.string().nullable(),
  suggestedTierRole: z.enum(["APP", "BACKEND", "DATABASE", "CUSTOM"]),
  installedCpuCores: z.number().gt(0),
  installedRamGb: z.number().gt(0),
  cpuAvgPct: z.number().min(0).max(100),
  cpuPeakPct: z.number().min(0).max(100),
  ramAvgPct: z.number().min(0).max(100),
  ramPeakPct: z.number().min(0).max(100),
  disks: z.array(
    z.object({
      mountLabel: z.string().min(1),
      source: z.enum(["DYNATRACE_DISK", "DEMO_DISK"]),
      suggestedCategory: z.enum([
        "OS_MOUNT",
        "DB_DATA",
        "DOCUMENT",
        "AUDIT",
        "LOG",
        "BACKUP",
        "OTHER",
      ]),
      installedGb: z.number().gt(0),
      usedAvgPct: z.number().min(0).max(100),
      usedPeakPct: z.number().min(0).max(100),
    }),
  ),
});

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Telemetry Providers & Fallback Factory (Batch 2.1)", () => {
  describe("DemoProvider catalog & deterministic parameter scaling", () => {
    it("provides at least 9 realistic hosts across Linux/Windows and App/Backend/Database tiers", async () => {
      const demo = new DemoProvider();
      const hosts = await demo.listHosts();

      expect(hosts.length).toBeGreaterThanOrEqual(9);
      expect(z.array(hostSummaryDtoSchema).parse(hosts)).toHaveLength(
        hosts.length,
      );

      const osSet = new Set(hosts.map((h) => h.osType));
      const tierSet = new Set(hosts.map((h) => h.suggestedTierRole));
      expect(osSet.has("LINUX")).toBe(true);
      expect(osSet.has("WINDOWS")).toBe(true);
      expect(tierSet.has("APP")).toBe(true);
      expect(tierSet.has("BACKEND")).toBe(true);
      expect(tierSet.has("DATABASE")).toBe(true);

      // Search & tier filtering
      const dbOnly = await demo.listHosts({ tier: "DATABASE" });
      expect(dbOnly.length).toBeGreaterThanOrEqual(3);
      expect(dbOnly.every((h) => h.suggestedTierRole === "DATABASE")).toBe(
        true,
      );

      const oracleSearch = await demo.listHosts({ query: "oracle" });
      expect(oracleSearch).toHaveLength(1);
      expect(oracleSearch[0].hostname).toContain("oradb");
    });

    it("varies deterministically across lookbackDays (7, 30, 90) and peakMetricMode (MAX vs P95) while preserving peak >= avg", async () => {
      const demo = new DemoProvider();
      const hostIds = ["HOST-DEMO-APP-01", "HOST-DEMO-DB-02"];

      const [snap7Max, snap30Max, snap90Max, snap30P95] = await Promise.all([
        demo.getHostSnapshots({
          hostEntityIds: hostIds,
          lookbackDays: 7,
          peakMetricMode: "MAX",
        }),
        demo.getHostSnapshots({
          hostEntityIds: hostIds,
          lookbackDays: 30,
          peakMetricMode: "MAX",
        }),
        demo.getHostSnapshots({
          hostEntityIds: hostIds,
          lookbackDays: 90,
          peakMetricMode: "MAX",
        }),
        demo.getHostSnapshots({
          hostEntityIds: hostIds,
          lookbackDays: 30,
          peakMetricMode: "P95",
        }),
      ]);

      expect(snap90Max[0].cpuPeakPct).toBeGreaterThan(snap30Max[0].cpuPeakPct);
      expect(snap30Max[0].cpuPeakPct).toBeGreaterThan(snap7Max[0].cpuPeakPct);
      expect(snap30P95[0].cpuPeakPct).toBeLessThan(snap30Max[0].cpuPeakPct);
      expect(snap30P95[0].cpuPeakPct).toBeGreaterThanOrEqual(
        snap30P95[0].cpuAvgPct,
      );

      // Verify baseline 30d/MAX matches Worked Case A on HOST-DEMO-APP-01 (50% avg, 65% peak)
      expect(snap30Max[0].cpuAvgPct).toBe(50);
      expect(snap30Max[0].cpuPeakPct).toBe(65);
    });
  });

  describe("DynatraceProvider Environment API v2 parsing, error handling & DTO parity", () => {
    it("queries /api/v2/entities and /api/v2/metrics/query, converts bytes to GB, pairs disk mounts, normalizes peak >= avg, and matches DemoProvider DTO contract", async () => {
      const GiB = 1024 ** 3;
      const mockFetch: TelemetryFetchFn = vi.fn(async (input, init) => {
        const url = String(input);
        const authHeader = new Headers(init?.headers).get("Authorization");
        expect(authHeader).toBe(`Api-Token ${SECRET_DT_TOKEN}`);

        if (url.includes("/api/v2/entities")) {
          return jsonResponse({
            totalCount: 1,
            entities: [
              {
                entityId: "HOST-LIVE-9901",
                displayName: "prod-live-pgdb-01.corp",
                properties: {
                  cpuCores: 8,
                  logicalCpuCores: 16,
                  osType: "LINUX",
                },
                tags: [
                  {
                    key: "tier",
                    value: "database",
                    stringRepresentation: "tier:database",
                  },
                ],
                managementZones: [{ id: "mz-1", name: "Prod - Core" }],
              },
            ],
          });
        }

        if (url.includes("/api/v2/metrics/query")) {
          expect(url).toContain("from=now-90d");
          expect(url).toContain("resolution=Inf");
          expect(url).toContain(encodeURIComponent("percentile(95)"));

          return jsonResponse({
            result: [
              {
                metricId: "builtin:host.cpu.usage:avg",
                data: [
                  {
                    dimensionMap: { "dt.entity.host": "HOST-LIVE-9901" },
                    values: [48.5],
                  },
                ],
              },
              {
                // Intentionally return P95 slightly lower than skewed Avg (46 < 48.5)
                // to verify `peakPct >= avgPct` normalization guard!
                metricId: "builtin:host.cpu.usage:percentile(95)",
                data: [
                  {
                    dimensionMap: { "dt.entity.host": "HOST-LIVE-9901" },
                    values: [46.0],
                  },
                ],
              },
              {
                metricId: "builtin:host.mem.total:avg",
                data: [
                  {
                    dimensionMap: { "dt.entity.host": "HOST-LIVE-9901" },
                    values: [64 * GiB],
                  },
                ],
              },
              {
                metricId: "builtin:host.mem.usage:avg",
                data: [
                  {
                    dimensionMap: { "dt.entity.host": "HOST-LIVE-9901" },
                    values: [61.2],
                  },
                ],
              },
              {
                metricId: "builtin:host.mem.usage:percentile(95)",
                data: [
                  {
                    dimensionMap: { "dt.entity.host": "HOST-LIVE-9901" },
                    values: [77.8],
                  },
                ],
              },
              {
                metricId: "builtin:host.disk.used:avg",
                data: [
                  {
                    dimensionMap: {
                      "dt.entity.host": "HOST-LIVE-9901",
                      "dt.entity.disk": "DISK-01",
                      "dt.entity.disk.name": "/var/lib/postgresql/data",
                    },
                    values: [600 * GiB],
                  },
                ],
              },
              {
                metricId: "builtin:host.disk.avail:avg",
                data: [
                  {
                    dimensionMap: {
                      "dt.entity.host": "HOST-LIVE-9901",
                      "dt.entity.disk": "DISK-01",
                      "dt.entity.disk.name": "/var/lib/postgresql/data",
                    },
                    values: [400 * GiB],
                  },
                ],
              },
              {
                metricId: "builtin:host.disk.usedPct:avg",
                data: [
                  {
                    dimensionMap: {
                      "dt.entity.host": "HOST-LIVE-9901",
                      "dt.entity.disk": "DISK-01",
                    },
                    values: [60],
                  },
                ],
              },
              {
                metricId: "builtin:host.disk.usedPct:percentile(95)",
                data: [
                  {
                    dimensionMap: {
                      "dt.entity.host": "HOST-LIVE-9901",
                      "dt.entity.disk": "DISK-01",
                    },
                    values: [72.5],
                  },
                ],
              },
            ],
          });
        }

        return jsonResponse({ error: "Not found" }, 404);
      });

      const dt = new DynatraceProvider({
        baseUrl: "https://env123.live.dynatrace.com/",
        apiToken: SECRET_DT_TOKEN,
        fetchFn: mockFetch,
      });

      const dtHosts = await dt.listHosts();
      const dtSnapshots = await dt.getHostSnapshots({
        hostEntityIds: ["HOST-LIVE-9901"],
        lookbackDays: 90,
        peakMetricMode: "P95",
      });

      const demo = new DemoProvider();
      const demoSnapshots = await demo.getHostSnapshots({
        hostEntityIds: ["HOST-DEMO-DB-01"],
        lookbackDays: 90,
        peakMetricMode: "P95",
      });

      // Strict DTO contract parity check across DynatraceProvider and DemoProvider
      expect(z.array(hostSummaryDtoSchema).parse(dtHosts)).toHaveLength(1);
      expect(z.array(hostSnapshotDtoSchema).parse(dtSnapshots)).toHaveLength(1);
      expect(z.array(hostSnapshotDtoSchema).parse(demoSnapshots)).toHaveLength(
        1,
      );

      const snap = dtSnapshots[0];
      expect(snap.installedCpuCores).toBe(16);
      expect(snap.installedRamGb).toBe(64);
      expect(snap.cpuAvgPct).toBe(48.5);
      expect(snap.cpuPeakPct).toBe(48.5); // Normalized peak >= avg!
      expect(snap.ramAvgPct).toBe(61.2);
      expect(snap.ramPeakPct).toBe(77.8);
      expect(snap.disks).toHaveLength(1);
      expect(snap.disks[0]).toEqual({
        mountLabel: "/var/lib/postgresql/data",
        source: "DYNATRACE_DISK",
        suggestedCategory: "DB_DATA",
        installedGb: 1000,
        usedAvgPct: 60,
        usedPeakPct: 72.5,
      });

      // Verify direct compatibility with Phase 1 pure Capacity Engine
      const forecast = calculateServerForecast(
        {
          hostEntityId: snap.hostEntityId,
          hostname: snap.hostname,
          osType: snap.osType,
          tierRole: snap.suggestedTierRole,
          installedCpuCores: snap.installedCpuCores,
          installedRamGb: snap.installedRamGb,
          cpuAvgPct: snap.cpuAvgPct,
          cpuPeakPct: snap.cpuPeakPct,
          ramAvgPct: snap.ramAvgPct,
          ramPeakPct: snap.ramPeakPct,
          computeGrowthPct: 20,
          storageGrowthPct: 25,
          hasScheduler: false,
          storageItems: snap.disks.map((d) => ({
            source: d.source,
            category: d.suggestedCategory,
            label: d.mountLabel,
            installedGb: d.installedGb,
            usedAvgPct: d.usedAvgPct,
            usedPeakPct: d.usedPeakPct,
            growthPct: 25,
          })),
        },
        {
          forecastYears: 3,
          cpuTargetPct: 80,
          ramTargetPct: 80,
          storageTargetPct: 70,
        },
      );

      expect(forecast.storageSummary.status).toBe("EXPAND_STORAGE");
    });

    it("validates both entities.read and metrics.read scopes in testConnection() and classifies 401/403/timeout without leaking token", async () => {
      // 1. Missing metrics.read scope (entities 200, metrics 403)
      const missingMetricsScopeFetch: TelemetryFetchFn = vi.fn(async (input) => {
        const url = String(input);
        if (url.includes("/api/v2/entities")) {
          return jsonResponse({ totalCount: 12, entities: [] }, 200);
        }
        return jsonResponse({ error: { message: "Missing metrics.read" } }, 403);
      });

      const dtForbidden = new DynatraceProvider({
        baseUrl: "https://env123.live.dynatrace.com",
        apiToken: SECRET_DT_TOKEN,
        fetchFn: missingMetricsScopeFetch,
      });

      const res403 = await dtForbidden.testConnection();
      expect(res403.ok).toBe(false);
      expect(res403.errorCode).toBe("FORBIDDEN_MISSING_SCOPE");
      expect(res403.httpStatus).toBe(403);
      expect(res403.scopeHint).toContain("metrics.read");
      expect(JSON.stringify(res403)).not.toContain(SECRET_DT_TOKEN);

      // 2. Timeout handling (AbortSignal.timeout -> TimeoutError)
      const timeoutFetch: TelemetryFetchFn = vi.fn(async () => {
        const timeoutErr = new Error(
          `Request timed out with header ${SECRET_DT_TOKEN}`,
        );
        timeoutErr.name = "TimeoutError";
        throw timeoutErr;
      });

      const dtTimeout = new DynatraceProvider({
        baseUrl: "https://env123.live.dynatrace.com",
        apiToken: SECRET_DT_TOKEN,
        timeoutMs: 15_000,
        fetchFn: timeoutFetch,
      });

      const resTimeout = await dtTimeout.testConnection();
      expect(resTimeout.ok).toBe(false);
      expect(resTimeout.errorCode).toBe("TIMEOUT");
      expect(JSON.stringify(resTimeout)).not.toContain(SECRET_DT_TOKEN);
      expect(JSON.stringify(dtTimeout)).not.toContain(SECRET_DT_TOKEN);
      expect(Object.keys(dtTimeout)).not.toContain("apiToken");
    });
  });

  describe("provider-factory transparent fallback to DemoProvider", () => {
    it("falls back to DemoProvider when unconfigured or when Live Dynatrace fails at runtime", async () => {
      // Unconfigured setting row -> DemoProvider without error
      const unconfigured = await resolveTelemetryProvider({
        loadSetting: async () => null,
      });
      expect(unconfigured.dataSource).toBe("DEMO");
      expect(unconfigured.fallbackReason).toBeUndefined();

      // DYNATRACE selected, encrypted token valid, but Dynatrace returns 503 -> transparent fallback to DEMO
      const encrypted = encryptToken(SECRET_DT_TOKEN, TEST_HEX_KEY);
      const failingFetch: TelemetryFetchFn = vi.fn(async () =>
        jsonResponse({ error: "Service unavailable" }, 503),
      );

      const hostsEnvelope = await listTelemetryHosts(
        { tier: "APP" },
        {
          loadSetting: async () => ({
            providerMode: "DYNATRACE",
            dynatraceBaseUrl: "https://env123.live.dynatrace.com",
            encryptedApiToken: encrypted,
          }),
          encryptionKeyOverride: TEST_HEX_KEY,
          fetchFn: failingFetch,
        },
      );

      expect(hostsEnvelope.dataSource).toBe("DEMO");
      expect(hostsEnvelope.fallbackReason).toContain("HTTP 503");
      expect(hostsEnvelope.fallbackReason).not.toContain(SECRET_DT_TOKEN);
      expect(hostsEnvelope.hosts.length).toBeGreaterThan(0);

      const snapshotsEnvelope = await getTelemetrySnapshots(
        {
          hostEntityIds: ["HOST-DEMO-APP-01"],
          lookbackDays: 30,
          peakMetricMode: "MAX",
        },
        {
          loadSetting: async () => ({
            providerMode: "DYNATRACE",
            dynatraceBaseUrl: "https://env123.live.dynatrace.com",
            encryptedApiToken: encrypted,
          }),
          encryptionKeyOverride: TEST_HEX_KEY,
          fetchFn: failingFetch,
        },
      );

      expect(snapshotsEnvelope.dataSource).toBe("DEMO");
      expect(snapshotsEnvelope.fallbackReason).toContain("Falling back to Demo Mode");
      expect(snapshotsEnvelope.snapshots).toHaveLength(1);
    });
  });
});
