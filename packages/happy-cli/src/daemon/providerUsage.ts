import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { logger } from '@/ui/logger';
import type { DaemonState, ProviderUsage } from '@/api/types';

const WEEK_SECS = 7 * 24 * 60 * 60;
const POLL_INTERVAL_MS = 5 * 60 * 1000;
const COMMAND_TIMEOUT_MS = 60 * 1000;

// ai-usagebar vendor ids, in the order the app shows them.
const PROVIDERS = [
    ['anthropic', 'claude'],
    ['openai', 'codex'],
    ['opencode-go', 'opencode'],
] as const;

type UsageEntry = {
    id?: unknown;
    error?: unknown;
    metrics?: Array<{ percent?: unknown; window_secs?: unknown; reset_at?: unknown }>;
};

/**
 * Reduces `ai-usagebar usage --json` to each main provider's weekly quota.
 * Providers that errored or report no 7-day window are left out.
 */
export function parseProviderUsage(raw: string, capturedAt: number): ProviderUsage | null {
    let entries: UsageEntry[];
    try {
        const parsed = JSON.parse(raw);
        entries = Array.isArray(parsed?.entries) ? parsed.entries : [];
    } catch {
        return null;
    }
    const providers: ProviderUsage['providers'] = [];
    for (const [vendor, id] of PROVIDERS) {
        const entry = entries.find((e) => e.id === vendor);
        if (!entry || entry.error) continue;
        const weekly = entry.metrics?.find((m) => m.window_secs === WEEK_SECS && typeof m.percent === 'number');
        if (!weekly) continue;
        const resetsAt = typeof weekly.reset_at === 'string' ? Date.parse(weekly.reset_at) : NaN;
        providers.push({
            id,
            percent: weekly.percent as number,
            resetsAt: Number.isNaN(resetsAt) ? null : resetsAt,
        });
    }
    return providers.length > 0 ? { capturedAt, providers } : null;
}

async function runUsagebar(): Promise<string | null> {
    try {
        const { stdout } = await promisify(execFile)('ai-usagebar', ['usage', '--json'], { timeout: COMMAND_TIMEOUT_MS });
        return stdout;
    } catch (error) {
        // ENOENT: ai-usagebar is not installed on this machine; stay silent.
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
            logger.debug('[PROVIDER USAGE] ai-usagebar failed', error);
        }
        return null;
    }
}

/**
 * Publishes weekly provider quotas (from the optional `ai-usagebar` CLI) in the
 * machine's daemon state so the app can show them. Skips ticks while the socket
 * is down and only writes when a percentage changed.
 */
export function startProviderUsagePolling(machine: {
    isReady(): boolean;
    updateDaemonState(handler: (state: DaemonState | null) => DaemonState): Promise<void>;
}): () => void {
    let lastPublished = '';
    let running = false;

    const tick = async () => {
        if (running || !machine.isReady()) return;
        running = true;
        try {
            const raw = await runUsagebar();
            const usage = raw ? parseProviderUsage(raw, Date.now()) : null;
            if (!usage) return;
            const key = JSON.stringify(usage.providers);
            if (key === lastPublished) return;
            await machine.updateDaemonState((state) => ({ ...state, status: state?.status ?? 'running', providerUsage: usage }));
            lastPublished = key;
        } catch (error) {
            logger.debug('[PROVIDER USAGE] Failed to publish', error);
        } finally {
            running = false;
        }
    };

    // The socket is usually not connected yet at startup; retry shortly after.
    const first = setTimeout(tick, 10_000);
    const interval = setInterval(tick, POLL_INTERVAL_MS);
    return () => {
        clearTimeout(first);
        clearInterval(interval);
    };
}
