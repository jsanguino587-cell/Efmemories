"use client";

import { useState, type FormEvent } from "react";
import MediaAttachment, { type ImageAnalysis } from "@/components/MediaAttachment";

export type CharacterDraft = {
  name: string;
  category: string;
  linkedCharacter: string;
  age: string;
  mood: string;
  role: string;
  place: string;
  appearance: string;
  backstory: string;
  personality: string[];
  values: string[];
  fears: string;
  strengths: string[];
  goals: string[];
  skills: string[];
  inventory: string[];
  attributes: Record<string, number>;
  image?: string;
};

type StoryCharacter = {
  role?: string;
  place?: string;
  mood?: string;
  detail?: string;
  category?: string;
  age?: string;
  appearance?: string;
  backstory?: string;
  personality?: string[];
  values?: string[];
  fears?: string;
  strengths?: string[];
  goals?: string[];
  skills?: string[];
  inventory?: string[];
  attributes?: Record<string, number>;
};

const traitOptions = ["Valiente", "Reservado", "Curioso", "Leal", "Desconfiado", "Ingenioso", "Impulsivo", "Paciente", "Ambicioso", "Compasivo", "Orgulloso", "Sarcástico"];
const valueOptions = ["Familia", "Libertad", "Justicia", "Conocimiento", "Lealtad", "Supervivencia", "Poder", "Tradición"];
const strengthOptions = ["Observador", "Persuasivo", "Resistente", "Rápido", "Estratega", "Empático", "Disciplinado", "Creativo"];
const goalOptions = ["Proteger a alguien", "Descubrir la verdad", "Ganar influencia", "Encontrar un hogar", "Vengarse", "Romper una maldición", "Sobrevivir", "Reparar un error"];
const skillOptions = ["Investigación", "Negociación", "Sigilo", "Medicina", "Supervivencia", "Combate", "Persuasión", "Tecnología", "Conocimiento arcano", "Liderazgo"];
const itemOptions = ["Diario", "Mapa", "Medallón", "Herramienta", "Arma", "Botiquín", "Reliquia", "Objeto personal"];
const statNames = ["Fuerza", "Agilidad", "Ingenio", "Empatía", "Voluntad", "Presencia"];

function SelectionGroup({ title, options, selected, onToggle }: { title: string; options: string[]; selected: string[]; onToggle: (value: string) => void }) {
  return <fieldset className="choice-fieldset"><legend>{title} · varias opciones</legend><div className="choice-chips">{options.map((option) => <button key={option} type="button" aria-pressed={selected.includes(option)} className={selected.includes(option) ? "selected" : ""} onClick={() => onToggle(option)}>{option}</button>)}</div></fieldset>;
}

export default function CharacterCreator({ existingNames, storyCharacters, onClose, onCreate, onAnalyzeImage }: { existingNames: string[]; storyCharacters: Record<string, StoryCharacter>; onClose: () => void; onCreate: (draft: CharacterDraft) => void; onAnalyzeImage?: (image: string, subject: string) => Promise<ImageAnalysis> }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Aliado");
  const [linkedCharacter, setLinkedCharacter] = useState("");
  const [age, setAge] = useState("");
  const [mood, setMood] = useState("");
  const [role, setRole] = useState("");
  const [place, setPlace] = useState("");
  const [appearance, setAppearance] = useState("");
  const [backstory, setBackstory] = useState("");
  const [personality, setPersonality] = useState<string[]>([]);
  const [values, setValues] = useState<string[]>([]);
  const [fears, setFears] = useState("");
  const [strengths, setStrengths] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [inventory, setInventory] = useState<string[]>([]);
  const [attributes, setAttributes] = useState<Record<string, number>>(() => Object.fromEntries(statNames.map((stat) => [stat, 5])));
  const [image, setImage] = useState("");
  const duplicate = existingNames.some((existing) => existing.toLocaleLowerCase() === name.trim().toLocaleLowerCase());

  function toggle(valuesList: string[], setValues: (value: string[]) => void, value: string) {
    setValues(valuesList.includes(value) ? valuesList.filter((item) => item !== value) : [...valuesList, value]);
  }

  function selectLinkedCharacter(characterName: string) {
    setLinkedCharacter(characterName);
    const source = storyCharacters[characterName];
    if (!source) return;
    setAge(source.age ?? "");
    setMood(source.mood ?? "");
    setRole(source.role ?? "");
    setPlace(source.place ?? "");
    setAppearance(source.appearance ?? "");
    setBackstory(source.backstory || source.detail || "");
    setPersonality(source.personality ?? []);
    setValues(source.values ?? []);
    setFears(source.fears ?? "");
    setStrengths(source.strengths ?? []);
    setGoals(source.goals ?? []);
    setSkills(source.skills ?? []);
    setInventory(source.inventory ?? []);
    setAttributes(source.attributes ?? Object.fromEntries(statNames.map((stat) => [stat, 5])));
    if (source.category) setCategory(source.category);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || duplicate) return;
    onCreate({ name: name.trim(), category, linkedCharacter, age: age.trim(), mood: mood.trim(), role: role.trim(), place: place.trim(), appearance: appearance.trim(), backstory: backstory.trim(), personality, values, fears: fears.trim(), strengths, goals, skills, inventory, attributes, image });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="create-modal authoring-modal character-creator" onSubmit={submit} onClick={(event) => event.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">×</button>
        <span className="eyebrow">FICHA DEL ELENCO</span><h2>Crear personaje</h2><p>Elige varios rasgos. Esta ficha solo pertenecerá a la historia activa.</p>
        <label>Vincular con un personaje de esta historia<select value={linkedCharacter} onChange={(event) => selectLinkedCharacter(event.target.value)}><option value="">Sin vínculo</option>{Object.keys(storyCharacters).map((characterName) => <option key={characterName} value={characterName}>{characterName}</option>)}</select><small>{linkedCharacter ? `Se copiaron los datos disponibles de ${linkedCharacter}; puedes editarlos antes de guardar.` : "Al vincular, se usarán sus rasgos como punto de partida."}</small></label>
        <div className="authoring-fields-grid">
          <label>Nombre<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Ej. Elena Ríos" maxLength={70} required/>{duplicate && <small className="field-error">Ya existe en esta historia.</small>}</label>
          <label>Categoría<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Protagonista</option><option>Aliado</option><option>Antagonista</option><option>Mentor</option><option>Compañero</option><option>Familiar</option><option>Personaje histórico</option><option>Incidental</option></select></label>
          <label>Edad<input value={age} onChange={(event) => setAge(event.target.value)} placeholder="Ej. 34" maxLength={20}/></label>
          <label>Estado de ánimo<input value={mood} onChange={(event) => setMood(event.target.value)} placeholder="Ej. Inquieta" maxLength={100}/></label>
          <label>Ocupación o rol<input value={role} onChange={(event) => setRole(event.target.value)} placeholder="Ej. Médica del hospital" maxLength={100}/></label>
          <label>Ubicación actual<input value={place} onChange={(event) => setPlace(event.target.value)} placeholder="Ej. Hospital Central" maxLength={100}/></label>
          <label>Apariencia<textarea value={appearance} onChange={(event) => setAppearance(event.target.value)} placeholder="Rasgos físicos, vestimenta, gestos y presencia" rows={4} maxLength={5000}/><small className="field-counter">{appearance.length.toLocaleString("es")} / 5.000 caracteres</small></label>
        </div>
        <MediaAttachment label="Imagen del personaje" value={image} onChange={setImage} onAnalyze={onAnalyzeImage ? (source) => onAnalyzeImage(source, `personaje ${name || "sin nombre"}`) : undefined} onAnalysis={(analysis) => setAppearance(analysis.description)}/>
        <SelectionGroup title="Personalidad" options={traitOptions} selected={personality} onToggle={(value) => toggle(personality, setPersonality, value)}/>
        <SelectionGroup title="Valores" options={valueOptions} selected={values} onToggle={(value) => toggle(values, setValues, value)}/>
        <label>Miedos o debilidades<textarea value={fears} onChange={(event) => setFears(event.target.value)} placeholder="Qué evita, teme o le cuesta admitir" rows={5} maxLength={10000}/><small className="field-counter">{fears.length.toLocaleString("es")} / 10.000 caracteres</small></label>
        <SelectionGroup title="Fortalezas" options={strengthOptions} selected={strengths} onToggle={(value) => toggle(strengths, setStrengths, value)}/>
        <SelectionGroup title="Objetivos" options={goalOptions} selected={goals} onToggle={(value) => toggle(goals, setGoals, value)}/>
        <SelectionGroup title="Habilidades" options={skillOptions} selected={skills} onToggle={(value) => toggle(skills, setSkills, value)}/>
        <SelectionGroup title="Inventario inicial" options={itemOptions} selected={inventory} onToggle={(value) => toggle(inventory, setInventory, value)}/>
        <fieldset className="attribute-fieldset"><legend>Atributos · 1 a 10</legend><div className="attribute-grid">{statNames.map((stat) => <label key={stat}>{stat}<div><button type="button" aria-label={`Reducir ${stat}`} onClick={() => setAttributes((current) => ({ ...current, [stat]: Math.max(1, current[stat] - 1) }))}>−</button><output>{attributes[stat]}</output><button type="button" aria-label={`Aumentar ${stat}`} onClick={() => setAttributes((current) => ({ ...current, [stat]: Math.min(10, current[stat] + 1) }))}>+</button></div></label>)}</div></fieldset>
        <label>Historia personal<textarea value={backstory} onChange={(event) => setBackstory(event.target.value)} placeholder="Origen, relaciones, secretos, acontecimientos y evolución que marcaron al personaje" rows={10} maxLength={50000}/><small className="field-counter">{backstory.length.toLocaleString("es")} / 50.000 caracteres</small></label>
        <button className="button button-primary modal-submit" type="submit" disabled={!name.trim() || duplicate}>Guardar personaje <span>→</span></button>
      </form>
    </div>
  );
}
