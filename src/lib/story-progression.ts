export type StoryEventCategory = "decision" | "character" | "memory" | "discovery" | "milestone" | "death" | "chapter" | "scene" | "dice" | "combat";
export type StoryEvent = {
  id: string;
  category: StoryEventCategory;
  title: string;
  description: string;
  characterNames: string[];
  occurredAt: string;
  order: number;
  source: "automatic" | "manual";
  chapterId?: string;
  sceneId?: string;
};
export type CharacterProgress = {
  xp: number;
  level: number;
  turns: number;
  chapters: number;
  events: number;
  achievements: Record<string, string>;
};
export type ProgressActivity = "turn" | "chapter" | "event";

export const achievementDefinitions = [
  { id: "first-turn", title: "Primer paso", description: "Toma parte en tu primera decisión." },
  { id: "first-chapter", title: "Cronista", description: "Deja un capítulo escrito en tu historia." },
  { id: "first-event", title: "Memoria viva", description: "Registra el primer acontecimiento." },
  { id: "level-three", title: "Voz del destino", description: "Alcanza el nivel 3." },
] as const;

export function emptyCharacterProgress(): CharacterProgress {
  return { xp: 0, level: 1, turns: 0, chapters: 0, events: 0, achievements: {} };
}

export function awardProgression(
  current: CharacterProgress | undefined,
  points: number,
  activity: ProgressActivity,
  unlockedAt = new Date().toISOString(),
): CharacterProgress {
  const previous = current ?? emptyCharacterProgress();
  const progress = {
    ...previous,
    xp: Math.max(0, previous.xp) + Math.max(0, points),
    turns: previous.turns + Number(activity === "turn"),
    chapters: previous.chapters + Number(activity === "chapter"),
    events: previous.events + Number(activity === "event"),
  };
  progress.level = Math.floor(progress.xp / 100) + 1;

  const unlock = (id: string, condition: boolean) => {
    if (condition && !progress.achievements[id]) progress.achievements[id] = unlockedAt;
  };
  unlock("first-turn", progress.turns >= 1);
  unlock("first-chapter", progress.chapters >= 1);
  unlock("first-event", progress.events >= 1);
  unlock("level-three", progress.level >= 3);
  return progress;
}