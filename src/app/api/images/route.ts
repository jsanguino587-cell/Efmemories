import { NextResponse } from "next/server";

export async function GET() {
  const configured = Boolean((process.env.OPENAI_IMAGE_API_KEY || process.env.OPENAI_API_KEY)?.trim());
  return NextResponse.json({ configured }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "El cuerpo debe ser JSON válido." }, { status: 400 });
  }

  const prompt = body && typeof body === "object" && "prompt" in body ? (body as { prompt?: unknown }).prompt : undefined;
  const suppliedApiKey = body && typeof body === "object" && "apiKey" in body && typeof (body as { apiKey?: unknown }).apiKey === "string"
    ? (body as { apiKey: string }).apiKey.trim()
    : "";
  if (typeof prompt !== "string" || prompt.trim().length < 8 || prompt.length > 4000) {
    return NextResponse.json({ error: "Describe la portada en 8 a 4000 caracteres." }, { status: 400 });
  }
  if (suppliedApiKey.length > 500) {
    return NextResponse.json({ error: "La clave de imágenes no es válida." }, { status: 400 });
  }

  const apiKey = suppliedApiKey || (process.env.OPENAI_IMAGE_API_KEY || process.env.OPENAI_API_KEY)?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "Pega y guarda una clave de OpenAI en Ajustes o configura OPENAI_IMAGE_API_KEY en el servidor." }, { status: 503 });
  }

  try {
    const upstream = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_IMAGE_MODEL?.trim() || "gpt-image-1",
        prompt: prompt.trim(),
        size: "1024x1536",
        quality: "medium",
        output_format: "png",
      }),
      signal: AbortSignal.timeout(90000),
      cache: "no-store",
    });
    const result = await upstream.json().catch(() => null) as {
      data?: { b64_json?: string }[];
      error?: { message?: string };
    } | null;

    if (!upstream.ok) {
      return NextResponse.json({ error: result?.error?.message || `El proveedor de imágenes respondió ${upstream.status}.` }, { status: 502 });
    }
    const image = result?.data?.[0]?.b64_json;
    if (!image) return NextResponse.json({ error: "El proveedor no devolvió una imagen." }, { status: 502 });
    return NextResponse.json({ image: `data:image/png;base64,${image}` }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError" ? "La generación de imagen tardó demasiado." : "No se pudo conectar con el proveedor de imágenes.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
