export const defaultMapTileUrl = "https://api.maptiler.com/maps/winter-v4/style.json";
export const defaultMapSatelliteUrl = "https://api.maptiler.com/maps/satellite-v2/style.json";
export const defaultMapPlacesEndpoint = "https://overpass-api.de/api/interpreter";

export function normalizeMaptilerKey(input: string): string {
  const value = input.trim();
  if (!value) return "";
  try {
    const target = new URL(value);
    const queryKey = target.searchParams.get("key")?.trim();
    if (queryKey) return queryKey;
    const fragmentMatch = target.hash.match(/(?:^|[/?#&;])key=([^&#]+)/i);
    if (fragmentMatch?.[1]) return decodeURIComponent(fragmentMatch[1]).trim();
  } catch {
    // The value may be only the raw MapTiler key.
  }
  const keyParameter = value.match(/[?&#]key=([^&#]+)/i)?.[1];
  if (keyParameter) return decodeURIComponent(keyParameter).trim();
  return value.replace(/^key=/i, "").split(/[?&#]/)[0].trim();
}

export type NearbyPlace = {
  id: string;
  name: string;
  category: string;
  detail: string;
  lat: number;
  lon: number;
  distance: number;
};

export type StoryMapResearch = {
  origin: { lat: number; lon: number };
  radius: number;
  places: NearbyPlace[];
  summary: string;
  updatedAt: string;
};