"use client";

import { useState } from "react";
import MediaAttachment, { type ImageAnalysis } from "@/components/MediaAttachment";

type CharacterProfile = {
  initials: string;
  role: string;
  place: string;
  mood: string;
  confidence?: number;
  detail?: string;
  intro?: string;
  image?: string;
  status?: "active" | "discovered";
  appearance?: string;
};

type Filter = "all" | "active" | "discovered";
type Sort = "relevance" | "name" | "confidence";

export default function CharacterRoster({
  profiles,
  onAdd,
  onOpenChat,
  onToggleStatus,
  storyTitle,
  onUpdateVisual,
  onAnalyzeImage,
}: {
  profiles: Record<string, CharacterProfile>;
  onAdd: () => void;
  onOpenChat: (name: string) => void;
  onToggleStatus: (name: string) => void;
  storyTitle: string;
  onUpdateVisual: (name: string, image: string, appearance: string) => void;
  onAnalyzeImage: (image: string, subject: string) => Promise<ImageAnalysis>;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("relevance");
  const characters = Object.entries(profiles)
    .map(([name, profile]) => ({ name, ...profile, status: profile.status ?? "active" }))
    .filter((character) => filter === "all" || character.status === filter)
    .sort((left, right) => {
      if (sort === "name") return left.name.localeCompare(right.name);
      if (sort === "confidence") return (right.confidence ?? 0) - (left.confidence ?? 0);
      return 0;
    });
  const counts = {
    all: Object.keys(profiles).length,
    active: Object.values(profiles).filter((profile) => (profile.status ?? "active") === "active").length,
    discovered: Object.values(profiles).filter((profile) => profile.status === "discovered").length,
  };

  return (
    <div className="page-content">
      <div className="page-title-row">
        <div>
          <span className="eyebrow">ELENCO DEL UNIVERSO</span>
          <h1>Personajes</h1>
          <p>{counts.all} personajes en {storyTitle}.</p>
        </div>
        <button className="button button-outline" onClick={onAdd}>＋ Añadir personaje</button>
      </div>
      <div className="character-toolbar">
        <div className="filter-tabs">
          <button className={filter === "all" ? "selected" : ""} onClick={() => setFilter("all")}>Todos <span>{counts.all}</span></button>
          <button className={filter === "active" ? "selected" : ""} onClick={() => setFilter("active")}>Activos <span>{counts.active}</span></button>
          <button className={filter === "discovered" ? "selected" : ""} onClick={() => setFilter("discovered")}>Descubiertos <span>{counts.discovered}</span></button>
        </div>
        <label className="sort-button">Ordenar:
          <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}>
            <option value="relevance">relevancia</option>
            <option value="name">nombre</option>
            <option value="confidence">relación</option>
          </select>
        </label>
      </div>
      {characters.length === 0 ? (
        <p className="empty-state">No hay personajes en este filtro. Añade uno o cambia la selección.</p>
      ) : (
        <div className="character-grid">
          {characters.map((character) => {
            const confidence = character.confidence ?? 35;
            return (
              <article className="character-card" key={character.name}>
                <div className="character-photo" style={{ backgroundImage: `linear-gradient(0deg, rgba(14,19,19,.9), transparent 62%), url("${character.image || "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=600&q=80"}")` }}>
                  <span className="character-presence"><i className="status-dot"/> {character.status === "discovered" ? "DESCUBIERTO" : "EN EL MUNDO"}</span>
                  <button aria-label={`Cambiar estado de ${character.name}`} title="Marcar como descubierto o activo" onClick={() => onToggleStatus(character.name)}>···</button>
                  <div className="character-name"><h2>{character.name}</h2><span>{character.role}</span></div>
                </div>
                <div className="character-info">
                  <div className="character-vitals">
                    <span><small>ESTADO</small><b>{character.mood}</b></span>
                    <span><small>UBICACIÓN</small><b>{character.place}</b></span>
                  </div>
                  <p>{character.detail || character.intro}</p>
                  <div className="relationship">
                    <span>Tu relación</span><b>Confianza · {confidence}%</b>
                    <div className="relationship-track"><i style={{ width: `${confidence}%` }}/></div>
                  </div>
                  <details className="character-media-edit"><summary>Retrato y rasgos visuales</summary><MediaAttachment compact label={`Retrato de ${character.name}`} value={character.image || ""} onChange={(image) => onUpdateVisual(character.name, image, character.appearance || "")} onAnalyze={(image) => onAnalyzeImage(image, `personaje ${character.name}`)} onAnalysis={(analysis) => onUpdateVisual(character.name, character.image || "", analysis.description)}/></details>
                  <button className="character-chat" onClick={() => onOpenChat(character.name)}>Abrir conversación <span>→</span></button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
