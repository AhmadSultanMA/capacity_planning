"use client";

import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  PlugZap,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { DataSourceBadge } from "@/components/layout/DataSourceBadge";

interface SettingsPayload {
  providerMode: "DEMO" | "DYNATRACE";
  effectiveDataSource: "DEMO" | "DYNATRACE";
  fallbackReason: string | null;
  dynatraceBaseUrl: string | null;
  hasApiToken: boolean;
  tokenHint: string | null;
  lastTestedAt: string | null;
  lastTestStatus: "UNCONFIGURED" | "CONNECTED" | "FAILED";
  lastTestMessage: string | null;
  defaultCpuTargetPct: number;
  defaultRamTargetPct: number;
  defaultStorageTargetPct: number;
}

interface TestConnectionResponse {
  ok: boolean;
  status: "CONNECTED" | "FAILED";
  errorCode: string;
  httpStatus: number | null;
  message: string;
  scopeHint: string | null;
  detectedHostCount: number | null;
  testedAt: string;
}

export function DynatraceConfigForm() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const [providerMode, setProviderMode] = useState<"DEMO" | "DYNATRACE">(
    "DEMO",
  );
  const [effectiveDataSource, setEffectiveDataSource] = useState<
    "DEMO" | "DYNATRACE"
  >("DEMO");
  const [dynatraceBaseUrl, setDynatraceBaseUrl] = useState("");
  const [apiTokenInput, setApiTokenInput] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [hasApiToken, setHasApiToken] = useState(false);
  const [tokenHint, setTokenHint] = useState<string | null>(null);
  const [clearTokenQueued, setClearTokenQueued] = useState(false);

  const [lastTestedAt, setLastTestedAt] = useState<string | null>(null);
  const [lastTestStatus, setLastTestStatus] = useState<
    "UNCONFIGURED" | "CONNECTED" | "FAILED"
  >("UNCONFIGURED");
  const [lastTestMessage, setLastTestMessage] = useState<string | null>(null);

  const [defaultCpuTargetPct, setDefaultCpuTargetPct] = useState(80);
  const [defaultRamTargetPct, setDefaultRamTargetPct] = useState(80);
  const [defaultStorageTargetPct, setDefaultStorageTargetPct] = useState(70);

  const [saveMessage, setSaveMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [testResult, setTestResult] = useState<TestConnectionResponse | null>(
    null,
  );

  const hydrateFromPayload = useCallback((data: SettingsPayload) => {
    setProviderMode(data.providerMode);
    setEffectiveDataSource(data.effectiveDataSource);
    setDynatraceBaseUrl(data.dynatraceBaseUrl ?? "");
    setHasApiToken(data.hasApiToken);
    setTokenHint(data.tokenHint);
    setLastTestedAt(data.lastTestedAt);
    setLastTestStatus(data.lastTestStatus);
    setLastTestMessage(data.lastTestMessage);
    setDefaultCpuTargetPct(data.defaultCpuTargetPct);
    setDefaultRamTargetPct(data.defaultRamTargetPct);
    setDefaultStorageTargetPct(data.defaultStorageTargetPct);
    setApiTokenInput("");
    setClearTokenQueued(false);
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/settings", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Failed to load settings (HTTP ${response.status}).`);
      }
      const data = (await response.json()) as SettingsPayload;
      hydrateFromPayload(data);
    } catch (err) {
      setSaveMessage({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to load integration settings.",
      });
    } finally {
      setLoading(false);
    }
  }, [hydrateFromPayload]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSaveMessage(null);

    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerMode,
          dynatraceBaseUrl: dynatraceBaseUrl.trim() || null,
          apiToken: apiTokenInput.trim() || null,
          clearApiToken: clearTokenQueued,
          defaultCpuTargetPct: Number(defaultCpuTargetPct),
          defaultRamTargetPct: Number(defaultRamTargetPct),
          defaultStorageTargetPct: Number(defaultStorageTargetPct),
        }),
      });

      const data = (await response.json()) as SettingsPayload & {
        error?: string;
        issues?: Array<{ message: string }>;
      };

      if (!response.ok) {
        const detail =
          data.issues?.[0]?.message ?? data.error ?? "Failed to save settings.";
        throw new Error(detail);
      }

      hydrateFromPayload(data);
      setSaveMessage({
        type: "success",
        text: "Settings saved successfully.",
      });
      window.dispatchEvent(new Event("capacity-settings-updated"));
    } catch (err) {
      setSaveMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save settings.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setTestResult(null);
    setSaveMessage(null);

    try {
      const response = await fetch("/api/settings/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dynatraceBaseUrl: dynatraceBaseUrl.trim() || null,
          apiToken: apiTokenInput.trim() || null,
        }),
      });

      const data = (await response.json()) as TestConnectionResponse & {
        error?: string;
      };

      if (!response.ok && !data.errorCode) {
        throw new Error(data.error ?? "Connection test request failed.");
      }

      setTestResult(data);
      setLastTestedAt(data.testedAt);
      setLastTestStatus(data.status);
      setLastTestMessage(data.message);
    } catch (err) {
      setTestResult({
        ok: false,
        status: "FAILED",
        errorCode: "TLS_OR_NETWORK_ERROR",
        httpStatus: null,
        message:
          err instanceof Error
            ? err.message
            : "Unexpected error testing Dynatrace connection.",
        scopeHint: null,
        detectedHostCount: null,
        testedAt: new Date().toISOString(),
      });
    } finally {
      setTesting(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs animate-pulse space-y-4">
        <div className="h-5 w-48 rounded bg-slate-200" />
        <div className="h-24 w-full rounded bg-slate-100" />
        <div className="h-24 w-full rounded bg-slate-100" />
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
      {/* Telemetry Data Source Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Telemetry Data Source
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Switch seamlessly between simulated enterprise Demo Mode and a
              live Dynatrace Environment API v2 connection.
            </p>
          </div>
          <DataSourceBadge dataSource={effectiveDataSource} />
        </div>

        {/* Provider Mode Radio Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
              providerMode === "DEMO"
                ? "border-teal-600 bg-teal-50/40 ring-1 ring-teal-600"
                : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <input
              type="radio"
              name="providerMode"
              value="DEMO"
              checked={providerMode === "DEMO"}
              onChange={() => setProviderMode("DEMO")}
              className="mt-1 accent-teal-700"
            />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Demo Mode (Simulated Hosts)
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Uses 10 built-in Linux &amp; Windows enterprise hosts with
                deterministic metrics across 7d/30d/90d and MAX/P95.
              </p>
            </div>
          </label>

          <label
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
              providerMode === "DYNATRACE"
                ? "border-teal-600 bg-teal-50/40 ring-1 ring-teal-600"
                : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <input
              type="radio"
              name="providerMode"
              value="DYNATRACE"
              checked={providerMode === "DYNATRACE"}
              onChange={() => setProviderMode("DYNATRACE")}
              className="mt-1 accent-teal-700"
            />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Live Dynatrace API Token
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Connects server-side to Dynatrace SaaS or Managed Environment
                API v2. Automatically falls back to Demo if unreachable.
              </p>
            </div>
          </label>
        </div>

        {/* Dynatrace Credentials */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span>
              API tokens are encrypted at rest with AES-256-GCM and never
              returned to the browser.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="dynatraceBaseUrl"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Dynatrace Base URL
              </label>
              <input
                id="dynatraceBaseUrl"
                type="url"
                value={dynatraceBaseUrl}
                onChange={(e) => setDynatraceBaseUrl(e.target.value)}
                placeholder="https://abc12345.live.dynatrace.com"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                SaaS: <code>https://{"{env}"}.live.dynatrace.com</code> ·
                Managed: <code>https://{"{host}"}/e/{"{envId}"}</code>
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="dynatraceApiToken"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Dynatrace API Token
                </label>
                {hasApiToken && !clearTokenQueued && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200">
                    Saved: {tokenHint ?? "****"}
                  </span>
                )}
                {clearTokenQueued && (
                  <span className="inline-flex items-center rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 border border-amber-200">
                    Will clear on Save
                  </span>
                )}
              </div>
              <div className="relative mt-1.5">
                <input
                  id="dynatraceApiToken"
                  type={showToken ? "text" : "password"}
                  value={apiTokenInput}
                  onChange={(e) => {
                    setApiTokenInput(e.target.value);
                    if (e.target.value.trim()) setClearTokenQueued(false);
                  }}
                  placeholder={
                    hasApiToken
                      ? "Leave blank to keep saved token"
                      : "dt0c01.XXXX.YYYY"
                  }
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showToken ? "Hide API token" : "Show API token"}
                >
                  {showToken ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  Required scopes: <code>entities.read</code>,{" "}
                  <code>metrics.read</code>
                </span>
                {hasApiToken && !clearTokenQueued && (
                  <button
                    type="button"
                    onClick={() => {
                      setClearTokenQueued(true);
                      setApiTokenInput("");
                    }}
                    className="inline-flex items-center gap-1 text-rose-600 hover:underline"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear saved token
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Test Connection Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
            <div className="text-xs text-slate-600">
              {lastTestedAt ? (
                <span>
                  Last tested:{" "}
                  <strong className="font-medium text-slate-800">
                    {new Date(lastTestedAt).toLocaleString()}
                  </strong>{" "}
                  ({lastTestStatus})
                  {lastTestMessage ? ` — ${lastTestMessage}` : ""}
                </span>
              ) : (
                <span>Connection not tested yet.</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleTestConnection()}
              disabled={testing}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlugZap className="h-3.5 w-3.5 text-teal-700" />
              )}
              {testing ? "Testing..." : "Test Connection"}
            </button>
          </div>

          {testResult && (
            <div
              className={`rounded-lg border p-3.5 text-xs ${
                testResult.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-900"
              }`}
            >
              <div className="flex items-start gap-2">
                {testResult.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                )}
                <div className="space-y-1">
                  <div className="font-semibold">
                    {testResult.ok
                      ? "Connection Successful"
                      : `Connection Failed (${testResult.errorCode}${
                          testResult.httpStatus
                            ? ` · HTTP ${testResult.httpStatus}`
                            : ""
                        })`}
                  </div>
                  <div>{testResult.message}</div>
                  {testResult.scopeHint && (
                    <div className="text-[11px] opacity-90">
                      <strong>Hint:</strong> {testResult.scopeHint}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Global Policy Defaults Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Global Policy Target Utilization Defaults
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pre-filled as default headroom thresholds when creating new capacity
            planning projects (can still be overridden per project).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="defaultCpuTargetPct"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              CPU Target Utilization (%)
            </label>
            <input
              id="defaultCpuTargetPct"
              type="number"
              min={1}
              max={100}
              step="1"
              value={defaultCpuTargetPct}
              onChange={(e) => setDefaultCpuTargetPct(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="defaultRamTargetPct"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              RAM Target Utilization (%)
            </label>
            <input
              id="defaultRamTargetPct"
              type="number"
              min={1}
              max={100}
              step="1"
              value={defaultRamTargetPct}
              onChange={(e) => setDefaultRamTargetPct(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="defaultStorageTargetPct"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Storage Target Utilization (%)
            </label>
            <input
              id="defaultStorageTargetPct"
              type="number"
              min={1}
              max={100}
              step="1"
              value={defaultStorageTargetPct}
              onChange={(e) =>
                setDefaultStorageTargetPct(Number(e.target.value))
              }
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>
      </section>

      {/* Save Action Footer */}
      {saveMessage && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            saveMessage.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {saveMessage.text}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </form>
  );
}
