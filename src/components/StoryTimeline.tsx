"use client";

import { useState, type DragEvent, type FormEvent } from "react";
import type { StoryEvent, StoryEventCategory } from "@/lib/story-progression";

const categoryLabels: Record<StoryEventCategory, string> = {
  decision: "Decisión",
  character: "Personaje",
  memory: "Recuerdo",
  discovery: "Descubrimiento",
  milestone: "Hito",
  death: "Muerte",
  chapter: "Capítulo",
  scene: "Escena",
  dice: "Prueba",
  combat: "Combate",
};

export default function StoryTimeline({
  storyTitle,
  events,
  onCreate,
  onEdit,
  onDelete,
  onReorder,
}: {
  storyTitle: string;
  events: StoryEvent[];
  onCreate: (event: Omit<StoryEvent, "id" | "order" | "occurredAt" | "source">) => void;
  onEdit: (id: string, title: string, description: string) => void;
  onDelete: (id: string) => void;
  onReorder: (ids: string[]) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<StoryEventCategory>("milestone");
  const [editingId, setEditingId] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const sortedEvents = [...events].sort((first, second) => first.order - second.order);

  function submitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !description.trim()) return;
    onCreate({ title: title.trim(), description: description.trim(), category, characterNames: [] });
    setTitle("");
    setDescription("");
    setCategory("milestone");
  }

  function moveEvent(id: string, offset: number) {
    const from = sortedEvents.findIndex((event) => event.id === id);
    const to = from + offset;
    if (from < 0 || to < 0 || to >= sortedEvents.length) return;
    const reordered = [...sortedEvents];
    [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
    onReorder(reordered.map((event) => event.id));
  }

  function dropEvent(event: DragEvent<HTMLElement>, targetId: string) {
    event.preventDefault();
    const sourceId = event.dataTransfer.getData("text/plain");
    const from = sortedEvents.findIndex((item) => item.id === sourceId);
    const to = sortedEvents.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0 || from === to) return;
    const reordered = [...sortedEvents];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    onReorder(reordered.map((item) => item.id));
  }

  return (
    <div className="page-content story-timeline-page">
      <header className="timeline-heading"><div><span className="eyebrow">REGISTRO DE ACONTECIMIENTOS · {storyTitle.toUpperCase()}</span><h1>La línea de tu historia</h1><p>Recuerdos, decisiones y cambios que ya forman parte de este mundo.</p></div><span className="timeline-count">{events.length} sucesos</span></header>
      <section className="timeline-compose"><div><span className="eyebrow">AÑADIR A LA MEMORIA DEL MUNDO</span><h2>¿Qué ocurrió?</h2></div><form onSubmit={submitEvent}><label className="field-label">Acontecimiento<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} placeholder="Ej. Nadia revela lo que vio en el muelle" required/></label><label className="field-label">Tipo<select value={category} onChange={(event) => setCategory(event.target.value as StoryEventCategory)}>{Object.entries(categoryLabels).filter(([value]) => !["decision", "chapter", "character", "scene", "dice", "combat"].includes(value)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="field-label">Detalle<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} rows={3} placeholder="Quién estuvo presente y por qué importa..." required/></label><button className="button button-primary" type="submit" disabled={!title.trim() || !description.trim()}>Guardar acontecimiento</button></form></section>
      <section className="timeline-section"><div className="timeline-section-heading"><div><span className="eyebrow">{storyTitle.toUpperCase()}</span><h2>Sucesos en orden</h2></div><span>Arrastra para ordenar; usa ↑ y ↓ con teclado o móvil.</span></div>
        {sortedEvents.length ? <ol className="timeline-list">{sortedEvents.map((item, index) => <li key={item.id} className="timeline-item" draggable onDragStart={(event) => { event.dataTransfer.setData("text/plain", item.id); event.dataTransfer.effectAllowed = "move"; }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => dropEvent(event, item.id)}>
          <span className={`timeline-marker timeline-marker-${item.category}`} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><article className="timeline-entry">
            <div className="timeline-entry-meta"><span className={`timeline-category category-${item.category}`}>{categoryLabels[item.category]}</span><time dateTime={item.occurredAt}>{new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.occurredAt))}</time><span>{item.source === "automatic" ? "Registro automático" : "Registro manual"}</span></div>
            {editingId === item.id ? <form className="timeline-edit-form" onSubmit={(event) => { event.preventDefault(); onEdit(item.id, editTitle.trim(), editDescription.trim()); setEditingId(""); }}><input aria-label="Título del acontecimiento" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={100} required/><textarea aria-label="Detalle del acontecimiento" value={editDescription} onChange={(event) => setEditDescription(event.target.value)} maxLength={1000} rows={3} required/><div><button className="button button-primary" type="submit">Guardar</button><button className="button button-outline" type="button" onClick={() => setEditingId("")}>Cancelar</button></div></form> : <><h3>{item.title}</h3><p>{item.description}</p>{item.characterNames.length > 0 && <small>Personajes: {item.characterNames.join(", ")}</small>}</>}
            {editingId !== item.id && <div className="timeline-entry-actions"><button type="button" title="Mover arriba" aria-label={`Mover ${item.title} arriba`} disabled={index === 0} onClick={() => moveEvent(item.id, -1)}>↑</button><button type="button" title="Mover abajo" aria-label={`Mover ${item.title} abajo`} disabled={index === sortedEvents.length - 1} onClick={() => moveEvent(item.id, 1)}>↓</button><button type="button" onClick={() => { setEditingId(item.id); setEditTitle(item.title); setEditDescription(item.description); }}>Editar</button><button type="button" onClick={() => onDelete(item.id)}>Eliminar</button></div>}
          </article></li>)}</ol> : <div className="timeline-empty"><span>◇</span><h3>La historia todavía no deja huellas aquí.</h3><p>Las decisiones, capítulos y personajes que registres aparecerán en esta línea.</p></div>}
      </section>
    </div>
  );
}