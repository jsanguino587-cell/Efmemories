"use client";

import { useState } from "react";
import { loadLocalSecret, saveLocalSecret } from "@/lib/local-auth";
import { defaultMapPlacesEndpoint, defaultMapSatelliteUrl, defaultMapTileUrl, normalizeMaptilerKey } from "@/lib/geographic-context";

type Provider = "openai" | "openrouter" | "groq" | "deepseek" | "gemini";
type Settings = {
  provider: Provider;
  model: string;
  universeName: string;
  fictionalDate: string;
  fictionalTime: string;
  advanceBackground: boolean;
  privateUniverse: boolean;
  narrativePerson: "first" | "second" | "third";
  addressMode: "tu" | "usted" | "name";
  addressName: string;
  mapTileUrl: string;
  mapSatelliteUrl: string;
  mapPlacesEndpoint: string;
};
type Tab = "ai" | "world" | "maps" | "privacy" | "data";

const providerNames: Record<Provider, string> = { openai: "OpenAI", openrouter: "OpenRouter", groq: "Groq", deepseek: "DeepSeek", gemini: "Gemini" };
const providerSecretNames: Record<Provider, string> = { openai: "OPENAI_API_KEY", openrouter: "OPENROUTER_API_KEY", groq: "GROQ_API_KEY", deepseek: "DEEPSEEK_API_KEY", gemini: "GEMINI_API_KEY" };
const modelDefaults: Record<Provider, string> = { openai: "gpt-4o-mini", openrouter: "openai/gpt-4o-mini", groq: "llama-3.3-70b-versatile", deepseek: "deepseek-chat", gemini: "gemini-2.5-flash" };
const tabs: { id: Tab; label: string }[] = [
  { id: "ai", label: "Inteligencia artificial" },
  { id: "world", label: "Universo y tiempo" },
  { id: "maps", label: "Mapas" },
  { id: "privacy", label: "Privacidad" },
  { id: "data", label: "Datos y memoria" },
];

type WorkspaceSettingsProps = {
  settings: Settings;
  updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  onVerify: (apiKey?: string, imageApiKey?: string) => void | Promise<void>;
  onCredentialsChanged: () => void;
  onExport: () => void;
  onReset: () => void;
};

export default function WorkspaceSettings({ settings, updateSetting, onVerify, onCredentialsChanged, onExport, onReset }: WorkspaceSettingsProps) {
  const [tab, setTab] = useState<Tab>("ai");
  const [providerKeyDraft, setProviderKeyDraft] = useState("");
  const [imageKeyDraft, setImageKeyDraft] = useState("");
  const [maptilerKeyDraft, setMaptilerKeyDraft] = useState("");
  const [credentialNotice, setCredentialNotice] = useState("");
  const [savingCredential, setSavingCredential] = useState(false);
  const providerKeySaved = Boolean(loadLocalSecret(providerSecretNames[settings.provider]));
  const imageKeySaved = Boolean(loadLocalSecret("OPENAI_IMAGE_API_KEY"));
  const maptilerKeySaved = Boolean(loadLocalSecret("MAPTILER_API_KEY"));

  async function saveProviderKey() {
    if (!providerKeyDraft.trim()) {
      setCredentialNotice("Pega una clave antes de guardarla.");
      return;
    }
    setSavingCredential(true);
    try {
      await saveLocalSecret(providerSecretNames[settings.provider], providerKeyDraft);
      onCredentialsChanged();
      setProviderKeyDraft("");
      setCredentialNotice(`Clave de ${providerNames[settings.provider]} guardada cifrada en este perfil.`);
    } catch (error) {
      setCredentialNotice(error instanceof Error ? error.message : "No se pudo guardar la clave.");
    } finally {
      setSavingCredential(false);
    }
  }

  async function saveImageKey() {
    if (!imageKeyDraft.trim()) {
      setCredentialNotice("Pega una clave de OpenAI para imágenes antes de guardarla.");
      return;
    }
    setSavingCredential(true);
    try {
      await saveLocalSecret("OPENAI_IMAGE_API_KEY", imageKeyDraft);
      setImageKeyDraft("");
      setCredentialNotice("Clave de imágenes guardada cifrada en este perfil.");
    } catch (error) {
      setCredentialNotice(error instanceof Error ? error.message : "No se pudo guardar la clave de imágenes.");
    } finally {
      setSavingCredential(false);
    }
  }

  async function saveMaptilerKey() {
    if (!maptilerKeyDraft.trim()) {
      setCredentialNotice("Pega la clave de MapTiler antes de guardarla.");
      return;
    }
    const maptilerKey = normalizeMaptilerKey(maptilerKeyDraft);
    if (!maptilerKey || /[/\s]/.test(maptilerKey) || maptilerKey.length > 100) {
      setCredentialNotice("Introduce únicamente el token de MapTiler o una URL completa que contenga ?key=...");
      return;
    }
    setSavingCredential(true);
    try {
      await saveLocalSecret("MAPTILER_API_KEY", maptilerKey);
      setMaptilerKeyDraft("");
      setCredentialNotice("Clave de MapTiler guardada cifrada en este perfil.");
    } catch (error) {
      setCredentialNotice(error instanceof Error ? error.message : "No se pudo guardar la clave de MapTiler.");
    } finally {
      setSavingCredential(false);
    }
  }

  async function removeCredential(secretName: string) {
    if (!window.confirm("¿Eliminar esta clave guardada de este perfil?")) return;
    setSavingCredential(true);
    try {
      await saveLocalSecret(secretName, "");
      if (secretName === providerSecretNames[settings.provider]) onCredentialsChanged();
      setCredentialNotice("Clave eliminada del almacenamiento local cifrado.");
    } catch (error) {
      setCredentialNotice(error instanceof Error ? error.message : "No se pudo eliminar la clave.");
    } finally {
      setSavingCredential(false);
    }
  }

  return (
    <div className="page-content settings-page">
      <div className="page-title-row"><div><span className="eyebrow">PREFERENCIAS DEL ESPACIO</span><h1>Ajustes</h1><p>Configura tu proveedor y las reglas locales del universo.</p></div><span className="saved-indicator"><i className="status-dot"/> Guardado en este dispositivo</span></div>
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Secciones de ajustes">{tabs.map((item) => <button key={item.id} className={tab === item.id ? "selected" : ""} onClick={() => setTab(item.id)}>{item.label}</button>)}</nav>
        <section className="settings-panel">
          {tab === "ai" && <>
            <div className="settings-section-heading"><span className="settings-icon">✳</span><div><h2>Proveedor de IA</h2><p>Elige proveedor y modelo, pega tus claves aquí y guárdalas en este perfil local.</p></div></div>
            <label className="field-label">Proveedor<select value={settings.provider} onChange={(event) => { const provider = event.target.value as Provider; setProviderKeyDraft(""); updateSetting("provider", provider); updateSetting("model", modelDefaults[provider]); }}><option value="openai">OpenAI</option><option value="openrouter">OpenRouter</option><option value="groq">Groq</option><option value="deepseek">DeepSeek</option><option value="gemini">Gemini</option></select></label>
            <label className="field-label">Modelo<input value={settings.model} onChange={(event) => updateSetting("model", event.target.value)} placeholder={modelDefaults[settings.provider]}/><small>Modelo solicitado a {providerNames[settings.provider]}. Puedes copiar su identificador desde el panel del proveedor.</small></label>
            <div className="credential-entry">
              <label className="field-label">Clave de {providerNames[settings.provider]}<input type="password" autoComplete="new-password" value={providerKeyDraft} onChange={(event) => setProviderKeyDraft(event.target.value)} placeholder={providerKeySaved ? "Ya hay una clave guardada; pega otra para reemplazarla" : "Pega aquí la clave del proveedor"}/><small>{providerKeySaved ? "Clave guardada cifrada en este perfil." : "Se guardará cifrada en SQLite con la contraseña de tu perfil."}</small></label>
              <div className="settings-actions"><button className="button button-primary" type="button" onClick={() => void saveProviderKey()} disabled={savingCredential || !providerKeyDraft.trim()}>Guardar clave</button>{providerKeySaved && <button className="button button-outline danger-button" type="button" onClick={() => void removeCredential(providerSecretNames[settings.provider])} disabled={savingCredential}>Eliminar clave</button>}</div>
            </div>
            <div className="credential-entry">
              <label className="field-label">Clave de OpenAI para imágenes<input type="password" autoComplete="new-password" value={imageKeyDraft} onChange={(event) => setImageKeyDraft(event.target.value)} placeholder={imageKeySaved ? "Ya hay una clave guardada; pega otra para reemplazarla" : "Pega aquí tu clave de OpenAI"}/><small>{imageKeySaved ? "Clave guardada cifrada en este perfil." : "Necesaria para crear portadas. Si usas OpenAI para texto, puedes guardar la misma clave aquí."}</small></label>
              <div className="settings-actions"><button className="button button-primary" type="button" onClick={() => void saveImageKey()} disabled={savingCredential || !imageKeyDraft.trim()}>Guardar clave de imágenes</button>{imageKeySaved && <button className="button button-outline danger-button" type="button" onClick={() => void removeCredential("OPENAI_IMAGE_API_KEY")} disabled={savingCredential}>Eliminar clave</button>}</div>
            </div>
            {credentialNotice && <p className="credential-status" role="status">{credentialNotice}</p>}
            <div className="credential-warning"><span>!</span><p>Las claves se guardan cifradas en este perfil de este teléfono. Al usarlas, se envían a través de EF - Memories al proveedor elegido. Nunca las pegues en el chat ni compartas una captura de esta pantalla.</p></div>
            <div className="settings-actions"><button className="button button-outline" onClick={() => void onVerify(providerKeyDraft || loadLocalSecret(providerSecretNames[settings.provider]) || undefined, imageKeyDraft || loadLocalSecret("OPENAI_IMAGE_API_KEY") || undefined)}>Comprobar conexión</button><span>Valida el proveedor de texto y muestra el estado de imágenes.</span></div>
          </>}
          {tab === "world" && <>
            <div className="settings-section-heading"><span className="settings-icon">◷</span><div><h2>Universo y reloj</h2><p>Estos valores se guardan en este dispositivo y controlan el contexto visible.</p></div></div>
            <label className="field-label">Nombre del universo<input value={settings.universeName} onChange={(event) => updateSetting("universeName", event.target.value)} maxLength={60}/></label>
            <div className="setting-row"><label className="field-label">Fecha ficticia<input type="date" value={settings.fictionalDate} onChange={(event) => updateSetting("fictionalDate", event.target.value)}/></label><label className="field-label">Hora ficticia<input type="time" value={settings.fictionalTime} onChange={(event) => updateSetting("fictionalTime", event.target.value)}/></label></div>
            <label className="field-label">Persona narrativa<select value={settings.narrativePerson} onChange={(event) => updateSetting("narrativePerson", event.target.value as Settings["narrativePerson"])}><option value="first">Primera persona · tú eres el protagonista</option><option value="second">Segunda persona · «tú haces»</option><option value="third">Tercera persona · nombre del personaje</option></select></label>
            <label className="field-label">Modo de trato<select value={settings.addressMode} onChange={(event) => updateSetting("addressMode", event.target.value as Settings["addressMode"])}><option value="tu">Tratar de tú</option><option value="usted">Tratar de usted</option><option value="name">Usar nombre o apodo</option></select></label>
            {settings.addressMode === "name" && <label className="field-label">Nombre usado por los personajes<input value={settings.addressName} onChange={(event) => updateSetting("addressName", event.target.value)} maxLength={50} placeholder="Ej. Elías"/></label>}
            <div className="setting-row"><div><strong>Avanzar mientras no estás</strong><small>Preferencia guardada; la simulación en segundo plano aún requiere el motor de eventos.</small></div><button className={`toggle-control ${settings.advanceBackground ? "enabled" : ""}`} aria-pressed={settings.advanceBackground} aria-label="Avanzar tiempo en segundo plano" onClick={() => updateSetting("advanceBackground", !settings.advanceBackground)}><span/></button></div>
          </>}
          {tab === "maps" && <>
            <div className="settings-section-heading"><span className="settings-icon">⌖</span><div><h2>Fuentes cartográficas</h2><p>MapTiler muestra el mapa normal y satélite; Overpass busca lugares alrededor.</p></div></div>
            <div className="credential-entry">
              <label className="field-label">Clave de MapTiler<input type="password" autoComplete="off" value={maptilerKeyDraft} onChange={(event) => setMaptilerKeyDraft(event.target.value)} placeholder={maptilerKeySaved ? "Ya hay una clave guardada; pega otra para reemplazarla" : "Pega aquí la clave de MapTiler"}/><small>{maptilerKeySaved ? "Clave guardada cifrada en este perfil." : "Se guardará cifrada en SQLite con la contraseña de tu perfil."}</small></label>
              <div className="settings-actions"><button className="button button-primary" type="button" onClick={() => void saveMaptilerKey()} disabled={savingCredential || !maptilerKeyDraft.trim()}>Guardar clave de MapTiler</button>{maptilerKeySaved && <button className="button button-outline danger-button" type="button" onClick={() => void removeCredential("MAPTILER_API_KEY")} disabled={savingCredential}>Eliminar clave</button>}</div>
            </div>
            {credentialNotice && <p className="credential-status" role="status">{credentialNotice}</p>}
            <label className="field-label">Estilo normal<input value={settings.mapTileUrl} onChange={(event) => updateSetting("mapTileUrl", event.target.value)} maxLength={300} placeholder={defaultMapTileUrl}/><small>URL estilo JSON de MapTiler. La clave se añade automáticamente.</small></label>
            <label className="field-label">Estilo satélite<input value={settings.mapSatelliteUrl} onChange={(event) => updateSetting("mapSatelliteUrl", event.target.value)} maxLength={300} placeholder={defaultMapSatelliteUrl}/><small>URL estilo JSON satélite. Puedes cambiarla por otra vista disponible en tu cuenta.</small></label>
            <label className="field-label">Instancia de Overpass<select value={settings.mapPlacesEndpoint} onChange={(event) => updateSetting("mapPlacesEndpoint", event.target.value)}><option value="https://overpass-api.de/api/interpreter">overpass-api.de · predeterminada</option><option value="https://overpass.kumi.systems/api/interpreter">overpass.kumi.systems</option><option value="https://overpass.private.coffee/api/interpreter">overpass.private.coffee</option></select><small>Consulta datos abiertos de OpenStreetMap dentro del radio elegido. Los servicios públicos pueden limitar peticiones.</small></label>
            <div className="settings-actions"><button className="button button-outline" type="button" onClick={() => { updateSetting("mapTileUrl", defaultMapTileUrl); updateSetting("mapSatelliteUrl", defaultMapSatelliteUrl); updateSetting("mapPlacesEndpoint", defaultMapPlacesEndpoint); }}>Restablecer fuentes predeterminadas</button><span>MapTiler y Overpass tienen límites según tu cuenta o instancia pública.</span></div>
            <div className="map-provider-links"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Atribución y licencia OSM</a><a href="https://operations.osmfoundation.org/policies/tiles/" target="_blank" rel="noreferrer">Política de teselas</a><a href="https://wiki.openstreetmap.org/wiki/Overpass_API" target="_blank" rel="noreferrer">Documentación de Overpass</a></div>
          </>}
          {tab === "privacy" && <>
            <div className="settings-section-heading"><span className="settings-icon">◈</span><div><h2>Privacidad local</h2><p>El acceso local protege los perfiles de este dispositivo. La sincronización en la nube aún no está activada.</p></div></div>
            <div className="setting-row"><div><strong>Marcar universo como privado</strong><small>Preferencia para futuras funciones de sincronización. Los datos actuales permanecen en este dispositivo.</small></div><button className={`toggle-control ${settings.privateUniverse ? "enabled" : ""}`} aria-pressed={settings.privateUniverse} aria-label="Marcar universo como privado" onClick={() => updateSetting("privateUniverse", !settings.privateUniverse)}><span/></button></div>
          </>}
          {tab === "data" && <>
            <div className="settings-section-heading"><span className="settings-icon">▤</span><div><h2>Datos y memoria</h2><p>SQLite cifrada por perfil guarda historias, capítulos, personajes, conversaciones y Vortex en este dispositivo.</p></div></div>
            <div className="settings-actions"><button className="button button-outline" onClick={onExport}>Descargar respaldo JSON</button><span>Incluye el estado local actual.</span></div>
            <div className="settings-separator"/>
            <div className="settings-actions"><button className="button button-outline danger-button" onClick={onReset}>Borrar todos los datos locales</button><span>Esta acción elimina el estado guardado de este dispositivo.</span></div>
          </>}
        </section>
      </div>
    </div>
  );
}
