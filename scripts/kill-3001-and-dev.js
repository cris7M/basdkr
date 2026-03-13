/**
 * Kills any process on port 3001 then runs npm run dev:all.
 * Run: npm run dev:fresh
 * (Unix/macOS only for kill; on Windows free port 3001 manually first.)
 */
import { execSync, spawn } from 'child_process'
import { platform } from 'os'

try {
  if (platform() !== 'win32') {
    execSync('lsof -ti:3001 | xargs kill -9 2>/dev/null || true', { stdio: 'ignore' })
  }
} catch (_) {}

spawn('npm', ['run', 'dev:all'], { stdio: 'inherit', shell: true })
