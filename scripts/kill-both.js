/**
 * Kills any process on port 3001 (backend) and 5173 (Vite frontend).
 * Run: npm run kill:all
 * (Unix/macOS only; on Windows free the ports manually.)
 */
import { execSync } from 'child_process'
import { platform } from 'os'

if (platform() !== 'win32') {
  for (const port of [3001, 5173]) {
    try {
      execSync(`lsof -ti:${port} | xargs kill -9 2>/dev/null || true`, { stdio: 'ignore' })
      console.log(`Killed process on port ${port}`)
    } catch (_) {}
  }
} else {
  console.log('On Windows, free ports 3001 and 5173 manually (e.g. netstat -ano then taskkill).')
}
