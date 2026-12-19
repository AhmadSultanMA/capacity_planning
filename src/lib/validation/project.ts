import { z } from "zod";
import { targetUtilizationPctSchema } from "./settings";

export const peakMetricModeSchema = z.enum(["MAX", "P95"]);
export const dataSourceSchema = z.enum(["DEMO", "DYNATRACE"]);
export const tierRoleSchema = z.enum(["APP", "BACKEND", "DATABASE", "CUSTOM"]);
export const storageSourceSchema = z.enum([
  "DYNATRACE_DISK",
  "DEMO_DISK",
  "MANUAL_LOGICAL",
]);
export const storageCategorySchema = z.enum([
  "OS_MOUNT",
  "DB_DATA",
  "DOCUMENT",
  "AUDIT",
  "LOG",
  "BACKUP",
  "OTHER",
]);

export const lookbackDaysSchema = z.union([
  z.literal(7),
  z.literal(30),
  z.literal(90),
]);

export const forecastYearsSchema = z
  .number()
  .int("Forecast horizon must be an integer")
  .min(1, "Forecast horizon must be between 1 and 5 years")
  .max(5, "Forecast horizon must be between 1 and 5 years");

export const utilizationPctSchema = z
  .number()
  .finite()
  .min(0, "Utilization percentage must be at least 0")
  .max(100, "Utilization percentage must be at most 100");

export const positiveInstalledSchema = z
  .number()
  .finite()
  .gt(0, "Installed capacity must be greater than 0");

export const growthPctSchema = z
  .number()
  .finite()
  .min(0, "Annual growth percentage must be at least 0")
  .max(500, "Annual growth percentage must be at most 500");

export const retentionYearsSchema = z
  .number()
  .int("Retention years must be an integer")
  .min(1, "Retention years must be at least 1")
  .max(50, "Retention years must be at most 50")
  .nullable()
  .optional()
  .transform((val) => val ?? null);

const optionalTrimmedString = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null));

export const serverStorageItemSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    source: storageSourceSchema,
    category: storageCategorySchema,
    label: z
      .string()
      .trim()
      .min(1, "Storage mount or logical item label is required")
      .max(200),
    installedGb: positiveInstalledSchema,
    usedAvgPct: utilizationPctSchema,
    usedPeakPct: utilizationPctSchema,
    growthPct: growthPctSchema.default(20),
    retentionYears: retentionYearsSchema,
  })
  .superRefine((item, ctx) => {
    if (item.usedPeakPct < item.usedAvgPct) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["usedPeakPct"],
        message:
          "Storage peak usage percentage must be greater than or equal to average usage percentage.",
      });
    }
  });

export const projectServerSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    hostEntityId: z.string().trim().min(1, "Host entity ID is required").max(150),
    hostname: z.string().trim().min(1, "Hostname is required").max(255),
    osType: optionalTrimmedString(100),
    tierRole: tierRoleSchema,
    customTierLabel: optionalTrimmedString(100),
    installedCpuCores: positiveInstalledSchema,
    installedRamGb: positiveInstalledSchema,
    cpuAvgPct: utilizationPctSchema,
    cpuPeakPct: utilizationPctSchema,
    ramAvgPct: utilizationPctSchema,
    ramPeakPct: utilizationPctSchema,
    computeGrowthPct: growthPctSchema.default(20),
    storageGrowthPct: growthPctSchema.default(20),
    retentionYears: retentionYearsSchema,
    hasScheduler: z.boolean().default(false),
    schedulerName: z.string().trim().max(200).nullable().optional(),
    schedulerSchedule: z.string().trim().max(200).nullable().optional(),
    schedulerAlreadyInPeak: z.boolean().nullable().optional(),
    schedulerCpuCores: z.number().finite().nullable().optional(),
    schedulerRamGb: z.number().finite().nullable().optional(),
    storageItems: z.array(serverStorageItemSchema).default([]),
  })
  .superRefine((server, ctx) => {
    if (server.cpuPeakPct < server.cpuAvgPct) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cpuPeakPct"],
        message:
          "CPU peak percentage must be greater than or equal to CPU average percentage.",
      });
    }

    if (server.ramPeakPct < server.ramAvgPct) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ramPeakPct"],
        message:
          "RAM peak percentage must be greater than or equal to RAM average percentage.",
      });
    }

    if (server.hasScheduler) {
      const cpuCores = server.schedulerCpuCores ?? 0;
      const ramGb = server.schedulerRamGb ?? 0;

      if (cpuCores < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["schedulerCpuCores"],
          message: "Scheduler CPU cores cannot be negative.",
        });
      }

      if (ramGb < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["schedulerRamGb"],
          message: "Scheduler RAM (GB) cannot be negative.",
        });
      }
    }
  })
  .transform((server) => {
    const customTierLabel =
      server.tierRole === "CUSTOM" ? server.customTierLabel : null;

    if (!server.hasScheduler) {
      return {
        ...server,
        customTierLabel,
        hasScheduler: false as const,
        schedulerName: null,
        schedulerSchedule: null,
        schedulerAlreadyInPeak: false,
        schedulerCpuCores: 0,
        schedulerRamGb: 0,
      };
    }

    const trimmedName = server.schedulerName?.trim() ?? "";
    const trimmedSchedule = server.schedulerSchedule?.trim() ?? "";

    return {
      ...server,
      customTierLabel,
      hasScheduler: true as const,
      schedulerName: trimmedName.length > 0 ? trimmedName : null,
      schedulerSchedule: trimmedSchedule.length > 0 ? trimmedSchedule : null,
      schedulerAlreadyInPeak: Boolean(server.schedulerAlreadyInPeak),
      schedulerCpuCores: server.schedulerCpuCores ?? 0,
      schedulerRamGb: server.schedulerRamGb ?? 0,
    };
  });

export const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Application / project name is required")
    .max(200),
  ownerUnit: z
    .string()
    .trim()
    .min(1, "Owner unit / division is required")
    .max(200),
  picAsp: optionalTrimmedString(150),
  picIog: optionalTrimmedString(150),
  picIdg: optionalTrimmedString(150),
  picUser: optionalTrimmedString(150),
  forecastYears: forecastYearsSchema.default(3),
  lookbackDays: lookbackDaysSchema.default(30),
  peakMetricMode: peakMetricModeSchema.default("MAX"),
  dataSource: dataSourceSchema.default("DEMO"),
  telemetryFetchedAt: z.coerce.date().nullable().optional().transform((v) => v ?? null),
  cpuTargetPct: targetUtilizationPctSchema.default(80),
  ramTargetPct: targetUtilizationPctSchema.default(80),
  storageTargetPct: targetUtilizationPctSchema.default(70),
  notes: optionalTrimmedString(2000),
  servers: z
    .array(projectServerSchema)
    .min(1, "At least one server must be included in a capacity project"),
});

export type ServerStorageItemInput = z.input<typeof serverStorageItemSchema>;
export type ValidatedServerStorageItem = z.output<
  typeof serverStorageItemSchema
>;
export type ProjectServerInput = z.input<typeof projectServerSchema>;
export type ValidatedProjectServer = z.output<typeof projectServerSchema>;
export type ProjectInput = z.input<typeof projectSchema>;
export type ValidatedProject = z.output<typeof projectSchema>;
