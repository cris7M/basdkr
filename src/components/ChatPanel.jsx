import { useState, useRef, useEffect, useCallback } from 'react'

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
  const [images, setImages] = useState([])
  const fileInputRef = useRef(null)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, loading])

  const addImageFile = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => setImages(prev => [...prev, reader.result])
    reader.readAsDataURL(file)
  }, [])

  const removeImage = useCallback((index) => {
    setImages(prev => prev.filter((_, i) => i !== index))
  }, [])

  const handleFileChange = (e) => {
    const files = e.target.files
    if (!files) return
    for (const f of files) addImageFile(f)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handlePaste = useCallback((e) => {
    const items = e.clipboardData?.items
    if (!items) return
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault()
        addImageFile(item.getAsFile())
      }
    }
  }, [addImageFile])

  const [dragOver, setDragOver] = useState(false)

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setDragOver(false)
    const files = e.dataTransfer?.files
    if (!files) return
    for (const f of files) addImageFile(f)
  }, [addImageFile])

  const handleSend = () => {
    if (loading) return
    const text = prompt.trim()
    if (!text && !images.length && !referenceUrl.trim()) return
    onSend({
      text: text || '(Reference only)',
      referenceUrl: referenceUrl.trim() || undefined,
      screenshots: images.length ? images : undefined,
    })
    setPrompt('')
    setReferenceUrl('')
    setImages([])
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
            Describe the UI you want, paste a screenshot (Ctrl+V), or add a URL. We&apos;ll help you build it here.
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
            {msg.screenshots && msg.screenshots.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {msg.screenshots.map((src, j) => (
                  <img key={j} src={src} alt="Reference" className="rounded h-16 max-w-[100px] object-cover border border-neutral-700/50" />
                ))}
              </div>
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
        {/* Unified input container — image chips + textarea in one box, like Cursor */}
        <div
          className={`rounded-lg bg-neutral-900 border transition-colors ${dragOver ? 'border-emerald-500 bg-emerald-950/20' : 'border-neutral-700'} focus-within:ring-1 focus-within:ring-emerald-500 focus-within:border-emerald-500`}
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
        >
          {images.length > 0 && (
            <div className="px-2.5 pt-2 flex flex-wrap gap-1.5">
              {images.map((src, i) => (
                <div key={i} className="relative group">
                  <div className="flex items-center gap-1 bg-neutral-800 border border-neutral-700 rounded-md pl-0.5 pr-1 py-0.5">
                    <img src={src} alt="" className="rounded h-5 w-7 object-cover" />
                    <span className="text-[10px] text-neutral-500">image</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-neutral-600 hover:bg-red-500 text-white flex items-center justify-center text-[8px] leading-none opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
            onPaste={handlePaste}
            placeholder={images.length ? 'Add a description…' : 'Describe the UI you want… (Ctrl+V to paste image)'}
            className="w-full bg-transparent px-3 py-2 text-sm placeholder-neutral-500 focus:outline-none resize-none"
            rows={2}
          />
          <div className="flex items-center gap-1 px-2 pb-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach image"
              className="p-1.5 rounded-md hover:bg-neutral-800 text-neutral-500 hover:text-neutral-300 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path fillRule="evenodd" d="M1 5.25A2.25 2.25 0 013.25 3h13.5A2.25 2.25 0 0119 5.25v9.5A2.25 2.25 0 0116.75 17H3.25A2.25 2.25 0 011 14.75v-9.5zm1.5 5.81v3.69c0 .414.336.75.75.75h13.5a.75.75 0 00.75-.75v-2.69l-2.22-2.219a.75.75 0 00-1.06 0l-1.91 1.909-4.222-4.221a.75.75 0 00-1.06 0L2.5 11.06zm12.22-4.81a1.25 1.25 0 10-2.5 0 1.25 1.25 0 002.5 0z" clipRule="evenodd" />
              </svg>
            </button>
            <div className="flex-1" />
            <button
              type="button"
              onClick={handleSend}
              disabled={loading || (!prompt.trim() && !images.length && !referenceUrl.trim())}
              title="Send (Enter)"
              className="p-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 disabled:cursor-not-allowed text-white transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path d="M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A1.5 1.5 0 005.135 9.25h6.115a.75.75 0 010 1.5H5.135a1.5 1.5 0 00-1.442 1.086l-1.414 4.926a.75.75 0 00.826.95 28.896 28.896 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z" />
              </svg>
            </button>
          </div>
        </div>
        <input
          type="url"
          value={referenceUrl}
          onChange={(e) => setReferenceUrl(e.target.value)}
          placeholder="Reference URL (optional)"
          className="w-full rounded-lg bg-neutral-900 border border-neutral-700 px-3 py-1.5 text-xs placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
      </div>
    </div>
  )
}
