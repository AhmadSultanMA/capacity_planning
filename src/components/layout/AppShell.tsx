"use client";

import { FolderKanban, Server, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DataSourceBadge } from "./DataSourceBadge";

interface SettingsStatusPayload {
  providerMode?: "DEMO" | "DYNATRACE";
  effectiveDataSource?: "DEMO" | "DYNATRACE";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [dataSource, setDataSource] = useState<"DEMO" | "DYNATRACE">("DEMO");

  const loadDataSourceStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/settings", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as SettingsStatusPayload;
      if (data.effectiveDataSource === "DYNATRACE") {
        setDataSource("DYNATRACE");
      } else {
        setDataSource("DEMO");
      }
    } catch {
      setDataSource("DEMO");
    }
  }, []);

  useEffect(() => {
    void loadDataSourceStatus();

    const handleSettingsUpdated = () => {
      void loadDataSourceStatus();
    };

    window.addEventListener("capacity-settings-updated", handleSettingsUpdated);
    return () => {
      window.removeEventListener(
        "capacity-settings-updated",
        handleSettingsUpdated,
      );
    };
  }, [loadDataSourceStatus]);

  const isProjectsActive =
    pathname === "/" || pathname.startsWith("/projects");
  const isSettingsActive = pathname.startsWith("/settings");

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 sm:gap-8">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-slate-900 hover:opacity-90"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white shadow-sm">
                <Server className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <div className="text-sm font-semibold tracking-tight text-slate-900">
                  Capacity Planner
                </div>
                <div className="hidden md:block text-[11px] text-slate-500">
                  Post-Release Infrastructure Sizing
                </div>
              </div>
            </Link>

            <nav className="flex items-center gap-1">
              <Link
                href="/"
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:gap-2 sm:px-3 sm:py-2 sm:text-sm ${
                  isProjectsActive
                    ? "bg-teal-50 text-teal-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <FolderKanban className="h-4 w-4" />
                Projects
              </Link>
              <Link
                href="/settings"
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:gap-2 sm:px-3 sm:py-2 sm:text-sm ${
                  isSettingsActive
                    ? "bg-teal-50 text-teal-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Settings className="h-4 w-4" />
                Settings
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <DataSourceBadge dataSource={dataSource} href="/settings" />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
