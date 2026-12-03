import { DiceRoll } from "@dice-roller/rpg-dice-roller";

export type InteractiveChoiceKind = "story" | "investigation" | "check" | "combat";

export type InteractiveChoice = {
  id: string;
  label: string;
  kind: InteractiveChoiceKind;
  characterName?: string;
  field?: string;
  attribute?: string;
  difficulty?: 8 | 12 | 16;
};

export type InteractiveDialogue = {
  characterName: string;
  text: string;
};

export type InteractiveEncounter = {
  enemyName: string;
  enemyDefense: number;
  enemyMaxHitPoints: number;
  enemyAttackBonus: number;
};

export type CharacterDiscovery = {
  characterName: string;
  field: string;
  value: string;
  evidence: string;
};

export type NewCharacterCandidate = {
  name: string;
  role?: string;
  category?: string;
  age?: string;
  appearance?: string;
  personality?: string[];
  values?: string[];
  backstory?: string;
  place?: string;
  mood?: string;
  evidence: string;
};

export type InteractiveScene = {
  id: string;
  chapterId?: string;
  chapterTitle?: string;
  passage: string;
  dialogue: InteractiveDialogue[];
  innerMonologue?: string;
  mood?: string;
  image?: string;
  visualDescription?: string;
  choices: InteractiveChoice[];
  newCharacters: NewCharacterCandidate[];
  discoveries: CharacterDiscovery[];
  encounter?: InteractiveEncounter;
  createdAt: string;
};

export type CharacterSnapshot = {
  role?: string;
  age?: string;
  place?: string;
  mood?: string;
  appearance?: string;
  personality?: string[];
  values?: string[];
  strengths?: string[];
  fears?: string;
  goals?: string[];
  skills?: string[];
  inventory?: string[];
  attributes?: Record<string, number>;
};

export type CharacterEvolution = {
  baseline: CharacterSnapshot;
  changes: {
    id: string;
    field: string;
    before: string;
    after: string;
    cause: string;
    sceneId?: string;
    occurredAt: string;
  }[];
};

export type WorldObjectKind = "item" | "document" | "key" | "weapon" | "tool" | "medicine" | "relic" | "clothing" | "food" | "vehicle" | "container" | "animal" | "evidence";
export type WorldObjectState = "good" | "worn" | "damaged" | "broken" | "lost" | "consumed" | "hidden";
export type OwnershipMode = "owner" | "custodian" | "borrowed" | "stolen" | "lost" | "shared";

export type WorldObject = {
  id: string;
  kind: WorldObjectKind;
  name: string;
  description: string;
  quantity: number;
  state: WorldObjectState;
  image?: string;
  visualTraits: string[];
  locationId?: string;
  locationName?: string;
  ownerCharacterName?: string;
  custodyCharacterName?: string;
  containerObjectId?: string;
  evidence?: string;
  source: "user" | "analysis" | "scene" | "migration";
  createdAt: string;
  updatedAt: string;
};

export type InventoryEntry = {
  objectId: string;
  quantity: number;
  equipped: boolean;
  visible: boolean;
  containerId?: string;
  locationLabel?: string;
};

export type VehicleDetails = {
  vehicleObjectId: string;
  brand?: string;
  model?: string;
  year?: string;
  registration?: string;
  color?: string;
  capacity?: number;
  fuel?: string;
  condition: WorldObjectState;
  locationName?: string;
  ownerCharacterName?: string;
  driverCharacterName?: string;
  passengerNames: string[];
};

export type OwnershipTransfer = {
  id: string;
  objectId: string;
  fromCharacterName?: string;
  toCharacterName?: string;
  mode: OwnershipMode;
  sceneId?: string;
  chapterId?: string;
  cause: string;
  occurredAt: string;
};

export type WorldAssetKind = "place" | "object" | "animal" | "map";

export type WorldAsset = {
  id: string;
  kind: WorldAssetKind;
  name: string;
  description: string;
  image: string;
  visualTraits: string[];
  createdAt: string;
};

export type InteractiveTurn = {
  id: string;
  sceneId: string;
  chapterId?: string;
  action: string;
  outcome: string;
  occurredAt: string;
};

export type Combatant = {
  name: string;
  hitPoints: number;
  maxHitPoints: number;
  defense: number;
  attackBonus?: number;
};

export type CombatState = {
  player: Combatant;
  enemies: Combatant[];
  defending: boolean;
  active: boolean;
  round: number;
  lastResult: string;
  result?: string;
};

export type CheckResult = {
  die: number;
  modifier: number;
  total: number;
  difficulty: number;
  success: boolean;
};

export type StoryEntityState = {
  objects: WorldObject[];
  inventories: Record<string, InventoryEntry[]>;
  vehicles: VehicleDetails[];
  ownershipTransfers: OwnershipTransfer[];
};

export function emptyStoryEntityState(): StoryEntityState {
  return { objects: [], inventories: {}, vehicles: [], ownershipTransfers: [] };
}

export type StoryPlayState = {
  currentScene?: InteractiveScene;
  scenes: InteractiveScene[];
  turns: InteractiveTurn[];
  pendingCharacter?: NewCharacterCandidate;
  combat?: CombatState;
  dismissedCharacterNames: string[];
  evolution: Record<string, CharacterEvolution>;
};

export function emptyStoryPlayState(): StoryPlayState {
  return {
    scenes: [],
    turns: [],
    dismissedCharacterNames: [],
    evolution: {},
  };
}

export function resolveAttributeCheck(score: number, difficulty: 8 | 12 | 16): CheckResult {
  const die = new DiceRoll("1d20").total;
  const modifier = Math.floor((Math.max(1, Math.min(10, score)) - 5) / 2);
  const total = die + modifier;
  return { die, modifier, total, difficulty, success: total >= difficulty };
}

export function rollDamage(): number {
  return new DiceRoll("1d6").total;
}

export function resolveCombatTurn(combat: CombatState, action: "attack" | "defend", strength: number): CombatState {
  if (!combat.active) return combat;
  const enemies = combat.enemies.map((enemy) => ({ ...enemy }));
  const player = { ...combat.player };
  const messages: string[] = [];
  const modifier = Math.floor((Math.max(1, Math.min(10, strength)) - 5) / 2);
  if (action === "attack") {
    const target = enemies.find((enemy) => enemy.hitPoints > 0);
    if (target) {
      const attack = new DiceRoll("1d20").total + modifier;
      if (attack >= target.defense) {
        const damage = rollDamage() + Math.max(0, modifier);
        target.hitPoints = Math.max(0, target.hitPoints - damage);
        messages.push(`Golpeas a ${target.name} y le causas ${damage} de daño.`);
      } else messages.push(`Tu ataque no alcanza a ${target.name}.`);
    }
  } else {
    messages.push("Te preparas para reducir el siguiente golpe.");
  }
  if (enemies.some((enemy) => enemy.hitPoints > 0)) {
    const attacker = enemies.find((enemy) => enemy.hitPoints > 0)!;
    const attack = new DiceRoll("1d20").total + (attacker.attackBonus ?? 2);
    if (attack >= player.defense) {
      const rawDamage = rollDamage();
      const damage = action === "defend" || combat.defending ? Math.ceil(rawDamage / 2) : rawDamage;
      player.hitPoints = Math.max(0, player.hitPoints - damage);
      messages.push(`${attacker.name} te causa ${damage} de daño${damage < rawDamage ? ` (${rawDamage} reducido al defender)` : ""}.`);
    } else messages.push(`${attacker.name} falla su ataque.`);
  }
  const victory = enemies.every((enemy) => enemy.hitPoints <= 0);
  const defeat = player.hitPoints <= 0;
  return {
    ...combat,
    player,
    enemies,
    defending: false,
    round: combat.round + 1,
    lastResult: messages.join(" "),
    active: !victory && !defeat,
    result: victory ? "Victoria" : defeat ? "Derrota" : undefined,
  };
}

export function migrateInventoryStrings(characterName: string, inventory: string[] | undefined, entityState: StoryEntityState): StoryEntityState {
  const nextObjects = [...entityState.objects];
  const nextInventory = [...(entityState.inventories[characterName] ?? [])];
  for (const rawName of inventory ?? []) {
    const name = rawName.trim();
    if (!name) continue;
    const existing = nextObjects.find((object) => object.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    let objectId = existing?.id;
    if (!existing) {
      objectId = `object-migrated-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const now = new Date().toISOString();
      nextObjects.push({
        id: objectId,
        kind: /coche|auto|motocicleta|moto|camioneta|vehículo|vehiculo/i.test(name) ? "vehicle" : /libreta|cuaderno|diario|mapa/i.test(name) ? "document" : "item",
        name,
        description: "Inventario previo convertido automáticamente.",
        quantity: 1,
        state: "good",
        visualTraits: [],
        ownerCharacterName: characterName,
        custodyCharacterName: characterName,
        evidence: "Migración desde inventario existente",
        source: "migration",
        createdAt: now,
        updatedAt: now,
      });
    }
    if (objectId && !nextInventory.some((entry) => entry.objectId === objectId)) {
      nextInventory.push({ objectId, quantity: 1, equipped: false, visible: true, locationLabel: "Inventario" });
    }
  }
  return { ...entityState, objects: nextObjects, inventories: { ...entityState.inventories, [characterName]: nextInventory } };
}

export function parseInteractiveScene(value: unknown, fallbackChapterId = "", fallbackChapterTitle = ""): InteractiveScene {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("La respuesta de escena no es un objeto válido.");
  const data = value as Record<string, unknown>;
  if (typeof data.passage !== "string" || !data.passage.trim() || data.passage.length > 20000) throw new Error("La escena no contiene un pasaje válido.");
  const choices = Array.isArray(data.choices) ? data.choices.slice(0, 4).flatMap((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const choice = item as Record<string, unknown>;
    if (typeof choice.label !== "string" || !choice.label.trim()) return [];
    const kind = ["story", "investigation", "check", "combat"].includes(String(choice.kind)) ? choice.kind as InteractiveChoiceKind : "story";
    const difficulty = [8, 12, 16].includes(Number(choice.difficulty)) ? Number(choice.difficulty) as 8 | 12 | 16 : 12;
    return [{ id: typeof choice.id === "string" && choice.id ? choice.id.slice(0, 80) : `choice-${index + 1}`, label: choice.label.slice(0, 240), kind, ...(typeof choice.characterName === "string" ? { characterName: choice.characterName.slice(0, 80) } : {}), ...(typeof choice.field === "string" ? { field: choice.field.slice(0, 40) } : {}), ...(typeof choice.attribute === "string" ? { attribute: choice.attribute.slice(0, 40) } : {}), ...(kind === "check" ? { difficulty } : {}) }];
  }) : [];
  if (choices.length === 0) throw new Error("La escena no incluye decisiones válidas.");
  const dialogue = Array.isArray(data.dialogue) ? data.dialogue.slice(0, 8).flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const line = item as Record<string, unknown>;
    return typeof line.characterName === "string" && typeof line.text === "string" ? [{ characterName: line.characterName.slice(0, 80), text: line.text.slice(0, 3000) }] : [];
  }) : [];
  const discoveries = Array.isArray(data.discoveries) ? data.discoveries.slice(0, 8).flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const fact = item as Record<string, unknown>;
    return [fact.characterName, fact.field, fact.value, fact.evidence].every((field) => typeof field === "string" && field.length > 0) ? [{ characterName: String(fact.characterName).slice(0, 80), field: String(fact.field).slice(0, 40), value: String(fact.value).slice(0, 1000), evidence: String(fact.evidence).slice(0, 500) }] : [];
  }) : [];
  const newCharacters = Array.isArray(data.newCharacters) ? data.newCharacters.slice(0, 3).flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const person = item as Record<string, unknown>;
    if (typeof person.name !== "string" || !person.name.trim() || typeof person.evidence !== "string") return [];
    const stringList = (field: unknown) => Array.isArray(field) ? field.filter((entry): entry is string => typeof entry === "string").slice(0, 12).map((entry) => entry.slice(0, 80)) : [];
    const optionalString = (field: unknown) => typeof field === "string" ? field.slice(0, 2000) : "";
    return [{ name: person.name.trim().slice(0, 80), role: optionalString(person.role), category: optionalString(person.category), age: optionalString(person.age), appearance: optionalString(person.appearance), personality: stringList(person.personality), values: stringList(person.values), backstory: optionalString(person.backstory), place: optionalString(person.place), mood: optionalString(person.mood), evidence: person.evidence.slice(0, 500) }];
  }) : [];
  const encounterData = data.encounter && typeof data.encounter === "object" && !Array.isArray(data.encounter) ? data.encounter as Record<string, unknown> : null;
  const encounter = encounterData && typeof encounterData.enemyName === "string" && encounterData.enemyName.trim()
    ? {
      enemyName: encounterData.enemyName.trim().slice(0, 80),
      enemyDefense: Math.max(6, Math.min(18, Math.round(Number(encounterData.enemyDefense) || 10))),
      enemyMaxHitPoints: Math.max(3, Math.min(30, Math.round(Number(encounterData.enemyMaxHitPoints) || 10))),
      enemyAttackBonus: Math.max(-2, Math.min(6, Math.round(Number(encounterData.enemyAttackBonus) || 2))),
    }
    : undefined;
  return {
    id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    chapterId: typeof data.chapterId === "string" && data.chapterId ? data.chapterId.slice(0, 80) : fallbackChapterId,
    chapterTitle: typeof data.chapterTitle === "string" && data.chapterTitle ? data.chapterTitle.slice(0, 100) : fallbackChapterTitle,
    passage: data.passage.trim(),
    dialogue,
    innerMonologue: typeof data.innerMonologue === "string" ? data.innerMonologue.slice(0, 3000) : "",
    mood: typeof data.mood === "string" ? data.mood.slice(0, 80) : "",
    choices,
    newCharacters,
    discoveries,
    encounter,
    createdAt: new Date().toISOString(),
  };
}