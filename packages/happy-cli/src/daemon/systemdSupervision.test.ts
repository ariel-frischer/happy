import { describe, expect, it } from 'vitest';
import { isSystemdServiceMainChain } from './systemdSupervision';

const serviceCgroup = '0::/user.slice/user-1000.slice/user@1000.service/app.slice/happy-daemon.service\n';
const terminalCgroup = '0::/user.slice/user-1000.slice/user@1000.service/app.slice/app-graphical.slice/kitty-1458-31.scope\n';
const systemdEnv = { INVOCATION_ID: 'abc', SYSTEMD_EXEC_PID: '920' };

describe('isSystemdServiceMainChain', () => {
  it('detects the daemon started by a unit through the happy wrapper', () => {
    expect(isSystemdServiceMainChain(systemdEnv, serviceCgroup, [1124, 920])).toBe(true);
  });

  it('ignores systemd variables inherited by a terminal-started daemon', () => {
    expect(isSystemdServiceMainChain({ INVOCATION_ID: 'abc', SYSTEMD_EXEC_PID: '952' }, terminalCgroup, [3847292])).toBe(false);
  });

  it('ignores a detached daemon left inside another service whose exec pid is not an ancestor', () => {
    expect(isSystemdServiceMainChain(systemdEnv, serviceCgroup, [5000])).toBe(false);
  });

  it('requires INVOCATION_ID', () => {
    expect(isSystemdServiceMainChain({ SYSTEMD_EXEC_PID: '920' }, serviceCgroup, [920])).toBe(false);
  });
});
