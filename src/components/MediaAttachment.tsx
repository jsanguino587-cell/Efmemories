"use client";

import { useState, type ChangeEvent } from "react";
import Image from "next/image";

export type ImageAnalysis = { description: string; traits: string[] };

async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Usa una imagen PNG, JPEG o WebP.");
  }
  if (file.size > 12_000_000) throw new Error("La imagen original debe pesar menos de 12 MB.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1500 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Este navegador no pudo procesar la imagen.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.82));
  if (!blob) throw new Error("No se pudo comprimir la imagen.");
  if (blob.size > 1_500_000) throw new Error("La imagen comprimida supera 1,5 MB. Prueba con otra imagen.");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("No se pudo leer la imagen."));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(blob);
  });
}

export default function MediaAttachment({
  label,
  value,
  onChange,
  onAnalyze,
  onAnalysis,
  compact = false,
}: {
  label: string;
  value?: string;
  onChange: (image: string) => void;
  onAnalyze?: (image: string) => Promise<ImageAnalysis>;
  onAnalysis?: (analysis: ImageAnalysis) => void;
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNotice("");
    try {
      onChange(await compressImage(file));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo cargar la imagen.");
    }
  }

  async function analyze() {
    if (!value || !onAnalyze || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const analysis = await onAnalyze(value);
      onAnalysis?.(analysis);
      setNotice("Análisis listo. Revisa la descripción antes de guardarla.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo analizar la imagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`media-attachment ${compact ? "media-attachment-compact" : ""}`}>
      <span className="eyebrow">{label}</span>
      {value ? <Image className="media-attachment-preview" src={value} alt={`Vista previa: ${label.toLocaleLowerCase()}`} width={480} height={300} unoptimized/> : <div className="media-attachment-empty">Sin imagen</div>}
      <div className="media-attachment-actions">
        <label className="button button-outline media-upload-button">Cargar imagen<input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload}/></label>
        {value && <button className="button button-outline" type="button" onClick={() => onChange("")}>Quitar</button>}
        {value && onAnalyze && <button className="button button-primary" type="button" disabled={busy} onClick={() => void analyze()}>{busy ? "Analizando…" : "Analizar con IA"}</button>}
      </div>
      <small className="media-attachment-note">PNG, JPEG o WebP · hasta 1,5 MB al guardarse · analizar envía la imagen al proveedor configurado</small>
      {notice && <small className="media-attachment-notice" role="status">{notice}</small>}
    </div>
  );
}
