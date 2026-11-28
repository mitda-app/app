// Run: npm run kill:expo. Stops every Expo dev server on this machine (`expo start`, `expo run:*`), with its Metro workers.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const isExpoServer = (cmd) => /\bexpo\b.*\s(start|run:(ios|android))\b/i.test(cmd ?? '');
assert.ok(isExpoServer('node C:\\x\\node_modules\\expo\\bin\\cli start --web') && isExpoServer('npx expo run:ios'));
assert.ok(!isExpoServer('npm run kill:expo') && !isExpoServer('node scripts/site-shot.mjs') && !isExpoServer(null));

const windows = process.platform === 'win32';
const list = windows
  ? JSON.parse(execFileSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Compress'], { encoding: 'utf8', maxBuffer: 64 << 20 })).map((p) => ({ pid: p.ProcessId, ppid: p.ParentProcessId, cmd: p.CommandLine }))
  : execFileSync('ps', ['-axo', 'pid=,ppid=,command='], { encoding: 'utf8' }).split('\n').map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map(([, pid, ppid, cmd]) => ({ pid: Number(pid), ppid: Number(ppid), cmd }));

// Never this script or the shells that started it: their command lines may mention `expo start` too.
const mine = new Set();
for (let pid = process.pid; pid && !mine.has(pid); pid = list.find((p) => p.pid === pid)?.ppid) mine.add(pid);
const servers = list.filter((p) => !mine.has(p.pid) && isExpoServer(p.cmd));
let stopped = 0;
for (const { pid, cmd } of servers) {
  try {
    // /T: the whole tree, so Metro's workers go too.
    if (windows) execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    else process.kill(pid, 'SIGTERM');
    stopped++;
    console.log(`killed ${pid}  ${cmd.slice(0, 100)}`);
  } catch {} // already gone with its parent
}
console.log(stopped ? `kill-expo: stopped ${stopped}` : 'kill-expo: no Expo dev server running');
