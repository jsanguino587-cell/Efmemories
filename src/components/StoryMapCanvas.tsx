"use client";

import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { normalizeMaptilerKey, type NearbyPlace } from "@/lib/geographic-context";

maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

function withMaptilerKey(url: string, apiKey: string): string | maplibregl.StyleSpecification {
  const key = normalizeMaptilerKey(apiKey);
  if (!key && url.includes("api.maptiler.com")) return openStreetMapStyle();
  if (!key) return url;
  const target = new URL(url);
  target.searchParams.set("key", key);
  return target.toString();
}

function openStreetMapStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    sources: {
      "osm-raster": {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        attribution: "&copy; OpenStreetMap contributors",
      },
    },
    layers: [{ id: "osm-raster", type: "raster", source: "osm-raster" }],
  };
}

export default function StoryMapCanvas({ origin, radius, places, styleUrl, satelliteUrl, mode, apiKey, onChoose }: {
  origin?: { lat: number; lon: number };
  radius: number;
  places: NearbyPlace[];
  styleUrl: string;
  satelliteUrl: string;
  mode: "normal" | "satellite";
  apiKey: string;
  onChoose: (lat: number, lon: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const placeMarkersRef = useRef<maplibregl.Marker[]>([]);
  const onChooseRef = useRef(onChoose);
  const initialConfigRef = useRef({ origin, mode, styleUrl, satelliteUrl, apiKey });

  useEffect(() => {
    onChooseRef.current = onChoose;
  }, [onChoose]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const initial = initialConfigRef.current;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: withMaptilerKey(initial.mode === "satellite" ? initial.satelliteUrl : initial.styleUrl, initial.apiKey),
      center: initial.origin ? [initial.origin.lon, initial.origin.lat] : [0, 20],
      zoom: initial.origin ? 14 : 2,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    map.on("click", (event: maplibregl.MapMouseEvent) => onChooseRef.current(event.lngLat.lat, event.lngLat.lng));
    let usedFallback = false;
    map.on("error", (event) => {
      const message = event.error instanceof Error ? event.error.message : String(event.error ?? "");
      if (!usedFallback && /403|401|forbidden|unauthorized|maptiler/i.test(message)) {
        usedFallback = true;
        map.setStyle(openStreetMapStyle());
      }
    });
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map) map.setStyle(withMaptilerKey(mode === "satellite" ? satelliteUrl : styleUrl, apiKey));
  }, [mode, styleUrl, satelliteUrl, apiKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    placeMarkersRef.current.forEach((marker) => marker.remove());
    placeMarkersRef.current = [];

    if (origin) {
      map.flyTo({ center: [origin.lon, origin.lat], zoom: 14, duration: 500 });
      if (!markerRef.current) {
        const element = document.createElement("div");
        element.className = "story-map-pin";
        markerRef.current = new maplibregl.Marker({ element, draggable: true, anchor: "center" }).setLngLat([origin.lon, origin.lat]).addTo(map);
        markerRef.current.on("dragend", () => { const position = markerRef.current?.getLngLat(); if (position) onChooseRef.current(position.lat, position.lng); });
      } else markerRef.current.setLngLat([origin.lon, origin.lat]);

      const updateCircle = () => {
        if (!map.isStyleLoaded()) return;
        const point: GeoJSON.GeoJSON = { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [origin.lon, origin.lat] } };
        const circle: GeoJSON.GeoJSON = { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [Array.from({ length: 65 }, (_, index) => {
          const angle = index / 64 * Math.PI * 2;
          const latitude = origin.lat + (radius / 111320) * Math.sin(angle);
          const longitude = origin.lon + (radius / (111320 * Math.cos(origin.lat * Math.PI / 180))) * Math.cos(angle);
          return [longitude, latitude];
        })] } };
        if (!map.getSource("map-radius")) {
          map.addSource("map-origin", { type: "geojson", data: point });
          map.addSource("map-radius", { type: "geojson", data: circle });
          map.addLayer({ id: "map-radius-fill", type: "fill", source: "map-radius", paint: { "fill-color": "#d16b4b", "fill-opacity": 0.12 } });
          map.addLayer({ id: "map-radius-line", type: "line", source: "map-radius", paint: { "line-color": "#d16b4b", "line-width": 2 } });
        } else {
          (map.getSource("map-origin") as maplibregl.GeoJSONSource).setData(point);
          (map.getSource("map-radius") as maplibregl.GeoJSONSource).setData(circle);
        }
      };
      if (map.isStyleLoaded()) updateCircle(); else map.once("load", updateCircle);
    } else {
      markerRef.current?.remove();
      markerRef.current = null;
    }

    for (const place of places) {
      const element = document.createElement("div");
      element.className = "story-map-place-pin";
      const popup = new maplibregl.Popup({ offset: 12 }).setHTML(`<strong>${place.name}</strong><br>${place.category}<br>${place.distance >= 1000 ? `${(place.distance / 1000).toFixed(1)} km` : `${place.distance} m`}`);
      placeMarkersRef.current.push(new maplibregl.Marker({ element, anchor: "center" }).setLngLat([place.lon, place.lat]).setPopup(popup).addTo(map));
    }
  }, [origin, radius, places]);

  return <div ref={containerRef} className="story-map-canvas"/>;
}
