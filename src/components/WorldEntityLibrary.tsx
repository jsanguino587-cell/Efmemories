"use client";

import { useState, type FormEvent } from "react";
import type { StoryEntityState, VehicleDetails, WorldObject, WorldObjectKind } from "@/lib/interactive-story";

const kinds: { value: WorldObjectKind; label: string }[] = [
  { value: "document", label: "Documento" },
  { value: "key", label: "Llave" },
  { value: "weapon", label: "Arma" },
  { value: "tool", label: "Herramienta" },
  { value: "medicine", label: "Medicina" },
  { value: "relic", label: "Reliquia" },
  { value: "clothing", label: "Ropa" },
  { value: "food", label: "Alimento" },
  { value: "container", label: "Contenedor" },
  { value: "animal", label: "Animal" },
  { value: "vehicle", label: "Vehículo" },
  { value: "evidence", label: "Evidencia" },
  { value: "item", label: "Objeto" },
];

export type WorldObjectDraft = {
  object: WorldObject;
  ownerCharacterName?: string;
  vehicle?: Omit<VehicleDetails, "vehicleObjectId" | "condition" | "ownerCharacterName">;
};

export default function WorldEntityLibrary({ entities, characterNames, onAdd, onRemove }: {
  entities: StoryEntityState;
  characterNames: string[];
  onAdd: (draft: WorldObjectDraft) => void;
  onRemove: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<WorldObjectKind>("item");
  const [description, setDescription] = useState("");
  const [ownerCharacterName, setOwnerCharacterName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [color, setColor] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    const id = `object-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const object: WorldObject = {
      id,
      kind,
      name: cleanName,
      description: description.trim(),
      quantity: Math.max(1, Math.min(999, quantity)),
      state: "good",
      visualTraits: [],
      ownerCharacterName: ownerCharacterName || undefined,
      source: "user",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onAdd({
      object,
      ownerCharacterName: ownerCharacterName || undefined,
      ...(kind === "vehicle" ? { vehicle: { brand: brand || undefined, model: model || undefined, year: year || undefined, color: color || undefined, passengerNames: [] } } : {}),
    });
    setName("");
    setDescription("");
    setQuantity(1);
    setBrand("");
    setModel("");
    setYear("");
    setColor("");
  }

  const allObjects = entities.objects;

  return (
    <section className="world-entities">
      <div className="story-panel-heading"><div><span className="eyebrow">INVENTARIO DEL CANON</span><h2>Objetos y pertenencias</h2></div><span className="chapter-count">{allObjects.length} elementos</span></div>
      <form className="world-entity-form" onSubmit={submit}>
        <div className="authoring-fields-grid">
          <label>Tipo<select value={kind} onChange={(event) => setKind(event.target.value as WorldObjectKind)}>{kinds.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}</select></label>
          <label>Nombre<input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="Ej. Libreta de Abril" required/></label>
          <label>Propietario<select value={ownerCharacterName} onChange={(event) => setOwnerCharacterName(event.target.value)}><option value="">Sin asignar</option>{characterNames.map((characterName) => <option key={characterName} value={characterName}>{characterName}</option>)}</select></label>
          <label>Cantidad<input type="number" min={1} max={999} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}/></label>
        </div>
        {kind === "vehicle" && <div className="authoring-fields-grid"><label>Marca<input value={brand} onChange={(event) => setBrand(event.target.value)} maxLength={80}/></label><label>Modelo<input value={model} onChange={(event) => setModel(event.target.value)} maxLength={80}/></label><label>Año<input value={year} onChange={(event) => setYear(event.target.value)} maxLength={20}/></label><label>Color<input value={color} onChange={(event) => setColor(event.target.value)} maxLength={50}/></label></div>}
        <label>Descripción<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} rows={3} placeholder="Estado, importancia y dónde se encuentra"/></label>
        <button className="button button-primary" type="submit" disabled={!name.trim()}>Añadir al inventario del mundo</button>
      </form>
      {allObjects.length > 0 ? <div className="world-entity-list">{allObjects.map((object) => {
        const vehicle = entities.vehicles.find((entry) => entry.vehicleObjectId === object.id);
        const inventoryOwners = Object.entries(entities.inventories).flatMap(([owner, entries]) => entries.some((entry) => entry.objectId === object.id) ? [owner] : []);
        return <article className="world-entity-row" key={object.id}>
          <div className="world-entity-symbol">{object.kind === "vehicle" ? "↗" : object.kind === "document" ? "▤" : object.kind === "key" ? "⌑" : "◇"}</div>
          <div className="world-entity-copy"><span className="eyebrow">{kinds.find((entry) => entry.value === object.kind)?.label || object.kind}{object.source === "analysis" ? " · ANALIZADO" : object.source === "migration" ? " · MIGRADO" : object.source === "scene" ? " · ESCENA" : " · USUARIO"}</span><h3>{object.name}</h3>{object.description && <p>{object.description}</p>}{vehicle && <small>{[vehicle.brand, vehicle.model, vehicle.year, vehicle.color].filter(Boolean).join(" · ")}</small>}<small>Estado: {object.state} · Cantidad: {object.quantity} · {object.ownerCharacterName ? `Propiedad de ${object.ownerCharacterName}` : "Sin propietario"}{inventoryOwners.length ? ` · En inventario: ${inventoryOwners.join(", ")}` : ""}</small>{object.evidence && <small>Fuente: «{object.evidence}»</small>}</div>
          <button type="button" className="text-button" onClick={() => onRemove(object.id)} aria-label={`Eliminar ${object.name}`}>Quitar</button>
        </article>;
      })}</div> : <p className="empty-state">Los objetos extraídos de la historia y los que añadas aparecerán aquí.</p>}
    </section>
  );
}
