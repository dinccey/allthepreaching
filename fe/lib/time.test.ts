/**
 * Tests for relative-time formatting (lib/time.ts).
 */
import { formatRelativeTime } from './time';

const NOW = 1733830000000;

describe('formatRelativeTime', () => {
    it('says "just now" for less than a minute', () => {
        expect(formatRelativeTime(NOW, NOW)).toBe('just now');
        expect(formatRelativeTime(NOW - 30_000, NOW)).toBe('just now');
    });

    it('uses minutes under an hour', () => {
        expect(formatRelativeTime(NOW - 60_000, NOW)).toBe('1m ago');
        expect(formatRelativeTime(NOW - 30 * 60_000, NOW)).toBe('30m ago');
        expect(formatRelativeTime(NOW - 59 * 60_000, NOW)).toBe('59m ago');
    });

    it('uses hours under a day', () => {
        expect(formatRelativeTime(NOW - 60 * 60_000, NOW)).toBe('1h ago');
        expect(formatRelativeTime(NOW - 5 * 3600_000, NOW)).toBe('5h ago');
        expect(formatRelativeTime(NOW - 23 * 3600_000, NOW)).toBe('23h ago');
    });

    it('uses days under a week', () => {
        expect(formatRelativeTime(NOW - 86_400_000, NOW)).toBe('1d ago');
        expect(formatRelativeTime(NOW - 3 * 86_400_000, NOW)).toBe('3d ago');
        expect(formatRelativeTime(NOW - 6 * 86_400_000, NOW)).toBe('6d ago');
    });

    it('uses weeks under five', () => {
        expect(formatRelativeTime(NOW - 7 * 86_400_000, NOW)).toBe('1w ago');
        expect(formatRelativeTime(NOW - 4 * 7 * 86_400_000, NOW)).toBe(
            '4w ago',
        );
    });

    it('falls back to a date for older timestamps', () => {
        const old = NOW - 60 * 86_400_000;
        const formatted = formatRelativeTime(old, NOW);
        expect(formatted).not.toContain('ago');
        expect(new Date(formatted).toString()).not.toBe('Invalid Date');
    });

    it('never goes negative for future timestamps', () => {
        expect(formatRelativeTime(NOW + 60_000, NOW)).toBe('just now');
    });
});