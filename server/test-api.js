/**
 * Test Azure OpenAI chat API.
 * Start the server first: npm run server
 * Then run: node server/test-api.js
 */
import 'dotenv/config'

const API_BASE = process.env.API_BASE || 'http://localhost:3001'

async function testChat(payload) {
  const url = `${API_BASE}/api/chat`
  console.log('POST', url)
  console.log('Body:', JSON.stringify({ ...payload, screenshotDataUrl: payload.screenshotDataUrl ? '(base64 image)' : undefined }, null, 2))
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  console.log('Status:', res.status)
  console.log('Response:', JSON.stringify(data, null, 2))
  if (!res.ok) throw new Error(data.error || data.details || 'Request failed')
  return data
}

async function main() {
  console.log('--- API test: Azure OpenAI chat ---\n')

  try {
    const result = await testChat({
      prompt: 'Return a minimal HTML page with a heading "Hello from API test" and a paragraph. Put the full HTML in a ```html code block.',
      referenceUrl: '',
      screenshotDataUrl: null,
    })
    console.log('\n--- Success ---')
    if (result.html) console.log('HTML block received:', result.html.slice(0, 200) + '...')
    if (result.css) console.log('CSS block received:', result.css.slice(0, 100) + '...')
  } catch (err) {
    console.error('\n--- Failed ---', err.message)
    process.exit(1)
  }
}

main()
