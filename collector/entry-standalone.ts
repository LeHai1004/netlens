import { spawn } from 'node:child_process';
import { startCollectorCli } from './server.ts';

const WEB_LIVE_URL = 'https://netlens-three.vercel.app/app?mode=live';

function maybeOpenBrowser(): void {
  const args = new Set(process.argv.slice(2));
  if (args.has('--no-open') || process.env.NETLENS_NO_OPEN === '1') {
    return;
  }

  // Only auto-open browser when launched interactively on Windows/macOS (never in CI/tests)
  if (process.env.CI) {
    return;
  }

  try {
    if (process.platform === 'win32') {
      const child = spawn('cmd.exe', ['/c', 'start', '', WEB_LIVE_URL], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    } else if (process.platform === 'darwin') {
      const child = spawn('open', [WEB_LIVE_URL], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    }
  } catch {
    // Non-fatal if browser cannot be opened automatically
  }
}

startCollectorCli();
maybeOpenBrowser();
