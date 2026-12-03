"use client";

import { FormEvent, useState } from "react";

type Comment = { id: number; author: string; text: string; time: string };
type Post = {
  id: number;
  author: string;
  handle: string;
  initials: string;
  text: string;
  time: string;
  likes: number;
  liked: boolean;
  image?: string;
  comments?: Comment[];
  shares?: number;
};
type Tab = "for-you" | "following" | "trending";

export default function VortexBoard({
  posts,
  draft,
  setDraft,
  onPublish,
  onLike,
  onReply,
  onShare,
  onOpenCharacter,
  storyTitle,
  displayName,
  username,
  characters,
}: {
  posts: Post[];
  draft: string;
  setDraft: (value: string) => void;
  onPublish: (event: FormEvent<HTMLFormElement>) => void;
  onLike: (id: number) => void;
  onReply: (id: number, text: string) => void;
  onShare: (id: number) => void;
  onOpenCharacter: (name: string) => void;
  storyTitle: string;
  displayName: string;
  username: string;
  characters: { name: string; place: string; initials: string }[];
}) {
  const [tab, setTab] = useState<Tab>("for-you");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [hiddenPosts, setHiddenPosts] = useState<number[]>([]);
  const [showOnline, setShowOnline] = useState(false);
  const visiblePosts = posts
    .filter((post) => !hiddenPosts.includes(post.id))
    .filter((post) => tab !== "following" || post.author !== displayName)
    .sort((left, right) => tab === "trending" ? right.likes - left.likes : right.id - left.id);
  const trends = [...posts].sort((left, right) => right.likes - left.likes).slice(0, 3);

  function submitReply(event: FormEvent<HTMLFormElement>, postId: number) {
    event.preventDefault();
    const text = replyDraft.trim();
    if (!text) return;
    onReply(postId, text);
    setReplyDraft("");
    setReplyTo(null);
  }

  return (
    <div className="page-content vortex-page">
      <div className="vortex-heading">
        <div><span className="eyebrow">{storyTitle} · RED LOCAL</span><h1>Vortex<span>®</span></h1><p>Lo que el mundo dice cuando tú no estás mirando.</p></div>
        <button className="button button-outline" onClick={() => setShowOnline((visible) => !visible)}>◉ <span>{showOnline ? "Ocultar actividad" : `${characters.length} personajes`}</span></button>
      </div>
      {showOnline && <div className="online-strip">{characters.length ? characters.map((character) => <button key={character.name} onClick={() => onOpenCharacter(character.name)}>{character.name} · {character.place}</button>) : <span className="empty-state">Esta historia todavía no tiene personajes.</span>}</div>}
      <div className="vortex-layout">
        <section className="vortex-feed">
          <div className="vortex-tabs">
            <button className={tab === "for-you" ? "selected" : ""} onClick={() => setTab("for-you")}>Para ti</button>
            <button className={tab === "following" ? "selected" : ""} onClick={() => setTab("following")}>Siguiendo</button>
            <button className={tab === "trending" ? "selected" : ""} onClick={() => setTab("trending")}>Tendencias</button>
            <span className="feed-live"><i className="status-dot"/> EN VIVO</span>
          </div>
          <form className="post-composer" onSubmit={onPublish}>
            <div className="avatar avatar-user">{displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</div>
            <div className="post-input"><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={`¿Qué está pasando en ${storyTitle}?`} rows={2}/><div><span>Publicación pública · {storyTitle} · @{username}</span><button type="submit" disabled={!draft.trim()}>Publicar <span>↗</span></button></div></div>
          </form>
          {visiblePosts.length === 0 ? <p className="empty-state">No hay publicaciones en esta vista todavía.</p> : visiblePosts.map((post) => {
            const tone = post.author === "Mara Vey" ? "mara" : post.author === "Ivo Salcedo" ? "ivo" : post.author === "Nadia Sol" ? "nadia" : "user";
            return (
              <article className="social-post" key={post.id}>
                <div className={`avatar avatar-${tone}`}>{post.initials}</div>
                <div className="social-post-content">
                  <div className="post-byline"><div><strong>{post.author}</strong><span>{post.handle}</span><time>· {post.time}</time></div><button aria-label={`Ocultar publicación de ${post.author}`} title="Ocultar publicación" onClick={() => setHiddenPosts((current) => [...current, post.id])}>···</button></div>
                  <p>{post.text}</p>
                  {post.image && <div className="post-image" style={{ backgroundImage: `url("${post.image}")` }}/ >}
                  <div className="post-actions">
                    <button className={post.liked ? "liked" : ""} onClick={() => onLike(post.id)} aria-label="Me gusta">♡ <span>{post.likes}</span></button>
                    <button onClick={() => { setReplyTo(replyTo === post.id ? null : post.id); setReplyDraft(""); }}>◯ <span>Responder · {post.comments?.length ?? 0}</span></button>
                    <button onClick={() => onShare(post.id)}>↗ <span>Compartir · {post.shares ?? 0}</span></button>
                    <span className="post-location">⌁ {storyTitle}</span>
                  </div>
                  {replyTo === post.id && <form className="reply-composer" onSubmit={(event) => submitReply(event, post.id)}><input autoFocus value={replyDraft} onChange={(event) => setReplyDraft(event.target.value)} placeholder={`Responder a ${post.author}`} aria-label="Escribe una respuesta"/><button type="submit" disabled={!replyDraft.trim()}>Enviar</button></form>}
                  {(post.comments ?? []).map((comment) => <div className="post-comment" key={comment.id}><strong>{comment.author}</strong><span>{comment.text}</span><time>{comment.time}</time></div>)}
                </div>
              </article>
            );
          })}
        </section>
        <aside className="vortex-aside">
          <section className="aside-panel"><span className="eyebrow">TENDENCIAS LOCALES</span>{trends.map((post) => <button className="trend-item" key={post.id} onClick={() => setTab("trending")}><strong>{post.author}</strong><span>{post.text.slice(0, 72)}</span><small>{post.likes} reacciones</small></button>)}<button className="text-button" onClick={() => setTab("trending")}>Ver tendencias →</button></section>
          <section className="aside-panel"><span className="eyebrow">PERSONAJES DE ESTA HISTORIA</span>{characters.length ? characters.map((character) => <button className="active-person" key={character.name} onClick={() => onOpenCharacter(character.name)}><span className="avatar avatar-user">{character.initials}</span><span><strong>{character.name}</strong><small>En {character.place}</small></span></button>) : <p className="empty-state">No hay elenco todavía.</p>}</section>
        </aside>
      </div>
    </div>
  );
}
