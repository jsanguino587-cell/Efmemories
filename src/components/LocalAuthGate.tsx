"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { loginLocalAccount, logoutLocalAccount, registerLocalAccount, restoreLocalSession, type LocalProfile } from "@/lib/local-auth";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type LocalAuthGateProps = {
  children: (profile: LocalProfile, onLogout: () => void) => ReactNode;
};

export default function LocalAuthGate({ children }: LocalAuthGateProps) {
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null);
  const [installMessage, setInstallMessage] = useState("");
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    let restorationTimeout: number | undefined;
    const restoration = restoreLocalSession();
    void Promise.race([
      restoration,
      new Promise<null>((resolve) => {
        restorationTimeout = window.setTimeout(() => resolve(null), 8000);
      }),
    ])
      .then((restored) => setProfile(restored))
      .catch(() => setProfile(null))
      .finally(() => {
        if (restorationTimeout) window.clearTimeout(restorationTimeout);
        setRestoring(false);
      });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
        .then((registration) => {
          void registration.update();
          navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
        })
        .catch(() => undefined);
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", () => setInstallMessage("EF - Memories se instaló en este dispositivo."), { once: true });
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const authenticated = mode === "register"
        ? await registerLocalAccount(username, displayName, password)
        : await loginLocalAccount(username, password);
      setProfile(authenticated);
      setPassword("");
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "No se pudo completar el acceso.");
    } finally {
      setBusy(false);
    }
  }

  async function installApp() {
    if (!installPrompt) {
      setInstallMessage("En iPhone/iPad: abre Compartir en Safari y elige Añadir a pantalla de inicio. En Android: usa Instalar aplicación desde el menú del navegador.");
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallMessage(choice.outcome === "accepted" ? "Instalación iniciada." : "Puedes instalarla más tarde desde el menú del navegador.");
    setInstallPrompt(null);
  }

  async function logout() {
    await logoutLocalAccount();
    setProfile(null);
    setMode("login");
    setPassword("");
  }

  if (restoring) return <main className="auth-page"><section className="auth-panel"><span className="eyebrow">EF - MEMORIES</span><h1>Restaurando tu universo…</h1></section></main>;
  if (profile) return children(profile, logout);

  return (
    <main className="auth-page">
      <section className="auth-panel" aria-labelledby="auth-title">
        <div className="auth-brand">
          <span className="auth-brand-mark">EF</span>
          <span>MEMORIES<small>UNIVERSOS VIVOS</small></span>
        </div>
        <div className="auth-heading">
          <span className="eyebrow">TU ESPACIO NARRATIVO</span>
          <h1 id="auth-title">{mode === "register" ? "Crea tu perfil." : "Vuelve a tu universo."}</h1>
          <p>Tu perfil y tus historias se guardan en este dispositivo.</p>
        </div>
        <div className="auth-mode" role="tablist" aria-label="Acceso">
          <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "selected" : ""} onClick={() => { setMode("login"); setError(""); }}>Iniciar sesión</button>
          <button type="button" role="tab" aria-selected={mode === "register"} className={mode === "register" ? "selected" : ""} onClick={() => { setMode("register"); setError(""); }}>Registrarse</button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          {mode === "register" && <label>Nombre visible<input autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Cómo te verán tus personajes" required minLength={2} maxLength={50}/></label>}
          <label>Usuario<input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="tu.usuario" required minLength={3} maxLength={24}/></label>
          <label>Contraseña<input autoComplete={mode === "register" ? "new-password" : "current-password"} type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo 8 caracteres" required minLength={8}/></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? "Preparando tu espacio..." : mode === "register" ? "Crear perfil" : "Entrar"}<span aria-hidden="true">→</span></button>
        </form>
        <div className="auth-local-note"><span aria-hidden="true">⌂</span><p>Cuenta local con SQLite cifrada por tu contraseña. Esta cuenta solo existe en este teléfono; sincronización en la nube se añadirá aparte.</p></div>
        <div className="auth-install">
          <button type="button" onClick={installApp}><span aria-hidden="true">↓</span> Instalar en este teléfono</button>
          {installMessage && <p role="status">{installMessage}</p>}
        </div>
      </section>
      <aside className="auth-scene" aria-hidden="true">
        <div className="auth-scene-label"><span>PUERTO UMBRAL</span><span>41° 23&apos; N · 02° 10&apos; E</span></div>
        <div className="auth-scene-copy"><span className="eyebrow">CADA MUNDO GUARDA SU MEMORIA</span><p>La ciudad siguió respirando mientras no estabas.</p></div>
      </aside>
    </main>
  );
}
