"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { NearbyPlace, StoryMapResearch } from "@/lib/geographic-context";

const StoryMapCanvas = dynamic(() => import("@/components/StoryMapCanvas"), { ssr: false, loading: () => <div className="story-map-loading">Cargando mapa…</div> });

type Props = {
  storyTitle: string;
  research?: StoryMapResearch;
  tileUrl: string;
  satelliteUrl: string;
  apiKey: string;
  placesEndpoint: string;
  aiReady: boolean;
  onSave: (research: StoryMapResearch) => void;
  onAnalyze: (places: NearbyPlace[], origin: StoryMapResearch["origin"], radius: number) => Promise<string>;
};

export default function StoryMapExplorer({ storyTitle, research, tileUrl, satelliteUrl, apiKey, placesEndpoint, aiReady, onSave, onAnalyze }: Props) {
  const [origin, setOrigin] = useState(research?.origin);
  const [radius, setRadius] = useState(research?.radius ?? 1000);
  const [places, setPlaces] = useState(research?.places ?? []);
  const [summary, setSummary] = useState(research?.summary ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mapMode, setMapMode] = useState<"normal" | "satellite">("normal");
  const [centralPlaceName, setCentralPlaceName] = useState("Ubicación central");

  const visiblePlaces = places;

  useEffect(() => {
    if (origin) return;
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextOrigin = { lat: position.coords.latitude, lon: position.coords.longitude };
        setOrigin(nextOrigin);
        setPlaces([]);
        setSummary("");
        onSave({ origin: nextOrigin, radius, places: [], summary: "", updatedAt: new Date().toISOString() });
        setNotice("Se usó tu ubicación actual como punto de inicio.");
      },
      () => setError("No se pudo obtener tu ubicación. Autoriza el GPS o marca el punto directamente en el mapa."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }, [origin, radius, onSave]);

  function chooseOrigin(lat: number, lon: number) {
    const nextOrigin = { lat, lon };
    setOrigin(nextOrigin);
    setPlaces([]);
    setSummary("");
    onSave({ origin: nextOrigin, radius, places: [], summary: "", updatedAt: new Date().toISOString() });
    setNotice("Punto de inicio actualizado. Busca de nuevo para cargar los alrededores.");
  }

  function useDeviceLocation() {
    setError("");
    if (!navigator.geolocation) {
      setError("Este dispositivo no ofrece geolocalización. Marca el punto directamente en el mapa.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => chooseOrigin(position.coords.latitude, position.coords.longitude),
      () => setError("No se pudo obtener la ubicación. Revisa el permiso del navegador o marca el punto en el mapa."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  async function findPlaces() {
    if (!origin || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/maps/nearby", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...origin, radius, endpoint: placesEndpoint }),
        signal: AbortSignal.timeout(60000),
      });
      const result = await response.json() as { places?: NearbyPlace[]; centralPlaceName?: string; error?: string };
      if (!response.ok || !result.places) throw new Error(result.error || "No se pudieron cargar los lugares cercanos.");
      const validPlaces = result.places.filter((place) =>
        typeof place.name === "string" &&
        place.name.trim().length > 0 &&
        Number.isFinite(place.lat) &&
        Number.isFinite(place.lon)
      );
      setPlaces(validPlaces);
      setCentralPlaceName(result.centralPlaceName?.trim() || "Ubicación central");
      setSummary("");
      onSave({ origin, radius, places: validPlaces, summary: "", updatedAt: new Date().toISOString() });
      setNotice(validPlaces.length ? `Se encontraron ${validPlaces.length} lugares con nombre.` : "No se encontraron lugares con nombre en ese radio.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los lugares.");
    } finally {
      setBusy(false);
    }
  }

  async function interpretPlaces() {
    if (!origin || !places.length || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await onAnalyze(places, origin, radius);
      setSummary(result);
      onSave({ origin, radius, places, summary: result, updatedAt: new Date().toISOString() });
      setNotice("El contexto del entorno se guardó para esta historia.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo interpretar el entorno.");
    } finally {
      setBusy(false);
    }
  }

  function updateRadius(value: number) {
    setRadius(value);
    setPlaces([]);
    setSummary("");
    if (origin) onSave({ origin, radius: value, places: [], summary: "", updatedAt: new Date().toISOString() });
  }

  return <div className="page-content story-map-page">
    <div className="page-title-row"><div><span className="eyebrow">EXPLORACIÓN GEOGRÁFICA · {storyTitle}</span><h1>Mapa del entorno</h1><p>Elige dónde comienza la historia y descubre qué existe alrededor.</p></div><div className="map-mode-control" aria-label="Tipo de mapa"><button type="button" className={mapMode === "normal" ? "selected" : ""} onClick={() => setMapMode("normal")}>Mapa</button><button type="button" className={mapMode === "satellite" ? "selected" : ""} onClick={() => setMapMode("satellite")}>Satélite</button></div></div>
    <section className="story-map-layout">
      <div className="story-map-main">
        <div className="story-map-toolbar"><div><strong>{origin ? `${origin.lat.toFixed(5)}, ${origin.lon.toFixed(5)}` : "Selecciona el punto de inicio"}</strong><small>Haz clic en el mapa o arrastra el marcador</small><button className="map-location-button" type="button" onClick={useDeviceLocation}>◎ Usar mi ubicación</button></div><label>Radio <strong>{radius >= 1000 ? `${(radius / 1000).toLocaleString("es", { maximumFractionDigits: 1 })} km` : `${radius} m`}</strong><input type="range" min="250" max="10000" step="250" value={radius} onChange={(event) => updateRadius(Number(event.target.value))}/></label></div>
        <div className="story-map-frame"><StoryMapCanvas origin={origin} radius={radius} places={visiblePlaces} styleUrl={tileUrl} satelliteUrl={satelliteUrl} mode={mapMode} apiKey={apiKey} onChoose={chooseOrigin}/></div>
        <div className="story-map-actions"><button className="button button-primary" type="button" onClick={() => void findPlaces()} disabled={!origin || busy}>{busy ? "Consultando…" : "Buscar lugares cercanos"}</button><button className="button button-outline" type="button" onClick={() => void interpretPlaces()} disabled={!visiblePlaces.length || !aiReady || busy}>{busy ? "Analizando…" : "Interpretar con IA"}</button><span>{aiReady ? "La IA recibirá los lugares encontrados solo cuando la ejecutes." : "Configura un proveedor de IA en Ajustes para interpretar los lugares."}</span></div>
        {error && <p className="map-feedback map-error" role="alert">{error}</p>}{notice && <p className="map-feedback" role="status">{notice}</p>}
      </div>
      <aside className="story-map-aside"><div className="map-central-place"><span className="eyebrow">LUGAR PRINCIPAL</span><strong>◎ {centralPlaceName}</strong><small>{origin ? `${origin.lat.toFixed(5)}, ${origin.lon.toFixed(5)}` : "Ubicación no confirmada"}</small></div><div className="map-aside-heading"><span className="eyebrow">ALREDEDORES</span><strong>{visiblePlaces.length} lugares</strong></div>
        {visiblePlaces.length ? <ul className="map-place-list">{visiblePlaces.map((place) => <li key={place.id}><span className="map-place-symbol">⌖</span><div><strong>{place.name}</strong><small>{place.category}{place.detail ? ` · ${place.detail}` : ""}</small></div><time>{place.distance >= 1000 ? `${(place.distance / 1000).toFixed(1)} km` : `${place.distance} m`}</time></li>)}</ul> : <p className="map-empty">Marca un inicio y busca en el radio elegido para ver negocios, parques, edificios y otros puntos del mapa.</p>}
        {summary && <section className="map-story-context"><span className="eyebrow">CONTEXTO NARRATIVO</span><p>{summary}</p><small>Se incluirá en las próximas escenas de esta historia.</small></section>}
        <p className="map-attribution-note">Mapas: MapTiler u OpenStreetMap. Lugares: contribuidores de OpenStreetMap mediante Overpass o Photon.</p>
      </aside>
    </section>
  </div>;
}