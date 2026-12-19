"use client";

import Link from "next/link";

export interface DataSourceBadgeProps {
  dataSource: "DEMO" | "DYNATRACE";
  href?: string;
  size?: "sm" | "md";
  showLabel?: boolean;
}

export function DataSourceBadge({
  dataSource,
  href,
  size = "md",
  showLabel = true,
}: DataSourceBadgeProps) {
  const isLive = dataSource === "DYNATRACE";

  const sizeClasses =
    size === "sm"
      ? "px-2 py-0.5 text-xs gap-1.5"
      : "px-3 py-1 text-xs font-medium gap-2";

  const colorClasses = isLive
    ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
    : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100";

  const dotClasses = isLive ? "bg-emerald-500" : "bg-amber-500";
  const label = isLive ? "Live Dynatrace" : "Demo Mode";

  const content = (
    <span
      className={`inline-flex items-center rounded-full border transition-colors ${sizeClasses} ${colorClasses}`}
      title={
        isLive
          ? "Connected to Live Dynatrace Environment API v2"
          : "Using simulated Demo Mode telemetry (configure Dynatrace in Settings)"
      }
    >
      <span className={`h-2 w-2 rounded-full ${dotClasses}`} />
      {showLabel && <span>{label}</span>}
    </span>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center focus:outline-none">
        {content}
      </Link>
    );
  }

  return content;
}
