import { AppSettings, HistoryRecord } from '../types';
import { createDefaultSettings, sortHistoryRecords } from './leaveLogic';

const DB_NAME = 'yukyu_techo_db';
const DB_VERSION = 1;
const STORE_SETTINGS = 'settings';
const STORE_HISTORY = 'history';
const STORE_WALLPAPER = 'wallpaper';
const WALLPAPER_KEY = 'custom_wallpaper';

const LS_SETTINGS_KEY = 'yukyu_techo_settings_v1';
const LS_HISTORY_KEY = 'yukyu_techo_history_v1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        db.createObjectStore(STORE_HISTORY, { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains(STORE_WALLPAPER)) {
        db.createObjectStore(STORE_WALLPAPER, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadSettings(): Promise<AppSettings> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const store = tx.objectStore(STORE_SETTINGS);
      const req = store.get(1);
      req.onsuccess = () => {
        if (req.result) {
          resolve({ ...createDefaultSettings(), ...req.result, id: 1 });
        } else {
          resolve(createDefaultSettings());
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_SETTINGS_KEY);
      if (raw) return { ...createDefaultSettings(), ...JSON.parse(raw), id: 1 };
    } catch {
      // ignore
    }
    return createDefaultSettings();
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const normalized = { ...settings, id: 1 };
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readwrite');
      tx.objectStore(STORE_SETTINGS).put(normalized);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback
  }
  try {
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(normalized));
  } catch {
    // ignore quota
  }
}

export async function loadAllHistory(): Promise<HistoryRecord[]> {
  try {
    const db = await openDB();
    const rows = await new Promise<HistoryRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readonly');
      const req = tx.objectStore(STORE_HISTORY).getAll();
      req.onsuccess = () => resolve((req.result as HistoryRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    return sortHistoryRecords(rows);
  } catch {
    try {
      const raw = localStorage.getItem(LS_HISTORY_KEY);
      if (raw) return sortHistoryRecords(JSON.parse(raw) as HistoryRecord[]);
    } catch {
      // ignore
    }
    return [];
  }
}

export async function insertHistoryRecord(record: Omit<HistoryRecord, 'id'>): Promise<HistoryRecord> {
  try {
    const db = await openDB();
    const id = await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      const req = tx.objectStore(STORE_HISTORY).add(record);
      req.onsuccess = () => resolve(Number(req.result));
      req.onerror = () => reject(req.error);
    });
    const fullRecord: HistoryRecord = { ...record, id };
    return fullRecord;
  } catch {
    const current = await loadAllHistory();
    const nextId = current.reduce((m, r) => Math.max(m, r.id), 0) + 1;
    const fullRecord: HistoryRecord = { ...record, id: nextId };
    localStorage.setItem(LS_HISTORY_KEY, JSON.stringify([fullRecord, ...current]));
    return fullRecord;
  }
}

export async function updateHistoryRecord(record: HistoryRecord): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      tx.objectStore(STORE_HISTORY).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const current = await loadAllHistory();
    const next = current.map((r) => (r.id === record.id ? record : r));
    localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(next));
  }
}

export async function deleteHistoryRecord(id: number): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      tx.objectStore(STORE_HISTORY).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const current = await loadAllHistory();
    localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(current.filter((r) => r.id !== id)));
  }
}

export async function replaceAllData(
  settings: AppSettings,
  historyItems: Omit<HistoryRecord, 'id'>[],
): Promise<HistoryRecord[]> {
  await saveSettings(settings);
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      const store = tx.objectStore(STORE_HISTORY);
      store.clear();
      for (const item of historyItems) {
        store.add(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return await loadAllHistory();
  } catch {
    const withIds = historyItems.map((item, idx) => ({ ...item, id: idx + 1 }));
    localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(withIds));
    return sortHistoryRecords(withIds);
  }
}

export async function saveWallpaperDataUrl(dataUrl: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WALLPAPER, 'readwrite');
      tx.objectStore(STORE_WALLPAPER).put({ id: WALLPAPER_KEY, dataUrl, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem('yukyu_techo_wallpaper_v1', dataUrl);
    } catch {
      // ignore
    }
  }
}

export async function loadWallpaperDataUrl(): Promise<string | null> {
  try {
    const db = await openDB();
    const res = await new Promise<{ dataUrl?: string } | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_WALLPAPER, 'readonly');
      const req = tx.objectStore(STORE_WALLPAPER).get(WALLPAPER_KEY);
      req.onsuccess = () => resolve(req.result as { dataUrl?: string } | undefined);
      req.onerror = () => reject(req.error);
    });
    return res?.dataUrl ?? null;
  } catch {
    try {
      return localStorage.getItem('yukyu_techo_wallpaper_v1');
    } catch {
      return null;
    }
  }
}

export async function clearWallpaperDataUrl(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_WALLPAPER, 'readwrite');
      tx.objectStore(STORE_WALLPAPER).delete(WALLPAPER_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.removeItem('yukyu_techo_wallpaper_v1');
    } catch {
      // ignore
    }
  }
}

export function resizeImageFileToJpegDataUrl(file: File, maxLongEdge = 1920, quality = 0.88): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const scale = Math.min(1, maxLongEdge / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
