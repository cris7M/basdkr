const API_TIMEOUT_MS = 90000

export async function sendChat({ prompt, referenceUrl, screenshots, history, currentFiles }) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS)

  const cleanHistory = (history || [])
    .filter(m => !m.error)
    .map(m => ({
      role: m.role,
      text: m.text,
      referenceUrl: m.referenceUrl,
      imageCount: m.screenshots ? m.screenshots.length : 0,
    }))

  let res
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: prompt || '',
        referenceUrl: referenceUrl || '',
        screenshots: screenshots || [],
        history: cleanHistory,
        currentFiles: (currentFiles || []).map(f => ({ name: f.name, content: f.content })),
      }),
      signal: controller.signal,
    })
  } catch (err) {
    clearTimeout(timeoutId)
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Try again or check your connection.')
    }
    throw new Error(
      err.message === 'Failed to fetch'
        ? 'Cannot reach the API. Start the server with: npm run dev:all'
        : err.message
    )
  }
  clearTimeout(timeoutId)

  let data
  try {
    data = await res.json()
  } catch (_) {
    throw new Error('Invalid response from server. Make sure the API is running (npm run dev:all).')
  }

  if (!res.ok) {
    const msg = data.details ? `${data.error}: ${data.details}` : (data.error || 'Request failed')
    throw new Error(msg)
  }
  return data
}
