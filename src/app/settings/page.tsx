import { DynatraceConfigForm } from "@/components/settings/DynatraceConfigForm";

export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Integration &amp; Policy Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure your Dynatrace Environment API v2 connector and global
          default target utilization thresholds.
        </p>
      </div>

      <DynatraceConfigForm />
    </div>
  );
}
