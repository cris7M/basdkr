/**
 * Test Azure OpenAI directly (no Express server).
 * Run: node server/test-azure-direct.js
 * Uses .env for credentials.
 */
import 'dotenv/config'

function env(key) {
  const upper = key.toUpperCase()
  return process.env[upper] ?? process.env[key] ?? ''
}

const apiKey = env('azure_openai_api_key') || env('AZURE_OPENAI_API_KEY')
const endpoint = (env('azure_openai_endpoint') || env('AZURE_OPENAI_ENDPOINT')).replace(/\/$/, '')
const apiVersion = env('azure_openai_api_version') || env('AZURE_OPENAI_API_VERSION') || '2024-02-15-preview'
const deployment = env('azure_openai_deployment') || env('AZURE_OPENAI_DEPLOYMENT') || 'gpt-5'

const url = `${endpoint}/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=${apiVersion}`

// Only messages + max_completion_tokens (no max_tokens)
const body = {
  messages: [
    { role: 'system', content: 'You are helpful. Reply in one sentence.' },
    { role: 'user', content: 'Say "API test OK".' },
  ],
  max_completion_tokens: 100,
}

console.log('POST', url)
console.log('Body keys:', Object.keys(body))
console.log('Has max_tokens:', 'max_tokens' in body)
console.log('Has max_completion_tokens:', 'max_completion_tokens' in body)

const res = await fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'api-key': apiKey },
  body: JSON.stringify(body),
})

const text = await res.text()
console.log('Status:', res.status)
console.log('Response:', text.slice(0, 500))

if (!res.ok) {
  process.exit(1)
}
console.log('\n--- Direct Azure test OK ---')
