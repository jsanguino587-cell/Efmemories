import { useState, type FormEvent } from "react";
import {
  achievementDefinitions,
  type CharacterProgress,
} from "@/lib/story-progression";
import type { CharacterEvolution, CombatState, InteractiveChoice, InteractiveScene, NewCharacterCandidate } from "@/lib/interactive-story";
import MediaAttachment, { type ImageAnalysis } from "@/components/MediaAttachment";

type PlayerProfile = { age?: string; role?: string; mood?: string; personality?: string[]; attributes?: Record<string, number> };

export default function StoryPlay({
  storyTitle,
  characterNames,
  playerCharacter,
  progress,
  onSelectCharacter,
  onOpenTimeline,
  onCreateCharacter,
  scene,
  busy = false,
  storyImage,
  profile,
  evolution,
  dismissedCharacterNames = [],
  onChoose,
  onSendAction,
  onGenerateScene,
  onUnlockCandidate,
  onDismissCandidate,
  onUpdateSceneImage,
  onAnalyzeImage,
  onSceneImageAnalysis,
  combat,
  onCombatAction,
  onContinueCombat,
}: {
  storyTitle: string;
  characterNames: string[];
  playerCharacter: string;
  progress: CharacterProgress;
  onSelectCharacter: (name: string) => void;
  onOpenTimeline: () => void;
  onCreateCharacter: () => void;
  scene?: InteractiveScene;
  busy?: boolean;
  storyImage?: string;
  profile?: PlayerProfile;
  evolution?: CharacterEvolution;
  dismissedCharacterNames?: string[];
  onChoose?: (choice: InteractiveChoice) => void;
  onSendAction?: (action: string) => void;
  onGenerateScene?: () => void;
  onUnlockCandidate?: (candidate: NewCharacterCandidate) => void;
  onDismissCandidate?: (name: string) => void;
  onUpdateSceneImage?: (image: string) => void;
  onAnalyzeImage?: (image: string, subject: string) => Promise<ImageAnalysis>;
  onSceneImageAnalysis?: (analysis: ImageAnalysis) => void;
  combat?: CombatState;
  onCombatAction?: (action: "attack" | "defend") => void;
  onContinueCombat?: () => void;
}) {
  const unlocked = achievementDefinitions.filter((achievement) => progress.achievements[achievement.id]);
  const [action, setAction] = useState("");
  const pendingCandidate = scene?.newCharacters.find((candidate) => !characterNames.some((name) => name.toLocaleLowerCase() === candidate.name.toLocaleLowerCase()) && !dismissedCharacterNames.includes(candidate.name));

  function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action.trim() || busy) return;
    onSendAction?.(action.trim());
    setAction("");
  }

  return (
    <div className="page-content story-play">
      <header className="play-heading">
        <div><span className="eyebrow">LECTURA INTERACTIVA · {storyTitle.toUpperCase()}</span><h1>{scene?.chapterTitle || "Tu historia"}</h1><p>{playerCharacter || "Elige un protagonista"} · Nivel {progress.level} · {progress.xp} XP</p></div>
        <div className="play-heading-actions"><button className="button button-outline" onClick={onOpenTimeline}>Cronología <span>⌁</span></button><button className="button button-outline" onClick={onCreateCharacter}>Elenco <span>♙</span></button></div>
      </header>

      <div className="novel-layout">
        <main className="novel-reader">
          {(scene?.image || storyImage) && <div className="novel-art" style={{ backgroundImage: `linear-gradient(0deg, rgba(12,18,16,.82), rgba(12,18,16,.04) 70%), url("${scene?.image || storyImage}")` }}><span>{scene?.chapterTitle || storyTitle}</span></div>}
          {scene ? <article className="novel-scene">
            <div className="novel-scene-meta"><span className="eyebrow">{scene.chapterTitle || "ESCENA"}</span><time>{new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(new Date(scene.createdAt))}</time></div>
            <div className="novel-passage">{scene.passage.split(/\n\s*\n/).map((paragraph, index) => <p key={`${scene.id}-${index}`}>{paragraph}</p>)}</div>
            {scene.dialogue.map((line, index) => <blockquote className="novel-dialogue" key={`${scene.id}-dialogue-${index}`}><strong>{line.characterName}</strong><p>«{line.text}»</p></blockquote>)}
            {scene.innerMonologue && <aside className="novel-monologue"><span className="eyebrow">PENSAMIENTO DE {playerCharacter.toUpperCase()}</span><p>{scene.innerMonologue}</p>{scene.mood && <small>Estado: {scene.mood}</small>}</aside>}
            {scene.discoveries.length > 0 && <div className="novel-discoveries" aria-live="polite">{scene.discoveries.map((discovery, index) => <p key={`${scene.id}-discovery-${index}`}><span>DESCUBRIMIENTO</span><strong>{discovery.characterName}</strong> · {discovery.value}<small>«{discovery.evidence}»</small></p>)}</div>}
            {pendingCandidate && <section className="novel-unlock" aria-live="assertive"><span className="eyebrow">NUEVO PERSONAJE</span><h2>{pendingCandidate.name}</h2><p>{pendingCandidate.evidence}</p><p>¿Deseas crear este personaje y añadirlo al elenco?</p><div><button className="button button-primary" onClick={() => onUnlockCandidate?.(pendingCandidate)}>Desbloquear personaje</button><button className="button button-outline" onClick={() => onDismissCandidate?.(pendingCandidate.name)}>Ahora no</button></div></section>}
            <section className="novel-choices" aria-label="Decisiones disponibles"><span className="eyebrow">¿QUÉ HACES?</span>{scene.choices.map((choice, index) => <button key={choice.id} disabled={busy || Boolean(pendingCandidate) || Boolean(combat)} onClick={() => onChoose?.(choice)}><span>{String(index + 1).padStart(2, "0")}</span><strong>{choice.label}</strong><small>{choice.kind === "investigation" ? "Indagar" : choice.kind === "check" ? `Prueba · ${choice.attribute || "atributo"}` : choice.kind === "combat" ? "Combate" : "Decisión"}</small></button>)}</section>
            <details className="novel-scene-media"><summary>Adjuntar imagen a esta escena</summary><MediaAttachment compact label="Imagen de escena" value={scene.image || ""} onChange={(image) => onUpdateSceneImage?.(image)} onAnalyze={onAnalyzeImage ? (image) => onAnalyzeImage(image, `escena de ${storyTitle}`) : undefined} onAnalysis={onSceneImageAnalysis}/></details>
          </article> : <section className="novel-empty"><span className="eyebrow">PRIMERA PÁGINA</span><h2>La historia espera su primera decisión.</h2><p>La escena inicial respetará la premisa, los capítulos y las fichas de este mundo.</p>{characterNames.length ? <button className="button button-primary" onClick={onGenerateScene} disabled={busy}>{busy ? "Preparando la escena…" : "Comenzar historia"} <span>→</span></button> : <button className="button button-primary" onClick={onCreateCharacter}>Crear protagonista</button>}</section>}
          {combat && <section className="novel-combat" aria-live="polite"><div className="novel-combat-heading"><span className="eyebrow">COMBATE · RONDA {combat.round}</span><strong>{combat.result || (combat.active ? "Tu turno" : "Encuentro finalizado")}</strong></div><div className="novel-combatants"><div><strong>{playerCharacter}</strong><span>{combat.player.hitPoints}/{combat.player.maxHitPoints} PV</span><i><b style={{ width: `${combat.player.hitPoints / combat.player.maxHitPoints * 100}%` }}/></i></div>{combat.enemies.map((enemy) => <div key={enemy.name}><strong>{enemy.name}</strong><span>{enemy.hitPoints}/{enemy.maxHitPoints} PV</span><i><b style={{ width: `${enemy.hitPoints / enemy.maxHitPoints * 100}%` }}/></i></div>)}</div>{combat.lastResult && <p>{combat.lastResult}</p>}{combat.active ? <div className="novel-combat-actions"><button className="button button-primary" onClick={() => onCombatAction?.("attack")} disabled={busy}>Atacar</button><button className="button button-outline" onClick={() => onCombatAction?.("defend")} disabled={busy}>Defender</button></div> : <button className="button button-primary" onClick={onContinueCombat} disabled={busy}>Continuar la historia <span>→</span></button>}</section>}
          {scene && !combat && <form className="novel-action-form" onSubmit={submitAction}><label htmlFor="novel-action">¿Quieres hacer algo distinto?</label><textarea id="novel-action" value={action} onChange={(event) => setAction(event.target.value)} placeholder="Describe tu acción o pregunta..." rows={3} maxLength={3000}/><button className="button button-outline" type="submit" disabled={busy || !action.trim()}>{busy ? "La historia continúa…" : "Narrar mi acción"} <span>↗</span></button></form>}
        </main>
        <aside className="novel-sidebar"><section className="novel-character-state"><span className="eyebrow">PROTAGONISTA</span><label className="field-label play-character-select"><select value={playerCharacter} onChange={(event) => onSelectCharacter(event.target.value)} aria-label="Elegir protagonista">{characterNames.map((name) => <option key={name} value={name}>{name}</option>)}</select></label><p>{profile?.role || "Personaje jugador"}{profile?.age ? ` · ${profile.age}` : ""}</p>{profile?.mood && <small>Estado: {profile.mood}</small>}{profile?.attributes && <div className="novel-attributes">{Object.entries(profile.attributes).map(([attribute, value]) => <span key={attribute}><small>{attribute}</small><strong>{value}</strong></span>)}</div>}{evolution && <details className="novel-evolution"><summary>Cómo ha cambiado</summary><p>{evolution.changes.length ? `${evolution.changes.length} cambios registrados desde el inicio.` : "Aún no hay cambios respecto a su ficha inicial."}</p></details>}</section>
          <section className="novel-progress"><span className="eyebrow">PROGRESO</span><div><strong>{progress.turns}</strong><small>decisiones</small><strong>{progress.chapters}</strong><small>capítulos</small></div><div className="play-xp-track" role="progressbar" aria-label="Progreso al siguiente nivel" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.xp % 100}><span style={{ width: `${progress.xp % 100}%` }}/></div></section>
          <section className="play-achievements" aria-live="polite"><div className="play-panel-heading"><div><span className="eyebrow">HUELLAS DEL VIAJE</span><h2>Logros</h2></div><strong>{unlocked.length}/{achievementDefinitions.length}</strong></div><div className="achievement-list">{achievementDefinitions.map((achievement) => { const unlockedAt = progress.achievements[achievement.id]; return <article className={`achievement-entry ${unlockedAt ? "achievement-unlocked" : ""}`} key={achievement.id}><span className="achievement-seal">{unlockedAt ? "✦" : "·"}</span><div><h3>{achievement.title}</h3><p>{achievement.description}</p></div></article>; })}</div></section>
        </aside>
      </div>
    </div>
  );
}