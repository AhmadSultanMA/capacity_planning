/**
 * Eliminates IEEE-754 binary64 floating-point drift (e.g. `8.985599999999999` -> `8.9856`
 * or `10.000000000000002` -> `10`) while preserving 10 decimal places of mathematical precision.
 */
export function cleanFloat(value: number): number {
  if (!Number.isFinite(value)) {
    return value;
  }
  const normalized = Number(value.toFixed(10));
  return Object.is(normalized, -0) ? 0 : normalized;
}

/**
 * Formats/rounds a numeric capacity figure to a fixed number of display decimals (default 2)
 * using scale-independent exponential rounding.
 */
export function roundToDecimals(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) {
    return value;
  }
  const sign = value < 0 ? -1 : 1;
  const abs = Math.abs(value);
  const rounded =
    sign * Number(`${Math.round(Number(`${abs}e${decimals}`))}e-${decimals}`);
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Procurement rounding rule for CPU Cores:
 * - If `gap === 0`, keep `installed`.
 * - If `gap > 0`, round `required` up to the next even integer (minimum 2 cores):
 *   `Math.max(2, Math.ceil(required / 2) * 2)`.
 */
export function roundCpuSpec(
  requiredCores: number,
  installedCores: number,
  gapCores?: number,
): number {
  const cleanRequired = cleanFloat(requiredCores);
  const cleanInstalled = cleanFloat(installedCores);
  const effectiveGap =
    gapCores !== undefined
      ? cleanFloat(gapCores)
      : Math.max(0, cleanFloat(cleanRequired - cleanInstalled));

  if (effectiveGap <= 0) {
    return cleanInstalled;
  }

  return Math.max(2, Math.ceil(cleanRequired / 2) * 2);
}

/**
 * Procurement rounding rule for RAM (GB):
 * - If `gap === 0`, keep `installed`.
 * - If `gap > 0`:
 *   - `required <= 32`: step of 4 GB (minimum 4 GB) -> `Math.max(4, Math.ceil(required / 4) * 4)`
 *   - `required > 32`: step of 8 GB -> `Math.ceil(required / 8) * 8`
 */
export function roundRamSpec(
  requiredGb: number,
  installedGb: number,
  gapGb?: number,
): number {
  const cleanRequired = cleanFloat(requiredGb);
  const cleanInstalled = cleanFloat(installedGb);
  const effectiveGap =
    gapGb !== undefined
      ? cleanFloat(gapGb)
      : Math.max(0, cleanFloat(cleanRequired - cleanInstalled));

  if (effectiveGap <= 0) {
    return cleanInstalled;
  }

  if (cleanRequired <= 32) {
    return Math.max(4, Math.ceil(cleanRequired / 4) * 4);
  }

  return Math.ceil(cleanRequired / 8) * 8;
}

/**
 * Procurement rounding rule for Storage (GB):
 * - If `gap === 0`, keep `installed`.
 * - If `gap > 0`:
 *   - `required < 100`: step of 10 GB (minimum 10 GB) -> `Math.max(10, Math.ceil(required / 10) * 10)`
 *   - `required >= 100`: step of 50 GB -> `Math.ceil(required / 50) * 50`
 */
export function roundStorageSpec(
  requiredGb: number,
  installedGb: number,
  gapGb?: number,
): number {
  const cleanRequired = cleanFloat(requiredGb);
  const cleanInstalled = cleanFloat(installedGb);
  const effectiveGap =
    gapGb !== undefined
      ? cleanFloat(gapGb)
      : Math.max(0, cleanFloat(cleanRequired - cleanInstalled));

  if (effectiveGap <= 0) {
    return cleanInstalled;
  }

  if (cleanRequired < 100) {
    return Math.max(10, Math.ceil(cleanRequired / 10) * 10);
  }

  return Math.ceil(cleanRequired / 50) * 50;
}
