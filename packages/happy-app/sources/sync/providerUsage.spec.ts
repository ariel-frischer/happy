import { describe, expect, it } from 'vitest';
import { selectProviderUsage } from './providerUsage';
import type { Machine } from './storageTypes';

function machine(id: string, active: boolean, providerUsage: unknown): Machine {
    return {
        id, active, activeAt: 0, seq: 0, createdAt: 0, updatedAt: 0,
        metadata: null, metadataVersion: 0,
        daemonState: { status: 'running', providerUsage }, daemonStateVersion: 0,
    } as Machine;
}

const usage = (capturedAt: number, percent: number) => ({
    capturedAt,
    providers: [{ id: 'claude', percent, resetsAt: null }],
});

describe('selectProviderUsage', () => {
    it('uses the freshest report from an online machine, ignoring offline and malformed ones', () => {
        const selected = selectProviderUsage([
            machine('laptop', true, usage(100, 10)),
            machine('old-desktop', false, usage(300, 99)),
            machine('broken', true, { capturedAt: 'x', providers: [] }),
            machine('server', true, usage(200, 42)),
        ]);
        expect(selected?.providers[0].percent).toBe(42);
    });

    it('returns null when no online machine reports usage', () => {
        expect(selectProviderUsage([machine('laptop', false, usage(1, 5)), machine('vm', true, undefined)])).toBeNull();
    });
});
