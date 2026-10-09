import { describe, expect, it } from 'vitest';
import { parseProviderUsage } from './providerUsage';

const WEEK = 604800;

describe('parseProviderUsage', () => {
    it('takes each main provider weekly window, in app order, skipping session and errored entries', () => {
        const raw = JSON.stringify({
            entries: [
                { id: 'opencode-go', error: null, metrics: [
                    { percent: 0, window_secs: 18000, reset_at: '2026-10-09T23:25:21Z' },
                    { percent: 23, window_secs: WEEK, reset_at: '2026-10-12T00:00:00Z' },
                    { percent: 11, window_secs: null, reset_at: '2026-11-08T04:29:21Z' },
                ] },
                { id: 'anthropic', error: null, metrics: [
                    { percent: 2, window_secs: 18000, reset_at: '2026-10-09T21:10:00Z' },
                    { percent: 10, window_secs: WEEK, reset_at: '2026-10-15T22:00:00Z' },
                    { percent: 0, window_secs: WEEK, reset_at: '2026-10-15T22:00:00Z' },
                ] },
                { id: 'openai', error: 'token expired', metrics: [{ percent: 64, window_secs: WEEK, reset_at: null }] },
                { id: 'kimi', error: null, metrics: [{ percent: 99, window_secs: WEEK, reset_at: null }] },
            ],
        });

        expect(parseProviderUsage(raw, 1)).toEqual({
            capturedAt: 1,
            providers: [
                { id: 'claude', percent: 10, resetsAt: Date.parse('2026-10-15T22:00:00Z') },
                { id: 'opencode', percent: 23, resetsAt: Date.parse('2026-10-12T00:00:00Z') },
            ],
        });
    });

    it('returns null when nothing usable is reported', () => {
        expect(parseProviderUsage('not json', 1)).toBeNull();
        expect(parseProviderUsage(JSON.stringify({ entries: [{ id: 'openai', error: null, metrics: [] }] }), 1)).toBeNull();
    });
});
