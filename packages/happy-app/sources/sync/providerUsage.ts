import { z } from 'zod';
import type { Machine } from './storageTypes';

// Mirrors happy-cli's ProviderUsageSchema: the daemon publishes it in
// daemonState.providerUsage from the optional `ai-usagebar` CLI.
const ProviderUsageSchema = z.object({
    capturedAt: z.number(),
    providers: z.array(z.object({
        id: z.enum(['claude', 'codex', 'opencode']),
        percent: z.number(),
        resetsAt: z.number().nullable(),
    })),
});

export type ProviderUsage = z.infer<typeof ProviderUsageSchema>;

/** The freshest weekly provider usage published by an online machine. */
export function selectProviderUsage(machines: Machine[]): ProviderUsage | null {
    let latest: ProviderUsage | null = null;
    for (const machine of machines) {
        if (!machine.active) continue;
        const parsed = ProviderUsageSchema.safeParse(machine.daemonState?.providerUsage);
        if (parsed.success && parsed.data.providers.length > 0 && (!latest || parsed.data.capturedAt > latest.capturedAt)) {
            latest = parsed.data;
        }
    }
    return latest;
}
