import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_BYTE_LENGTH = 12;
const AUTH_TAG_BYTE_LENGTH = 16;
const KEY_BYTE_LENGTH = 32;

const HEX_KEY_REGEX = /^[0-9a-fA-F]{64}$/;
const STD_BASE64_KEY_REGEX = /^[A-Za-z0-9+/]{43}=$/;
const URL_BASE64_KEY_REGEX = /^[A-Za-z0-9_-]{43}=?$/;
const HEX_SEGMENT_REGEX = /^[0-9a-fA-F]+$/;

export class CryptoConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CryptoConfigError";
  }
}

export class CryptoDecryptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CryptoDecryptionError";
  }
}

/**
 * Resolves and validates the 32-byte AES-256-GCM key from APP_ENCRYPTION_KEY
 * (supports 64-character hex or canonical 32-byte base64 / base64url).
 */
export function resolveEncryptionKey(
  rawKey: string | undefined = process.env.APP_ENCRYPTION_KEY,
): Buffer {
  const trimmed = rawKey?.trim() ?? "";

  if (!trimmed) {
    throw new CryptoConfigError(
      "APP_ENCRYPTION_KEY is missing. Set a 32-byte key (64 hex characters or 32-byte base64).",
    );
  }

  if (HEX_KEY_REGEX.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }

  if (STD_BASE64_KEY_REGEX.test(trimmed)) {
    const decoded = Buffer.from(trimmed, "base64");
    if (
      decoded.length === KEY_BYTE_LENGTH &&
      decoded.toString("base64") === trimmed
    ) {
      return decoded;
    }
  }

  if (URL_BASE64_KEY_REGEX.test(trimmed)) {
    const unpadded = trimmed.replace(/=+$/, "");
    const decoded = Buffer.from(unpadded, "base64url");
    if (
      decoded.length === KEY_BYTE_LENGTH &&
      decoded.toString("base64url") === unpadded
    ) {
      return decoded;
    }
  }

  throw new CryptoConfigError(
    "APP_ENCRYPTION_KEY is invalid. Expected a 32-byte key encoded as 64 hex characters or canonical base64.",
  );
}

/**
 * Encrypts a plaintext API token with AES-256-GCM using a random 12-byte IV.
 * Output format: `ivHex:authTagHex:ciphertextHex`
 */
export function encryptToken(plainToken: string, keyOverride?: string): string {
  if (typeof plainToken !== "string" || plainToken.trim().length === 0) {
    throw new Error("Token to encrypt must be a non-empty string.");
  }

  const key = resolveEncryptionKey(keyOverride);
  const iv = randomBytes(IV_BYTE_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_BYTE_LENGTH,
  });

  const ciphertext = Buffer.concat([
    cipher.update(plainToken, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString("hex")}:${authTag.toString("hex")}:${ciphertext.toString("hex")}`;
}

/**
 * Decrypts an `ivHex:authTagHex:ciphertextHex` payload produced by `encryptToken`
 * and verifies the 16-byte GCM authentication tag.
 */
export function decryptToken(
  encryptedPayload: string,
  keyOverride?: string,
): string {
  const key = resolveEncryptionKey(keyOverride);

  if (typeof encryptedPayload !== "string" || !encryptedPayload.includes(":")) {
    throw new CryptoDecryptionError("Malformed encrypted token payload.");
  }

  const parts = encryptedPayload.split(":");
  if (parts.length !== 3) {
    throw new CryptoDecryptionError(
      "Malformed encrypted token payload: expected iv:authTag:ciphertext.",
    );
  }

  const [ivHex, authTagHex, ciphertextHex] = parts;

  if (
    ivHex.length !== IV_BYTE_LENGTH * 2 ||
    authTagHex.length !== AUTH_TAG_BYTE_LENGTH * 2 ||
    ciphertextHex.length < 2 ||
    ciphertextHex.length % 2 !== 0 ||
    !HEX_SEGMENT_REGEX.test(ivHex) ||
    !HEX_SEGMENT_REGEX.test(authTagHex) ||
    !HEX_SEGMENT_REGEX.test(ciphertextHex)
  ) {
    throw new CryptoDecryptionError(
      "Malformed encrypted token payload: invalid hex encoding or segment length.",
    );
  }

  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const ciphertext = Buffer.from(ciphertextHex, "hex");

  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv, {
      authTagLength: AUTH_TAG_BYTE_LENGTH,
    });
    decipher.setAuthTag(authTag);

    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    return plaintext.toString("utf8");
  } catch {
    throw new CryptoDecryptionError(
      "Failed to decrypt API token: authentication tag verification failed or ciphertext was tampered with.",
    );
  }
}

/**
 * Returns a masked hint exposing at most the last 4 characters (e.g., `****ABCD`).
 * Tokens of 4 characters or fewer are fully masked as `****` to prevent secret exposure.
 */
export function maskToken(token: string | null | undefined): string {
  const trimmed = token?.trim() ?? "";
  if (trimmed.length === 0) {
    return "";
  }
  if (trimmed.length <= 4) {
    return "****";
  }
  return `****${trimmed.slice(-4)}`;
}
