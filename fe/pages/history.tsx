/**
 * History page: local watch memory, grouped by status.
 * Continue watching (in progress), recently opened, and finished.
 * Everything lives in this browser only.
 */
import Head from 'next/head';
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import {
    clearHistory,
    getHistorySnapshot,
    getServerHistorySnapshot,
    groupByStatus,
    removeEntry,
    getStatus,
    subscribeHistory,
    MAX_HISTORY_ENTRIES,
    type HistoryEntry,
    type HistoryStatus,
} from '@/lib/history';
import { formatRelativeTime } from '@/lib/time';

const SECTION_META: Record<
    HistoryStatus,
    { title: string; empty: string }
> = {
    in_progress: {
        title: 'Continue watching',
        empty: 'Nothing in progress. Start a video and it will appear here.',
    },
    just_opened: {
        title: 'Recently opened',
        empty: 'Videos you open will show up here.',
    },
    completed: {
        title: 'Finished',
        empty: 'Nothing finished yet.',
    },
};

const SECTION_ORDER: HistoryStatus[] = [
    'in_progress',
    'just_opened',
    'completed',
];

const THUMBNAIL_FALLBACK = '/images/placeholder.png';

function progressPercent(entry: HistoryEntry): number | null {
    if (!entry.durationSec || entry.durationSec <= 0) return null;
    return Math.min(
        100,
        Math.round((entry.positionSec / entry.durationSec) * 100),
    );
}

function HistoryRow({
    entry,
    onRemove,
}: {
    entry: HistoryEntry;
    onRemove: (id: string) => void;
}) {
    const status = getStatus(entry);
    const percent = progressPercent(entry);
    const lastTouched = Math.max(entry.lastOpenedAt, entry.lastWatchedAt);
    const thumb = entry.thumb || THUMBNAIL_FALLBACK;

    return (
        <li className="flex items-center gap-4 rounded-lg border border-primary/10 bg-scheme-c-bg/40 p-3">
            <div className="relative w-28 sm:w-36 flex-shrink-0 aspect-video overflow-hidden rounded-md bg-scheme-b-bg/40">
                <img
                    src={thumb}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={(event) => {
                        event.currentTarget.src = THUMBNAIL_FALLBACK;
                    }}
                    className="absolute inset-0 h-full w-full object-cover"
                />
            </div>
            <div className="min-w-0 flex-1">
                <Link
                    href={`/video/${entry.id}`}
                    className="block truncate font-semibold text-scheme-e-heading hover:text-primary transition-colors"
                    title={entry.title || `Video ${entry.id}`}
                >
                    {entry.title || `Video ${entry.id}`}
                </Link>
                {entry.preacher && (
                    <p className="truncate text-sm text-scheme-e-text/70">
                        {entry.preacher}
                    </p>
                )}
                <div className="mt-1 flex items-center gap-3 text-xs text-scheme-e-text/60">
                    <span>{formatRelativeTime(lastTouched)}</span>
                    {status === 'in_progress' && percent !== null && (
                        <>
                            <span className="text-primary font-semibold">
                                {percent}%
                            </span>
                            <span
                                className="h-1.5 w-24 overflow-hidden rounded-full bg-scheme-b-bg/60"
                                role="img"
                                aria-label={`${percent}% watched`}
                            >
                                <span
                                    className="block h-full bg-primary"
                                    style={{ width: `${percent}%` }}
                                />
                            </span>
                        </>
                    )}
                    {status === 'completed' && (
                        <span className="text-primary font-semibold">
                            Finished
                        </span>
                    )}
                </div>
            </div>
            <div className="flex flex-shrink-0 items-center gap-2">
                {status === 'in_progress' && (
                    <Link
                        href={`/video/${entry.id}`}
                        className="btn-secondary px-3 py-1.5 text-sm"
                    >
                        Resume
                    </Link>
                )}
                <button
                    type="button"
                    onClick={() => onRemove(entry.id)}
                    aria-label={`Remove ${entry.title || `video ${entry.id}`} from history`}
                    className="rounded-full p-2 text-scheme-e-text/60 transition-colors hover:bg-scheme-b-bg/60 hover:text-primary"
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        className="h-4 w-4"
                        aria-hidden="true"
                        focusable="false"
                    >
                        <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                </button>
            </div>
        </li>
    );
}

export default function HistoryPage() {
    const entries = useSyncExternalStore(
        subscribeHistory,
        getHistorySnapshot,
        getServerHistorySnapshot,
    );
    const [confirmClear, setConfirmClear] = useState(false);

    const handleRemove = (id: string) => {
        removeEntry(id);
    };

    const handleClearAll = () => {
        clearHistory();
        setConfirmClear(false);
    };

    const groups = groupByStatus(entries);
    const hasAnything = entries.length > 0;

    return (
        <>
            <Head>
                <title>History - ALLthePREACHING</title>
            </Head>

            <div className="container mx-auto px-4 py-8 md:py-12">
                <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-scheme-e-heading">
                            History
                        </h1>
                        <p className="mt-2 text-sm text-scheme-e-text/70">
                            Saved in this browser only. Nothing leaves your
                            device. Up to {MAX_HISTORY_ENTRIES} entries.
                        </p>
                    </div>
                    {hasAnything && (
                        <div className="flex items-center gap-2">
                            {confirmClear ? (
                                <>
                                    <span className="text-sm text-scheme-e-text/70">
                                        Clear everything?
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleClearAll}
                                        className="btn-primary px-3 py-1.5 text-sm"
                                    >
                                        Yes, clear
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setConfirmClear(false)}
                                        className="btn-secondary px-3 py-1.5 text-sm"
                                    >
                                        Cancel
                                    </button>
                                </>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setConfirmClear(true)}
                                    className="btn-secondary px-3 py-1.5 text-sm"
                                >
                                    Clear all
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {!hasAnything ? (
                    <div className="rounded-lg border border-primary/10 bg-scheme-c-bg/40 p-10 text-center">
                        <p className="text-lg font-semibold text-scheme-e-heading">
                            Nothing here yet
                        </p>
                        <p className="mt-2 text-scheme-e-text/70">
                            Open a video and it will be remembered on this
                            device: what you started, what you finished, and
                            where you left off.
                        </p>
                        <Link
                            href="/videos"
                            className="btn-primary mt-6 inline-block px-6 py-2"
                        >
                            Browse videos
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-10">
                        {SECTION_ORDER.map((status) => {
                            const sectionEntries = groups[status];
                            const meta = SECTION_META[status];
                            return (
                                <section key={status} aria-label={meta.title}>
                                    <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-primary">
                                        {meta.title}
                                    </h2>
                                    {sectionEntries.length === 0 ? (
                                        <p className="text-sm text-scheme-e-text/60">
                                            {meta.empty}
                                        </p>
                                    ) : (
                                        <ul className="space-y-3">
                                            {sectionEntries.map((entry) => (
                                                <HistoryRow
                                                    key={entry.id}
                                                    entry={entry}
                                                    onRemove={handleRemove}
                                                />
                                            ))}
                                        </ul>
                                    )}
                                </section>
                            );
                        })}
                    </div>
                )}
            </div>
        </>
    );
}