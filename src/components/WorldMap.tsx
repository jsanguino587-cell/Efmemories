"use client";

import { useEffect } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";

const locations = [
  { name: "Alex Rivera", role: "Protagonista", position: [-34.6037, -58.3816] as [number, number], tone: "alex" },
  { name: "Mara Vey", role: "Café Orilla", position: [-34.6150, -58.3720] as [number, number], tone: "mara" },
  { name: "Ivo Salcedo", role: "Puente Norte", position: [-34.5900, -58.3950] as [number, number], tone: "ivo" },
  { name: "Nadia Sol", role: "Café Orilla", position: [-34.6165, -58.3742] as [number, number], tone: "nadia" },
];

function LocateButton() {
  const map = useMap();
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => map.setView([position.coords.latitude, position.coords.longitude], 10),
      () => undefined,
      { enableHighAccuracy: false, timeout: 5000 },
    );
  }, [map]);
  return null;
}

export default function WorldMap() {
  const iconByTone = (tone: string) => L.divIcon({
    className: "world-map-marker",
    html: `<span class="marker-dot marker-${tone}"></span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });

  return (
    <div className="world-map-frame">
      <MapContainer center={[-34.6037, -58.3816]} zoom={12} scrollWheelZoom>
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <LocateButton />
        {locations.map((location) => (
          <Marker key={location.name} position={location.position} icon={iconByTone(location.tone)}>
            <Popup>
              <strong>{location.name}</strong><br />{location.role}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      <div className="map-legend">
        <span><i className="legend-alex" /> Protagonista</span>
        <span><i className="legend-character" /> Personajes activos</span>
      </div>
    </div>
  );
}
