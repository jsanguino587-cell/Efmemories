"use client";

import { useState } from "react";

type Story = { id: string; title: string; genre: string; description: string; image: string; archived?: boolean };
type Filter = "all" | "active" | "archived";
type Sort = "recent" | "title";

export default function StoryLibrary({
  stories,
  onCreate,
  onContinue,
  onToggleArchive,
  onDelete,
}: {
  stories: Story[];
  onCreate: () => void;
  onContinue: (story: Story) => void;
  onToggleArchive: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const visibleStories = stories
    .filter((story) => filter === "all" || Boolean(story.archived) === (filter === "archived"))
    .sort((left, right) => sort === "title" ? left.title.localeCompare(right.title) : 0);
  const activeCount = stories.filter((story) => !story.archived).length;
  const archivedCount = stories.length - activeCount;

  return (
    <div className="page-content">
      <div className="page-title-row">
        <div><span className="eyebrow">TUS MUNDOS, TUS REGLAS</span><h1>Biblioteca</h1><p>Historias guardadas en este dispositivo.</p></div>
        <button className="button button-primary" onClick={onCreate}>＋ Crear historia</button>
      </div>
      <div className="library-filters">
        <button className={filter === "all" ? "selected" : ""} onClick={() => setFilter("all")}>Todas las historias <span>{stories.length}</span></button>
        <button className={filter === "active" ? "selected" : ""} onClick={() => setFilter("active")}>En curso <span>{activeCount}</span></button>
        <button className={filter === "archived" ? "selected" : ""} onClick={() => setFilter("archived")}>Archivadas <span>{archivedCount}</span></button>
        <label className="library-sort">Ordenar:
          <select value={sort} onChange={(event) => setSort(event.target.value as Sort)}><option value="recent">recientes</option><option value="title">título</option></select>
        </label>
      </div>
      {visibleStories.length === 0 ? <p className="empty-state">No hay historias en esta categoría.</p> : (
        <div className="library-grid">
          {visibleStories.map((story) => (
            <article className="library-card" key={story.id}>
              <div className="library-image" style={{ backgroundImage: `linear-gradient(0deg, rgba(13,19,18,.82), transparent 78%), url("${story.image}")` }}>
                <span>{story.genre}</span>
                <button aria-label={story.archived ? `Reanudar ${story.title}` : `Archivar ${story.title}`} title={story.archived ? "Reanudar historia" : "Archivar historia"} onClick={() => onToggleArchive(story.id)}>···</button>
              </div>
              <div className="library-card-copy"><div><h2>{story.title}</h2><span className="library-state">{story.archived ? "ARCHIVADA" : "EN CURSO"}</span></div><p>{story.description}</p><div className="library-card-bottom"><button onClick={() => onDelete(story.id)}>Eliminar</button><button onClick={() => onContinue(story)} disabled={story.archived}>Continuar →</button></div></div>
            </article>
          ))}
          <button className="library-add" onClick={onCreate}><span>＋</span><strong>Empezar desde cero</strong><small>Un mundo nuevo te espera.</small></button>
        </div>
      )}
    </div>
  );
}
