"use client";

import { useState, type FormEvent } from "react";
import MediaAttachment, { type ImageAnalysis } from "@/components/MediaAttachment";

export type StoryDraft = {
  title: string;
  description: string;
  categories: string[];
  era: string;
  tone: string;
  narrativeMode: string;
  difficulty: string;
  worldRules: string;
  playerGoal: string;
  extractCharacters: boolean;
  coverImage: string;
};

const categoryOptions = ["Fantasía", "Ciencia ficción", "Misterio", "Drama", "Romance", "Aventura", "Terror", "Supervivencia", "Histórico", "Cyberpunk", "Mitología", "Slice of life"];

export default function StoryCreator({ onClose, onCreate, onAnalyzeImage }: { onClose: () => void; onCreate: (draft: StoryDraft) => void | Promise<void>; onAnalyzeImage?: (image: string, subject: string) => Promise<ImageAnalysis> }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [era, setEra] = useState("Contemporánea");
  const [tone, setTone] = useState("Equilibrado");
  const [narrativeMode, setNarrativeMode] = useState("RPG");
  const [difficulty, setDifficulty] = useState("Equilibrada");
  const [worldRules, setWorldRules] = useState("");
  const [playerGoal, setPlayerGoal] = useState("");
  const [extractCharacters, setExtractCharacters] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [coverImage, setCoverImage] = useState("");

  function toggleCategory(category: string) {
    setCategories((current) => current.includes(category) ? current.filter((value) => value !== category) : [...current, category]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || categories.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      await onCreate({ title: title.trim(), description: description.trim(), categories, era, tone, narrativeMode, difficulty, worldRules: worldRules.trim(), playerGoal: playerGoal.trim(), extractCharacters, coverImage });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => { if (!submitting) onClose(); }}>
      <form className="create-modal authoring-modal" onSubmit={submit} onClick={(event) => event.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar" disabled={submitting}>×</button>
        <span className="eyebrow">CREADOR DE HISTORIAS</span><h2>Define tu mundo</h2><p>Combina géneros y fija el contexto que pertenecerá solo a esta historia.</p>
        <label>Título<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ej. Las mareas de cristal" maxLength={80} required/></label>
        <label>Premisa<textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe el mundo, su historia, sociedad, conflictos y contexto completo..." rows={10} maxLength={50000}/><small className="field-counter">{description.length.toLocaleString("es")} / 50.000 caracteres</small></label>
        <MediaAttachment label="Imagen de portada" value={coverImage} onChange={setCoverImage} onAnalyze={onAnalyzeImage ? (image) => onAnalyzeImage(image, `portada de ${title || "historia"}`) : undefined}/>
        <fieldset className="choice-fieldset"><legend>Categorías · elige varias</legend><div className="choice-chips">{categoryOptions.map((category) => <button key={category} type="button" aria-pressed={categories.includes(category)} className={categories.includes(category) ? "selected" : ""} onClick={() => toggleCategory(category)}>{category}</button>)}</div></fieldset>
        <div className="authoring-fields-grid">
          <label>Época<select value={era} onChange={(event) => setEra(event.target.value)}><option>Contemporánea</option><option>Antigua</option><option>Medieval</option><option>Renacimiento</option><option>Siglo XIX</option><option>Futuro cercano</option><option>Futuro lejano</option><option>Época original</option></select></label>
          <label>Tono<select value={tone} onChange={(event) => setTone(event.target.value)}><option>Equilibrado</option><option>Ligero</option><option>Oscuro</option><option>Épico</option><option>Íntimo</option><option>Humorístico</option><option>Realista</option></select></label>
          <label>Modo<select value={narrativeMode} onChange={(event) => setNarrativeMode(event.target.value)}><option>RPG</option><option>Story</option><option>D&D</option><option>Novela visual</option><option>Acción libre</option></select></label>
          <label>Dificultad<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}><option>Equilibrada</option><option>Relajada</option><option>Desafiante</option><option>Letal</option></select></label>
        </div>
        <label>Objetivo del protagonista<textarea value={playerGoal} onChange={(event) => setPlayerGoal(event.target.value)} placeholder="Objetivos principales, secundarios y motivaciones del protagonista" rows={5} maxLength={5000}/><small className="field-counter">{playerGoal.length.toLocaleString("es")} / 5.000 caracteres</small></label>
        <label>Reglas del mundo<textarea value={worldRules} onChange={(event) => setWorldRules(event.target.value)} placeholder="Lore, hechos, leyes, tecnologías, culturas, religiones, conflictos y reglas que la narración debe respetar" rows={10} maxLength={50000}/><small className="field-counter">{worldRules.length.toLocaleString("es")} / 50.000 caracteres</small></label>
        <label><input type="checkbox" checked={extractCharacters} onChange={(event) => setExtractCharacters(event.target.checked)}/> Detectar personajes con IA al crear (la premisa y las reglas se enviarán al proveedor configurado).</label>
        <button className="button button-primary modal-submit" type="submit" disabled={!title.trim() || categories.length === 0 || submitting}>{submitting ? "Analizando elenco…" : "Crear historia"} <span>→</span></button>
      </form>
    </div>
  );
}
