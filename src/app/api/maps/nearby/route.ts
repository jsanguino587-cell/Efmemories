import { NextResponse } from "next/server";
import type { NearbyPlace } from "@/lib/geographic-context";

const allowedHosts = new Set(["overpass-api.de", "overpass.kumi.systems", "overpass.private.coffee"]);
const overpassEndpoints = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

function isNumberBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

async function getCentralPlaceName(lat: number, lon: number): Promise<string> {
  try {
    const url = new URL("https://photon.komoot.io/reverse");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lon));
    url.searchParams.set("limit", "1");
    url.searchParams.set("lang", "en");
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (response.ok) {
      const result = await response.json() as { features?: { properties?: Record<string, unknown> }[] };
      const properties = result.features?.[0]?.properties ?? {};
      const name = typeof properties.name === "string" ? properties.name.trim() : "";
      const city = typeof properties.city === "string" ? properties.city.trim() : "";
      const district = typeof properties.district === "string" ? properties.district.trim() : "";
      const centralName = name || [district, city].filter(Boolean).join(", ");
      if (centralName) return centralName;
    }
  } catch {
    // Try the OSM reverse endpoint below.
  }

  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lon));
    url.searchParams.set("zoom", "18");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("accept-language", "es");
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
      headers: { "User-Agent": "EF-Memories/1.0 (story world mapping)" },
    });
    if (response.ok) {
      const result = await response.json() as { name?: string; display_name?: string; address?: Record<string, string> };
      const address = result.address ?? {};
      return result.name?.trim() || [address.road, address.neighbourhood, address.city, address.town, address.municipality].find((value) => value?.trim())?.trim() || result.display_name?.split(",")[0]?.trim() || "Ubicación central";
    }
  } catch {
    // Keep a neutral label if both providers are unavailable.
  }
  return "Ubicación central";
}

function distanceInMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const deltaLat = radians(lat2 - lat1);
  const deltaLon = radians(lon2 - lon1);
  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(deltaLon / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "La solicitud debe ser JSON válido." }, { status: 400 });
  }

  if (!body || typeof body !== "object") return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 });
  const data = body as Record<string, unknown>;
  const { lat, lon, radius, endpoint } = data;
  if (!isNumberBetween(lat, -90, 90) || !isNumberBetween(lon, -180, 180) || !isNumberBetween(radius, 250, 10000)) {
    return NextResponse.json({ error: "El punto o el radio no son válidos." }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(typeof endpoint === "string" ? endpoint : "https://overpass-api.de/api/interpreter");
  } catch {
    return NextResponse.json({ error: "La dirección de Overpass no es válida." }, { status: 400 });
  }
  if (target.protocol !== "https:" || !allowedHosts.has(target.hostname) || target.pathname !== "/api/interpreter" || target.search || target.username || target.password) {
    return NextResponse.json({ error: "Usa una instancia HTTPS admitida de Overpass API." }, { status: 400 });
  }

  const query = `[out:json][timeout:7];(node(around:${radius},${lat},${lon})[name];way(around:${radius},${lat},${lon})[name];relation(around:${radius},${lat},${lon})[name];);out center tags 60;`;
  const endpoints = [target.toString(), ...overpassEndpoints].filter((endpoint, index, endpoints) => endpoints.indexOf(endpoint) === index);
  let lastError = "No se pudo consultar Overpass. Comprueba tu conexión o cambia de instancia.";

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", "User-Agent": "EF-Memories/1.0 (story world mapping)" },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(7000),
        cache: "no-store",
      });
      if (!response.ok) {
        lastError = `Overpass respondió con estado ${response.status}. Inténtalo más tarde o cambia de instancia.`;
        continue;
      }

      const result = await response.json() as { elements?: { id?: number; type?: string; lat?: number; lon?: number; center?: { lat?: number; lon?: number }; tags?: Record<string, string> }[] };
      const places: NearbyPlace[] = (result.elements ?? []).flatMap((element) => {
        const placeLat = element.lat ?? element.center?.lat;
        const placeLon = element.lon ?? element.center?.lon;
        const tags = element.tags ?? {};
        const name = tags.name?.trim();
        if (!name || !isNumberBetween(placeLat, -90, 90) || !isNumberBetween(placeLon, -180, 180)) return [];
        const rawCategory = tags.amenity || tags.shop || tags.tourism || tags.leisure || tags.historic || tags.building || tags.highway || tags.natural || tags.landuse || "Lugar";
        const categoryLabels: Record<string, string> = {
          restaurant: "restaurante", cafe: "cafetería", fast_food: "comida rápida", supermarket: "supermercado",
          park: "parque", hotel: "hotel", hospital: "hospital", school: "colegio", pharmacy: "farmacia",
          bank: "banco", fuel: "gasolinera", place_of_worship: "lugar de culto", shop: "tienda", tourism: "turismo",
          cinema: "cine", theatre: "teatro", museum: "museo", library: "biblioteca", bar: "bar", pub: "pub",
        };
        const category = categoryLabels[rawCategory] || rawCategory.replaceAll("_", " ");
        const detail = [tags.cuisine, tags.description, tags.operator].filter(Boolean).join(" · ").slice(0, 180);
        return [{ id: `${element.type}-${element.id}`, name: name.slice(0, 160), category: category.slice(0, 80), detail, lat: placeLat, lon: placeLon, distance: distanceInMeters(lat, lon, placeLat, placeLon) }];
      }).sort((left, right) => left.distance - right.distance).slice(0, 80);

      if (places.length) {
        const centralPlaceName = await getCentralPlaceName(lat, lon);
        return NextResponse.json({ places, centralPlaceName }, { headers: { "Cache-Control": "no-store" } });
      }
      lastError = "Overpass no encontró lugares; probando fuentes alternativas…";
    } catch (error) {
      lastError = error instanceof Error && error.name === "TimeoutError"
        ? "Overpass tardó demasiado en responder. Probando otra instancia pública…"
        : "No se pudo consultar esta instancia de Overpass. Probando otra…";
    }
  }

  try {
    const latitudeSpan = radius / 111320;
    const longitudeSpan = radius / (111320 * Math.max(Math.cos(lat * Math.PI / 180), 0.15));
    const bbox = `${lon - longitudeSpan},${lat - latitudeSpan},${lon + longitudeSpan},${lat + latitudeSpan}`;
    const queries = ["restaurant", "cafe", "park", "shop", "hotel", "hospital", "school", "supermarket"];
    const categoryLabels: Record<string, string> = {
      restaurant: "restaurante", cafe: "cafetería", fast_food: "comida rápida", park: "parque",
      shop: "tienda", supermarket: "supermercado", hotel: "hotel", hospital: "hospital", school: "colegio",
      amenity: "servicio", leisure: "ocio", tourism: "turismo", residence: "residencia", house: "casa",
    };

    const photonResults = await Promise.all(queries.map(async (query) => {
      const photonUrl = new URL("https://photon.komoot.io/api/");
      photonUrl.searchParams.set("lat", String(lat));
      photonUrl.searchParams.set("lon", String(lon));
      photonUrl.searchParams.set("bbox", bbox);
      photonUrl.searchParams.set("q", query);
      photonUrl.searchParams.set("limit", "12");
      photonUrl.searchParams.set("lang", "en");
      const photonResponse = await fetch(photonUrl, {
        signal: AbortSignal.timeout(6000),
        cache: "no-store",
        headers: { "User-Agent": "EF-Memories/1.0 (story world mapping)" },
      });
      if (!photonResponse.ok) return [];
      const photonResult = await photonResponse.json() as {
        features?: { properties?: Record<string, unknown>; geometry?: { coordinates?: number[] } }[];
      };
      return photonResult.features ?? [];
    }));

    const places: NearbyPlace[] = photonResults.flat().flatMap((feature) => {
      const coordinates = feature.geometry?.coordinates;
      const properties = feature.properties ?? {};
      const name = typeof properties.name === "string" ? properties.name.trim() : "";
      const placeLon = Array.isArray(coordinates) ? coordinates[0] : undefined;
      const placeLat = Array.isArray(coordinates) ? coordinates[1] : undefined;
      if (!name || name.toLowerCase() === "place" || !isNumberBetween(placeLat, -90, 90) || !isNumberBetween(placeLon, -180, 180)) return [];
      const rawCategory = [properties.osm_value, properties.type].find((value) => typeof value === "string" && value.trim()) as string | undefined;
      const category = categoryLabels[rawCategory ?? ""] || (rawCategory ? rawCategory.replaceAll("_", " ") : "Lugar");
      const detail = [properties.street, properties.housenumber, properties.city, properties.district].filter((value): value is string => typeof value === "string" && Boolean(value)).join(" · ").slice(0, 180);
      const distance = distanceInMeters(lat, lon, placeLat, placeLon);
      if (distance > radius) return [];
      return [{
        id: `photon-${String(placeLat)}-${String(placeLon)}-${name}`,
        name: name.slice(0, 160),
        category: category.slice(0, 80),
        detail,
        lat: placeLat,
        lon: placeLon,
        distance,
      }];
    }).filter((place, index, all) => all.findIndex((candidate) => candidate.id === place.id) === index).sort((left, right) => left.distance - right.distance).slice(0, 80);

    if (places.length) {
      const centralPlaceName = await getCentralPlaceName(lat, lon);
      return NextResponse.json({ places, centralPlaceName }, { headers: { "Cache-Control": "no-store" } });
    }
  } catch {
    // Overpass and Photon are optional public providers; report a clear provider error below.
  }

  try {
    const latitudeSpan = radius / 111320;
    const longitudeSpan = radius / (111320 * Math.max(Math.cos(lat * Math.PI / 180), 0.15));
    const viewbox = [lon - longitudeSpan, lat + latitudeSpan, lon + longitudeSpan, lat - latitudeSpan].join(",");
    const searchTerms = ["restaurant", "cafe", "park", "supermarket"];
    const categoryLabels: Record<string, string> = {
      restaurant: "restaurante", cafe: "cafetería", fast_food: "comida rápida", park: "parque",
      supermarket: "supermercado", hotel: "hotel", hospital: "hospital", school: "colegio",
      pharmacy: "farmacia", bank: "banco", fuel: "gasolinera", shop: "tienda", bar: "bar",
    };
    const places: NearbyPlace[] = [];

    for (const [index, term] of searchTerms.entries()) {
      if (index > 0) await new Promise((resolve) => setTimeout(resolve, 1100));
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("q", term);
      url.searchParams.set("viewbox", viewbox);
      url.searchParams.set("bounded", "1");
      url.searchParams.set("limit", "12");
      url.searchParams.set("accept-language", "es");
      const response = await fetch(url, {
        signal: AbortSignal.timeout(6000),
        cache: "no-store",
        headers: { "User-Agent": "EF-Memories/1.0 (story world mapping)" },
      });
      if (!response.ok) continue;
      const results = await response.json() as {
        place_id?: number;
        lat?: string;
        lon?: string;
        name?: string;
        display_name?: string;
        category?: string;
        type?: string;
        addresstype?: string;
      }[];
      for (const result of results) {
        const placeLat = Number(result.lat);
        const placeLon = Number(result.lon);
        const name = result.name?.trim() || result.display_name?.split(",")[0]?.trim() || "";
        if (!name || !isNumberBetween(placeLat, -90, 90) || !isNumberBetween(placeLon, -180, 180)) continue;
        const distance = distanceInMeters(lat, lon, placeLat, placeLon);
        if (distance > radius) continue;
        const rawCategory = result.type || result.addresstype || result.category || "Lugar";
        places.push({
          id: `nominatim-${result.place_id ?? `${placeLat}-${placeLon}`}`,
          name: name.slice(0, 160),
          category: (categoryLabels[rawCategory] || rawCategory.replaceAll("_", " ")).slice(0, 80),
          detail: result.display_name?.split(",").slice(1, 4).join(" · ").trim().slice(0, 180) || "",
          lat: placeLat,
          lon: placeLon,
          distance,
        });
      }
    }

    const uniquePlaces = places.filter((place, index, all) => all.findIndex((candidate) => candidate.id === place.id) === index)
      .sort((left, right) => left.distance - right.distance).slice(0, 80);
    if (uniquePlaces.length) {
      const centralPlaceName = await getCentralPlaceName(lat, lon);
      return NextResponse.json({ places: uniquePlaces, centralPlaceName }, { headers: { "Cache-Control": "no-store" } });
    }
  } catch {
    // Continue to the clear provider-unavailable response below.
  }

  const message = lastError.includes("tardó")
    ? "Overpass y Photon no respondieron. Nominatim tampoco encontró lugares cercanos; prueba un radio mayor o inténtalo más tarde."
    : lastError;
  return NextResponse.json({ error: message }, { status: 502 });
}