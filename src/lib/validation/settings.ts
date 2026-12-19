import { z } from "zod";

export const providerModeSchema = z.enum(["DEMO", "DYNATRACE"]);

export const connectionTestStatusSchema = z.enum([
  "UNCONFIGURED",
  "CONNECTED",
  "FAILED",
]);

export const targetUtilizationPctSchema = z
  .number()
  .finite()
  .gt(0, "Target utilization percentage must be greater than 0")
  .lte(100, "Target utilization percentage must be at most 100");

/**
 * Validates and normalizes a Dynatrace SaaS (`https://{env}.live.dynatrace.com`)
 * or Managed (`https://{host}/e/{envId}`) base URL without trailing slashes.
 */
export function normalizeDynatraceBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid Dynatrace Base URL format.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Dynatrace Base URL must use https://.");
  }

  if (parsed.username || parsed.password) {
    throw new Error(
      "Dynatrace Base URL must not contain embedded credentials.",
    );
  }

  if (parsed.search || parsed.hash) {
    throw new Error(
      "Dynatrace Base URL must not include query parameters or hash fragments.",
    );
  }

  const pathname = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${pathname}`;
}

export const optionalDynatraceBaseUrlSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .superRefine((val, ctx) => {
    if (!val) {
      return;
    }
    try {
      normalizeDynatraceBaseUrl(val);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          err instanceof Error ? err.message : "Invalid Dynatrace Base URL.",
      });
    }
  })
  .transform((val) => (val ? normalizeDynatraceBaseUrl(val) : null));

export const updateSettingsSchema = z
  .object({
    providerMode: providerModeSchema,
    dynatraceBaseUrl: optionalDynatraceBaseUrlSchema,
    apiToken: z
      .string()
      .trim()
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    clearApiToken: z.boolean().optional().default(false),
    defaultCpuTargetPct: targetUtilizationPctSchema.default(80),
    defaultRamTargetPct: targetUtilizationPctSchema.default(80),
    defaultStorageTargetPct: targetUtilizationPctSchema.default(70),
  })
  .superRefine((data, ctx) => {
    if (data.providerMode === "DYNATRACE" && !data.dynatraceBaseUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dynatraceBaseUrl"],
        message:
          "Dynatrace Base URL is required when provider mode is set to DYNATRACE.",
      });
    }
  });

export const testConnectionSchema = z.object({
  dynatraceBaseUrl: optionalDynatraceBaseUrlSchema,
  apiToken: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export type ProviderModeInput = z.infer<typeof providerModeSchema>;
export type UpdateSettingsInput = z.input<typeof updateSettingsSchema>;
export type ValidatedUpdateSettings = z.output<typeof updateSettingsSchema>;
export type TestConnectionInput = z.input<typeof testConnectionSchema>;
export type ValidatedTestConnection = z.output<typeof testConnectionSchema>;
