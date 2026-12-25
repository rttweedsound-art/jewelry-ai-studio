const DB_NAME = 'atelier_gem_db';
const DB_VERSION = 1;

const DEFAULT_FOLDERS = [
  { id: 'collection-default', name: 'Collection', nameTh: 'คอลเลกชัน', isDefault: true, createdAt: 1 },
  { id: 'social-ads', name: 'Social Ads', nameTh: 'โฆษณาโซเชียล', isDefault: true, createdAt: 2 },
];

const LS_KEYS = {
  credits: 'atelier_gem_credits',
  lang: 'atelier_gem_lang',
  engineMode: 'atelier_gem_engine_mode',
  geminiModel: 'atelier_gem_gemini_model',
  openaiModel: 'atelier_gem_openai_model',
  comfyUrl: 'atelier_gem_comfy_url',
  comfyPreset: 'atelier_gem_comfy_preset',
  comfyWorkflowJson: 'atelier_gem_comfy_workflow_json',
  rememberKey: 'atelier_gem_remember_key',
  apiKeyLocal: 'atelier_gem_api_key_local',
  seeded: 'atelier_gem_seeded_v1',
};

const VALID_ENGINE_MODES = ['instant', 'netlify-gemini', 'gemini', 'openai', 'comfyui'];

const VALID_GEMINI_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-3.1-flash-lite-image',
  'gemini-3-pro-image',
  'gemini-nano-banana-3',
  'gemini-2.5-flash-image',
];

const VALID_OPENAI_MODELS = ['gpt-image-2', 'gpt-image-1', 'gpt-image-1.5'];

const VALID_COMFY_PRESETS = ['flux2-klein', 'qwen-edit-2509', 'custom'];

const SS_API_KEY = 'atelier_gem_api_key_session';

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('creations')) {
        const store = db.createObjectStore('creations', { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('folderId', 'folderId', { unique: false });
      }
      if (!db.objectStoreNames.contains('folders')) {
        db.createObjectStore('folders', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('creditLogs')) {
        const store = db.createObjectStore('creditLogs', { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function reqPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function ensureSeeded() {
  const db = await openDB();
  const existingFolders = await reqPromise(db.transaction('folders', 'readonly').objectStore('folders').getAll());
  if (existingFolders.length === 0) {
    const tx = db.transaction('folders', 'readwrite');
    const store = tx.objectStore('folders');
    for (const f of DEFAULT_FOLDERS) store.put(f);
    await txDone(tx);
  }

  const existingLogs = await reqPromise(db.transaction('creditLogs', 'readonly').objectStore('creditLogs').getAll());
  if (existingLogs.length === 0 && !localStorage.getItem(LS_KEYS.seeded)) {
    const tx = db.transaction('creditLogs', 'readwrite');
    tx.objectStore('creditLogs').put({
      id: `log-welcome-${Date.now()}`,
      delta: 25,
      type: 'welcome',
      labelKey: 'credits.logWelcome',
      createdAt: Date.now(),
    });
    await txDone(tx);
    localStorage.setItem(LS_KEYS.seeded, '1');
  }
}

export async function getAllCreations() {
  const db = await openDB();
  const list = await reqPromise(db.transaction('creations', 'readonly').objectStore('creations').getAll());
  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function saveCreation(item) {
  const db = await openDB();
  const tx = db.transaction('creations', 'readwrite');
  tx.objectStore('creations').put(item);
  await txDone(tx);
  return item;
}

export async function updateCreation(id, patch) {
  const db = await openDB();
  const store = db.transaction('creations', 'readwrite').objectStore('creations');
  const existing = await reqPromise(store.get(id));
  if (!existing) return null;
  const updated = { ...existing, ...patch };
  await reqPromise(store.put(updated));
  return updated;
}

export async function deleteCreations(ids) {
  if (!ids || ids.length === 0) return;
  const db = await openDB();
  const tx = db.transaction('creations', 'readwrite');
  const store = tx.objectStore('creations');
  for (const id of ids) store.delete(id);
  await txDone(tx);
}

export async function getAllFolders() {
  const db = await openDB();
  const list = await reqPromise(db.transaction('folders', 'readonly').objectStore('folders').getAll());
  return list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

export async function saveFolder(folder) {
  const db = await openDB();
  const tx = db.transaction('folders', 'readwrite');
  tx.objectStore('folders').put(folder);
  await txDone(tx);
  return folder;
}

export async function deleteFolder(folderId) {
  const db = await openDB();
  const tx = db.transaction(['folders', 'creations'], 'readwrite');
  tx.objectStore('folders').delete(folderId);
  const creationsStore = tx.objectStore('creations');
  const all = await reqPromise(creationsStore.getAll());
  for (const item of all) {
    if (item.folderId === folderId) {
      creationsStore.put({ ...item, folderId: '' });
    }
  }
  await txDone(tx);
}

export async function getCreditLogs() {
  const db = await openDB();
  const list = await reqPromise(db.transaction('creditLogs', 'readonly').objectStore('creditLogs').getAll());
  return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function addCreditLog(entry) {
  const db = await openDB();
  const item = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    ...entry,
  };
  const tx = db.transaction('creditLogs', 'readwrite');
  tx.objectStore('creditLogs').put(item);
  await txDone(tx);
  return item;
}

// Local preferences (small primitives only)
export function loadCredits() {
  const raw = localStorage.getItem(LS_KEYS.credits);
  const parsed = raw !== null ? parseInt(raw, 10) : NaN;
  if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  localStorage.setItem(LS_KEYS.credits, '25');
  return 25;
}

export function saveCredits(val) {
  const safe = Math.max(0, Math.floor(Number(val) || 0));
  localStorage.setItem(LS_KEYS.credits, String(safe));
  return safe;
}

export function loadLang() {
  const raw = localStorage.getItem(LS_KEYS.lang);
  return raw === 'en' ? 'en' : 'th';
}

export function saveLang(lang) {
  localStorage.setItem(LS_KEYS.lang, lang === 'en' ? 'en' : 'th');
}

export function loadEngineSettings() {
  const rawMode = localStorage.getItem(LS_KEYS.engineMode);
  const hasSavedMode = rawMode !== null;
  const mode = rawMode || 'instant';
  const rawGeminiModel = localStorage.getItem(LS_KEYS.geminiModel) || '';
  const rawOpenaiModel = localStorage.getItem(LS_KEYS.openaiModel) || '';
  const rawComfyUrl = localStorage.getItem(LS_KEYS.comfyUrl);
  const rawComfyPreset = localStorage.getItem(LS_KEYS.comfyPreset) || '';
  const rawComfyWorkflowJson = localStorage.getItem(LS_KEYS.comfyWorkflowJson) || '';
  const rememberKey = localStorage.getItem(LS_KEYS.rememberKey) === '1';
  const apiKey = rememberKey
    ? localStorage.getItem(LS_KEYS.apiKeyLocal) || sessionStorage.getItem(SS_API_KEY) || ''
    : sessionStorage.getItem(SS_API_KEY) || localStorage.getItem(LS_KEYS.apiKeyLocal) || '';
  return {
    mode: VALID_ENGINE_MODES.includes(mode) ? mode : 'instant',
    hasSavedMode,
    geminiModel: VALID_GEMINI_MODELS.includes(rawGeminiModel)
      ? rawGeminiModel
      : 'gemini-3.1-flash-image',
    openaiModel: VALID_OPENAI_MODELS.includes(rawOpenaiModel)
      ? rawOpenaiModel
      : 'gpt-image-1',
    comfyUrl: rawComfyUrl !== null ? rawComfyUrl : 'http://127.0.0.1:8188',
    comfyPreset: VALID_COMFY_PRESETS.includes(rawComfyPreset)
      ? rawComfyPreset
      : 'flux2-klein',
    comfyWorkflowJson: rawComfyWorkflowJson,
    rememberKey,
    apiKey,
  };
}

export function saveEngineSettings({
  mode,
  geminiModel,
  openaiModel,
  comfyUrl,
  comfyPreset,
  comfyWorkflowJson,
  rememberKey,
  apiKey,
}) {
  const safeMode = VALID_ENGINE_MODES.includes(mode) ? mode : 'instant';
  const safeGeminiModel = VALID_GEMINI_MODELS.includes(geminiModel)
    ? geminiModel
    : 'gemini-3.1-flash-image';
  const safeOpenaiModel = VALID_OPENAI_MODELS.includes(openaiModel)
    ? openaiModel
    : 'gpt-image-1';
  const safeComfyPreset = VALID_COMFY_PRESETS.includes(comfyPreset)
    ? comfyPreset
    : 'flux2-klein';

  localStorage.setItem(LS_KEYS.engineMode, safeMode);
  localStorage.setItem(LS_KEYS.geminiModel, safeGeminiModel);
  localStorage.setItem(LS_KEYS.openaiModel, safeOpenaiModel);
  if (typeof comfyUrl === 'string') {
    localStorage.setItem(LS_KEYS.comfyUrl, comfyUrl.trim());
  }
  localStorage.setItem(LS_KEYS.comfyPreset, safeComfyPreset);
  if (typeof comfyWorkflowJson === 'string') {
    localStorage.setItem(LS_KEYS.comfyWorkflowJson, comfyWorkflowJson);
  }

  if (safeMode !== 'comfyui' && safeMode !== 'netlify-gemini' && typeof rememberKey === 'boolean') {
    localStorage.setItem(LS_KEYS.rememberKey, rememberKey ? '1' : '0');
    const trimmed = (apiKey || '').trim();
    if (rememberKey) {
      if (trimmed) localStorage.setItem(LS_KEYS.apiKeyLocal, trimmed);
      else localStorage.removeItem(LS_KEYS.apiKeyLocal);
      sessionStorage.removeItem(SS_API_KEY);
    } else {
      localStorage.removeItem(LS_KEYS.apiKeyLocal);
      if (trimmed) sessionStorage.setItem(SS_API_KEY, trimmed);
      else sessionStorage.removeItem(SS_API_KEY);
    }
  }
}
