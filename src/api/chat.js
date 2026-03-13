const API_TIMEOUT_MS = 90000

export async function sendChat({ prompt, referenceUrl, screenshotDataUrl }) {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS)

  let res
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: prompt || '',
        referenceUrl: referenceUrl || '',
        screenshotDataUrl: screenshotDataUrl || null,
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
