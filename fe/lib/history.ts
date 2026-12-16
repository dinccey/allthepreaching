/**
 * Watch history store: localStorage only, nothing leaves the device.
 *
 * One key holds the whole store so ordering, capping and "clear all"
 * stay atomic. Status is derived from watch progress on every read,
 * never stored, so it self-corrects when a video is reopened.
 */

export type HistoryStatus = 'just_opened' | 'in_progress' | 'completed';

export interface HistoryEntry {
    id: string;
    title: string;
    preacher: string;
    thumb?: string;
    durationSec?: number;
    positionSec: number;
    openedCount: number;
    lastOpenedAt: number;
    lastWatchedAt: number;
}

export interface HistoryStore {
    version: 1;
    /** MRU first; capped at MAX_HISTORY_ENTRIES */
    order: string[];
    entries: Record<string, HistoryEntry>;
}

export interface HistorySeed {
    id: string;
    title?: string;
    preacher?: string;
    thumb?: string;
    durationSec?: number;
}

export const HISTORY_STORAGE_KEY = 'atp.history.v1';
export const MAX_HISTORY_ENTRIES = 200;
export const EMPTY_HISTORY_ENTRIES: HistoryEntry[] = [];

const LEGACY_MIGRATED_KEY = 'atp.history.legacy-migrated';
const LEGACY_PROGRESS_KEY = /^video_(.+)_progress$/;

const COMPLETION_RATIO = 0.95;
const COMPLETION_TAIL_SEC = 10;
const COMPLETION_TAIL_MIN_DURATION_SEC = 60;
const IN_PROGRESS_MIN_SEC = 15;

function hasStorage(): boolean {
    return typeof localStorage !== 'undefined';
}

function emptyStore(): HistoryStore {
    return { version: 1, order: [], entries: {} };
}

/**
 * Derived status: finished when >= 95% watched (or, for videos of a minute
 * or more, within the last 10 seconds); in progress past 15 seconds;
 * otherwise just opened.
 */
export function getStatus(
    entry: Pick<HistoryEntry, 'durationSec' | 'positionSec'>,
): HistoryStatus {
    const { durationSec, positionSec } = entry;
    if (durationSec && durationSec > 0) {
        const byRatio = positionSec >= durationSec * COMPLETION_RATIO;
        const byTail =
            durationSec >= COMPLETION_TAIL_MIN_DURATION_SEC &&
            positionSec >= durationSec - COMPLETION_TAIL_SEC;
        if (byRatio || byTail) return 'completed';
    }
    return positionSec > IN_PROGRESS_MIN_SEC ? 'in_progress' : 'just_opened';
}

function trimStore(store: HistoryStore): void {
    while (store.order.length > MAX_HISTORY_ENTRIES) {
        const evicted = store.order.pop();
        if (evicted !== undefined) delete store.entries[evicted];
    }
}

function normalize(parsed: unknown): HistoryStore {
    const store = emptyStore();
    if (!parsed || typeof parsed !== 'object') return store;
    const candidate = parsed as Partial<HistoryStore>;
    if (candidate.version !== 1) return store;
    const entries = candidate.entries;
    if (!entries || typeof entries !== 'object') return store;
    for (const [id, raw] of Object.entries(entries)) {
        if (!raw || typeof raw !== 'object') continue;
        const e = raw as Partial<HistoryEntry>;
        store.entries[id] = {
            id,
            title: typeof e.title === 'string' ? e.title : '',
            preacher: typeof e.preacher === 'string' ? e.preacher : '',
            thumb: typeof e.thumb === 'string' ? e.thumb : undefined,
            durationSec:
                typeof e.durationSec === 'number' && e.durationSec > 0
                    ? e.durationSec
                    : undefined,
            positionSec:
                typeof e.positionSec === 'number' && e.positionSec > 0
                    ? e.positionSec
                    : 0,
            openedCount:
                typeof e.openedCount === 'number' && e.openedCount > 0
                    ? Math.floor(e.openedCount)
                    : 0,
            lastOpenedAt:
                typeof e.lastOpenedAt === 'number' ? e.lastOpenedAt : 0,
            lastWatchedAt:
                typeof e.lastWatchedAt === 'number' ? e.lastWatchedAt : 0,
        };
    }
    const order = Array.isArray(candidate.order) ? candidate.order : [];
    store.order = order.filter(
        (id) => typeof id === 'string' && store.entries[id],
    );
    // entries not reachable from order are still kept reachable by re-adding
    for (const id of Object.keys(store.entries)) {
        if (!store.order.includes(id)) store.order.push(id);
    }
    trimStore(store);
    return store;
}

function readStore(): HistoryStore {
    if (!hasStorage()) return emptyStore();
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return emptyStore();
    try {
        return normalize(JSON.parse(raw));
    } catch {
        return emptyStore();
    }
}

function writeStore(store: HistoryStore): void {
    if (!hasStorage()) return;
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(store));
}

const listeners = new Set<() => void>();

function notifyListeners(): void {
    listeners.forEach((listener) => listener());
}

let snapshotRaw: string | null = null;
let snapshotList: HistoryEntry[] = EMPTY_HISTORY_ENTRIES;

/**
 * Snapshot for useSyncExternalStore: re-parses only when the stored
 * string changes, so unchanged reads return a stable reference.
 */
export function getHistorySnapshot(): HistoryEntry[] {
    if (!hasStorage()) return EMPTY_HISTORY_ENTRIES;
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (raw === snapshotRaw) return snapshotList;
    snapshotRaw = raw;
    snapshotList = raw ? listHistory() : EMPTY_HISTORY_ENTRIES;
    return snapshotList;
}

export function getServerHistorySnapshot(): HistoryEntry[] {
    return EMPTY_HISTORY_ENTRIES;
}

export function subscribeHistory(listener: () => void): () => void {
    listeners.add(listener);
    let onStorage: ((event: StorageEvent) => void) | undefined;
    if (typeof window !== 'undefined') {
        onStorage = (event: StorageEvent) => {
            if (event.key === HISTORY_STORAGE_KEY || event.key === null) {
                listener();
            }
        };
        window.addEventListener('storage', onStorage);
    }
    return () => {
        listeners.delete(listener);
        if (onStorage && typeof window !== 'undefined') {
            window.removeEventListener('storage', onStorage);
        }
    };
}

/**
 * Fold the pre-history per-video keys (`video_<id>_progress`) into the
 * store once, then delete them. Runs lazily on the first load.
 */
export function migrateLegacyProgress(): void {
    if (!hasStorage()) return;
    if (localStorage.getItem(LEGACY_MIGRATED_KEY)) return;

    const store = readStore();
    const now = Date.now();
    for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (!key) continue;
        const match = key.match(LEGACY_PROGRESS_KEY);
        if (!match) continue;
        const seconds = parseFloat(localStorage.getItem(key) || '');
        localStorage.removeItem(key);
        const id = match[1];
        if (!Number.isFinite(seconds) || seconds <= 0) continue;
        if (store.entries[id]) continue;
        store.entries[id] = {
            id,
            title: '',
            preacher: '',
            positionSec: seconds,
            openedCount: 0,
            lastOpenedAt: now,
            lastWatchedAt: now,
        };
        store.order.push(id);
    }
    trimStore(store);
    writeStore(store);
    localStorage.setItem(LEGACY_MIGRATED_KEY, '1');
}

export function loadHistory(): HistoryStore {
    if (!hasStorage()) return emptyStore();
    migrateLegacyProgress();
    return readStore();
}

export function listHistory(): HistoryEntry[] {
    const store = loadHistory();
    return store.order
        .map((id) => store.entries[id])
        .filter((entry): entry is HistoryEntry => Boolean(entry));
}

export function recordOpen(
    seed: HistorySeed,
    now: number = Date.now(),
): HistoryStore {
    const store = loadHistory();
    const existing = store.entries[seed.id];
    const entry: HistoryEntry = existing
        ? { ...existing }
        : {
              id: seed.id,
              title: '',
              preacher: '',
              positionSec: 0,
              openedCount: 0,
              lastOpenedAt: now,
              lastWatchedAt: 0,
          };
    if (seed.title) entry.title = seed.title;
    if (seed.preacher) entry.preacher = seed.preacher;
    if (seed.thumb) entry.thumb = seed.thumb;
    if (seed.durationSec && seed.durationSec > 0) {
        entry.durationSec = seed.durationSec;
    }
    entry.openedCount += 1;
    entry.lastOpenedAt = now;
    store.entries[seed.id] = entry;
    store.order = [seed.id, ...store.order.filter((x) => x !== seed.id)];
    trimStore(store);
    writeStore(store);
    notifyListeners();
    return store;
}

export function recordProgress(
    id: string,
    positionSec: number,
    durationSec?: number,
    now: number = Date.now(),
): HistoryStore {
    if (!id || !Number.isFinite(positionSec) || positionSec <= 0) {
        return loadHistory();
    }
    const store = loadHistory();
    const existing = store.entries[id];
    const entry: HistoryEntry = existing
        ? { ...existing }
        : {
              id,
              title: '',
              preacher: '',
              positionSec: 0,
              openedCount: 0,
              lastOpenedAt: now,
              lastWatchedAt: 0,
          };
    entry.positionSec = positionSec;
    if (durationSec && Number.isFinite(durationSec) && durationSec > 0) {
        entry.durationSec = durationSec;
    }
    entry.lastWatchedAt = now;
    store.entries[id] = entry;
    // Progress-first entries are the newest activity: keep them at the
    // front so trimStore never evicts what was just recorded.
    if (!existing) {
        store.order = [id, ...store.order];
    }
    trimStore(store);
    writeStore(store);
    notifyListeners();
    return store;
}

export function removeEntry(id: string): HistoryStore {
    const store = loadHistory();
    delete store.entries[id];
    store.order = store.order.filter((x) => x !== id);
    writeStore(store);
    notifyListeners();
    return store;
}

export function clearHistory(): void {
    if (!hasStorage()) return;
    localStorage.removeItem(HISTORY_STORAGE_KEY);
    notifyListeners();
}

export function groupByStatus(
    entries: HistoryEntry[] = listHistory(),
): Record<HistoryStatus, HistoryEntry[]> {
    const groups: Record<HistoryStatus, HistoryEntry[]> = {
        in_progress: [],
        just_opened: [],
        completed: [],
    };
    for (const entry of entries) {
        groups[getStatus(entry)].push(entry);
    }
    return groups;
}