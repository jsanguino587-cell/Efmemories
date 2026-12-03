"use client";

import { useState, type FormEvent } from "react";
import WorldAssetLibrary from "@/components/WorldAssetLibrary";
import type { ImageAnalysis } from "@/components/MediaAttachment";
import type { WorldAsset } from "@/lib/interactive-story";
import WorldEntityLibrary, { type WorldObjectDraft } from "@/components/WorldEntityLibrary";
import type { StoryEntityState } from "@/lib/interactive-story";

type StorySummary = {
  id: string;
  title: string;
  genre: string;
  description: string;
  image: string;
  categories?: string[];
  era?: string;
  tone?: string;
  narrativeMode?: string;
  difficulty?: string;
  worldRules?: string;
  playerGoal?: string;
};

type Chapter = { id: string; title: string; content: string; createdAt: string };

type StoryOverviewProps = {
  story: StorySummary | undefined;
  chapters: Chapter[];
  assets: WorldAsset[];
  entities?: StoryEntityState;
  characterNames: string[];
  postCount: number;
  onAddChapter: (title: string, content: string) => void;
  onOpenCharacters: () => void;
  onOpenVortex: () => void;
  onOpenChat: () => void;
  onOpenPlay: () => void;
  onOpenTimeline: () => void;
  onOpenMap: () => void;
  onOpenCharacter: (name: string) => void;
  onGenerateCover: () => Promise<void>;
  onAddAsset: (asset: WorldAsset) => void;
  onRemoveAsset: (id: string) => void;
  onAnalyzeImage: (image: string, subject: string) => Promise<ImageAnalysis>;
  onAnalyzeWorld: () => Promise<void>;
  onAddWorldObject?: (draft: WorldObjectDraft) => void;
  onRemoveWorldObject?: (id: string) => void;
};

export default function StoryOverview({ story, chapters, assets, entities, characterNames, postCount, onAddChapter, onOpenCharacters, onOpenVortex, onOpenChat, onOpenPlay, onOpenTimeline, onOpenMap, onOpenCharacter, onGenerateCover, onAddAsset, onRemoveAsset, onAnalyzeImage, onAnalyzeWorld, onAddWorldObject, onRemoveWorldObject }: StoryOverviewProps) {
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterContent, setChapterContent] = useState("");
  const [generating, setGenerating] = useState(false);
  const [analyzingWorld, setAnalyzingWorld] = useState(false);

  if (!story) return <div className="page-content"><p className="empty-state">Crea una historia para empezar.</p></div>;

  async function generateCover() {
    setGenerating(true);
    try {
      await onGenerateCover();
    } finally {
      setGenerating(false);
    }
  }

  async function analyzeWorld() {
    setAnalyzingWorld(true);
    try {
      await onAnalyzeWorld();
    } finally {
      setAnalyzingWorld(false);
    }
  }

  function submitChapter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!chapterTitle.trim() || !chapterContent.trim()) return;
    onAddChapter(chapterTitle, chapterContent);
    setChapterTitle("");
    setChapterContent("");
  }

  return (
    <div className="page-content story-overview">
      <div className="story-overview-hero" style={{ backgroundImage: `linear-gradient(90deg, rgba(10,17,18,.97), rgba(10,17,18,.62) 66%, rgba(10,17,18,.24)), url("${story.image}")` }}>
        <div className="story-overview-copy">
          <span className="eyebrow">BIBLIOTECA / {story.narrativeMode || "HISTORIA"}</span>
          <h1>{story.title}</h1>
          <p>{story.description}</p>
          <div className="story-category-list">{(story.categories?.length ? story.categories : [story.genre]).map((category) => <span key={category}>{category}</span>)}</div>
          <div className="story-overview-actions">
            <button className="button button-primary" onClick={onOpenPlay}>Jugar historia <span>▷</span></button>
            <button className="button button-outline" onClick={onOpenChat}>{characterNames.length ? "Abrir conversación" : "Crear primer personaje"}<span>→</span></button>
            <button className="button button-outline" onClick={onOpenTimeline}>Ver cronología <span>⌁</span></button>
            <button className="button button-outline" onClick={onOpenMap}>Explorar mapa <span>⌖</span></button>
            <button className="button button-outline" onClick={() => void generateCover()} disabled={generating}>{generating ? "Generando portada..." : "Generar portada con IA"}</button>
            <button className="button button-outline" onClick={() => void analyzeWorld()} disabled={analyzingWorld}>{analyzingWorld ? "Analizando historia…" : "Actualizar y analizar historia"}</button>
          </div>
        </div>
      </div>
      <div className="story-context-grid">
        <section className="story-context-panel"><span className="eyebrow">CONFIGURACIÓN</span><h2>Reglas de este mundo</h2>
          <dl>
            <div><dt>Época</dt><dd>{story.era || "Sin definir"}</dd></div>
            <div><dt>Tono</dt><dd>{story.tone || "Sin definir"}</dd></div>
            <div><dt>Modo</dt><dd>{story.narrativeMode || "Libre"}</dd></div>
            <div><dt>Dificultad</dt><dd>{story.difficulty || "Equilibrada"}</dd></div>
          </dl>
          {story.playerGoal && <p className="story-world-rule"><strong>Objetivo:</strong> {story.playerGoal}</p>}
          {story.worldRules && <p className="story-world-rule"><strong>Reglas:</strong> {story.worldRules}</p>}
        </section>
        <section className="story-context-panel story-roster-panel"><div className="story-panel-heading"><div><span className="eyebrow">ELENCO DE ESTA HISTORIA</span><h2>{characterNames.length} personajes</h2></div><button className="text-button" onClick={onOpenCharacters}>Abrir elenco →</button></div>
          {characterNames.length ? <div className="story-character-list">{characterNames.map((name) => <button key={name} onClick={() => onOpenCharacter(name)}><span className="mini-avatar mara">{name.split(/\s+/).map((part) => part[0]).join("").slice(0, 1)}</span>{name}<span>Conversar ↗</span></button>)}</div> : <p className="empty-state">Esta historia todavía no tiene personajes. El elenco es independiente de los demás mundos.</p>}
          <button className="text-button" onClick={onOpenVortex}>Abrir Vortex de esta historia · {postCount} publicaciones →</button>
        </section>
      </div>
      <WorldAssetLibrary assets={assets} onAdd={onAddAsset} onRemove={onRemoveAsset} onAnalyzeImage={onAnalyzeImage}/>
      {entities && onAddWorldObject && onRemoveWorldObject && <WorldEntityLibrary entities={entities} characterNames={characterNames} onAdd={onAddWorldObject} onRemove={onRemoveWorldObject}/>}
      <section className="story-chapters-section">
        <div className="story-panel-heading"><div><span className="eyebrow">CONTENIDO NARRATIVO</span><h2>Capítulos</h2></div><span className="chapter-count">{chapters.length} guardados</span></div>
        {chapters.length ? <div className="chapter-list">{chapters.map((chapter, index) => <article className="chapter-card" key={chapter.id}><span className="chapter-number">{String(index + 1).padStart(2, "0")}</span><div><h3>{chapter.title}</h3><p>{chapter.content}</p><time>{new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(chapter.createdAt))}</time></div></article>)}</div> : <p className="empty-state">Todavía no hay capítulos. Escribe la primera escena para esta historia.</p>}
        <form className="chapter-composer" onSubmit={submitChapter}><label>Título del capítulo<input value={chapterTitle} onChange={(event) => setChapterTitle(event.target.value)} placeholder="Ej. La señal bajo el hielo" maxLength={100} required/></label><label>Escena<textarea value={chapterContent} onChange={(event) => setChapterContent(event.target.value)} placeholder="Escribe aquí el contenido que pertenece únicamente a esta historia..." rows={8} maxLength={50000} required/><small className="field-counter">{chapterContent.length.toLocaleString("es")} / 50.000 caracteres</small></label><button className="button button-primary" type="submit" disabled={!chapterTitle.trim() || !chapterContent.trim()}>Guardar capítulo</button></form>
      </section>
    </div>
  );
}
