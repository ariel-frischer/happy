import { readFileSync } from 'fs';

/**
 * Exit code the daemon uses to ask its systemd unit for a restart.
 * EX_TEMPFAIL: non-zero, so `Restart=on-failure` units restart it.
 */
export const SYSTEMD_RESTART_EXIT_CODE = 75;

/**
 * True when this process belongs to the process chain systemd started for a
 * `.service` unit. When that chain exits, systemd kills everything left in the
 * unit's cgroup, so a detached successor cannot outlive us; the unit has to
 * restart the daemon instead.
 *
 * INVOCATION_ID and SYSTEMD_EXEC_PID alone are not proof: terminals launched
 * from a session service inherit them. The cgroup must be a `.service`, and the
 * PID systemd exec'd must be us or one of our ancestors (the `happy` wrapper).
 */
export function isSystemdServiceMainChain(
  env: NodeJS.ProcessEnv,
  cgroup: string,
  selfAndAncestorPids: number[],
): boolean {
  if (!env.INVOCATION_ID) {
    return false;
  }
  const execPid = Number(env.SYSTEMD_EXEC_PID);
  if (!Number.isInteger(execPid) || execPid <= 0 || !selfAndAncestorPids.includes(execPid)) {
    return false;
  }
  // cgroup v2: a single "0::/path" line.
  const unifiedLine = cgroup.split('\n').find((line) => line.startsWith('0::'));
  return unifiedLine?.trimEnd().endsWith('.service') ?? false;
}

function readParentPid(pid: number): number | null {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    // Fields after the parenthesised command name: state, ppid, ...
    const afterComm = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    const ppid = Number(afterComm[1]);
    return Number.isInteger(ppid) ? ppid : null;
  } catch {
    return null;
  }
}

/** Linux-only probe of the current process; false elsewhere or on read errors. */
export function isRunningAsSystemdService(): boolean {
  if (process.platform !== 'linux' || !process.env.INVOCATION_ID) {
    return false;
  }
  let cgroup: string;
  try {
    cgroup = readFileSync('/proc/self/cgroup', 'utf8');
  } catch {
    return false;
  }
  const pids = [process.pid];
  let pid: number | null = process.ppid;
  while (pid !== null && pid > 1 && pids.length < 16) {
    pids.push(pid);
    pid = readParentPid(pid);
  }
  return isSystemdServiceMainChain(process.env, cgroup, pids);
}
