/**
 * Utility functions for robust, case-insensitive, and alias-aware city scope matching.
 * Handles common city transliterations, casing variations, and alias expansions.
 */

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Normalizes city names to a canonical lowercase representation.
 * Handles common variants such as Bengaluru / Bengeluru / Bangalore / BLR.
 */
export function normalizeCityKey(city: string): string {
  const c = city.trim().toLowerCase();
  if (c === 'bengaluru' || c === 'bengeluru' || c === 'bangalore' || c === 'blr') {
    return 'bengaluru';
  }
  if (c === 'mumbai' || c === 'bombay') {
    return 'mumbai';
  }
  if (c === 'chennai' || c === 'madras') {
    return 'chennai';
  }
  if (c === 'kolkata' || c === 'calcutta') {
    return 'kolkata';
  }
  return c;
}

/**
 * Builds a regex pattern string matching the city and any known common variants.
 */
export function getCityPattern(cityName: string): string {
  const norm = normalizeCityKey(cityName);
  if (norm === 'bengaluru') {
    return 'bengaluru|bengeluru|bangalore|blr';
  }
  if (norm === 'mumbai') {
    return 'mumbai|bombay';
  }
  if (norm === 'chennai') {
    return 'chennai|madras';
  }
  if (norm === 'kolkata') {
    return 'kolkata|calcutta';
  }
  return escapeRegex(cityName.trim());
}

/**
 * Builds a single case-insensitive RegExp matching any of the provided cities and their aliases.
 */
export function buildCitiesRegex(cities: string[]): RegExp | null {
  const validCities = cities.map((c) => c.trim()).filter(Boolean);
  if (validCities.length === 0) {
    return null;
  }
  const patterns = Array.from(new Set(validCities.map(getCityPattern)));
  return new RegExp(`^(?:${patterns.join('|')})$`, 'i');
}

/**
 * Checks whether a target city falls within an assigned list of cities, taking into account
 * platform_all scope, empty list fallback, case insensitivity, and canonical aliases.
 */
export function isCityInAssignedScope(
  city: string | undefined | null,
  assignedCities: string[] | undefined | null,
  scopeType?: string
): boolean {
  if (scopeType === 'platform_all') {
    return true;
  }
  if (!assignedCities || assignedCities.length === 0) {
    return true; // No specific city constraint assigned (platform-wide)
  }
  if (!city) {
    return false;
  }
  const normTarget = normalizeCityKey(city);
  return assignedCities.some((c) => normalizeCityKey(c) === normTarget);
}
