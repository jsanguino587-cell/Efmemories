"use client";

type Story = {
  title: string;
  description: string;
  image: string;
  categories?: string[];
  genre: string;
};
type CharacterSummary = { name: string; initials: string; place: string };
type PostSummary = { author: string; text: string; time: string };
type ChapterSummary = { title: string; content: string };

type WorldDashboardProps = {
  story?: Story;
  characters: CharacterSummary[];
  posts: PostSummary[];
  chapters: ChapterSummary[];
  fictionalTime: string;
  onContinue: () => void;
  onCreate: () => void;
  onSection: (section: "home" | "story" | "chat" | "characters" | "vortex" | "library" | "settings") => void;
};

export default function WorldDashboard({ story, characters, posts, chapters, fictionalTime, onContinue, onCreate, onSection }: WorldDashboardProps) {
  const latestPost = posts[0];
  const latestChapter = chapters[chapters.length - 1];
  const categories = story?.categories?.length ? story.categories : story ? [story.genre] : [];

  return (
    <div className="page-content dashboard-page">
      <div className="welcome-row">
        <div><span className="eyebrow">UNIVERSO ACTIVO · {fictionalTime}</span><h1>{story?.title || "Tu próximo mundo"}</h1><p>{story?.description || "Crea una historia para empezar a explorar."}</p></div>
        <button className="button button-outline" onClick={onCreate}><span className="plus">＋</span> Crear historia</button>
      </div>
      <section className="featured-story" style={{ backgroundImage: `linear-gradient(90deg, rgba(10,17,18,.96), rgba(10,17,18,.72) 58%, rgba(10,17,18,.08)), url("${story?.image || ""}")` }}>
        <div className="featured-copy">
          <div className="featured-tags"><span className="live-tag"><i/> HISTORIA LOCAL</span><span>{categories.join(" · ") || "SIN CATEGORÍA"}</span></div>
          <h2>{story?.title || "Crea una historia"}</h2><p>{story?.description || "Define las categorías, época y reglas de tu mundo."}</p>
          <div className="story-meta"><div className="mini-avatars">{characters.slice(0, 3).map((character) => <span className="mini-avatar" key={character.name}>{character.initials}</span>)}</div><span>{characters.length ? `${characters.length} personajes en este mundo` : "Esta historia aún no tiene personajes"}</span></div>
          <button className="button button-primary" onClick={onContinue}>Abrir contenido <span>→</span></button>
        </div>
        <div className="featured-caption"><span>{story?.title || "EF - MEMORIES"}</span><span>{chapters.length} capítulos</span></div>
      </section>
      <section className="world-pulse">
        <div className="pulse-heading"><div><span className="eyebrow">ESTADO DE ESTA HISTORIA</span><h2>El pulso del mundo</h2></div><button className="text-button" onClick={() => onSection("characters")}>Ver elenco <span>→</span></button></div>
        <div className="pulse-grid">
          <div className="pulse-card"><span className="pulse-glyph">◷</span><div><small>HORA DEL UNIVERSO</small><strong>{fictionalTime}</strong><p>Reloj narrativo del perfil local.</p></div></div>
          <div className="pulse-card"><span className="pulse-glyph">◉</span><div><small>PERSONAJES</small><strong>{characters.length}</strong><p>{characters[0] ? `${characters[0].name} · ${characters[0].place}` : "Añade el primer personaje"}</p></div></div>
          <div className="pulse-card"><span className="pulse-glyph">⌁</span><div><small>CAPÍTULOS</small><strong>{chapters.length}</strong><p>{latestChapter?.title || "Aún no hay capítulos"}</p></div></div>
        </div>
      </section>
      <section className="dashboard-bottom">
        <div className="activity-section">
          <div className="section-heading"><div><span className="eyebrow">ACTIVIDAD DEL MUNDO ACTIVO</span><h2>Lo último que ocurrió</h2></div><button className="text-button" onClick={() => onSection("vortex")}>Abrir Vortex <span>→</span></button></div>
          {latestPost ? <article className="story-activity"><strong>{latestPost.author}</strong><time>{latestPost.time}</time><p>{latestPost.text}</p></article> : latestChapter ? <article className="story-activity"><strong>{latestChapter.title}</strong><p>{latestChapter.content}</p></article> : <p className="empty-state">Todavía no hay actividad en esta historia.</p>}
        </div>
        <div className="quick-stats"><span className="eyebrow">CONTENIDO AISLADO</span><div className="stat-line"><span>Personajes</span><strong>{characters.length}</strong></div><div className="stat-line"><span>Capítulos</span><strong>{chapters.length}</strong></div><div className="stat-line"><span>Publicaciones Vortex</span><strong>{posts.length}</strong></div><button className="stats-link" onClick={onContinue}>Ver solo esta historia <span>↗</span></button></div>
      </section>
    </div>
  );
}
