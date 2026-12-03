"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import CharacterChat from "@/components/CharacterChat";
import CharacterRoster from "@/components/CharacterRoster";
import VortexBoard from "@/components/VortexBoard";
import StoryLibrary from "@/components/StoryLibrary";
import WorkspaceSettings from "@/components/WorkspaceSettings";
import StoryMapExplorer from "@/components/StoryMapExplorer";
import LocalAuthGate from "@/components/LocalAuthGate";
import StoryOverview from "@/components/StoryOverview";
import StoryCreator, { type StoryDraft } from "@/components/StoryCreator";
import CharacterCreator, { type CharacterDraft } from "@/components/CharacterCreator";
import WorldDashboard from "@/components/WorldDashboard";
import GettingStartedPanel from "@/components/GettingStartedPanel";
import { loadLocalSecret, loadLocalState, saveLocalState, type LocalProfile } from "@/lib/local-auth";
import StoryPlay from "@/components/StoryPlay";
import StoryTimeline from "@/components/StoryTimeline";
import WorldEntityLibrary, { type WorldObjectDraft } from "@/components/WorldEntityLibrary";
import type { ImageAnalysis } from "@/components/MediaAttachment";
import { awardProgression, emptyCharacterProgress, type StoryEvent } from "@/lib/story-progression";
import { emptyStoryEntityState, emptyStoryPlayState, migrateInventoryStrings, parseInteractiveScene, resolveAttributeCheck, resolveCombatTurn, type CharacterSnapshot, type CombatState, type InteractiveChoice, type NewCharacterCandidate, type StoryEntityState, type StoryPlayState, type WorldAsset, type WorldObject, type WorldObjectKind, type WorldObjectState } from "@/lib/interactive-story";
import { defaultMapPlacesEndpoint, defaultMapSatelliteUrl, defaultMapTileUrl, normalizeMaptilerKey, type NearbyPlace, type StoryMapResearch } from "@/lib/geographic-context";

type Section = "home" | "story" | "map" | "play" | "timeline" | "chat" | "characters" | "vortex" | "library" | "settings";
type CharacterName = string;
type Provider = "openai" | "openrouter" | "groq" | "deepseek" | "gemini";
type Message = { role: "user" | "assistant"; content: string; time: string };
type Story = { id: string; title: string; genre: string; description: string; image: string; archived?: boolean; createdByUser?: boolean; categories?: string[]; era?: string; tone?: string; narrativeMode?: string; difficulty?: string; worldRules?: string; playerGoal?: string };
type PostComment = { id: number; author: string; text: string; time: string };
type Post = { id: number; author: string; handle: string; initials: string; text: string; time: string; likes: number; liked: boolean; image?: string; comments?: PostComment[]; shares?: number };
type Settings = { provider: Provider; model: string; universeName: string; fictionalDate: string; fictionalTime: string; advanceBackground: boolean; privateUniverse: boolean; narrativePerson: "first" | "second" | "third"; addressMode: "tu" | "usted" | "name"; addressName: string; mapTileUrl: string; mapSatelliteUrl: string; mapPlacesEndpoint: string };
type CharacterProfile = { initials: string; role: string; place: string; mood: string; intro: string; reply: string; confidence?: number; detail?: string; image?: string; status?: "active" | "discovered"; linkedCharacter?: string; category?: string; age?: string; appearance?: string; backstory?: string; personality?: string[]; values?: string[]; fears?: string; strengths?: string[]; goals?: string[]; skills?: string[]; inventory?: string[]; attributes?: Record<string, number> };
type ExtractedCharacter = { name?: string; role?: string; category?: string; place?: string; mood?: string; age?: string; appearance?: string; backstory?: string; personality?: string[]; values?: string[]; fears?: string; strengths?: string[]; goals?: string[]; skills?: string[]; inventory?: string[]; attributes?: Record<string, number> };
type ExtractedWorldObject = { name?: string; kind?: string; description?: string; quantity?: number; ownerCharacterName?: string; custodyCharacterName?: string; locationName?: string; state?: string; condition?: string; evidence?: string; brand?: string; model?: string; year?: string; registration?: string; color?: string; capacity?: number; fuel?: string; driverCharacterName?: string; passengerNames?: string[] };
type StoryChapter = { id: string; title: string; content: string; createdAt: string };
type StoryContent = { characters: Record<CharacterName, CharacterProfile>; conversations: Record<CharacterName, Message[]>; posts: Post[]; chapters: StoryChapter[]; events: StoryEvent[]; playerCharacter: CharacterName; progression: Record<CharacterName, ReturnType<typeof emptyCharacterProgress>>; play?: StoryPlayState; assets?: WorldAsset[]; entities?: StoryEntityState; mapResearch?: StoryMapResearch };

const covers = [
  "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1400&q=85",
  "https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1000&q=80",
  "https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1000&q=80",
];
const initialStories: Story[] = [
  { id: "story-echo", title: "El eco de los ausentes", genre: "MISTERIO · DRAMA", description: "Una llamada a medianoche. Una ciudad que guarda cada secreto bajo la lluvia.", image: covers[0] },
  { id: "story-winter", title: "Donde termina el invierno", genre: "FANTASÍA · AVENTURA", description: "Al norte del mapa, el deshielo trae algo que debió quedarse enterrado.", image: covers[1] },
];
const initialPosts: Post[] = [
  { id: 1, author: "Mara Vey", handle: "@maravey", initials: "MV", text: "Hay noches en que la ciudad parece contener la respiración. Esta es una de ellas.", time: "hace 8 min · Puerto Umbral", likes: 18, liked: false, image: covers[0] },
  { id: 2, author: "Ivo Salcedo", handle: "@ivosalcedo", initials: "IS", text: "Cerraron el puente otra vez. Si alguien sabe qué está pasando, escribidme por privado.", time: "hace 26 min · Distrito Norte", likes: 7, liked: false },
  { id: 3, author: "Nadia Sol", handle: "@nadiasol", initials: "NS", text: "El café sigue abierto. La luz va y viene, pero el café no falla.", time: "hace 1 h · Café Orilla", likes: 31, liked: false },
];
const providerNames: Record<Provider, string> = { openai: "OpenAI", openrouter: "OpenRouter", groq: "Groq", deepseek: "DeepSeek", gemini: "Gemini" };
const modelDefaults: Record<Provider, string> = { openai: "gpt-4o-mini", openrouter: "openai/gpt-4o-mini", groq: "llama-3.3-70b-versatile", deepseek: "deepseek-chat", gemini: "gemini-2.5-flash" };
const providerSecretNames: Record<Provider, string> = { openai: "OPENAI_API_KEY", openrouter: "OPENROUTER_API_KEY", groq: "GROQ_API_KEY", deepseek: "DEEPSEEK_API_KEY", gemini: "GEMINI_API_KEY" };
const initialCharacterProfiles: Record<CharacterName, CharacterProfile> = {
  "Mara Vey": { initials: "MV", role: "Propietaria del Café Orilla", place: "Café Orilla", mood: "Inquieta", intro: "Mara da vueltas a una taza ya fría; cuando te ve, su expresión cambia apenas un instante. «Pensé que no vendrías», dice. No suena enfadada. Suena cansada.", reply: "Mara te observa en silencio un par de segundos. Afuera, un trueno hace vibrar los cristales. «Puede ser», responde al fin. «Pero antes dime qué viste en el muelle.»" },
  "Ivo Salcedo": { initials: "IS", role: "Fotógrafo local", place: "Puente Norte", mood: "Alerta", intro: "Ivo revisa una foto en la pantalla de su cámara. Al notar que llegaste, guarda la cámara bajo el abrigo. «No esperaba compañía aquí arriba.»", reply: "Ivo mira hacia el extremo cerrado del puente. «Las luces se apagaron antes de que oyéramos el ruido. Eso es todo lo que sé.»" },
  "Nadia Sol": { initials: "NS", role: "Turno de noche · Café Orilla", place: "Café Orilla", mood: "Serena", intro: "Nadia seca una taza detrás de la barra. Te reconoce y deja preparada una silla junto a la ventana. «Lo de siempre?», pregunta con una sonrisa tranquila.", reply: "Nadia deja el paño a un lado. «Vi a alguien pasar por el callejón, pero estaba lloviendo demasiado para distinguir quién era.»" },
};
const initialConversations: Record<CharacterName, Message[]> = {
  "Mara Vey": [{ role: "assistant", content: `La lluvia lleva horas golpeando los ventanales del Café Orilla. ${initialCharacterProfiles["Mara Vey"].intro}`, time: "21:42" }],
  "Ivo Salcedo": [{ role: "assistant", content: initialCharacterProfiles["Ivo Salcedo"].intro, time: "21:31" }],
  "Nadia Sol": [{ role: "assistant", content: initialCharacterProfiles["Nadia Sol"].intro, time: "20:58" }],
};
const initialStoryContents: Record<string, StoryContent> = {
  "story-echo": {
    characters: initialCharacterProfiles,
    conversations: initialConversations,
    posts: initialPosts,
    chapters: [{ id: "echo-chapter-1", title: "La llamada del muelle", content: "A las 00:17, una llamada interrumpe la tormenta. La voz al otro lado solo alcanza a decir el nombre de Mara antes de que la línea se corte.", createdAt: "2026-10-16T21:42:00.000Z" }],
    events: [],
    playerCharacter: "",
    progression: {},
    play: emptyStoryPlayState(),
    assets: [],
  },
  "story-winter": {
    characters: {},
    conversations: {},
    posts: [],
    chapters: [{ id: "winter-chapter-1", title: "El deshielo", content: "Al norte del mapa, la nieve empieza a ceder. Bajo el hielo aparece una señal que no figura en ningún mapa de la región.", createdAt: "2026-10-16T08:00:00.000Z" }],
    events: [],
    playerCharacter: "",
    progression: {},
    play: emptyStoryPlayState(),
    assets: [],
  },
};
const emptyStoryContent = (): StoryContent => ({ characters: {}, conversations: {}, posts: [], chapters: [], events: [], playerCharacter: "", progression: {}, play: emptyStoryPlayState(), assets: [], entities: emptyStoryEntityState() });
const normalizeStoryContent = (content?: Partial<StoryContent>): StoryContent => {
  let entities = content?.entities ?? emptyStoryEntityState();
  for (const [characterName, profile] of Object.entries(content?.characters ?? {})) {
    entities = migrateInventoryStrings(characterName, profile.inventory, entities);
  }
  return {
  characters: content?.characters ?? {},
  conversations: content?.conversations ?? {},
  posts: content?.posts ?? [],
  chapters: content?.chapters ?? [],
  events: content?.events ?? (content?.chapters ?? []).map((chapter, index) => ({ id: `legacy-${chapter.id}`, category: "chapter" as const, title: chapter.title, description: chapter.content.slice(0, 1000), characterNames: [], occurredAt: chapter.createdAt, order: index, source: "automatic" as const })),
  playerCharacter: content?.playerCharacter ?? "",
  progression: content?.progression ?? {},
  assets: content?.assets ?? [],
  entities,
    mapResearch: content?.mapResearch,
  play: {
    ...emptyStoryPlayState(),
    ...content?.play,
    scenes: content?.play?.scenes ?? [],
    turns: content?.play?.turns ?? [],
    dismissedCharacterNames: content?.play?.dismissedCharacterNames ?? [],
    evolution: content?.play?.evolution ?? {},
  },
  };
};
function snapshotCharacter(profile: CharacterProfile): CharacterSnapshot {
  return {
    role: profile.role,
    age: profile.age,
    place: profile.place,
    mood: profile.mood,
    appearance: profile.appearance,
    personality: [...(profile.personality ?? [])],
    values: [...(profile.values ?? [])],
    strengths: [...(profile.strengths ?? [])],
    fears: profile.fears,
    goals: [...(profile.goals ?? [])],
    skills: [...(profile.skills ?? [])],
    inventory: [...(profile.inventory ?? [])],
    attributes: profile.attributes ? { ...profile.attributes } : {},
  };
}
function applyCharacterDiscovery(profile: CharacterProfile, field: string, value: string): CharacterProfile {
  const key = field.toLocaleLowerCase();
  if (["origin", "originplace", "location"].includes(key)) return { ...profile, place: value };
  if (key === "age") return { ...profile, age: value };
  if (["role", "occupation"].includes(key)) return { ...profile, role: value };
  if (key === "appearance") return { ...profile, appearance: value };
  if (key === "backstory") return { ...profile, backstory: [profile.backstory, value].filter(Boolean).join("\n") };
  if (key === "personality") return { ...profile, personality: [...new Set([...(profile.personality ?? []), ...value.split(/[,;·]/).map((item) => item.trim()).filter(Boolean)])] };
  if (key === "values") return { ...profile, values: [...new Set([...(profile.values ?? []), ...value.split(/[,;·]/).map((item) => item.trim()).filter(Boolean)])] };
  if (key === "goals") return { ...profile, goals: [...new Set([...(profile.goals ?? []), ...value.split(/[,;·]/).map((item) => item.trim()).filter(Boolean)])] };
  if (key === "skills") return { ...profile, skills: [...new Set([...(profile.skills ?? []), ...value.split(/[,;·]/).map((item) => item.trim()).filter(Boolean)])] };
  return profile;
}
function makeStoryEvent(events: StoryEvent[], details: Omit<StoryEvent, "id" | "order" | "occurredAt" | "source">, source: StoryEvent["source"] = "automatic"): StoryEvent {
  const timestamp = Date.now();
  return { ...details, id: `event-${timestamp}-${Math.random().toString(36).slice(2, 8)}`, order: events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1, occurredAt: new Date(timestamp).toISOString(), source };
}
const navigation: { title: string; items: { id: Section; label: string; icon: string; badge?: string }[] }[] = [
  { title: "UNIVERSO", items: [{ id: "home", label: "Inicio", icon: "⌂" }, { id: "story", label: "Historia", icon: "◉" }, { id: "map", label: "Mapa", icon: "⌖" }, { id: "play", label: "Jugar", icon: "▷" }, { id: "timeline", label: "Cronología", icon: "⌁" }, { id: "characters", label: "Personajes", icon: "♙" }, { id: "settings", label: "Ajustes", icon: "⚙" }] },
  { title: "COMUNIDAD", items: [{ id: "vortex", label: "Vortex", icon: "◌", badge: "3" }, { id: "library", label: "Biblioteca", icon: "▤" }] },
];
const sections: Record<Section, string> = { home: "Inicio", story: "Historia", map: "Mapa", play: "Jugar", timeline: "Cronología", chat: "Conversación", characters: "Personajes", vortex: "Vortex", library: "Biblioteca", settings: "Ajustes" };
const clock = () => new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
const describeRequestError = (error: unknown) => error instanceof TypeError && /fetch/i.test(error.message)
  ? `No se pudo conectar con el servidor EF en ${window.location.origin}. Comprueba que Next siga en ejecución, recarga la app y abre esa misma dirección desde el teléfono usando la IP del equipo y la misma red Wi-Fi.`
  : error instanceof Error ? error.message : "Error de conexión";

async function fetchNarrative(body: unknown): Promise<{ response: Response; result: { reply?: string; error?: string; provider?: string } }> {
  const response = await fetch("/api/narrative", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
    cache: "no-store",
  });
  const text = await response.text();
  let result: { reply?: string; error?: string; provider?: string } = {};
  try {
    result = text ? JSON.parse(text) as { reply?: string; error?: string; provider?: string } : {};
  } catch {
    result = { error: `EF respondió sin JSON válido (HTTP ${response.status}). Recarga la página y confirma que estás abriendo el servidor Next actualizado.` };
  }
  return { response, result };
}

async function analyzeImageWithAI(image: string, subject: string, settings: Settings): Promise<ImageAnalysis> {
  const { response, result } = await fetchNarrative({ action: "analyze-image", provider: settings.provider, model: settings.model, apiKey: loadLocalSecret(providerSecretNames[settings.provider]), image, subject });
  if (!response.ok || !result.reply) throw new Error(result.error || "No se pudo analizar la imagen.");
  const strippedReply = result.reply.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const jsonStart = strippedReply.indexOf("{");
  const jsonEnd = strippedReply.lastIndexOf("}");
  const jsonText = jsonStart >= 0 && jsonEnd > jsonStart ? strippedReply.slice(jsonStart, jsonEnd + 1) : strippedReply;
  const parsed = JSON.parse(jsonText) as { description?: unknown; traits?: unknown };
  if (typeof parsed.description !== "string") throw new Error("El análisis de imagen no tiene un formato válido.");
  return { description: parsed.description.slice(0, 4000), traits: Array.isArray(parsed.traits) ? parsed.traits.filter((trait): trait is string => typeof trait === "string").slice(0, 20) : [] };
}

async function interpretMapWithAI(places: NearbyPlace[], radius: number, settings: Settings): Promise<string> {
  const normalizedPlaces = places.slice(0, 60).flatMap((place) => {
    if (typeof place.name !== "string" || !place.name.trim()) return [];
    const distance = Number.isFinite(place.distance) ? Math.max(0, Math.round(place.distance)) : 0;
    return [{
      name: place.name.trim().slice(0, 160),
      category: typeof place.category === "string" && place.category.trim() ? place.category.trim().slice(0, 80) : "Lugar",
      detail: typeof place.detail === "string" ? place.detail.trim().slice(0, 180) : "",
      distance,
    }];
  });
  if (!normalizedPlaces.length) throw new Error("No hay lugares válidos para interpretar.");
  const gameContext = JSON.stringify({ radius, places: normalizedPlaces });
  const { response, result } = await fetchNarrative({ action: "analyze-map", provider: settings.provider, model: settings.model, apiKey: loadLocalSecret(providerSecretNames[settings.provider]), gameContext });
  if (!response.ok || !result.reply) throw new Error(result.error || "No se pudo interpretar el entorno.");
  const parsed = JSON.parse(result.reply.replace(/^```(?:json)?\s*|\s*```$/g, "")) as { summary?: unknown };
  if (typeof parsed.summary !== "string" || !parsed.summary.trim()) throw new Error("El análisis geográfico no devolvió un resumen válido.");
  return parsed.summary.trim().slice(0, 3000);
}

export default function Home() {
  return <LocalAuthGate>{(profile, onLogout) => <Workspace profile={profile} onLogout={onLogout}/>}</LocalAuthGate>;
}

function Workspace({ profile, onLogout }: { profile: LocalProfile; onLogout: () => void }) {
  const [section, setSection] = useState<Section>("home");
  const [stories, setStories] = useState(initialStories);
  const [activeStoryId, setActiveStoryId] = useState(initialStories[0].id);
  const [storyContents, setStoryContents] = useState(initialStoryContents);
  const activeStoryContent = storyContents[activeStoryId] ?? emptyStoryContent();
  const { posts, characters, conversations } = activeStoryContent;
  const [activeCharacter, setActiveCharacter] = useState<CharacterName>("Mara Vey");
  const messages = conversations[activeCharacter] ?? [];
  const [settings, setSettings] = useState<Settings>({ provider: "openai", model: "gpt-4o-mini", universeName: "Puerto Umbral", fictionalDate: "2026-10-16", fictionalTime: "21:42", advanceBackground: false, privateUniverse: true, narrativePerson: "second", addressMode: "tu", addressName: "lector", mapTileUrl: defaultMapTileUrl, mapSatelliteUrl: defaultMapSatelliteUrl, mapPlacesEndpoint: defaultMapPlacesEndpoint });
  const [hydrated, setHydrated] = useState(false);
  const [draft, setDraft] = useState("");
  const [postDraft, setPostDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [gameBusy, setGameBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [providerVerified, setProviderVerified] = useState(false);
  const [modal, setModal] = useState(false);
  const [characterModal, setCharacterModal] = useState(false);

  useEffect(() => {
    async function hydrateWorkspace() {
      try {
        type SavedWorkspace = Partial<{ stories: Story[]; activeStoryId: string; storyContents: Record<string, StoryContent>; posts: Post[]; characters: Record<CharacterName, CharacterProfile>; conversations: Record<CharacterName, Message[]>; messages: Message[]; activeCharacter: CharacterName; settings: Settings }>;
        let data = loadLocalState<SavedWorkspace>("workspace");
        const legacy = !data ? localStorage.getItem("ef-memories-state") : null;
        if (!data && legacy) data = JSON.parse(legacy) as SavedWorkspace;
        if (data) {
          if (data.stories) setStories(data.stories.map((story, index) => ({ ...story, id: story.id || `legacy-story-${index}` })));
          if (data.activeStoryId) setActiveStoryId(data.activeStoryId);
          if (data.storyContents) {
            const mergedContents = { ...initialStoryContents, ...data.storyContents };
            setStoryContents(Object.fromEntries(Object.entries(mergedContents).map(([id, content]) => [id, normalizeStoryContent(content)])));
          }
          else if (data.posts || data.characters || data.conversations || data.messages) {
            const storyId = data.activeStoryId || initialStories[0].id;
            setStoryContents((current) => ({
              ...current,
              [storyId]: {
                ...(current[storyId] ?? emptyStoryContent()),
                posts: data.posts ?? current[storyId]?.posts ?? [],
                characters: data.characters ? { ...initialCharacterProfiles, ...data.characters } : current[storyId]?.characters ?? {},
                conversations: data.conversations ?? (data.messages ? { "Mara Vey": data.messages } : current[storyId]?.conversations ?? {}),
              },
            }));
          }
          if (data.activeCharacter && (data.characters?.[data.activeCharacter] || data.activeCharacter in initialCharacterProfiles)) setActiveCharacter(data.activeCharacter);
          if (data.settings) setSettings((current) => ({ ...current, ...data.settings }));
          if (legacy) {
            await saveLocalState("workspace", data);
            localStorage.removeItem("ef-memories-state");
          }
        }
      } catch { setNotice("No se pudieron cargar los datos locales; se iniciará una sesión nueva."); }
      setHydrated(true);
    }
    void hydrateWorkspace();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timeout = window.setTimeout(() => {
      void saveLocalState("workspace", { stories, activeStoryId, storyContents, activeCharacter, settings })
        .catch(() => setNotice("No se pudo guardar en SQLite. Comprueba el espacio disponible en el dispositivo."));
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [stories, activeStoryId, storyContents, activeCharacter, settings, hydrated]);

  async function sendAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    const conversation = [...messages, { role: "user" as const, content: text, time: clock() }];
    const character = activeCharacter;
    const storyId = activeStoryId;
    const activeStory = stories.find((story) => story.id === storyId);
    const playerCharacter = activeStoryContent.playerCharacter || Object.keys(activeStoryContent.characters)[0] || character;
    updateStoryContent(storyId, (current) => ({ ...current, conversations: { ...current.conversations, [character]: conversation } })); setDraft(""); setBusy(true);
    try {
      const { response, result } = await fetchNarrative({ provider: settings.provider, model: settings.model, apiKey: loadLocalSecret(providerSecretNames[settings.provider]), character, profile: characters[character], storyContext: activeStory ? { title: activeStory.title, categories: activeStory.categories ?? [activeStory.genre], description: activeStory.description, era: activeStory.era, tone: activeStory.tone, worldRules: activeStory.worldRules, playerGoal: activeStory.playerGoal, narrativePerson: settings.narrativePerson, addressMode: settings.addressMode, addressName: settings.addressName, geographicContext: activeStoryContent.mapResearch?.summary } : undefined, messages: conversation.slice(-12).map(({ role, content }) => ({ role, content })) });
      if (!response.ok) throw new Error(result.error || "No se pudo contactar al proveedor.");
      const reply = result.reply?.trim();
      if (!reply) throw new Error("El proveedor respondió sin texto.");
      const occurredAt = new Date().toISOString();
      const event = makeStoryEvent([], { category: "decision", title: `Decisión junto a ${character}`, description: text.slice(0, 1000), characterNames: [playerCharacter, character].filter((name, index, names) => Boolean(name) && names.indexOf(name) === index) }, "automatic");
      updateStoryContent(storyId, (current) => ({
        ...current,
        conversations: { ...current.conversations, [character]: [...(current.conversations[character] ?? conversation), { role: "assistant", content: reply, time: clock() }] },
        events: [...current.events, { ...event, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }],
        playerCharacter: current.playerCharacter || playerCharacter,
        progression: { ...current.progression, [playerCharacter]: awardProgression(current.progression[playerCharacter], 10, "turn", occurredAt) },
      }));
    } catch (error) {
      updateStoryContent(storyId, (current) => ({ ...current, conversations: { ...current.conversations, [character]: [...(current.conversations[character] ?? conversation), { role: "assistant", content: `No pude completar la respuesta: ${describeRequestError(error)}`, time: clock() }] } }));
    } finally { setBusy(false); }
  }

  async function advanceInteractiveScene(action: string, choice?: InteractiveChoice) {
    if (gameBusy) return;
    if (!requireStoryOrigin()) return;
    const story = stories.find((item) => item.id === activeStoryId);
    const content = normalizeStoryContent(storyContents[activeStoryId]);
    const playerName = content.playerCharacter || Object.keys(content.characters)[0] || "";
    if (!story || !playerName) {
      setCharacterModal(true);
      return;
    }
    const previousPlay = content.play ?? emptyStoryPlayState();
    const currentChapter = content.chapters.find((chapter) => chapter.id === previousPlay.currentScene?.chapterId) ?? content.chapters[0];
    const currentProfile = content.characters[playerName];
    const check = choice?.kind === "check"
      ? resolveAttributeCheck(currentProfile.attributes?.[choice.attribute || ""] ?? 5, choice.difficulty ?? 12)
      : undefined;
    const outcome = check ? `Prueba de ${choice?.attribute || "atributo"}: d20 ${check.die} ${check.modifier >= 0 ? "+" : "-"} ${Math.abs(check.modifier)} = ${check.total} contra CD ${check.difficulty}. ${check.success ? "Éxito" : "Fallo"}.` : "";
    const playerProfileContext = { ...currentProfile };
    delete playerProfileContext.image;
    const castContext = Object.fromEntries(Object.entries(content.characters).map(([name, profile]) => {
      const narrativeProfile = { ...profile };
      delete narrativeProfile.image;
      return [name, narrativeProfile];
    }));
    const gameContext = JSON.stringify({
      story: { title: story.title, premise: story.description, categories: story.categories ?? [story.genre], era: story.era, tone: story.tone, narrativeMode: story.narrativeMode, difficulty: story.difficulty, playerGoal: story.playerGoal, worldRules: story.worldRules, narrativePerson: settings.narrativePerson, addressMode: settings.addressMode, addressName: settings.addressName },
      chapters: content.chapters.map(({ id, title, content: chapterContent }) => ({ id, title, content: chapterContent })),
      activeChapter: currentChapter ? { id: currentChapter.id, title: currentChapter.title, content: currentChapter.content } : null,
      playerCharacter: { name: playerName, profile: playerProfileContext, evolution: previousPlay.evolution[playerName] },
        geographicContext: content.mapResearch?.summary || undefined,
      cast: castContext,
      worldAssets: (content.assets ?? []).map((asset) => ({ ...asset, image: undefined })),
      previousScenes: previousPlay.scenes.slice(-8).map((scene) => ({ chapterTitle: scene.chapterTitle, passage: scene.passage, dialogue: scene.dialogue, discoveries: scene.discoveries })),
      previousTurns: previousPlay.turns.slice(-12),
      combat: previousPlay.combat,
      chronology: content.events.filter((event) => event.source === "automatic").slice(-30).map(({ category, title, description, characterNames, chapterId, sceneId }) => ({ category, title, description, characterNames, chapterId, sceneId })),
      currentScene: previousPlay.currentScene ? { passage: previousPlay.currentScene.passage, choices: previousPlay.currentScene.choices, visualDescription: previousPlay.currentScene.visualDescription } : null,
      playerAction: action,
      mechanicalOutcome: outcome,
    });
    setGameBusy(true);
    setSection("play");
    try {
      const { response, result } = await fetchNarrative({ action: "generate-scene", provider: settings.provider, model: settings.model, apiKey: loadLocalSecret(providerSecretNames[settings.provider]), gameContext });
      if (!response.ok || !result.reply) throw new Error(result.error || "El proveedor no devolvió la escena.");
      const json = JSON.parse(result.reply.replace(/^```(?:json)?\s*|\s*```$/g, "")) as unknown;
      const parsed = parseInteractiveScene(json, currentChapter?.id, currentChapter?.title);
      const scene = currentChapter ? { ...parsed, chapterId: currentChapter.id, chapterTitle: currentChapter.title } : parsed;
      const sceneText = [scene.passage, ...scene.dialogue.map((line) => line.text)].join("\n").toLocaleLowerCase();
      scene.newCharacters = scene.newCharacters.filter((candidate) => sceneText.includes(candidate.evidence.toLocaleLowerCase()) && !Object.keys(content.characters).some((name) => name.toLocaleLowerCase() === candidate.name.toLocaleLowerCase()));
      scene.discoveries = scene.discoveries.filter((fact) => sceneText.includes(fact.evidence.toLocaleLowerCase()) && Boolean(content.characters[fact.characterName]));
      const occurredAt = new Date().toISOString();
      const turn = action && previousPlay.currentScene ? { id: `turn-${Date.now()}`, sceneId: scene.id, chapterId: scene.chapterId, action, outcome, occurredAt } : null;
      updateStoryContent(activeStoryId, (current) => {
        const play = current.play ?? emptyStoryPlayState();
        const updatedCharacters = { ...current.characters };
        const evolution = { ...play.evolution };
        for (const [name, profile] of Object.entries(updatedCharacters)) {
          if (!evolution[name]) evolution[name] = { baseline: snapshotCharacter(profile), changes: [] };
        }
        for (const fact of scene.discoveries) {
          const previousProfile = updatedCharacters[fact.characterName];
          const updatedProfile = applyCharacterDiscovery(previousProfile, fact.field, fact.value);
          updatedCharacters[fact.characterName] = updatedProfile;
          if (JSON.stringify(previousProfile) !== JSON.stringify(updatedProfile)) {
            const record = evolution[fact.characterName] ?? { baseline: snapshotCharacter(previousProfile), changes: [] };
            evolution[fact.characterName] = { ...record, changes: [...record.changes, { id: `change-${Date.now()}-${fact.field}`, field: fact.field, before: String((previousProfile as unknown as Record<string, unknown>)[fact.field] ?? ""), after: fact.value, cause: fact.evidence, sceneId: scene.id, occurredAt }] };
          }
        }
        const nextEvents = [...current.events];
        const addAutomaticEvent = (category: StoryEvent["category"], title: string, description: string, characterNames: string[]) => {
          const event = makeStoryEvent(nextEvents, { category, title, description: description.slice(0, 1000), characterNames, chapterId: scene.chapterId, sceneId: scene.id }, "automatic");
          nextEvents.push({ ...event, order: nextEvents.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 });
        };
        addAutomaticEvent("scene", scene.chapterTitle || "Nueva escena", scene.passage, [playerName, ...scene.dialogue.map((line) => line.characterName)]);
        if (turn) addAutomaticEvent(choice?.kind === "check" ? "dice" : choice?.kind === "combat" ? "combat" : "decision", action, outcome || "La historia continúa a partir de esta acción.", [playerName]);
        for (const fact of scene.discoveries) addAutomaticEvent("discovery", `Descubrimiento sobre ${fact.characterName}`, `${fact.value} Evidencia: «${fact.evidence}»`, [fact.characterName]);
        return {
          ...current,
          characters: updatedCharacters,
          events: nextEvents,
          play: { ...play, currentScene: scene, scenes: [...play.scenes, scene], turns: turn ? [...play.turns, turn] : play.turns, evolution, combat: undefined },
          progression: turn ? { ...current.progression, [playerName]: awardProgression(current.progression[playerName], 10, "turn", occurredAt) } : current.progression,
        };
      });
      if (scene.discoveries.length) setNotice(scene.discoveries.map((fact) => `Descubriste que ${fact.characterName}: ${fact.value}`).join(" · "));
    } catch (error) {
      setNotice(`No se pudo continuar la novela visual: ${describeRequestError(error)}`);
    } finally {
      setGameBusy(false);
    }
  }

  function startInteractivePlay() {
    if (!requireStoryOrigin()) return;
    setSection("play");
    if (!activeStoryContent.play?.currentScene) void advanceInteractiveScene("Comenzar la historia");
  }
  function unlockStoryCharacter(candidate: NewCharacterCandidate) {
    const name = candidate.name.trim();
    if (!name || characters[name] || Object.keys(characters).some((existing) => existing.toLocaleLowerCase() === name.toLocaleLowerCase())) return;
    const profile: CharacterProfile = {
      initials: name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
      role: candidate.role || "Personaje",
      place: candidate.place || "Por descubrir",
      mood: candidate.mood || "Neutral",
      intro: `${name} aparece en la historia. ${candidate.evidence}`,
      reply: `${name} te mira con atención. «¿Qué quieres saber?»`,
      confidence: 35,
      status: "discovered",
      category: candidate.category || "Personaje",
      age: candidate.age || "",
      appearance: candidate.appearance || "",
      backstory: candidate.backstory || candidate.evidence,
      personality: candidate.personality || [],
      values: candidate.values || [],
      attributes: Object.fromEntries(["Fuerza", "Agilidad", "Ingenio", "Empatía", "Voluntad", "Presencia"].map((stat) => [stat, 5])),
      detail: candidate.evidence,
    };
    const occurredAt = new Date().toISOString();
    updateStoryContent(activeStoryId, (current) => {
      const play = current.play ?? emptyStoryPlayState();
      const event = makeStoryEvent(current.events, { category: "character", title: `${name} se une al elenco`, description: `Personaje desbloqueado. ${candidate.evidence}`, characterNames: [name], chapterId: play.currentScene?.chapterId, sceneId: play.currentScene?.id });
      return {
        ...current,
        characters: { ...current.characters, [name]: profile },
        conversations: { ...current.conversations, [name]: [{ role: "assistant", content: profile.intro, time: clock() }] },
        events: [...current.events, { ...event, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }],
        play: { ...play, evolution: { ...play.evolution, [name]: { baseline: snapshotCharacter(profile), changes: [] } } },
        progression: { ...current.progression, [current.playerCharacter || name]: awardProgression(current.progression[current.playerCharacter || name], 10, "event", occurredAt) },
      };
    });
    setNotice(`${name} se ha añadido al elenco. Su ficha irá completándose con lo que descubras.`);
  }
  function dismissStoryCharacter(name: string) {
    updateStoryContent(activeStoryId, (current) => {
      const play = current.play ?? emptyStoryPlayState();
      return { ...current, play: { ...play, dismissedCharacterNames: [...new Set([...play.dismissedCharacterNames, name])] } };
    });
  }
  function updateSceneImage(image: string) {
    updateStoryContent(activeStoryId, (current) => {
      const play = current.play ?? emptyStoryPlayState();
      if (!play.currentScene) return current;
      const updatedScene = { ...play.currentScene, image };
      return { ...current, play: { ...play, currentScene: updatedScene, scenes: play.scenes.map((scene) => scene.id === updatedScene.id ? updatedScene : scene) } };
    });
  }
  function updateSceneVisualDescription(analysis: ImageAnalysis) {
    updateStoryContent(activeStoryId, (current) => {
      const play = current.play ?? emptyStoryPlayState();
      if (!play.currentScene) return current;
      const updatedScene = { ...play.currentScene, visualDescription: analysis.description };
      return { ...current, play: { ...play, currentScene: updatedScene, scenes: play.scenes.map((scene) => scene.id === updatedScene.id ? updatedScene : scene) } };
    });
  }
  function chooseInteractiveOption(choice: InteractiveChoice) {
    if (choice.kind !== "combat") {
      void advanceInteractiveScene(choice.label, choice);
      return;
    }
    const scene = activeStoryContent.play?.currentScene;
    const playerName = activeStoryContent.playerCharacter || Object.keys(characters)[0] || "Protagonista";
    const encounter = scene?.encounter ?? { enemyName: choice.characterName || "Adversario", enemyDefense: 10, enemyMaxHitPoints: 10, enemyAttackBonus: 2 };
    const combat: CombatState = {
      player: { name: playerName, hitPoints: 10, maxHitPoints: 10, defense: 10 },
      enemies: [{ name: encounter.enemyName, hitPoints: encounter.enemyMaxHitPoints, maxHitPoints: encounter.enemyMaxHitPoints, defense: encounter.enemyDefense, attackBonus: encounter.enemyAttackBonus }],
      defending: false,
      active: true,
      round: 1,
      lastResult: "El encuentro comienza. Elige cómo actuar.",
    };
    updateStoryContent(activeStoryId, (current) => {
      const play = current.play ?? emptyStoryPlayState();
      const event = makeStoryEvent(current.events, { category: "combat", title: `Comienza el combate: ${encounter.enemyName}`, description: `Enfrentamiento iniciado en «${play.currentScene?.chapterTitle || activeStoryTitle}».`, characterNames: [playerName, encounter.enemyName], chapterId: play.currentScene?.chapterId, sceneId: play.currentScene?.id });
      return { ...current, play: { ...play, combat }, events: [...current.events, { ...event, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }] };
    });
  }
  function actInCombat(action: "attack" | "defend") {
    const occurredAt = new Date().toISOString();
    updateStoryContent(activeStoryId, (current) => {
      const play = current.play ?? emptyStoryPlayState();
      if (!play.combat?.active) return current;
      const playerName = current.playerCharacter || Object.keys(current.characters)[0] || "Protagonista";
      const strength = current.characters[playerName]?.attributes?.Fuerza ?? 5;
      const combat = resolveCombatTurn(play.combat, action, strength);
      const event = makeStoryEvent(current.events, { category: "combat", title: `Ronda ${combat.round - 1}: ${action === "attack" ? "ataque" : "defensa"}`, description: combat.lastResult, characterNames: [playerName, ...combat.enemies.map((enemy) => enemy.name)], chapterId: play.currentScene?.chapterId, sceneId: play.currentScene?.id });
      return {
        ...current,
        play: { ...play, combat },
        events: [...current.events, { ...event, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }],
        progression: { ...current.progression, [playerName]: awardProgression(current.progression[playerName], 5, "event", occurredAt) },
      };
    });
  }
  function continueAfterCombat() {
    const combat = activeStoryContent.play?.combat;
    if (!combat || combat.active) return;
    const outcome = combat.result === "Victoria" ? "El protagonista venció el combate." : "El protagonista cayó derrotado en combate.";
    void advanceInteractiveScene(outcome);
  }
  async function analyzeCompleteWorld() {
    const story = stories.find((item) => item.id === activeStoryId);
    if (!story) return;
    const content = normalizeStoryContent(storyContents[activeStoryId]);
    const gameContext = JSON.stringify({
      story: { title: story.title, premise: story.description, categories: story.categories ?? [story.genre], era: story.era, tone: story.tone, narrativeMode: story.narrativeMode, difficulty: story.difficulty, playerGoal: story.playerGoal, worldRules: story.worldRules, narrativePerson: settings.narrativePerson, addressMode: settings.addressMode, addressName: settings.addressName },
      chapters: content.chapters.map(({ id, title, content: chapterContent }) => ({ id, title, content: chapterContent })),
      existingCharacters: content.characters,
      existingAssets: content.assets ?? [],
      existingObjects: content.entities?.objects ?? [],
      existingInventories: content.entities?.inventories ?? {},
      existingVehicles: content.entities?.vehicles ?? [],
      chronology: content.events.map(({ category, title, description, characterNames }) => ({ category, title, description, characterNames })).slice(-100),
    });
    try {
      const { response, result } = await fetchNarrative({ action: "analyze-world", provider: settings.provider, model: settings.model, apiKey: loadLocalSecret(providerSecretNames[settings.provider]), gameContext });
      if (!response.ok || !result.reply) throw new Error(result.error || "El proveedor no devolvió el análisis.");
      const parsed = JSON.parse(result.reply.replace(/^```(?:json)?\s*|\s*```$/g, "")) as { characters?: unknown[]; objects?: unknown[]; vehicles?: unknown[]; assets?: unknown[]; summary?: unknown };
      let addedCharacters = 0;
      let filledCharacters = 0;
      let addedAssets = 0;
      let addedObjects = 0;
      let addedVehicles = 0;
      updateStoryContent(activeStoryId, (current) => {
        const charactersNext = { ...current.characters };
        const entitiesNext = current.entities ?? emptyStoryEntityState();
        const objectsNext = [...entitiesNext.objects];
        const inventoriesNext = { ...entitiesNext.inventories };
        const vehiclesNext = [...entitiesNext.vehicles];
        for (const raw of Array.isArray(parsed.characters) ? parsed.characters.slice(0, 30) : []) {
          if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
          const candidate = raw as ExtractedCharacter;
          const name = typeof candidate.name === "string" ? candidate.name.trim().slice(0, 70) : "";
          if (!name) continue;
          const list = (value?: string[]) => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 20) : [];
          const existingName = Object.keys(charactersNext).find((existing) => existing.toLocaleLowerCase() === name.toLocaleLowerCase());
          if (existingName) {
            const existing = charactersNext[existingName];
            const filled = {
              ...existing,
              role: existing.role && existing.role !== "Personaje" ? existing.role : candidate.role || existing.role,
              place: existing.place && existing.place !== "Por descubrir" && existing.place !== "Por definir" ? existing.place : candidate.place || existing.place,
              mood: existing.mood && existing.mood !== "Neutral" ? existing.mood : candidate.mood || existing.mood,
              age: existing.age || candidate.age || "",
              appearance: existing.appearance || candidate.appearance || "",
              backstory: existing.backstory || candidate.backstory || "",
              personality: existing.personality?.length ? existing.personality : list(candidate.personality),
              values: existing.values?.length ? existing.values : list(candidate.values),
              fears: existing.fears || candidate.fears || "",
              strengths: existing.strengths?.length ? existing.strengths : list(candidate.strengths),
              goals: existing.goals?.length ? existing.goals : list(candidate.goals),
              skills: existing.skills?.length ? existing.skills : list(candidate.skills),
              inventory: existing.inventory?.length ? existing.inventory : list(candidate.inventory),
              attributes: existing.attributes || (candidate.attributes && Object.values(candidate.attributes).every((value) => typeof value === "number" && value >= 1 && value <= 10) ? candidate.attributes : undefined),
            };
            if (JSON.stringify(filled) !== JSON.stringify(existing)) {
              charactersNext[existingName] = filled;
              filledCharacters += 1;
            }
          } else {
            const attributes = candidate.attributes && Object.values(candidate.attributes).every((value) => typeof value === "number" && value >= 1 && value <= 10) ? candidate.attributes : Object.fromEntries(["Fuerza", "Agilidad", "Ingenio", "Empatía", "Voluntad", "Presencia"].map((stat) => [stat, 5]));
            const intro = `${name} forma parte de «${story.title}». ${candidate.backstory || candidate.appearance || "Su historia comienza a revelarse."}`;
            charactersNext[name] = {
              initials: name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
              role: candidate.role || candidate.category || "Personaje",
              place: candidate.place || "Por descubrir",
              mood: candidate.mood || "Neutral",
              intro,
              reply: `${name} te mira antes de responder. «¿Qué quieres saber?»`,
              confidence: 35,
              status: "discovered",
              category: candidate.category || "",
              age: candidate.age || "",
              appearance: candidate.appearance || "",
              backstory: candidate.backstory || "",
              personality: list(candidate.personality),
              values: list(candidate.values),
              fears: candidate.fears || "",
              strengths: list(candidate.strengths),
              goals: list(candidate.goals),
              skills: list(candidate.skills),
              inventory: list(candidate.inventory),
              attributes,
              detail: [candidate.role, candidate.age ? `Edad: ${candidate.age}` : "", list(candidate.personality).join(", ")].filter(Boolean).join(" · "),
            };
            addedCharacters += 1;
          }
        }
        const findCharacterName = (value: unknown) => typeof value === "string" ? Object.keys(charactersNext).find((name) => name.toLocaleLowerCase() === value.trim().toLocaleLowerCase()) : undefined;
        const validObjectKinds: WorldObjectKind[] = ["item", "document", "key", "weapon", "tool", "medicine", "relic", "clothing", "food", "vehicle", "container", "animal", "evidence"];
        const validObjectStates: WorldObjectState[] = ["good", "worn", "damaged", "broken", "lost", "consumed", "hidden"];
        const addInventoryEntry = (owner: string | undefined, objectId: string, quantity: number) => {
          if (!owner) return;
          const inventory = [...(inventoriesNext[owner] ?? [])];
          if (!inventory.some((entry) => entry.objectId === objectId)) inventory.push({ objectId, quantity, equipped: false, visible: true, locationLabel: "Inventario" });
          inventoriesNext[owner] = inventory;
        };
        for (const raw of Array.isArray(parsed.objects) ? parsed.objects.slice(0, 100) : []) {
          if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
          const candidate = raw as ExtractedWorldObject;
          const name = typeof candidate.name === "string" ? candidate.name.trim().slice(0, 120) : "";
          if (!name) continue;
          const kind = validObjectKinds.includes(candidate.kind as WorldObjectKind) ? candidate.kind as WorldObjectKind : "item";
          if (objectsNext.some((object) => object.kind === kind && object.name.toLocaleLowerCase() === name.toLocaleLowerCase())) continue;
          const ownerCharacterName = findCharacterName(candidate.ownerCharacterName);
          const custodyCharacterName = findCharacterName(candidate.custodyCharacterName);
          const state = validObjectStates.includes(candidate.state as WorldObjectState) ? candidate.state as WorldObjectState : "good";
          const quantity = Math.max(1, Math.min(999, Math.round(Number(candidate.quantity) || 1)));
          const id = `object-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const object: WorldObject = {
            id, kind, name,
            description: typeof candidate.description === "string" ? candidate.description.slice(0, 5000) : "",
            quantity, state, visualTraits: [], locationName: typeof candidate.locationName === "string" ? candidate.locationName.slice(0, 120) : undefined,
            ownerCharacterName, custodyCharacterName, evidence: typeof candidate.evidence === "string" ? candidate.evidence.slice(0, 500) : undefined,
            source: "analysis", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
          };
          objectsNext.push(object);
          addInventoryEntry(ownerCharacterName, id, quantity);
          addedObjects += 1;
        }
        for (const raw of Array.isArray(parsed.vehicles) ? parsed.vehicles.slice(0, 20) : []) {
          if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
          const candidate = raw as ExtractedWorldObject;
          const brand = typeof candidate.brand === "string" ? candidate.brand.slice(0, 80) : "";
          const model = typeof candidate.model === "string" ? candidate.model.slice(0, 80) : "";
          const name = (typeof candidate.name === "string" && candidate.name.trim() ? candidate.name.trim() : [brand, model].filter(Boolean).join(" ")).slice(0, 120);
          if (!name || vehiclesNext.some((vehicle) => vehicle.vehicleObjectId && objectsNext.find((object) => object.id === vehicle.vehicleObjectId)?.name.toLocaleLowerCase() === name.toLocaleLowerCase())) continue;
          const ownerCharacterName = findCharacterName(candidate.ownerCharacterName);
          const driverCharacterName = findCharacterName(candidate.driverCharacterName);
          const state = validObjectStates.includes(candidate.condition as WorldObjectState) ? candidate.condition as WorldObjectState : "good";
          const id = `vehicle-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const vehicleObject: WorldObject = {
            id, kind: "vehicle", name,
            description: typeof candidate.evidence === "string" ? candidate.evidence.slice(0, 1000) : "Vehículo mencionado en la historia.",
            quantity: 1, state, visualTraits: [], locationName: typeof candidate.locationName === "string" ? candidate.locationName.slice(0, 120) : undefined,
            ownerCharacterName, evidence: typeof candidate.evidence === "string" ? candidate.evidence.slice(0, 500) : undefined,
            source: "analysis", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
          };
          objectsNext.push(vehicleObject);
          vehiclesNext.push({
            vehicleObjectId: id, brand: brand || undefined, model: model || undefined,
            year: typeof candidate.year === "string" ? candidate.year.slice(0, 20) : undefined,
            registration: typeof candidate.registration === "string" ? candidate.registration.slice(0, 30) : undefined,
            color: typeof candidate.color === "string" ? candidate.color.slice(0, 50) : undefined,
            capacity: candidate.capacity ? Math.max(1, Math.min(50, Math.round(candidate.capacity))) : undefined,
            fuel: typeof candidate.fuel === "string" ? candidate.fuel.slice(0, 50) : undefined,
            condition: state, locationName: vehicleObject.locationName, ownerCharacterName, driverCharacterName,
            passengerNames: Array.isArray(candidate.passengerNames) ? candidate.passengerNames.map(findCharacterName).filter((name): name is string => Boolean(name)).slice(0, 20) : [],
          });
          addInventoryEntry(ownerCharacterName, id, 1);
          addedVehicles += 1;
        }
        const assetsNext = [...(current.assets ?? [])];
        for (const raw of Array.isArray(parsed.assets) ? parsed.assets.slice(0, 40) : []) {
          if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
          const candidate = raw as { kind?: unknown; name?: unknown; description?: unknown; visualTraits?: unknown };
          const name = typeof candidate.name === "string" ? candidate.name.trim().slice(0, 100) : "";
          if (!name) continue;
          const kind = ["place", "object", "animal", "map"].includes(String(candidate.kind)) ? candidate.kind as WorldAsset["kind"] : "object";
          if (assetsNext.some((asset) => asset.kind === kind && asset.name.toLocaleLowerCase() === name.toLocaleLowerCase())) continue;
          assetsNext.push({ id: `asset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, kind, name, description: typeof candidate.description === "string" ? candidate.description.slice(0, 5000) : "", image: "", visualTraits: Array.isArray(candidate.visualTraits) ? candidate.visualTraits.filter((trait): trait is string => typeof trait === "string").slice(0, 20) : [], createdAt: new Date().toISOString() });
          addedAssets += 1;
        }
        const event = makeStoryEvent(current.events, { category: "discovery", title: "Historia actualizada por análisis", description: typeof parsed.summary === "string" ? `${parsed.summary.slice(0, 700)} Se añadieron ${addedObjects} objetos y ${addedVehicles} vehículos.` : `Se añadieron ${addedCharacters} personajes, ${addedObjects} objetos, ${addedVehicles} vehículos y ${addedAssets} recursos; ${filledCharacters} fichas recibieron datos nuevos.`, characterNames: Object.keys(charactersNext) });
        return { ...current, characters: charactersNext, assets: assetsNext, entities: { ...entitiesNext, objects: objectsNext, inventories: inventoriesNext, vehicles: vehiclesNext }, events: [...current.events, { ...event, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }] };
      });
      setNotice(`Historia analizada: ${addedCharacters} personajes nuevos, ${filledCharacters} fichas completadas, ${addedObjects} objetos, ${addedVehicles} vehículos y ${addedAssets} recursos visuales.`);
    } catch (error) {
      setNotice(`No se pudo analizar la historia: ${describeRequestError(error)}`);
    }
  }

  function addWorldAsset(asset: WorldAsset) {
    updateStoryContent(activeStoryId, (current) => ({
      ...current,
      assets: [...(current.assets ?? []), asset],
      events: [...current.events, { ...makeStoryEvent(current.events, { category: "memory", title: `${asset.name} se añade al mundo`, description: `${asset.kind}: ${asset.description || "Recurso visual guardado."}`, characterNames: [], chapterId: current.play?.currentScene?.chapterId, sceneId: current.play?.currentScene?.id }), order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }],
    }));
  }
  function addWorldObject(draft: WorldObjectDraft) {
    updateStoryContent(activeStoryId, (current) => {
      const entities = current.entities ?? emptyStoryEntityState();
      if (entities.objects.some((object) => object.kind === draft.object.kind && object.name.toLocaleLowerCase() === draft.object.name.toLocaleLowerCase())) return current;
      const inventory = draft.ownerCharacterName ? [...(entities.inventories[draft.ownerCharacterName] ?? [])] : [];
      if (draft.ownerCharacterName) inventory.push({ objectId: draft.object.id, quantity: draft.object.quantity, equipped: false, visible: true, locationLabel: "Inventario" });
      const vehicle = draft.vehicle ? [{ ...draft.vehicle, vehicleObjectId: draft.object.id, condition: draft.object.state, ownerCharacterName: draft.ownerCharacterName }] : [];
      const event = makeStoryEvent(current.events, { category: "memory", title: `${draft.object.name} se añade a las pertenencias`, description: `${draft.object.kind}${draft.ownerCharacterName ? ` · propiedad de ${draft.ownerCharacterName}` : " · sin propietario"}${draft.object.description ? ` · ${draft.object.description}` : ""}`, characterNames: draft.ownerCharacterName ? [draft.ownerCharacterName] : [] });
      return {
        ...current,
        entities: {
          ...entities,
          objects: [...entities.objects, draft.object],
          inventories: draft.ownerCharacterName ? { ...entities.inventories, [draft.ownerCharacterName]: inventory } : entities.inventories,
          vehicles: [...entities.vehicles, ...vehicle],
        },
        events: [...current.events, { ...event, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }],
      };
    });
  }
  function removeWorldObject(objectId: string) {
    updateStoryContent(activeStoryId, (current) => {
      const entities = current.entities ?? emptyStoryEntityState();
      const inventories = Object.fromEntries(Object.entries(entities.inventories).map(([owner, entries]) => [owner, entries.filter((entry) => entry.objectId !== objectId)]));
      return { ...current, entities: { ...entities, objects: entities.objects.filter((object) => object.id !== objectId), inventories, vehicles: entities.vehicles.filter((vehicle) => vehicle.vehicleObjectId !== objectId), ownershipTransfers: entities.ownershipTransfers.filter((transfer) => transfer.objectId !== objectId) } };
    });
  }
  function removeWorldAsset(id: string) {
    updateStoryContent(activeStoryId, (current) => ({ ...current, assets: (current.assets ?? []).filter((asset) => asset.id !== id) }));
  }
  function updateCharacterVisual(name: string, image: string, appearance: string) {
    updateStoryContent(activeStoryId, (current) => {
      const previous = current.characters[name];
      if (!previous) return current;
      const updated = { ...previous, image: image || undefined, appearance: appearance || undefined };
      const play = current.play ?? emptyStoryPlayState();
      const record = play.evolution[name] ?? { baseline: snapshotCharacter(previous), changes: [] };
      const changed = previous.appearance !== updated.appearance;
      const occurredAt = new Date().toISOString();
      const event = makeStoryEvent(current.events, { category: "discovery", title: `Retrato de ${name} actualizado`, description: appearance ? `Apariencia visual: ${appearance}` : "Se actualizó la imagen del personaje.", characterNames: [name], chapterId: play.currentScene?.chapterId, sceneId: play.currentScene?.id });
      return {
        ...current,
        characters: { ...current.characters, [name]: updated },
        play: { ...play, evolution: { ...play.evolution, [name]: { ...record, changes: changed ? [...record.changes, { id: `change-${Date.now()}-appearance`, field: "appearance", before: previous.appearance || "", after: appearance, cause: "Análisis visual revisado por el usuario", sceneId: play.currentScene?.id, occurredAt }] : record.changes } } },
        events: [...current.events, { ...event, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }],
      };
    });
  }

  async function createStory(draft: StoryDraft) {
    let extractedCharacters: ExtractedCharacter[] = [];
    let extractionFailed = false;
    if (draft.extractCharacters) {
      try {
        const { response, result } = await fetchNarrative({
          action: "extract-characters",
          provider: settings.provider,
          model: settings.model,
          apiKey: loadLocalSecret(providerSecretNames[settings.provider]),
          storyContext: { title: draft.title, categories: draft.categories, description: draft.description, era: draft.era, tone: draft.tone, worldRules: draft.worldRules, playerGoal: draft.playerGoal },
        });
        if (!response.ok || !result.reply) throw new Error(result.error || "El proveedor no devolvió el elenco.");
        const parsed = JSON.parse(result.reply.replace(/^```(?:json)?\s*|\s*```$/g, "")) as { characters?: unknown };
        if (!Array.isArray(parsed.characters)) throw new Error("La respuesta no contiene un elenco válido.");
        extractedCharacters = parsed.characters.filter((item): item is ExtractedCharacter => Boolean(item) && typeof item === "object" && !Array.isArray(item)).slice(0, 20);
      } catch {
        extractionFailed = true;
      }
    }
    const story: Story = {
      id: `story-${Date.now()}`,
      title: draft.title,
      genre: draft.categories.map((category) => category.toUpperCase()).join(" · "),
      description: draft.description || "Tu próximo universo empieza con una primera decisión.",
      image: draft.coverImage || covers[2],
      categories: draft.categories,
      era: draft.era,
      tone: draft.tone,
      narrativeMode: draft.narrativeMode,
      difficulty: draft.difficulty,
      worldRules: draft.worldRules,
      playerGoal: draft.playerGoal,
      createdByUser: true,
    };
    const extractedProfiles: Record<CharacterName, CharacterProfile> = {};
    for (const candidate of extractedCharacters) {
      const name = typeof candidate.name === "string" ? candidate.name.trim().slice(0, 70) : "";
      if (!name || Object.keys(extractedProfiles).some((existing) => existing.toLocaleLowerCase() === name.toLocaleLowerCase())) continue;
      const list = (values?: string[]) => Array.isArray(values) ? values.filter((value): value is string => typeof value === "string").slice(0, 20) : [];
      const attributes = candidate.attributes && Object.values(candidate.attributes).every((value) => typeof value === "number" && value >= 1 && value <= 10) ? candidate.attributes : undefined;
      const backstory = typeof candidate.backstory === "string" ? candidate.backstory.slice(0, 50000) : "";
      const personality = list(candidate.personality);
      const values = list(candidate.values);
      const goals = list(candidate.goals);
      const role = typeof candidate.role === "string" ? candidate.role.slice(0, 100) : "";
      const age = typeof candidate.age === "string" ? candidate.age.slice(0, 20) : "";
      const intro = `${name} forma parte de «${draft.title}». ${backstory || (typeof candidate.appearance === "string" ? candidate.appearance : "Su historia empieza aquí.")}`;
      extractedProfiles[name] = {
        initials: name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
        role: role || "Personaje",
        place: typeof candidate.place === "string" ? candidate.place.slice(0, 100) : "Por definir",
        mood: typeof candidate.mood === "string" ? candidate.mood.slice(0, 100) : "Neutral",
        intro,
        reply: `${name} te mira con atención. «¿Qué quieres saber?»`,
        confidence: 35,
        status: "active",
        category: typeof candidate.category === "string" ? candidate.category.slice(0, 70) : "",
        age,
        appearance: typeof candidate.appearance === "string" ? candidate.appearance.slice(0, 5000) : "",
        backstory,
        personality,
        values,
        fears: typeof candidate.fears === "string" ? candidate.fears.slice(0, 5000) : "",
        strengths: list(candidate.strengths),
        goals,
        skills: list(candidate.skills),
        inventory: list(candidate.inventory),
        attributes,
        detail: [role, age ? `Edad: ${age}` : "", personality.join(", "), values.length ? `Valores: ${values.join(", ")}` : "", goals.length ? `Objetivos: ${goals.join(", ")}` : ""].filter(Boolean).join(" · "),
      };
    }
    const extractedNames = Object.keys(extractedProfiles);
    const extractedConversations = Object.fromEntries(extractedNames.map((name) => [name, [{ role: "assistant" as const, content: extractedProfiles[name].intro, time: clock() }]]));
    setStories((current) => [story, ...current]);
    setStoryContents((current) => ({ ...current, [story.id]: { ...emptyStoryContent(), characters: extractedProfiles, conversations: extractedConversations, playerCharacter: extractedNames[0] ?? "" } }));
    setActiveStoryId(story.id);
    setActiveCharacter(extractedNames[0] ?? ""); setModal(false); setSection("story");
    if (extractionFailed) setNotice(`Historia creada. No se pudo analizar el elenco con ${providerNames[settings.provider]}; puedes añadir personajes manualmente.`);
    else if (draft.extractCharacters) setNotice(extractedNames.length ? `Historia creada con ${extractedNames.length} personaje${extractedNames.length === 1 ? "" : "s"} detectado${extractedNames.length === 1 ? "" : "s"}. Revisa sus fichas en Personajes.` : "Historia creada. No se detectaron personajes con nombre; puedes añadirlos desde Personajes.");
    else setNotice("Historia creada. Añade el elenco desde Personajes cuando quieras.");
  }
  function toggleStoryArchive(id: string) {
    setStories((current) => current.map((story) => story.id === id ? { ...story, archived: !story.archived } : story));
  }
  function deleteStory(id: string) {
    const story = stories.find((item) => item.id === id);
    if (!story || !window.confirm(`¿Eliminar «${story.title}» de este dispositivo?`)) return;
    const remaining = stories.filter((item) => item.id !== id);
    setStories(remaining);
    setStoryContents((current) => { const next = { ...current }; delete next[id]; return next; });
    if (activeStoryId === id) setActiveStoryId(remaining[0]?.id ?? "");
  }
  function createCharacter(draft: CharacterDraft) {
    if (!requireStoryOrigin()) return;
    const name = draft.name.trim();
    if (!name || characters[name]) return;
    const profile: CharacterProfile = {
      initials: name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
      role: draft.role || draft.category,
      place: draft.place || "Sin ubicación conocida",
      mood: draft.mood || "Neutral",
      intro: `${name} aparece en ${draft.place || "un lugar todavía desconocido"}. ${draft.backstory || "Su historia empieza aquí."}`,
      reply: `${name} se toma un instante antes de responder. «Cuéntame un poco más.»`,
      confidence: 35,
      status: "active",
      image: draft.image || undefined,
      linkedCharacter: draft.linkedCharacter || undefined,
      detail: [draft.category, draft.linkedCharacter ? `Vinculado a: ${draft.linkedCharacter}` : "", draft.personality.join(", "), draft.values.length ? `Valores: ${draft.values.join(", ")}` : "", draft.goals.length ? `Objetivos: ${draft.goals.join(", ")}` : ""].filter(Boolean).join(" · "),
      category: draft.category,
      age: draft.age,
      appearance: draft.appearance,
      backstory: draft.backstory,
      personality: draft.personality,
      values: draft.values,
      fears: draft.fears,
      strengths: draft.strengths,
      goals: draft.goals,
      skills: draft.skills,
      inventory: draft.inventory,
      attributes: draft.attributes,
    };
    updateStoryContent(activeStoryId, (current) => ({
      ...current,
      characters: { ...current.characters, [name]: profile },
      conversations: { ...current.conversations, [name]: [{ role: "assistant", content: profile.intro, time: clock() }] },
      playerCharacter: current.playerCharacter || name,
      play: { ...(current.play ?? emptyStoryPlayState()), evolution: { ...(current.play?.evolution ?? {}), [name]: { baseline: snapshotCharacter(profile), changes: [] } } },
      events: [...current.events, { ...makeStoryEvent([], { category: "character", title: `${name} se incorpora a la historia`, description: profile.intro, characterNames: [name] }), order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }],
      progression: { ...current.progression, [current.playerCharacter || name]: awardProgression(current.progression[current.playerCharacter || name], 10, "event") },
    }));
    setCharacterModal(false);
    setActiveCharacter(name); setSection("chat");
  }
  function toggleCharacterStatus(name: string) {
    const occurredAt = new Date().toISOString();
    updateStoryContent(activeStoryId, (current) => {
      const discovered = current.characters[name].status !== "discovered";
      const event = discovered ? makeStoryEvent([], { category: "discovery", title: `${name} entra en tu registro`, description: `Has descubierto a ${name} en «${activeStoryTitle}».`, characterNames: [name] }) : null;
      const playerCharacter = current.playerCharacter || name;
      return {
        ...current,
        characters: { ...current.characters, [name]: { ...current.characters[name], status: discovered ? "discovered" : "active" } },
        events: event ? [...current.events, { ...event, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }] : current.events,
        progression: event ? { ...current.progression, [playerCharacter]: awardProgression(current.progression[playerCharacter], 10, "event", occurredAt) } : current.progression,
      };
    });
  }
  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!postDraft.trim()) return;
    updateStoryContent(activeStoryId, (current) => ({ ...current, posts: [{ id: Date.now(), author: profile.displayName, handle: `@${profile.username}`, initials: profile.displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(), text: postDraft.trim(), time: `ahora · ${settings.universeName}`, likes: 0, liked: false }, ...current.posts] })); setPostDraft("");
  }
  function replyToPost(id: number, text: string) {
    updateStoryContent(activeStoryId, (current) => ({ ...current, posts: current.posts.map((post) => post.id === id ? {
      ...post,
      comments: [...(post.comments ?? []), { id: Date.now(), author: profile.displayName, text, time: clock() }],
    } : post) }));
  }
  function sharePost(id: number) {
    updateStoryContent(activeStoryId, (current) => ({ ...current, posts: current.posts.map((post) => post.id === id ? { ...post, shares: (post.shares ?? 0) + 1 } : post) }));
    setNotice("Publicación compartida en tu feed local.");
  }
  async function verifyAI() {
    const apiKey = loadLocalSecret(providerSecretNames[settings.provider]);
    const imageApiKey = loadLocalSecret("OPENAI_IMAGE_API_KEY") || loadLocalSecret("OPENAI_API_KEY");
    if (!apiKey) {
      setNotice(`Pega y guarda la clave de ${providerNames[settings.provider]} en Ajustes para probarla.`);
      return;
    }
    try {
      const { response, result } = await fetchNarrative({ provider: settings.provider, model: settings.model, apiKey, character: "Prueba de conexión", profile: { role: "Comprobación técnica", place: "Ajustes", mood: "neutral", personality: ["breve"] }, storyContext: { title: "Prueba", categories: ["Conexión"] }, messages: [{ role: "user", content: "Responde únicamente: conexión correcta." }] });
      if (!response.ok) throw new Error(result.error || "El proveedor no pudo completar la comprobación.");
      setProviderVerified(true);
      setNotice(`${providerNames[settings.provider]} responde correctamente. Clave de imágenes ${imageApiKey ? "guardada o disponible" : "pendiente; para probarla genera una portada"}.`);
    } catch (error) {
      setProviderVerified(false);
      setNotice(describeRequestError(error));
    }
  }
  function exportLocalData() {
    const saved = JSON.stringify({ stories, activeStoryId, storyContents, activeCharacter, settings }, null, 2);
    const blob = new Blob([saved], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ef-memories-backup.json";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Respaldo de este perfil descargado.");
  }
  function resetLocalData() {
    if (!window.confirm("Se borrarán las historias, publicaciones y conversaciones guardadas en este dispositivo. ¿Continuar?")) return;
    localStorage.removeItem("ef-memories-state");
    setStories(initialStories);
    setActiveStoryId(initialStories[0].id);
    setStoryContents(initialStoryContents);
    setActiveCharacter("Mara Vey");
    setSettings({ provider: "openai", model: "gpt-4o-mini", universeName: "Puerto Umbral", fictionalDate: "2026-10-16", fictionalTime: "21:42", advanceBackground: false, privateUniverse: true, narrativePerson: "second", addressMode: "tu", addressName: "lector", mapTileUrl: defaultMapTileUrl, mapSatelliteUrl: defaultMapSatelliteUrl, mapPlacesEndpoint: defaultMapPlacesEndpoint });
    setSection("home");
    setNotice("Datos locales restablecidos.");
  }
  function like(id: number) { updateStoryContent(activeStoryId, (current) => ({ ...current, posts: current.posts.map((post) => post.id === id ? { ...post, liked: !post.liked, likes: post.likes + (post.liked ? -1 : 1) } : post) })); }
  function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
    if (key === "provider") setProviderVerified(false);
    setSettings((current) => ({ ...current, [key]: value }));
  }
  function requireStoryOrigin() {
    if (activeStoryContent.mapResearch?.origin) return true;
    setSection("map");
    setNotice("Primero confirma la ubicación inicial de esta historia en el mapa.");
    return false;
  }

  function updateStoryContent(storyId: string, update: (content: StoryContent) => StoryContent) {
    setStoryContents((current) => ({ ...current, [storyId]: update(current[storyId] ?? emptyStoryContent()) }));
  }
  function saveStoryMapResearch(research: StoryMapResearch) {
    updateStoryContent(activeStoryId, (current) => ({ ...current, mapResearch: research }));
  }
  function selectPlayerCharacter(name: string) {
    updateStoryContent(activeStoryId, (current) => {
      const profile = current.characters[name];
      const play = current.play ?? emptyStoryPlayState();
      return {
        ...current,
        playerCharacter: name,
        progression: { ...current.progression, [name]: current.progression[name] ?? emptyCharacterProgress() },
        play: { ...play, evolution: profile && !play.evolution[name] ? { ...play.evolution, [name]: { baseline: snapshotCharacter(profile), changes: [] } } : play.evolution },
      };
    });
  }
  function addTimelineEvent(details: Omit<StoryEvent, "id" | "order" | "occurredAt" | "source">, source: StoryEvent["source"] = "manual") {
    const occurredAt = new Date().toISOString();
    const event = makeStoryEvent([], details, source);
    updateStoryContent(activeStoryId, (current) => {
      const playerCharacter = current.playerCharacter || Object.keys(current.characters)[0];
      return {
        ...current,
        events: [...current.events, { ...event, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }],
        progression: playerCharacter ? { ...current.progression, [playerCharacter]: awardProgression(current.progression[playerCharacter], 0, "event", occurredAt) } : current.progression,
      };
    });
  }
  function reorderTimeline(ids: string[]) {
    updateStoryContent(activeStoryId, (current) => {
      const positions = new Map(ids.map((id, index) => [id, index]));
      return { ...current, events: current.events.map((event) => ({ ...event, order: positions.get(event.id) ?? event.order })) };
    });
  }
  function openStory(storyId: string) {
    setActiveStoryId(storyId);
    setActiveCharacter(Object.keys(storyContents[storyId]?.characters ?? {})[0] ?? "");
    setSection("story");
  }
  function openCurrentStoryChat() {
    if (!requireStoryOrigin()) return;
    const firstCharacter = Object.keys(characters)[0];
    if (!firstCharacter) {
      setCharacterModal(true);
      return;
    }
    setActiveCharacter(firstCharacter);
    setSection("chat");
  }
  function openSetupCharacter() {
    if (!requireStoryOrigin()) return;
    const firstCreatedStory = stories.find((story) => story.createdByUser);
    if (!firstCreatedStory) {
      setModal(true);
      return;
    }
    setActiveStoryId(firstCreatedStory.id);
    setActiveCharacter("");
    setCharacterModal(true);
  }
  function continueSetupStory() {
    const firstCreatedStory = stories.find((story) => story.createdByUser);
    if (firstCreatedStory) openStory(firstCreatedStory.id);
    else setModal(true);
  }
  function addChapter(title: string, content: string) {
    if (!title.trim() || !content.trim()) return;
    const createdAt = new Date().toISOString();
    const occurredAt = createdAt;
    updateStoryContent(activeStoryId, (current) => {
      const chapter = { id: `chapter-${Date.now()}`, title: title.trim(), content: content.trim(), createdAt };
      const event = makeStoryEvent([], { category: "chapter", title: chapter.title, description: chapter.content.slice(0, 1000), characterNames: current.playerCharacter ? [current.playerCharacter] : [] });
      const playerCharacter = current.playerCharacter || Object.keys(current.characters)[0];
      return {
        ...current,
        chapters: [...current.chapters, chapter],
        events: [...current.events, { ...event, occurredAt, order: current.events.reduce((highest, item) => Math.max(highest, item.order), -1) + 1 }],
        progression: playerCharacter ? { ...current.progression, [playerCharacter]: awardProgression(current.progression[playerCharacter], 20, "chapter", occurredAt) } : current.progression,
      };
    });
    window.setTimeout(() => void analyzeCompleteWorld(), 0);
  }
  async function generateStoryCover() {
    const story = stories.find((item) => item.id === activeStoryId);
    if (!story) return;
    try {
      const apiKey = loadLocalSecret("OPENAI_IMAGE_API_KEY") || loadLocalSecret("OPENAI_API_KEY");
      const response = await fetch("/api/images", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey, prompt: `Portada cinematográfica original para la historia «${story.title}». Categorías: ${(story.categories ?? [story.genre]).join(", ")}. Premisa: ${story.description}. Época: ${story.era || "sin definir"}. Tono: ${story.tone || "narrativo"}. Sin texto, sin letras, composición vertical.` }) });
      const result = await response.json() as { image?: string; error?: string };
      if (!response.ok || !result.image) throw new Error(result.error || "No se pudo generar la portada.");
      setStories((current) => current.map((item) => item.id === story.id ? { ...item, image: result.image! } : item));
      setNotice(`Portada guardada en «${story.title}».`);
    } catch (error) {
      setNotice(describeRequestError(error));
    }
  }
  const activeStory = stories.find((story) => story.id === activeStoryId);
  const activeStoryTitle = activeStory?.title || settings.universeName;
  const activePlayState = activeStoryContent.play ?? emptyStoryPlayState();
  const activePlayerName = activeStoryContent.playerCharacter || Object.keys(characters)[0] || "";
  const activePlayerProfile = characters[activePlayerName];
  const activePlayerEvolution = activePlayState.evolution[activePlayerName] ?? (activePlayerProfile ? { baseline: snapshotCharacter(activePlayerProfile), changes: [] } : undefined);
  const userInitials = profile.displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  return <div className="app-shell">
    <aside className="sidebar">
      <button className="brand-lockup" onClick={() => setSection("home")} aria-label="Ir al inicio"><span className="brand-mark">EF</span><span className="brand-name">MEMORIES<small>UNIVERSOS VIVOS</small></span></button>
      <button className="universe-switcher" onClick={() => setSection("library")}><span className="universe-orb">✦</span><span><small>HISTORIA ACTIVA</small><strong>{activeStoryTitle}</strong></span><span className="switch-chevron">⌄</span></button>
      <nav className="main-nav" aria-label="Navegación principal">{navigation.map((group) => <div className="nav-group" key={group.title}><p className="nav-label">{group.title}</p>{group.items.map((item) => <button key={item.id} className={`nav-item nav-${item.id} ${section === item.id || section === "chat" && item.id === "story" ? "active" : ""}`} onClick={() => setSection(item.id)}><span className="nav-mark">{item.icon}</span><span>{item.label}</span>{item.badge && <span className="nav-badge">{item.badge}</span>}</button>)}</div>)}</nav>
      <div className="sidebar-bottom">
        <div className="storage-note"><i className="status-dot"/><div><strong>SQLite local cifrada</strong><small>Guardado en este teléfono</small></div></div>

        <div className="user-profile"><div className="avatar avatar-user">{userInitials}</div><div><strong>{profile.displayName}</strong><small>@{profile.username}</small></div><button className="more-button" onClick={onLogout} aria-label="Cerrar sesión" title="Cerrar sesión">↪</button></div>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="crumb"><span>EF /</span> {sections[section]}</div><div className="topbar-right"><span className="world-clock"><i className="status-dot"/> {new Intl.DateTimeFormat("es", { day: "2-digit", month: "short" }).format(new Date(`${settings.fictionalDate}T12:00:00`)).replace(".", "").toUpperCase()} · {settings.fictionalTime}</span><button className="icon-button" aria-label="Notificaciones" title="Ver notificaciones" onClick={() => setNotice("No tienes notificaciones pendientes.")}>♧<i/></button><div className="avatar avatar-user top-avatar">{userInitials}</div></div></header>
      {notice && <button className="notice" onClick={() => setNotice("")} title="Cerrar aviso"><span>{notice}</span><b>×</b></button>}
      {section === "home" && <>
        <GettingStartedPanel displayName={profile.displayName} providerName={providerNames[settings.provider]} providerReady={providerVerified && Boolean(loadLocalSecret(providerSecretNames[settings.provider]))} imageReady={Boolean(loadLocalSecret("OPENAI_IMAGE_API_KEY") || loadLocalSecret("OPENAI_API_KEY"))} storyReady={Boolean(stories.some((story) => story.createdByUser))} characterReady={Boolean(stories.find((story) => story.createdByUser && Object.keys(storyContents[story.id]?.characters ?? {}).length > 0))} activeStoryTitle={stories.find((story) => story.createdByUser)?.title ?? ""} onOpenSettings={() => setSection("settings")} onCreateStory={() => setModal(true)} onCreateCharacter={openSetupCharacter} onContinue={continueSetupStory}/>
        <WorldDashboard story={stories.find((story) => story.id === activeStoryId)} characters={Object.entries(characters).map(([name, character]) => ({ name, initials: character.initials, place: character.place }))} posts={posts} chapters={activeStoryContent.chapters} fictionalTime={settings.fictionalTime} onContinue={() => setSection("story")} onCreate={() => setModal(true)} onSection={setSection}/>
      </>}
        {section === "story" && <StoryOverview story={activeStory} chapters={activeStoryContent.chapters} assets={activeStoryContent.assets ?? []} characterNames={Object.keys(characters)} postCount={posts.length} onAddChapter={addChapter} onOpenCharacters={() => setSection("characters")} onOpenVortex={() => setSection("vortex")} onOpenChat={openCurrentStoryChat} onOpenPlay={startInteractivePlay} onOpenTimeline={() => setSection("timeline")} onOpenMap={() => setSection("map")} onOpenCharacter={(name) => { setActiveCharacter(name); setSection("chat"); }} onGenerateCover={generateStoryCover} onAddAsset={addWorldAsset} onRemoveAsset={removeWorldAsset} onAnalyzeImage={(image, subject) => analyzeImageWithAI(image, subject, settings)} onAnalyzeWorld={() => analyzeCompleteWorld()}/>}
      {section === "play" && <StoryPlay storyTitle={activeStoryTitle} characterNames={Object.keys(characters)} playerCharacter={activePlayerName} progress={activeStoryContent.progression[activePlayerName] ?? emptyCharacterProgress()} onSelectCharacter={selectPlayerCharacter} onOpenTimeline={() => setSection("timeline")} onCreateCharacter={() => { if (requireStoryOrigin()) setCharacterModal(true); }} scene={activePlayState.currentScene} busy={gameBusy} storyImage={activeStory?.image} profile={activePlayerProfile} evolution={activePlayerEvolution} dismissedCharacterNames={activePlayState.dismissedCharacterNames} onChoose={chooseInteractiveOption} onSendAction={(action) => void advanceInteractiveScene(action)} onGenerateScene={() => void advanceInteractiveScene("Comenzar la historia")} onUnlockCandidate={unlockStoryCharacter} onDismissCandidate={dismissStoryCharacter} onUpdateSceneImage={updateSceneImage} onAnalyzeImage={(image, subject) => analyzeImageWithAI(image, subject, settings)} onSceneImageAnalysis={updateSceneVisualDescription} combat={activePlayState.combat} onCombatAction={actInCombat} onContinueCombat={continueAfterCombat}/>}
      {section === "timeline" && <StoryTimeline storyTitle={activeStoryTitle} events={activeStoryContent.events} onCreate={addTimelineEvent} onEdit={(id, title, description) => updateStoryContent(activeStoryId, (current) => ({ ...current, events: current.events.map((event) => event.id === id ? { ...event, title, description } : event) }))} onDelete={(id) => updateStoryContent(activeStoryId, (current) => ({ ...current, events: current.events.filter((event) => event.id !== id) }))} onReorder={reorderTimeline}/>}
        {section === "chat" && (characters[activeCharacter] ? <CharacterChat character={activeCharacter} profile={characters[activeCharacter]} messages={messages} draft={draft} setDraft={setDraft} onSubmit={sendAction} busy={busy} onBack={() => setSection("story")} onNotice={setNotice} storyTitle={activeStoryTitle}/> : <StoryOverview story={activeStory} chapters={activeStoryContent.chapters} assets={activeStoryContent.assets ?? []} characterNames={Object.keys(characters)} postCount={posts.length} onAddChapter={addChapter} onOpenCharacters={() => setSection("characters")} onOpenVortex={() => setSection("vortex")} onOpenChat={openCurrentStoryChat} onOpenPlay={startInteractivePlay} onOpenTimeline={() => setSection("timeline")} onOpenMap={() => setSection("map")} onOpenCharacter={(name) => { setActiveCharacter(name); setSection("chat"); }} onGenerateCover={generateStoryCover} onAddAsset={addWorldAsset} onRemoveAsset={removeWorldAsset} onAnalyzeImage={(image, subject) => analyzeImageWithAI(image, subject, settings)} onAnalyzeWorld={() => analyzeCompleteWorld()}/> )}
        {section === "map" && <StoryMapExplorer key={activeStoryId} storyTitle={activeStoryTitle} research={activeStoryContent.mapResearch} tileUrl={settings.mapTileUrl} satelliteUrl={settings.mapSatelliteUrl} apiKey={normalizeMaptilerKey(loadLocalSecret("MAPTILER_API_KEY") || "")} placesEndpoint={settings.mapPlacesEndpoint} aiReady={Boolean(loadLocalSecret(providerSecretNames[settings.provider])) || providerVerified} onSave={saveStoryMapResearch} onAnalyze={(places, _origin, radius) => interpretMapWithAI(places, radius, settings)}/>}
      {section === "characters" && <CharacterRoster profiles={characters} onAdd={() => { if (requireStoryOrigin()) setCharacterModal(true); }} onOpenChat={(name) => { if (!requireStoryOrigin()) return; setActiveCharacter(name); setSection("chat"); }} onToggleStatus={toggleCharacterStatus} storyTitle={activeStoryTitle} onUpdateVisual={updateCharacterVisual} onAnalyzeImage={(image, subject) => analyzeImageWithAI(image, subject, settings)}/>}
      {section === "vortex" && <VortexBoard posts={posts} draft={postDraft} setDraft={setPostDraft} onPublish={publish} onLike={like} onReply={replyToPost} onShare={sharePost} onOpenCharacter={(name) => { if (characters[name]) { setActiveCharacter(name); setSection("chat"); } else setNotice(`${name} todavía no está en este elenco.`); }} storyTitle={activeStoryTitle} displayName={profile.displayName} username={profile.username} characters={Object.entries(characters).map(([name, character]) => ({ name, place: character.place, initials: character.initials }))}/ >}
      {section === "library" && <StoryLibrary stories={stories} onCreate={() => setModal(true)} onContinue={(story) => openStory(story.id)} onToggleArchive={toggleStoryArchive} onDelete={deleteStory}/ >}
      {section === "settings" && <WorkspaceSettings settings={settings} updateSetting={updateSetting} onVerify={verifyAI} onCredentialsChanged={() => setProviderVerified(false)} onExport={exportLocalData} onReset={resetLocalData}/>}
      {section === "story" && <WorldEntityLibrary entities={activeStoryContent.entities ?? emptyStoryEntityState()} characterNames={Object.keys(characters)} onAdd={addWorldObject} onRemove={removeWorldObject}/>}
      {section === "story" && <WorldEntityLibrary entities={activeStoryContent.entities ?? emptyStoryEntityState()} characterNames={Object.keys(characters)} onAdd={addWorldObject} onRemove={removeWorldObject}/>}
    </main>
    {modal && <StoryCreator onClose={() => setModal(false)} onCreate={createStory} onAnalyzeImage={(image, subject) => analyzeImageWithAI(image, subject, settings)}/>}
    {characterModal && <CharacterCreator existingNames={Object.keys(characters)} storyCharacters={characters} onClose={() => setCharacterModal(false)} onCreate={createCharacter} onAnalyzeImage={(image, subject) => analyzeImageWithAI(image, subject, settings)}/>}
  </div>;
}

function Dashboard({ story, onContinue, onCreate, onSection }: { story?: Story; onContinue: () => void; onCreate: () => void; onSection: (section: Section) => void }) {
  return <div className="page-content dashboard-page"><div className="welcome-row"><div><span className="eyebrow">MIÉRCOLES, 16 DE OCTUBRE</span><h1>Tu historia <em>aún respira.</em></h1><p>El mundo siguió girando mientras no estabas.</p></div><button className="button button-outline" onClick={onCreate}><span className="plus">＋</span> Crear historia</button></div>
    <section className="featured-story" style={{ backgroundImage: `linear-gradient(90deg, rgba(10,17,18,.96), rgba(10,17,18,.72) 45%, rgba(10,17,18,.08)), url("${story?.image || covers[0]}")` }}><div className="featured-copy"><div className="featured-tags"><span className="live-tag"><i/> EN CURSO</span><span>CAPÍTULO 04 <b>·</b> 2 H 18 MIN</span></div><h2>{story?.title || "Una historia por comenzar"}</h2><p>{story?.description || "Crea un universo para empezar a jugar."}</p><div className="story-meta"><div className="mini-avatars"><span className="mini-avatar mara">M</span><span className="mini-avatar ivo">I</span><span className="mini-avatar nadia">N</span></div><span>Mara, Ivo y Nadia siguen aquí</span></div><button className="button button-primary" onClick={onContinue}>Continuar historia <span>→</span></button></div><div className="featured-caption"><span>PUERTO UMBRAL</span><span>41° 23&apos; N · 02° 10&apos; E</span></div></section>
    <section className="world-pulse"><div className="pulse-heading"><div><span className="eyebrow">AHORA MISMO</span><h2>El pulso del universo</h2></div><button className="text-button" onClick={() => onSection("characters")}>Ver personajes <span>→</span></button></div><div className="pulse-grid"><Pulse icon="◷" title="HORA DEL UNIVERSO" value={<>21:42 <small>PM</small></>} note="La lluvia no ha parado en 3 horas."/><Pulse icon="◉" title="PERSONAJES DESPIERTOS" value={<>3 <small>/ 8</small></>} note="Mara está en el Café Orilla" avatars/><Pulse icon="⌁" title="ÚLTIMO ACONTECIMIENTO" value="Hace 12 min" note="Ivo llegó al puente del distrito norte."/></div></section>
    <section className="dashboard-bottom"><div className="activity-section"><div className="section-heading"><div><span className="eyebrow">EL MUNDO SIGUE</span><h2>Desde Puerto Umbral</h2></div><button className="text-button" onClick={() => onSection("vortex")}>Abrir Vortex <span>→</span></button></div><Activity initials="MV" tone="mara" name="Mara Vey" detail="publicó en Vortex" time="hace 8 min" text="Hay noches en que la ciudad parece contener la respiración."/><Activity initials="IS" tone="ivo" name="Ivo Salcedo" detail="se desplazó a" time="hace 26 min" text="Puente del distrito norte"/><Activity initials="NS" tone="nadia" name="Nadia Sol" detail="está en" time="hace 1 h" text="Café Orilla · turno de noche"/></div><div className="quick-stats"><span className="eyebrow">TU SESIÓN</span><div className="stat-line"><span>Recuerdos guardados</span><strong>12</strong></div><div className="stat-line"><span>Misiones activas</span><strong>02</strong></div><div className="stat-line"><span>Relaciones descubiertas</span><strong>07</strong></div><button className="stats-link" onClick={() => onSection("story")}>Ver registro de historia <span>↗</span></button></div></section>
  </div>;
}
function Pulse({ icon, title, value, note, avatars }: { icon: string; title: string; value: ReactNode; note: string; avatars?: boolean }) { return <div className="pulse-card"><span className="pulse-glyph">{icon}</span><div><small>{title}</small><strong>{value}</strong>{avatars && <div className="presence-avatars"><span className="mini-avatar mara">M</span><span className="mini-avatar ivo">I</span><span className="mini-avatar nadia">N</span></div>}<p>{note}</p></div></div>; }
function Activity({ initials, tone, name, detail, time, text }: { initials: string; tone: string; name: string; detail: string; time: string; text: string }) { return <div className="activity-item"><div className={`avatar avatar-${tone}`}>{initials}</div><div className="activity-copy"><div><strong>{name}</strong><span> {detail}</span><time>{time}</time></div><p>{text}</p></div><span className="activity-dot"/></div>; }

function StoryView({ character, messages, draft, setDraft, onSubmit, busy }: { character: CharacterName; messages: Message[]; draft: string; setDraft: (value: string) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; busy: boolean }) {
  if (character !== "Mara Vey") {
    const profile = initialCharacterProfiles[character];
    return <div className="page-content story-page"><div className="story-topline"><button className="back-link">← <span>El eco de los ausentes</span></button><span className="chapter-label">CAPÍTULO 04 <b>·</b> {profile.place.toUpperCase()}</span></div><div className="scene-banner"><div><span className="eyebrow">PUERTO UMBRAL · 16 OCT · 21:42</span><h1>Encuentro con {character}</h1><p>{profile.place} · {profile.mood.toLowerCase()}</p></div><div className="scene-weather">☂ <span>14°</span></div></div><div className="scene-layout"><div className="scene-art"><div className="scene-location">{profile.place.toUpperCase()} <span>•</span> PUERTO UMBRAL</div><div className="scene-person"><div className="portrait-mara">{profile.initials.slice(0, 1)}</div><div><strong>{character}</strong><span>{profile.mood} · {profile.role}</span></div></div></div><section className="dialogue-panel"><div className="dialogue-header"><div className={`avatar avatar-${character === "Ivo Salcedo" ? "ivo" : "nadia"}`}>{profile.initials}</div><div><strong>{character}</strong><small>En {profile.place} <i className="status-dot"/></small></div><button className="text-button">Ver perfil</button></div><div className="dialogue-log">{messages.map((message, index) => <div key={`${message.time}-${index}`} className={`message-row ${message.role === "user" ? "player-message" : ""}`}><span className="message-speaker">{message.role === "user" ? "TÚ" : character.toUpperCase()} <time>{message.time}</time></span><p>{message.content}</p></div>)}{busy && <div className="typing-indicator"><i/><i/><i/> {character} está pensando</div>}</div><form className="action-composer" onSubmit={onSubmit}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={`¿Qué haces o qué le dices a ${character}?`} rows={2}/><div className="composer-tools"><span>＋ &nbsp; Acción libre</span><button className="send-button" type="submit" disabled={busy || !draft.trim()} aria-label="Enviar acción">{busy ? "···" : "↑"}</button></div></form></section></div><div className="story-footer"><span><i className="status-dot"/> Conversación guardada localmente</span><span>LORE ACTIVO <b>Puerto Umbral</b> · <b>{character}</b></span></div></div>;
  }
  return <div className="page-content story-page"><div className="story-topline"><button className="back-link">← <span>El eco de los ausentes</span></button><span className="chapter-label">CAPÍTULO 04 <b>·</b> EL CAFÉ ORILLA</span><button className="icon-button" aria-label="Opciones de historia">···</button></div><div className="scene-banner"><div><span className="eyebrow">PUERTO UMBRAL · 16 OCT · 21:42</span><h1>Una conversación pendiente</h1><p>Café Orilla · lluvia intensa · últimos clientes</p></div><div className="scene-weather">☂ <span>14°</span></div></div><div className="scene-layout"><div className="scene-art"><div className="scene-location">CAFÉ ORILLA <span>•</span> DISTRITO VIEJO</div><div className="scene-person"><div className="portrait-mara">M</div><div><strong>Mara Vey</strong><span>Inquieta · evitando tu mirada</span></div></div></div><section className="dialogue-panel"><div className="dialogue-header"><div className="avatar avatar-mara">MV</div><div><strong>Mara Vey</strong><small>En el Café Orilla <i className="status-dot"/></small></div><button className="text-button">Ver perfil</button></div><div className="dialogue-log">{messages.map((message, index) => <div key={`${message.time}-${index}`} className={`message-row ${message.role === "user" ? "player-message" : ""}`}><span className="message-speaker">{message.role === "user" ? "TÚ" : "MARA"} <time>{message.time}</time></span><p>{message.content}</p></div>)}{busy && <div className="typing-indicator"><i/><i/><i/> Mara está pensando</div>}</div><form className="action-composer" onSubmit={onSubmit}><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="¿Qué haces o qué dices? La historia entiende acciones libres..." rows={2}/><div className="composer-tools"><span>＋ &nbsp; Acción libre</span><button className="send-button" type="submit" disabled={busy || !draft.trim()} aria-label="Enviar acción">{busy ? "···" : "↑"}</button></div></form></section></div><div className="story-footer"><span><i className="status-dot"/> Estado guardado localmente</span><span>LORE ACTIVO <b>Puerto Umbral</b> · <b>Mara Vey</b></span></div></div>;
}

function CharactersView() {
  const people = [
    { name: "Mara Vey", role: "Propietaria del Café Orilla", mood: "Inquieta", place: "Café Orilla", confidence: 62, initials: "MV", tone: "mara", image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80", detail: "Sabe algo sobre la noche del muelle. Todavía no decide si contártelo." },
    { name: "Ivo Salcedo", role: "Fotógrafo local", mood: "Alerta", place: "Puente Norte", confidence: 38, initials: "IS", tone: "ivo", image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80", detail: "Fue el último en ver las luces antes del apagón del distrito." },
    { name: "Nadia Sol", role: "Turno de noche · Café Orilla", mood: "Serena", place: "Café Orilla", confidence: 74, initials: "NS", tone: "nadia", image: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=600&q=80", detail: "Te escucha más de lo que habla. Recuerda cada visita." },
  ];
  return <div className="page-content"><div className="page-title-row"><div><span className="eyebrow">ELENCO DEL UNIVERSO</span><h1>Personajes</h1><p>Ocho vidas en Puerto Umbral. Tres están despiertas ahora.</p></div><button className="button button-outline">＋ Añadir personaje</button></div><div className="character-toolbar"><div className="filter-tabs"><button className="selected">Todos <span>08</span></button><button>Activos <span>03</span></button><button>Descubiertos <span>05</span></button></div><button className="sort-button">Ordenar: relevancia⌄</button></div><div className="character-grid">{people.map((person) => <article className="character-card" key={person.name}><div className="character-photo" style={{ backgroundImage: `linear-gradient(0deg, rgba(14,19,19,.9), transparent 62%), url("${person.image}")` }}><span className="character-presence"><i className="status-dot"/> EN EL MUNDO</span><button aria-label={`Opciones de ${person.name}`}>···</button><div className="character-name"><h2>{person.name}</h2><span>{person.role}</span></div></div><div className="character-info"><div className="character-vitals"><span><small>ESTADO</small><b>{person.mood}</b></span><span><small>UBICACIÓN</small><b>{person.place}</b></span></div><p>{person.detail}</p><div className="relationship"><span>Tu relación</span><b>Confianza · {person.confidence}%</b><div className="relationship-track"><i style={{ width: `${person.confidence}%` }}/></div></div><button className="character-chat">Abrir conversación <span>→</span></button></div></article>)}</div></div>;
}

function VortexView({ posts, draft, setDraft, onPublish, onLike }: { posts: Post[]; draft: string; setDraft: (value: string) => void; onPublish: (event: FormEvent<HTMLFormElement>) => void; onLike: (id: number) => void }) {
  return <div className="page-content vortex-page"><div className="vortex-heading"><div><span className="eyebrow">PUERTO UMBRAL · RED LOCAL</span><h1>Vortex<span>®</span></h1><p>Lo que el mundo dice cuando tú no estás mirando.</p></div><button className="button button-outline">◉ <span>3 conectados</span></button></div><div className="vortex-layout"><section className="vortex-feed"><div className="vortex-tabs"><button className="selected">Para ti</button><button>Siguiendo</button><button>Tendencias</button><span className="feed-live"><i className="status-dot"/> EN VIVO</span></div><form className="post-composer" onSubmit={onPublish}><div className="avatar avatar-user">AR</div><div className="post-input"><textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="¿Qué está pasando en Puerto Umbral?" rows={2}/><div><span>Visible para seguidores</span><button type="submit" disabled={!draft.trim()}>Publicar <span>↗</span></button></div></div></form>{posts.map((post) => <article className="social-post" key={post.id}><div className={`avatar avatar-${post.author === "Mara Vey" ? "mara" : post.author === "Ivo Salcedo" ? "ivo" : post.author === "Nadia Sol" ? "nadia" : "user"}`}>{post.initials}</div><div className="social-post-content"><div className="post-byline"><div><strong>{post.author}</strong><span>{post.handle}</span><time>· {post.time}</time></div><button aria-label="Más opciones">···</button></div><p>{post.text}</p>{post.image && <div className="post-image" style={{ backgroundImage: `url("${post.image}")` }}/>}<div className="post-actions"><button className={post.liked ? "liked" : ""} onClick={() => onLike(post.id)} aria-label="Me gusta">♡ <span>{post.likes}</span></button><button>◯ <span>Responder</span></button><button>↗ <span>Compartir</span></button><span className="post-location">⌁ Puerto Umbral</span></div></div></article>)}</section><aside className="vortex-aside"><section className="aside-panel"><span className="eyebrow">TENDENCIA LOCAL</span><h3>#ApagónNorte</h3><p>12 personajes hablando de esto</p><div className="trend-divider"/><h3>#CaféOrilla</h3><p>7 publicaciones · esta noche</p><button className="text-button">Ver tendencias →</button></section><section className="aside-panel"><span className="eyebrow">ACTIVOS AHORA</span>{[["MV", "Mara Vey", "mara"], ["IS", "Ivo Salcedo", "ivo"], ["NS", "Nadia Sol", "nadia"]].map(([initials, name, tone]) => <div className="active-person" key={name}><div className={`avatar avatar-${tone}`}>{initials}</div><div><strong>{name}</strong><small><i className="status-dot"/> En línea</small></div><button aria-label={`Ver ${name}`}>···</button></div>)}</section></aside></div></div>;
}

function LibraryView({ stories, onCreate, onContinue }: { stories: Story[]; onCreate: () => void; onContinue: () => void }) {
  return <div className="page-content"><div className="page-title-row"><div><span className="eyebrow">TUS MUNDOS, TUS REGLAS</span><h1>Biblioteca</h1><p>Historias que guardan el lugar exacto donde las dejaste.</p></div><button className="button button-primary" onClick={onCreate}>＋ Crear historia</button></div><div className="library-filters"><button className="selected">Todas las historias <span>{stories.length}</span></button><button>En curso <span>1</span></button><button>Archivadas <span>0</span></button><div className="library-sort">Última actividad⌄</div></div><div className="library-grid">{stories.map((story, index) => <article className="library-card" key={`${story.title}-${index}`}><div className="library-image" style={{ backgroundImage: `linear-gradient(0deg, rgba(13,19,18,.82), transparent 78%), url("${story.image}")` }}><span>{story.genre}</span><button aria-label="Opciones">···</button></div><div className="library-card-copy"><div><h2>{story.title}</h2><span className="library-state"><i className="status-dot"/> EN CURSO</span></div><p>{story.description}</p><div className="library-card-bottom"><span>Actualizada hace 12 min</span><button onClick={onContinue}>Continuar →</button></div></div></article>)}<button className="library-add" onClick={onCreate}><span>＋</span><strong>Empezar desde cero</strong><small>Un mundo nuevo te espera.</small></button></div></div>;
}

function SettingsView({ settings, updateSetting, onVerify }: { settings: Settings; updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void; onVerify: () => void }) {
  return <div className="page-content settings-page"><div className="page-title-row"><div><span className="eyebrow">PREFERENCIAS DEL ESPACIO</span><h1>Ajustes</h1><p>Conecta tus herramientas y configura cómo vive tu universo.</p></div><span className="saved-indicator"><i className="status-dot"/> Guardado en este dispositivo</span></div><div className="settings-layout"><nav className="settings-nav"><button className="selected">Inteligencia artificial</button><button>Universo y tiempo</button><button>Privacidad</button><button>Datos y memoria</button></nav><section className="settings-panel"><div className="settings-section-heading"><span className="settings-icon">✳</span><div><h2>Proveedor de IA</h2><p>Usa tu propia clave para generar respuestas narrativas. Sin clave, la demo sigue funcionando.</p></div></div><label className="field-label">Proveedor<select value={settings.provider} onChange={(event) => { const provider = event.target.value as Provider; updateSetting("provider", provider); updateSetting("model", modelDefaults[provider]); }}><option value="openai">OpenAI</option><option value="openrouter">OpenRouter</option><option value="groq">Groq</option><option value="deepseek">DeepSeek</option></select></label><label className="field-label">Modelo<input value={settings.model} onChange={(event) => updateSetting("model", event.target.value)} placeholder={modelDefaults[settings.provider]}/><small>Identificador del modelo disponible en tu cuenta de {providerNames[settings.provider]}.</small></label><div className="settings-section-heading"><div><h2>Credenciales administradas</h2><p>Las claves API se configuran en el servidor mediante variables de entorno y no se guardan ni muestran en el navegador.</p></div></div><div className="credential-warning"><span>!</span><p>No compartas este dispositivo. Para producción, guarda las claves en variables de entorno del servidor y activa autenticación.</p></div><div className="settings-actions"><button className="button button-outline" onClick={onVerify}>Verificar ajustes</button><span>Los cambios se guardan automáticamente.</span></div><div className="settings-separator"/><div className="settings-section-heading second-setting"><span className="settings-icon">◷</span><div><h2>Reloj narrativo</h2><p>El tiempo del mundo avanza según las acciones, no según el reloj real.</p></div></div><div className="setting-row"><div><strong>Avanzar tiempo en segundo plano</strong><small>Los personajes continúan con sus rutinas mientras no estás.</small></div><button className="toggle-control" aria-label="Avanzar el tiempo en segundo plano"><span/></button></div><div className="setting-row"><div><strong>Ritmo de la historia</strong><small>Controla cuánto tiempo consume cada acción.</small></div><select defaultValue="balanced"><option value="slow">Pausado</option><option value="balanced">Equilibrado</option><option value="fast">Rápido</option></select></div></section></div></div>;
}
