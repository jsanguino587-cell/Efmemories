import initSqlJs, { type Database } from "sql.js";

type AccountRecord = {
  username: string;
  displayName: string;
  salt: string;
  verifier: string;
  iv: ArrayBuffer;
  encryptedDatabase: ArrayBuffer;
};

export type LocalProfile = {
  username: string;
  displayName: string;
};

type ActiveSession = {
  account: AccountRecord;
  database: Database;
  encryptionKey: CryptoKey;
};

const databaseName = "ef-memories-local";
const accountStore = "accounts";
const sessionKeyStore = "session_keys";
const sessionMarkerKey = "ef-memories-active-session";
let activeSession: ActiveSession | null = null;
let sqlModule: ReturnType<typeof initSqlJs> | null = null;
let persistenceQueue: Promise<void> = Promise.resolve();

function openAccountDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(accountStore)) request.result.createObjectStore(accountStore, { keyPath: "username" });
      if (!request.result.objectStoreNames.contains(sessionKeyStore)) request.result.createObjectStore(sessionKeyStore, { keyPath: "username" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("No se pudo abrir la base local."));
  });
}

async function getAccount(username: string): Promise<AccountRecord | undefined> {
  const database = await openAccountDatabase();
  return new Promise<AccountRecord | undefined>((resolve, reject) => {
    const request = database.transaction(accountStore, "readonly").objectStore(accountStore).get(username);
    request.onsuccess = () => resolve(request.result as AccountRecord | undefined);
    request.onerror = () => reject(request.error ?? new Error("No se pudo leer el perfil local."));
  }).finally(() => database.close());
}

async function putAccount(account: AccountRecord): Promise<void> {
  const database = await openAccountDatabase();
  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(accountStore, "readwrite");
    transaction.objectStore(accountStore).put(account);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("No se pudo guardar el perfil."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Se canceló el guardado del perfil."));
  }).finally(() => database.close());
}

async function rememberSessionKey(username: string, encryptionKey: CryptoKey): Promise<void> {
  const database = await openAccountDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(sessionKeyStore, "readwrite");
    transaction.objectStore(sessionKeyStore).put({ username, encryptionKey });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("No se pudo conservar la sesión."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Se canceló la conservación de la sesión."));
  }).finally(() => database.close());
  sessionStorage.setItem(sessionMarkerKey, JSON.stringify({ username }));
}

async function getRememberedSessionKey(username: string): Promise<CryptoKey | null> {
  const database = await openAccountDatabase();
  try {
    return await new Promise<CryptoKey | null>((resolve, reject) => {
      const request = database.transaction(sessionKeyStore, "readonly").objectStore(sessionKeyStore).get(username);
      request.onsuccess = () => {
        const record = request.result as { username?: string; encryptionKey?: CryptoKey } | undefined;
        resolve(record?.encryptionKey ?? null);
      };
      request.onerror = () => reject(request.error ?? new Error("No se pudo restaurar la sesión."));
    });
  } finally {
    database.close();
  }
}

async function forgetSessionKey(username: string): Promise<void> {
  sessionStorage.removeItem(sessionMarkerKey);
  const database = await openAccountDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(sessionKeyStore, "readwrite");
    transaction.objectStore(sessionKeyStore).delete(username);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("No se pudo cerrar la sesión."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Se canceló el cierre de sesión."));
  }).finally(() => database.close());
}

async function loadSqlModule() {
  if (!sqlModule) {
    sqlModule = (async () => {
      const response = await fetch("/sql-wasm.wasm", { cache: "force-cache" });
      if (!response.ok) throw new Error(`No se pudo descargar SQLite (${response.status}).`);
      const wasmBinary = await response.arrayBuffer();
      return initSqlJs({ wasmBinary, locateFile: (file) => new URL(`/${file}`, window.location.origin).toString() });
    })();
  }
  try {
    return await sqlModule;
  } catch (error) {
    sqlModule = null;
    throw error;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

function requireWebCrypto(): SubtleCrypto {
  if (!window.isSecureContext || typeof crypto === "undefined" || !crypto.subtle) {
    throw new Error("El cifrado local necesita HTTPS. Abre EF - Memories desde una dirección HTTPS publicada o, para pruebas, desde http://localhost:3000 en este equipo. Una IP HTTP como 192.168.x.x no puede usar las claves cifradas.");
  }
  return crypto.subtle;
}

async function derivePasswordMaterial(password: string, salt: Uint8Array) {
  const subtle = requireWebCrypto();
  const source = await subtle.importKey("raw", toArrayBuffer(new TextEncoder().encode(password)), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await subtle.deriveBits({ name: "PBKDF2", salt: toArrayBuffer(salt), iterations: 210_000, hash: "SHA-256" }, source, 512));
  const verifier = bits.slice(0, 32);
  const encryptionKey = await subtle.importKey("raw", toArrayBuffer(bits.slice(32)), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  return { verifier, encryptionKey };
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

async function encryptDatabase(database: Database, encryptionKey: CryptoKey) {
  const subtle = requireWebCrypto();
  const iv = toArrayBuffer(crypto.getRandomValues(new Uint8Array(12)));
  const encryptedDatabase = await subtle.encrypt({ name: "AES-GCM", iv }, encryptionKey, toArrayBuffer(database.export()));
  return { iv, encryptedDatabase };
}

function initializeSchema(database: Database) {
  database.exec("CREATE TABLE IF NOT EXISTS app_state (state_key TEXT PRIMARY KEY NOT NULL, state_value TEXT NOT NULL)");
  database.exec("CREATE TABLE IF NOT EXISTS local_secrets (secret_key TEXT PRIMARY KEY NOT NULL, secret_value TEXT NOT NULL)");
}

function persistActiveSession(): Promise<void> {
  const session = activeSession;
  if (!session) return Promise.reject(new Error("Inicia sesión para guardar los datos."));
  const persist = persistenceQueue.then(async () => {
    if (activeSession !== session) throw new Error("La sesión cambió antes de guardar.");
    const encrypted = await encryptDatabase(session.database, session.encryptionKey);
    session.account = { ...session.account, ...encrypted };
    await putAccount(session.account);
  });
  persistenceQueue = persist.catch(() => undefined);
  return persist;
}

export async function registerLocalAccount(usernameInput: string, displayNameInput: string, password: string): Promise<LocalProfile> {
  const username = usernameInput.trim().toLowerCase();
  const displayName = displayNameInput.trim();
  if (!/^[a-z0-9._-]{3,24}$/.test(username)) throw new Error("El usuario debe tener 3-24 caracteres: letras, números, punto, guion o guion bajo.");
  if (displayName.length < 2 || displayName.length > 50) throw new Error("El nombre debe tener entre 2 y 50 caracteres.");
  if (password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
  if (await getAccount(username)) throw new Error("Ese usuario ya existe en este dispositivo.");

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const { verifier, encryptionKey } = await derivePasswordMaterial(password, salt);
  const SQL = await loadSqlModule();
  const database = new SQL.Database();
  initializeSchema(database);
  const account: AccountRecord = {
    username,
    displayName,
    salt: bytesToBase64(salt),
    verifier: bytesToBase64(verifier),
    ...await encryptDatabase(database, encryptionKey),
  };
  await putAccount(account);
  activeSession = { account, database, encryptionKey };
  await rememberSessionKey(username, encryptionKey);
  return { username, displayName };
}

export async function loginLocalAccount(usernameInput: string, password: string): Promise<LocalProfile> {
  const username = usernameInput.trim().toLowerCase();
  const account = await getAccount(username);
  if (!account) throw new Error("No encontramos ese usuario en este dispositivo.");
  const { verifier, encryptionKey } = await derivePasswordMaterial(password, base64ToBytes(account.salt));
  if (!equalBytes(verifier, base64ToBytes(account.verifier))) throw new Error("La contraseña no es correcta.");

  const SQL = await loadSqlModule();
  const subtle = requireWebCrypto();
  const decryptedDatabase = await subtle.decrypt({ name: "AES-GCM", iv: account.iv }, encryptionKey, account.encryptedDatabase);
  const database = new SQL.Database(new Uint8Array(decryptedDatabase));
  initializeSchema(database);
  activeSession = { account, database, encryptionKey };
  await rememberSessionKey(username, encryptionKey);
  return { username, displayName: account.displayName };
}

export async function restoreLocalSession(): Promise<LocalProfile | null> {
  if (activeSession) return { username: activeSession.account.username, displayName: activeSession.account.displayName };
  let marker: { username?: string } | null = null;
  try {
    marker = JSON.parse(sessionStorage.getItem(sessionMarkerKey) ?? "null") as { username?: string } | null;
  } catch {
    sessionStorage.removeItem(sessionMarkerKey);
  }
  const username = marker?.username?.trim().toLowerCase();
  if (!username) return null;
  const account = await getAccount(username);
  const encryptionKey = await getRememberedSessionKey(username);
  if (!account || !encryptionKey) {
    sessionStorage.removeItem(sessionMarkerKey);
    return null;
  }
  try {
    const SQL = await loadSqlModule();
    const subtle = requireWebCrypto();
    const decryptedDatabase = await subtle.decrypt({ name: "AES-GCM", iv: account.iv }, encryptionKey, account.encryptedDatabase);
    const database = new SQL.Database(new Uint8Array(decryptedDatabase));
    initializeSchema(database);
    activeSession = { account, database, encryptionKey };
    return { username, displayName: account.displayName };
  } catch {
    await forgetSessionKey(username);
    return null;
  }
}

export async function saveLocalState(key: string, value: unknown): Promise<void> {
  if (!activeSession) throw new Error("Inicia sesión para guardar los datos.");
  const statement = activeSession.database.prepare("INSERT INTO app_state (state_key, state_value) VALUES (?, ?) ON CONFLICT(state_key) DO UPDATE SET state_value = excluded.state_value");
  statement.run([key, JSON.stringify(value)]);
  statement.free();
  await persistActiveSession();
}

export async function saveLocalSecret(key: string, value: string): Promise<void> {
  if (!activeSession) throw new Error("Inicia sesión para guardar las credenciales.");
  if (value.trim()) {
    const statement = activeSession.database.prepare("INSERT INTO local_secrets (secret_key, secret_value) VALUES (?, ?) ON CONFLICT(secret_key) DO UPDATE SET secret_value = excluded.secret_value");
    statement.run([key, value.trim()]);
    statement.free();
  } else {
    activeSession.database.run("DELETE FROM local_secrets WHERE secret_key = ?", [key]);
  }
  await persistActiveSession();
}

export function loadLocalSecret(key: string): string | null {
  if (!activeSession) return null;
  const results = activeSession.database.exec("SELECT secret_value FROM local_secrets WHERE secret_key = ?", [key]);
  const value = results[0]?.values[0]?.[0];
  return typeof value === "string" ? value : null;
}

export function loadLocalState<T>(key: string): T | null {
  if (!activeSession) return null;
  const results = activeSession.database.exec("SELECT state_value FROM app_state WHERE state_key = ?", [key]);
  const value = results[0]?.values[0]?.[0];
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export async function logoutLocalAccount(): Promise<void> {
  const username = activeSession?.account.username;
  activeSession?.database.close();
  activeSession = null;
  if (username) await forgetSessionKey(username);
  else sessionStorage.removeItem(sessionMarkerKey);
}
