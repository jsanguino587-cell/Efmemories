"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import MediaAttachment, { type ImageAnalysis } from "@/components/MediaAttachment";
import type { WorldAsset, WorldAssetKind } from "@/lib/interactive-story";

const assetKinds: { value: WorldAssetKind; label: string }[] = [
  { value: "place", label: "Lugar" },
  { value: "object", label: "Objeto" },
  { value: "animal", label: "Animal" },
  { value: "map", label: "Mapa" },
];

export default function WorldAssetLibrary({ assets, onAdd, onRemove, onAnalyzeImage }: {
  assets: WorldAsset[];
  onAdd: (asset: WorldAsset) => void;
  onRemove: (id: string) => void;
  onAnalyzeImage: (image: string, subject: string) => Promise<ImageAnalysis>;
}) {
  const [kind, setKind] = useState<WorldAssetKind>("place");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [visualTraits, setVisualTraits] = useState<string[]>([]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    onAdd({ id: `asset-${Date.now()}`, kind, name: name.trim(), description: description.trim(), image, visualTraits, createdAt: new Date().toISOString() });
    setName("");
    setDescription("");
    setImage("");
    setVisualTraits([]);
  }

  return (
    <section className="world-assets">
      <div className="story-panel-heading"><div><span className="eyebrow">ARCHIVO VISUAL</span><h2>Lugares y objetos</h2></div><span className="chapter-count">{assets.length} recursos</span></div>
      <form className="world-asset-form" onSubmit={submit}>
        <div className="authoring-fields-grid">
          <label>Tipo<select value={kind} onChange={(event) => setKind(event.target.value as WorldAssetKind)}>{assetKinds.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label>Nombre<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder={kind === "animal" ? "Ej. Bruma, la perra guía" : "Ej. Faro de la costa"} required/></label>
        </div>
        <label>Descripción<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} maxLength={5000} placeholder="Detalles conocidos y relación con la historia"/></label>
        <MediaAttachment label={`Imagen · ${assetKinds.find((item) => item.value === kind)?.label.toLocaleLowerCase()}`} value={image} onChange={setImage} onAnalyze={(source) => onAnalyzeImage(source, `${assetKinds.find((item) => item.value === kind)?.label} ${name || "sin nombre"}`)} onAnalysis={(analysis) => { setDescription(analysis.description); setVisualTraits(analysis.traits); }}/>
        {visualTraits.length > 0 && <p className="world-asset-traits">Rasgos visuales: {visualTraits.join(" · ")}</p>}
        <button className="button button-primary" type="submit" disabled={!name.trim()}>Añadir al mundo</button>
      </form>
      {assets.length > 0 && <div className="world-asset-list">{assets.map((asset) => <article className="world-asset-entry" key={asset.id}>
        {asset.image && <Image src={asset.image} alt={asset.name} width={480} height={300} unoptimized/>}
        <div><span className="eyebrow">{assetKinds.find((item) => item.value === asset.kind)?.label}</span><h3>{asset.name}</h3>{asset.description && <p>{asset.description}</p>}{asset.visualTraits.length > 0 && <small>{asset.visualTraits.join(" · ")}</small>}</div>
        <button type="button" className="text-button" onClick={() => onRemove(asset.id)} aria-label={`Quitar ${asset.name}`}>Quitar</button>
      </article>)}</div>}
    </section>
  );
}
