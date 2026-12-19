import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  CryptoConfigError,
  CryptoDecryptionError,
  decryptToken,
  encryptToken,
  maskToken,
} from "@/lib/crypto";
import {
  projectSchema,
  projectServerSchema,
  serverStorageItemSchema,
} from "@/lib/validation/project";
import { updateSettingsSchema } from "@/lib/validation/settings";

const ORIGINAL_ENV_KEY = process.env.APP_ENCRYPTION_KEY;
const VALID_HEX_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const ALT_HEX_KEY =
  "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";

function flipFirstHexByte(hex: string): string {
  const firstByte = parseInt(hex.slice(0, 2), 16) ^ 0xff;
  return firstByte.toString(16).padStart(2, "0") + hex.slice(2);
}

describe("AES-256-GCM token encryption utility (src/lib/crypto.ts)", () => {
  afterEach(() => {
    if (ORIGINAL_ENV_KEY === undefined) {
      delete process.env.APP_ENCRYPTION_KEY;
    } else {
      process.env.APP_ENCRYPTION_KEY = ORIGINAL_ENV_KEY;
    }
  });

  it("encrypts and decrypts round-trip using a 64-char hex APP_ENCRYPTION_KEY with random 12-byte IVs", () => {
    process.env.APP_ENCRYPTION_KEY = VALID_HEX_KEY;
    const sampleToken =
      "dt0c01.SAMPLE24CHARPUBLICID1234.SECRET64CHARPAYLOAD9876543210ZYXW";

    const encryptedA = encryptToken(sampleToken);
    const encryptedB = encryptToken(sampleToken);

    expect(encryptedA).not.toBe(encryptedB);

    const parts = encryptedA.split(":");
    expect(parts).toHaveLength(3);
    expect(parts[0]).toHaveLength(24); // 12-byte IV in hex
    expect(parts[1]).toHaveLength(32); // 16-byte GCM authTag in hex
    expect(parts[2].length).toBeGreaterThan(0);

    expect(decryptToken(encryptedA)).toBe(sampleToken);
    expect(decryptToken(encryptedB)).toBe(sampleToken);
  });

  it("supports a canonical 32-byte base64 APP_ENCRYPTION_KEY", () => {
    const base64Key = randomBytes(32).toString("base64");
    process.env.APP_ENCRYPTION_KEY = base64Key;

    const token = "dt0c01.BASE64TEST.TOKEN9999ABCD";
    const encrypted = encryptToken(token);
    expect(decryptToken(encrypted)).toBe(token);
  });

  it("rejects tampered ciphertext, authTag, IV, or wrong decryption key", () => {
    process.env.APP_ENCRYPTION_KEY = VALID_HEX_KEY;
    const encrypted = encryptToken("dt0c01.TAMPERCHECK.SECRET5678EFGH");
    const [ivHex, authTagHex, ciphertextHex] = encrypted.split(":");

    const tamperedCiphertext = `${ivHex}:${authTagHex}:${flipFirstHexByte(ciphertextHex)}`;
    const tamperedAuthTag = `${ivHex}:${flipFirstHexByte(authTagHex)}:${ciphertextHex}`;
    const tamperedIv = `${flipFirstHexByte(ivHex)}:${authTagHex}:${ciphertextHex}`;

    expect(() => decryptToken(tamperedCiphertext)).toThrow(
      CryptoDecryptionError,
    );
    expect(() => decryptToken(tamperedAuthTag)).toThrow(CryptoDecryptionError);
    expect(() => decryptToken(tamperedIv)).toThrow(CryptoDecryptionError);
    expect(() => decryptToken(encrypted, ALT_HEX_KEY)).toThrow(
      CryptoDecryptionError,
    );
    expect(() => decryptToken("invalid-payload")).toThrow(
      CryptoDecryptionError,
    );
  });

  it("throws a graceful CryptoConfigError when APP_ENCRYPTION_KEY is missing or invalid", () => {
    delete process.env.APP_ENCRYPTION_KEY;
    expect(() => encryptToken("dt0c01.TEST.TOKEN")).toThrow(CryptoConfigError);

    process.env.APP_ENCRYPTION_KEY = "too-short-key";
    expect(() => encryptToken("dt0c01.TEST.TOKEN")).toThrow(CryptoConfigError);

    process.env.APP_ENCRYPTION_KEY = "z".repeat(64);
    expect(() => encryptToken("dt0c01.TEST.TOKEN")).toThrow(CryptoConfigError);
  });

  it("masks tokens exposing only the last 4 characters", () => {
    expect(maskToken("dt0c01.PUBLIC.SECRET1234ABCD")).toBe("****ABCD");
    expect(maskToken("  dt0c01.PUBLIC.SECRET9876WXYZ  ")).toBe("****WXYZ");
    expect(maskToken("ABCD")).toBe("****");
    expect(maskToken("xy")).toBe("****");
    expect(maskToken("")).toBe("");
    expect(maskToken(null)).toBe("");
    expect(maskToken(undefined)).toBe("");
  });
});

describe("Zod validation schemas (settings & project)", () => {
  const validServerBase = {
    hostEntityId: "HOST-01",
    hostname: "prod-app-01.internal",
    osType: "LINUX",
    tierRole: "APP" as const,
    installedCpuCores: 8,
    installedRamGb: 16,
    cpuAvgPct: 45,
    cpuPeakPct: 68,
    ramAvgPct: 50,
    ramPeakPct: 72,
    computeGrowthPct: 20,
    storageGrowthPct: 20,
    hasScheduler: false,
    storageItems: [
      {
        source: "DEMO_DISK" as const,
        category: "OS_MOUNT" as const,
        label: "/",
        installedGb: 100,
        usedAvgPct: 40,
        usedPeakPct: 55,
        growthPct: 15,
      },
    ],
  };

  it("rejects peakPct < avgPct for CPU, RAM, and storage items", () => {
    expect(
      projectServerSchema.safeParse({
        ...validServerBase,
        cpuAvgPct: 70,
        cpuPeakPct: 60,
      }).success,
    ).toBe(false);

    expect(
      projectServerSchema.safeParse({
        ...validServerBase,
        ramAvgPct: 75,
        ramPeakPct: 60,
      }).success,
    ).toBe(false);

    expect(
      serverStorageItemSchema.safeParse({
        source: "DEMO_DISK",
        category: "DB_DATA",
        label: "/data",
        installedGb: 500,
        usedAvgPct: 80,
        usedPeakPct: 65,
      }).success,
    ).toBe(false);
  });

  it("rejects installed capacity <= 0 and forecastYears outside 1..5", () => {
    expect(
      projectServerSchema.safeParse({
        ...validServerBase,
        installedCpuCores: 0,
      }).success,
    ).toBe(false);

    expect(
      projectServerSchema.safeParse({
        ...validServerBase,
        installedRamGb: -8,
      }).success,
    ).toBe(false);

    expect(
      serverStorageItemSchema.safeParse({
        source: "DEMO_DISK",
        category: "OS_MOUNT",
        label: "/",
        installedGb: 0,
        usedAvgPct: 10,
        usedPeakPct: 20,
      }).success,
    ).toBe(false);

    expect(
      projectSchema.safeParse({
        name: "Core App",
        ownerUnit: "IT Ops",
        forecastYears: 0,
        servers: [validServerBase],
      }).success,
    ).toBe(false);

    expect(
      projectSchema.safeParse({
        name: "Core App",
        ownerUnit: "IT Ops",
        forecastYears: 6,
        servers: [validServerBase],
      }).success,
    ).toBe(false);
  });

  it("zeroes out and ignores scheduler fields when hasScheduler is false", () => {
    const parsed = projectServerSchema.parse({
      ...validServerBase,
      hasScheduler: false,
      schedulerName: "Stale Nightly Job",
      schedulerSchedule: "01:00 WIB",
      schedulerAlreadyInPeak: true,
      schedulerCpuCores: 4,
      schedulerRamGb: 12,
    });

    expect(parsed.hasScheduler).toBe(false);
    expect(parsed.schedulerName).toBeNull();
    expect(parsed.schedulerSchedule).toBeNull();
    expect(parsed.schedulerAlreadyInPeak).toBe(false);
    expect(parsed.schedulerCpuCores).toBe(0);
    expect(parsed.schedulerRamGb).toBe(0);
  });

  it("normalizes Dynatrace base URL without trailing slash in settings schema", () => {
    const parsed = updateSettingsSchema.parse({
      providerMode: "DYNATRACE",
      dynatraceBaseUrl: "https://abc12345.live.dynatrace.com///",
      defaultCpuTargetPct: 80,
      defaultRamTargetPct: 80,
      defaultStorageTargetPct: 70,
    });

    expect(parsed.dynatraceBaseUrl).toBe("https://abc12345.live.dynatrace.com");
  });
});
