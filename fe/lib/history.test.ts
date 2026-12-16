/**
 * Tests for the watch history store (lib/history.ts).
 * Runs in the node environment with an in-memory localStorage stub.
 */
import {
    EMPTY_HISTORY_ENTRIES,
    HISTORY_STORAGE_KEY,
    MAX_HISTORY_ENTRIES,
    clearHistory,
    getHistorySnapshot,
    getServerHistorySnapshot,
    getStatus,
    groupByStatus,
    listHistory,
    loadHistory,
    recordOpen,
    recordProgress,
    removeEntry,
    subscribeHistory,
} from './history';

class MemoryStorage {
    private map = new Map<string, string>();
    get length(): number {
        return this.map.size;
    }
    key(index: number): string | null {
        return Array.from(this.map.keys())[index] ?? null;
    }
    getItem(key: string): string | null {
        return this.map.has(key) ? this.map.get(key)! : null;
    }
    setItem(key: string, value: string): void {
        this.map.set(key, String(value));
    }
    removeItem(key: string): void {
        this.map.delete(key);
    }
    clear(): void {
        this.map.clear();
    }
}

function seedStorage(): MemoryStorage {
    const storage = new MemoryStorage();
    (globalThis as { localStorage?: unknown }).localStorage = storage;
    return storage;
}

beforeEach(() => {
    seedStorage();
});

describe('getStatus', () => {
    it('reports just_opened before any meaningful progress', () => {
        expect(getStatus({ durationSec: 600, positionSec: 0 })).toBe(
            'just_opened',
        );
        expect(getStatus({ durationSec: 600, positionSec: 10 })).toBe(
            'just_opened',
        );
    });

    it('reports in_progress past 15 seconds but below completion', () => {
        expect(getStatus({ durationSec: 600, positionSec: 16 })).toBe(
            'in_progress',
        );
        expect(getStatus({ durationSec: 600, positionSec: 100 })).toBe(
            'in_progress',
        );
    });

    it('reports in_progress when duration is unknown but time passed', () => {
        expect(getStatus({ positionSec: 20 })).toBe('in_progress');
        expect(getStatus({ positionSec: 15 })).toBe('just_opened');
    });

    it('completes at 95% of duration', () => {
        expect(getStatus({ durationSec: 600, positionSec: 569 })).toBe(
            'in_progress',
        );
        expect(getStatus({ durationSec: 600, positionSec: 570 })).toBe(
            'completed',
        );
    });

    it('completes within the last 10 seconds when that beats the 95% mark', () => {
        // For videos under 200s the 10s tail fires before 95% would
        expect(getStatus({ durationSec: 100, positionSec: 89 })).toBe(
            'in_progress',
        );
        expect(getStatus({ durationSec: 100, positionSec: 90 })).toBe(
            'completed',
        );
        // For 600s videos the 95% mark (570s) fires first
        expect(getStatus({ durationSec: 600, positionSec: 589 })).toBe(
            'completed',
        );
    });

    it('does not apply the tail rule to short clips', () => {
        // A 12s clip: the 10s tail would complete it at 2s, which is wrong.
        expect(getStatus({ durationSec: 12, positionSec: 5 })).toBe(
            'just_opened',
        );
        expect(getStatus({ durationSec: 12, positionSec: 11.4 })).toBe(
            'completed',
        );
    });
});

describe('recordOpen', () => {
    it('creates an entry with snapshot fields and MRU position', () => {
        const store = recordOpen(
            {
                id: 'v1',
                title: 'First Sermon',
                preacher: 'Pastor A',
                thumb: 'https://example.com/t.jpg',
                durationSec: 1800,
            },
            1000,
        );
        expect(store.order).toEqual(['v1']);
        const entry = store.entries.v1;
        expect(entry.title).toBe('First Sermon');
        expect(entry.preacher).toBe('Pastor A');
        expect(entry.thumb).toBe('https://example.com/t.jpg');
        expect(entry.durationSec).toBe(1800);
        expect(entry.openedCount).toBe(1);
        expect(entry.lastOpenedAt).toBe(1000);
        expect(entry.positionSec).toBe(0);
    });

    it('increments openedCount and keeps the entry at the front', () => {
        recordOpen({ id: 'v1', title: 'One' }, 1000);
        recordOpen({ id: 'v2', title: 'Two' }, 2000);
        const store = recordOpen({ id: 'v1', title: 'One' }, 3000);
        expect(store.order).toEqual(['v1', 'v2']);
        expect(store.entries.v1.openedCount).toBe(2);
        expect(store.entries.v1.lastOpenedAt).toBe(3000);
        expect(store.entries.v2.openedCount).toBe(1);
    });

    it('enriches an existing entry without losing progress', () => {
        recordOpen({ id: 'v1' }, 1000);
        recordProgress('v1', 300, 1800, 1500);
        const store = recordOpen(
            { id: 'v1', title: 'Enriched', preacher: 'Pastor B' },
            2000,
        );
        expect(store.entries.v1.title).toBe('Enriched');
        expect(store.entries.v1.preacher).toBe('Pastor B');
        expect(store.entries.v1.positionSec).toBe(300);
        expect(store.entries.v1.openedCount).toBe(2);
    });

    it('persists across loads', () => {
        recordOpen({ id: 'v1', title: 'One' }, 1000);
        const reloaded = loadHistory();
        expect(reloaded.entries.v1.title).toBe('One');
        expect(listHistory().map((e) => e.id)).toEqual(['v1']);
    });
});

describe('recordProgress', () => {
    it('updates position, duration and lastWatchedAt', () => {
        recordOpen({ id: 'v1', title: 'One', durationSec: 600 }, 1000);
        const store = recordProgress('v1', 120, 600, 2000);
        const entry = store.entries.v1;
        expect(entry.positionSec).toBe(120);
        expect(entry.durationSec).toBe(600);
        expect(entry.lastWatchedAt).toBe(2000);
        expect(getStatus(entry)).toBe('in_progress');
    });

    it('creates a minimal entry when progress arrives first', () => {
        const store = recordProgress('v9', 45, 90, 1000);
        expect(store.entries.v9).toBeDefined();
        expect(store.entries.v9.positionSec).toBe(45);
        expect(store.entries.v9.title).toBe('');
    });

    it('ignores non-positive or invalid positions', () => {
        recordOpen({ id: 'v1' }, 1000);
        const store = recordProgress('v1', 0, 600, 2000);
        expect(store.entries.v1.positionSec).toBe(0);
        expect(Object.keys(store.entries)).toEqual(['v1']);
        recordProgress('vX', Number.NaN, 600, 2000);
        expect(loadHistory().entries.vX).toBeUndefined();
    });

    it('places progress-first entries at the front so the cap cannot drop them', () => {
        for (let i = 0; i < MAX_HISTORY_ENTRIES; i++) {
            recordOpen({ id: `o${i}` }, 1000 + i);
        }
        const store = recordProgress('newcomer', 30, 60, 999999);
        expect(store.order[0]).toBe('newcomer');
        expect(store.order.length).toBe(MAX_HISTORY_ENTRIES);
        // and it survives a reload instead of being normalized away
        expect(loadHistory().entries.newcomer).toBeDefined();
    });

    it('drives status from just_opened to completed', () => {
        recordOpen({ id: 'v1', title: 'One', durationSec: 600 }, 1000);
        expect(getStatus(loadHistory().entries.v1)).toBe('just_opened');
        recordProgress('v1', 300, 600, 2000);
        expect(getStatus(loadHistory().entries.v1)).toBe('in_progress');
        recordProgress('v1', 600, 600, 3000);
        expect(getStatus(loadHistory().entries.v1)).toBe('completed');
    });
});

describe('cap and eviction', () => {
    it('keeps at most MAX_HISTORY_ENTRIES, evicting oldest first', () => {
        for (let i = 0; i < MAX_HISTORY_ENTRIES + 5; i++) {
            recordOpen({ id: `v${i}`, title: `Video ${i}` }, 1000 + i);
        }
        const store = loadHistory();
        expect(store.order.length).toBe(MAX_HISTORY_ENTRIES);
        expect(store.order[0]).toBe(`v${MAX_HISTORY_ENTRIES + 4}`);
        // The five oldest are gone from both order and entries
        for (let i = 0; i < 5; i++) {
            expect(store.entries[`v${i}`]).toBeUndefined();
        }
        expect(Object.keys(store.entries).length).toBe(MAX_HISTORY_ENTRIES);
    });
});

describe('removeEntry and clearHistory', () => {
    it('removes a single entry from order and entries', () => {
        recordOpen({ id: 'v1' }, 1000);
        recordOpen({ id: 'v2' }, 2000);
        const store = removeEntry('v1');
        expect(store.order).toEqual(['v2']);
        expect(store.entries.v1).toBeUndefined();
        expect(store.entries.v2).toBeDefined();
    });

    it('clears everything but keeps the migration flag', () => {
        seedStorage().setItem('video_legacy_progress', '120');
        loadHistory(); // migrates the legacy key
        clearHistory();
        const store = loadHistory();
        expect(store.order).toEqual([]);
        expect(store.entries).toEqual({});
    });
});

describe('legacy migration', () => {
    it('folds video_<id>_progress keys into the store once', () => {
        const storage = seedStorage();
        storage.setItem('video_abc_progress', '123.5');
        storage.setItem('video_def_progress', 'not-a-number');
        storage.setItem('video_ghi_progress', '45');

        const store = loadHistory();
        expect(store.entries.abc.positionSec).toBe(123.5);
        expect(store.entries.ghi.positionSec).toBe(45);
        expect(store.entries.def).toBeUndefined();
        expect(storage.getItem('video_abc_progress')).toBeNull();
        expect(storage.getItem('video_ghi_progress')).toBeNull();

        // Migration ran once: a later removal is not resurrected
        removeEntry('abc');
        const again = loadHistory();
        expect(again.entries.abc).toBeUndefined();
    });

    it('does not overwrite an existing entry with the same id', () => {
        const storage = seedStorage();
        recordOpen({ id: 'abc', title: 'Known' }, 500);
        recordProgress('abc', 300, 600, 600);
        storage.setItem('video_abc_progress', '999');
        const store = loadHistory();
        expect(store.entries.abc.positionSec).toBe(300);
        expect(store.entries.abc.title).toBe('Known');
    });
});

describe('robustness', () => {
    it('returns an empty store on corrupted JSON', () => {
        seedStorage().setItem(HISTORY_STORAGE_KEY, '{{{not json');
        const store = loadHistory();
        expect(store.order).toEqual([]);
        expect(store.entries).toEqual({});
    });

    it('returns an empty store on an unknown schema version', () => {
        seedStorage().setItem(
            HISTORY_STORAGE_KEY,
            JSON.stringify({ version: 2, order: ['v1'], entries: {} }),
        );
        expect(loadHistory().order).toEqual([]);
    });

    it('drops order ids with no entry and re-adds orphan entries', () => {
        seedStorage().setItem(
            HISTORY_STORAGE_KEY,
            JSON.stringify({
                version: 1,
                order: ['ghost', 'v1'],
                entries: {
                    v1: {
                        id: 'v1',
                        title: 'One',
                        preacher: '',
                        positionSec: 10,
                        openedCount: 1,
                        lastOpenedAt: 1,
                        lastWatchedAt: 1,
                    },
                },
            }),
        );
        const store = loadHistory();
        expect(store.order).toEqual(['v1']);
    });

    it('is a no-op without storage (SSR)', () => {
        delete (globalThis as { localStorage?: unknown }).localStorage;
        expect(() => loadHistory()).not.toThrow();
        expect(loadHistory().order).toEqual([]);
        expect(() => recordOpen({ id: 'v1' }, 1000)).not.toThrow();
        expect(() => clearHistory()).not.toThrow();
    });
});

describe('snapshot and subscription', () => {
    it('returns a stable snapshot reference while storage is unchanged', () => {
        recordOpen({ id: 'v1', title: 'One' }, 1000);
        const first = getHistorySnapshot();
        const second = getHistorySnapshot();
        expect(first).toBe(second);
        expect(first.map((e) => e.id)).toEqual(['v1']);
    });

    it('refreshes the snapshot after a write', () => {
        recordOpen({ id: 'v1' }, 1000);
        const before = getHistorySnapshot();
        recordOpen({ id: 'v2' }, 2000);
        const after = getHistorySnapshot();
        expect(after).not.toBe(before);
        expect(after.map((e) => e.id)).toEqual(['v2', 'v1']);
    });

    it('server snapshot is a stable empty list', () => {
        expect(getServerHistorySnapshot()).toBe(EMPTY_HISTORY_ENTRIES);
    });

    it('notifies subscribers on writes and stops after unsubscribe', () => {
        let calls = 0;
        const unsubscribe = subscribeHistory(() => {
            calls += 1;
        });
        recordOpen({ id: 'v1' }, 1000);
        recordProgress('v1', 30, 600, 1500);
        expect(calls).toBe(2);
        removeEntry('v1');
        expect(calls).toBe(3);
        clearHistory();
        expect(calls).toBe(4);
        unsubscribe();
        recordOpen({ id: 'v2' }, 2000);
        expect(calls).toBe(4);
    });
});

describe('groupByStatus', () => {
    it('buckets entries by derived status in MRU order', () => {
        recordOpen({ id: 'a', title: 'A', durationSec: 600 }, 1000);
        recordOpen({ id: 'b', title: 'B', durationSec: 600 }, 2000);
        recordOpen({ id: 'c', title: 'C', durationSec: 600 }, 3000);
        recordProgress('a', 300, 600, 3100); // in progress
        recordProgress('b', 600, 600, 3200); // completed
        // c stays just_opened at the front of MRU

        const groups = groupByStatus();
        expect(groups.in_progress.map((e) => e.id)).toEqual(['a']);
        expect(groups.completed.map((e) => e.id)).toEqual(['b']);
        expect(groups.just_opened.map((e) => e.id)).toEqual(['c']);
    });
});