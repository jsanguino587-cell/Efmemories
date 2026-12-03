"use client";

type GettingStartedPanelProps = {
  displayName: string;
  providerName: string;
  providerReady: boolean;
  imageReady: boolean;
  storyReady: boolean;
  characterReady: boolean;
  activeStoryTitle: string;
  onOpenSettings: () => void;
  onCreateStory: () => void;
  onCreateCharacter: () => void;
  onContinue: () => void;
};

type GuideStepProps = {
  number: number;
  title: string;
  detail: string;
  status: "done" | "current" | "optional" | "locked";
  action?: string;
  onAction?: () => void;
};

function GuideStep({ number, title, detail, status, action, onAction }: GuideStepProps) {
  const label = status === "done" ? "LISTO" : status === "optional" ? "OPCIONAL" : status === "locked" ? "PENDIENTE" : "SIGUIENTE";
  return (
    <article className={`setup-step setup-step-${status}`}>
      <span className="setup-step-number">{status === "done" ? "✓" : String(number).padStart(2, "0")}</span>
      <div className="setup-step-copy"><div><h3>{title}</h3><span>{label}</span></div><p>{detail}</p></div>
      {action && onAction && <button className="setup-step-action" onClick={onAction}>{action}<span aria-hidden="true">→</span></button>}
    </article>
  );
}

export default function GettingStartedPanel({ displayName, providerName, providerReady, imageReady, storyReady, characterReady, activeStoryTitle, onOpenSettings, onCreateStory, onCreateCharacter, onContinue }: GettingStartedPanelProps) {
  const completed = 1 + Number(providerReady) + Number(storyReady) + Number(characterReady);
  const isReady = completed === 4;

  return (
    <section className="getting-started" aria-labelledby="getting-started-title">
      <div className="getting-started-heading">
        <div><span className="eyebrow">PRIMEROS PASOS · PERFIL {displayName.toUpperCase()}</span><h2 id="getting-started-title">{isReady ? "Tu historia está lista" : "Preparemos tu primera historia"}</h2><p>{isReady ? `Ya puedes continuar «${activeStoryTitle}».` : "Sigue estos pasos. Tu progreso se guarda en este dispositivo."}</p></div>
        <div className="setup-progress" aria-label={`${completed} de 4 pasos requeridos completados`}><strong>{completed}<span>/4</span></strong><div><i style={{ width: `${completed * 25}%` }}/></div><small>pasos requeridos</small></div>
      </div>
      <div className="getting-started-steps">
        <GuideStep number={1} title="Perfil local" detail="Cuenta activa y espacio cifrado en este teléfono." status="done"/>
        <GuideStep number={2} title="Conectar IA de texto" detail={providerReady ? `Hay una clave guardada para ${providerName}; comprueba que la cuenta tenga cuota.` : "Guarda una clave de Gemini, OpenAI, Groq o OpenRouter para habilitar el chat narrativo."} status={providerReady ? "done" : "current"} action={providerReady ? "Ver conexión" : "Configurar IA"} onAction={onOpenSettings}/>
        <GuideStep number={3} title="Crear historia" detail={storyReady ? `Historia creada: ${activeStoryTitle}.` : "Define varias categorías, una premisa amplia, época, tono y reglas del mundo."} status={storyReady ? "done" : providerReady ? "current" : "locked"} action={storyReady ? "Abrir historia" : "Crear historia"} onAction={storyReady ? onContinue : onCreateStory}/>
        <GuideStep number={4} title="Añadir personaje" detail={characterReady ? "El elenco de la historia ya tiene un personaje." : "Crea su ficha, personalidad y objetivos; quedará vinculada a esta historia."} status={characterReady ? "done" : storyReady ? "current" : "locked"} action={characterReady ? "Continuar" : "Crear personaje"} onAction={characterReady ? onContinue : onCreateCharacter}/>
        <GuideStep number={5} title="Portadas con IA" detail={imageReady ? "Clave de imágenes guardada." : "Opcional. Puedes usar OpenAI Images; consulta la disponibilidad y costo de tu cuenta."} status={imageReady ? "done" : "optional"} action="Configurar" onAction={onOpenSettings}/>
      </div>
      {!providerReady && <p className="setup-footnote">La historia se puede crear sin IA, pero el chat no podrá generar respuestas hasta que conectes un proveedor con cuota disponible.</p>}
    </section>
  );
}
