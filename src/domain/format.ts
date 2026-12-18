/**
 * Simple PT-BR pluralization helper avoiding mechanical "dia(s)" / "atração(ões)" copy.
 */
export function pluralize(
  count: number,
  singular: string,
  plural: string
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function formatDistanceKm(km: number): string {
  if (!Number.isFinite(km) || km <= 0) return "0 km";
  if (km < 1) {
    const meters = Math.max(50, Math.round((km * 1000) / 50) * 50);
    return `${meters} m`;
  }
  return `${km.toFixed(1).replace(".", ",")} km`;
}

export function estimateWalkMinutes(km: number): number {
  if (!Number.isFinite(km) || km <= 0) return 0;
  // Average relaxed sightseeing pace ~4.2 km/h (~14 min/km)
  return Math.max(2, Math.round(km * 14));
}
