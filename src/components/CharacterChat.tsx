"use client";

import { FormEvent, useState } from "react";

type Message = { role: "user" | "assistant"; content: string; time: string };
type CharacterProfile = {
  initials: string;
  role: string;
  place: string;
  mood: string;
  intro: string;
  detail?: string;
  status?: "active" | "discovered";
  category?: string;
  age?: string;
  appearance?: string;
  backstory?: string;
  personality?: string[];
  values?: string[];
  fears?: string;
  strengths?: string[];
  goals?: string[];
  skills?: string[];
  inventory?: string[];
  attributes?: Record<string, number>;
};

export default function CharacterChat({
  character,
  profile,
  messages,
  draft,
  setDraft,
  onSubmit,
  busy,
  onBack,
  onNotice,
  storyTitle,
}: {
  character: string;
  profile: CharacterProfile;
  messages: Message[];
  draft: string;
  setDraft: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  onBack: () => void;
  onNotice: (message: string) => void;
  storyTitle: string;
}) {
  const [showProfile, setShowProfile] = useState(false);
  const tone = character === "Mara Vey" ? "mara" : character === "Ivo Salcedo" ? "ivo" : character === "Nadia Sol" ? "nadia" : "user";

  return (
    <div className="page-content story-page">
      <div className="story-topline">
        <button className="back-link" onClick={onBack}>← <span>Volver a la historia</span></button>
        <span className="chapter-label">{storyTitle.toUpperCase()} · {profile.place.toUpperCase()}</span>
        <button className="icon-button" aria-label="Opciones de conversación" title="Guardar conversación" onClick={() => onNotice("La conversación ya se guarda automáticamente en este dispositivo.")}>···</button>
      </div>
      <div className="scene-banner">
        <div><span className="eyebrow">{storyTitle} · {profile.place}</span><h1>Conversación con {character}</h1><p>{profile.place} · {profile.mood.toLowerCase()}</p></div>
        <div className="scene-weather">◷ <span>21:42</span></div>
      </div>
      <div className="scene-layout">
        <div className="scene-art">
          <div className="scene-location">{profile.place.toUpperCase()} <span>•</span> {storyTitle.toUpperCase()}</div>
          <div className="scene-person"><div className="portrait-mara">{profile.initials.slice(0, 1)}</div><div><strong>{character}</strong><span>{profile.mood} · {profile.role}</span></div></div>
        </div>
        <section className="dialogue-panel">
          <div className="dialogue-header">
            <div className={`avatar avatar-${tone}`}>{profile.initials}</div>
            <div><strong>{character}</strong><small>En {profile.place} <i className="status-dot"/></small></div>
            <button className="text-button" onClick={() => setShowProfile((visible) => !visible)}>{showProfile ? "Cerrar perfil" : "Ver perfil"}</button>
          </div>
          {showProfile && <div className="character-profile-detail"><strong>{profile.category || profile.role}{profile.age ? ` · ${profile.age}` : ""}</strong><p>{profile.backstory || profile.detail || profile.intro}</p><span>Estado: {profile.mood} · {profile.place}</span><div className="character-build-details">{profile.appearance && <p><strong>Apariencia:</strong> {profile.appearance}</p>}{profile.personality?.length ? <p><strong>Personalidad:</strong> {profile.personality.join(", ")}</p> : null}{profile.values?.length ? <p><strong>Valores:</strong> {profile.values.join(", ")}</p> : null}{profile.fears && <p><strong>Miedos:</strong> {profile.fears}</p>}{profile.strengths?.length ? <p><strong>Fortalezas:</strong> {profile.strengths.join(", ")}</p> : null}{profile.goals?.length ? <p><strong>Objetivos:</strong> {profile.goals.join(", ")}</p> : null}{profile.skills?.length ? <p><strong>Habilidades:</strong> {profile.skills.join(", ")}</p> : null}{profile.inventory?.length ? <p><strong>Inventario:</strong> {profile.inventory.join(", ")}</p> : null}{profile.attributes && <p><strong>Atributos:</strong> {Object.entries(profile.attributes).map(([attribute, value]) => `${attribute} ${value}`).join(" · ")}</p>}</div></div>}
          <div className="dialogue-log">
            {messages.map((message, index) => (
              <div key={`${message.time}-${index}`} className={`message-row ${message.role === "user" ? "player-message" : ""}`}>
                <span className="message-speaker">{message.role === "user" ? "TÚ" : character.toUpperCase()} <time>{message.time}</time></span>
                <p>{message.content}</p>
              </div>
            ))}
            {busy && <div className="typing-indicator"><i/><i/><i/> {character} está pensando</div>}
          </div>
          <form className="action-composer" onSubmit={onSubmit}>
            <textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={`¿Qué haces o qué le dices a ${character}?`} rows={2}/>
            <div className="composer-tools"><span>＋ &nbsp; Acción libre</span><button className="send-button" type="submit" disabled={busy || !draft.trim()} aria-label="Enviar acción">{busy ? "···" : "↑"}</button></div>
          </form>
        </section>
      </div>
    </div>
  );
}
