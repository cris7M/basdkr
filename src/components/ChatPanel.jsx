import { useState, useRef, useEffect } from 'react'

const STATUS_STEPS = [
  { id: 'sending', label: 'Sending request to API…' },
  { id: 'waiting', label: 'Waiting for Azure OpenAI…' },
  { id: 'parsing', label: 'Parsing response…' },
  { id: 'splitting', label: 'Splitting HTML / CSS / JS…' },
  { id: 'linking', label: 'Linking assets…' },
  { id: 'updating', label: 'Updating preview…' },
  { id: 'done', label: 'Done' },
  { id: 'error', label: 'Error' },
]

export default function ChatPanel({ messages, loading, status, error, onSend }) {
  const [prompt, setPrompt] = useState('')
  const [referenceUrl, setReferenceUrl] = useState('')
  const [screenshotPreview, setScreenshotPreview] = useState(null)
  const fileInputRef = useRef(null)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, loading])

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => setScreenshotPreview(reader.result)
    reader.readAsDataURL(file)
  }

  const handleSend = () => {
    if (loading) return
    const text = prompt.trim()
    if (!text && !screenshotPreview && !referenceUrl.trim()) return
    onSend({
      text: text || '(Reference only)',
      referenceUrl: referenceUrl.trim() || undefined,
      screenshotDataUrl: screenshotPreview || undefined,
    })
    setPrompt('')
    setReferenceUrl('')
    setScreenshotPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-neutral-800">
        <h2 className="text-sm font-semibold text-neutral-300">Chat</h2>
        <p className="text-xs text-neutral-500 mt-0.5">Prompt + screenshot or URL as reference</p>
      </div>

      <div className="flex-1 overflow-y-auto scroll-thin p-3 space-y-3">
        {messages.length === 0 && (
          <div className="text-neutral-500 text-sm rounded-lg bg-neutral-900/50 p-4 border border-neutral-800">
            Describe the UI you want, attach a screenshot, or paste a URL. We&apos;ll help you build it here.
            <p className="text-xs text-neutral-600 mt-2">Ensure the app is running with <code className="bg-neutral-800 px-1 rounded">npm run dev:all</code> so the API can generate responses.</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`rounded-lg p-3 text-sm ${
              msg.role === 'user'
                ? 'bg-emerald-950/50 border border-emerald-800/50 ml-4'
                : msg.error
                  ? 'bg-red-950/30 border border-red-800/50 mr-4'
                  : 'bg-neutral-900/50 border border-neutral-800 mr-4'
            }`}
          >
            {msg.text}
            {msg.referenceUrl && (
              <div className="mt-2 text-xs text-neutral-400">Ref: {msg.referenceUrl}</div>
            )}
            {msg.screenshotDataUrl && (
              <img src={msg.screenshotDataUrl} alt="Reference" className="mt-2 rounded max-w-full max-h-32 object-contain" />
            )}
          </div>
        ))}
        {loading && (
          <div className="rounded-lg p-3 text-sm bg-neutral-900/50 border border-neutral-800 mr-4 text-neutral-400">
            Generating…
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Status: what's happening behind the scenes */}
      {(loading || status) && (
        <div className="mx-3 mb-2 px-3 py-2 rounded-lg bg-neutral-900 border border-neutral-700">
          <div className="text-xs font-medium text-neutral-400 mb-1.5">Status</div>
          <ul className="space-y-1">
            {STATUS_STEPS.map((step, i) => {
              const isActive = status === step.id
              const currentIdx = STATUS_STEPS.findIndex(s => s.id === status)
              const isPast = status === 'done' ? step.id !== 'error' : (currentIdx >= 0 && i < currentIdx && status !== 'error')
              const isError = step.id === 'error' && status === 'error'
              return (
                <li
                  key={step.id}
                  className={`text-xs flex items-center gap-2 ${
                    isError ? 'text-red-400' : isActive ? 'text-emerald-400' : isPast ? 'text-neutral-500' : 'text-neutral-600'
                  }`}
                >
                  {isPast ? (
                    <span className="text-emerald-500">✓</span>
                  ) : isError ? (
                    <span className="text-red-400">✗</span>
                  ) : isActive ? (
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  ) : (
                    <span className="inline-block w-2 h-2 rounded-full bg-neutral-600" />
                  )}
                  {step.label}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {error && (
        <div className="mx-3 mb-1 p-2 rounded bg-red-950/30 border border-red-800/50 text-xs text-red-300">
          {error}
        </div>
      )}
      <div className="p-3 border-t border-neutral-800 space-y-2">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
          placeholder="Describe the UI you want..."
          className="w-full rounded-lg bg-neutral-900 border border-neutral-700 px-3 py-2 text-sm placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
          rows={2}
        />
        <div className="flex gap-2 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-medium border border-neutral-700"
          >
            📷 Screenshot
          </button>
          <input
            type="url"
            value={referenceUrl}
            onChange={(e) => setReferenceUrl(e.target.value)}
            placeholder="Reference URL"
            className="flex-1 min-w-0 rounded-lg bg-neutral-900 border border-neutral-700 px-3 py-1.5 text-xs placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>
        {screenshotPreview && (
          <div className="relative inline-block">
            <img src={screenshotPreview} alt="Attached" className="rounded max-h-20 object-contain border border-neutral-700" />
            <button
              type="button"
              onClick={() => setScreenshotPreview(null)}
              className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-600 text-white text-xs leading-none"
            >
              ×
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={handleSend}
          disabled={loading}
          className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-neutral-950"
        >
          {loading ? 'Sending…' : 'Send'}
        </button>
      </div>
    </div>
  )
}
