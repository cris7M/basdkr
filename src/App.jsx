import { useState, useCallback, useRef } from 'react'
import ChatPanel from './components/ChatPanel'
import PreviewPanel from './components/PreviewPanel'
import ToolsPanel from './components/ToolsPanel'
import { sendChat } from './api/chat'
import { splitInlineFromHtml, ensureHtmlHasAssetLinks, resolveAssetLinksForPreview } from './utils/splitHtml'

const DEFAULT_HTML = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Preview</title></head>
<body>
  <div style="padding: 2rem; font-family: system-ui;">
    <h1>Your UI will appear here</h1>
    <p>Use the chat to describe what you want, or attach a screenshot / URL as reference.</p>
  </div>
</body>
</html>`

const DEFAULT_FILES = [
  { id: 'index.html', name: 'index.html', type: 'html', content: DEFAULT_HTML },
  { id: 'styles.css', name: 'styles.css', type: 'css', content: '/* Your styles */' },
  { id: 'script.js', name: 'script.js', type: 'js', content: '// Your script (optional)' },
]

export default function App() {
  const [files, setFiles] = useState(DEFAULT_FILES)
  const [selectedFileId, setSelectedFileId] = useState('index.html')
  const [chatMessages, setChatMessages] = useState([])
  const [chatLoading, setChatLoading] = useState(false)
  const [chatError, setChatError] = useState(null)
  const [generationStatus, setGenerationStatus] = useState(null)
  const [tool, setTool] = useState('pointer')
  const [selectedElement, setSelectedElement] = useState(null)
  const iframeWindowRef = useRef(null)

  const getPreviewHtml = useCallback(() => {
    const htmlFile = files.find(f => f.type === 'html')
    const cssFile = files.find(f => f.type === 'css')
    const jsFile = files.find(f => f.type === 'js')
    if (!htmlFile) return ''
    let html = htmlFile.content || ''
    const { html: cleanHtml } = splitInlineFromHtml(html)
    html = cleanHtml || html
    const css = cssFile?.content?.trim() || ''
    const js = jsFile?.content?.trim() || ''
    // If index.html has <link href="styles.css"> and <script src="script.js">, resolve them to inline content for the iframe
    const resolved = resolveAssetLinksForPreview(html, css, js)
    if (resolved !== html) return resolved
    // Fallback: inject inline when html has no asset links (legacy or manual)
    if (css) {
      html = html.includes('</head>')
        ? html.replace('</head>', `<style>${css}</style></head>`)
        : html.replace('<body>', `<style>${css}</style><body>`)
    }
    if (js) {
      html = html.includes('</body>')
        ? html.replace('</body>', `<script>${js}</script></body>`)
        : html + `<script>${js}</script>`
    }
    return html
  }, [files])

  const handlePreviewHtmlChange = useCallback((newHtml) => {
    const { html, css, js } = splitInlineFromHtml(newHtml)
    setFiles(prev => {
      let next = prev
      const hasCssFile = next.some(f => f.type === 'css')
      const hasJsFile = next.some(f => f.type === 'js')
      const htmlToSave = ensureHtmlHasAssetLinks(html || newHtml, {
        hasCss: hasCssFile || css != null,
        hasJs: hasJsFile || js != null,
      })
      next = next.map(f => f.type === 'html' ? { ...f, content: htmlToSave } : f)
      if (css != null) next = next.map(f => f.type === 'css' ? { ...f, content: css } : f)
      if (js != null) {
        if (hasJsFile) next = next.map(f => f.type === 'js' ? { ...f, content: js } : f)
        else next = [...next, { id: 'script.js', name: 'script.js', type: 'js', content: js }]
      }
      return next
    })
  }, [])

  const handleElementSelected = useCallback((data) => {
    setSelectedElement({ id: data.id, tagName: data.tagName, textContent: data.textContent, styles: data.styles || {} })
  }, [])

  const handleApplyProperty = useCallback((id, property, value) => {
    if (iframeWindowRef.current) {
      iframeWindowRef.current.postMessage({ type: 'preview-apply-property', id, property, value }, '*')
    }
  }, [])

  const updateFileContent = useCallback((fileId, content) => {
    setFiles(prev => prev.map(f => f.id === fileId ? { ...f, content } : f))
  }, [])

  const handleSend = useCallback(async (payload) => {
    setChatError(null)
    setChatMessages(prev => [...prev, { role: 'user', ...payload }])
    setChatLoading(true)
    setGenerationStatus('sending')
    try {
      await new Promise(r => setTimeout(r, 50))
      setGenerationStatus('waiting')
      const { content, html, css, js } = await sendChat({
        prompt: payload.text,
        referenceUrl: payload.referenceUrl,
        screenshots: payload.screenshots,
        history: chatMessages,
        currentFiles: files,
      })
      setGenerationStatus('parsing')
      await new Promise(r => setTimeout(r, 80))
      setChatMessages(prev => [...prev, { role: 'assistant', text: content || 'Response received (no text). Check the preview for generated HTML.' }])

      setGenerationStatus('splitting')
      await new Promise(r => setTimeout(r, 60))
      let finalHtml = html || ''
      let finalCss = css || null
      let finalJs = js || null
      if (finalHtml) {
        const split = splitInlineFromHtml(finalHtml)
        finalHtml = split.html || finalHtml
        if (split.css) finalCss = split.css
        if (split.js) finalJs = split.js
      }

      setGenerationStatus('linking')
      await new Promise(r => setTimeout(r, 40))
      if (finalHtml && (finalCss || finalJs)) {
        finalHtml = ensureHtmlHasAssetLinks(finalHtml, { hasCss: !!finalCss, hasJs: !!finalJs })
      }

      setGenerationStatus('updating')
      if (finalHtml || finalCss || finalJs) {
        setFiles(prev => {
          let next = prev
          if (finalHtml) next = next.map(f => f.type === 'html' ? { ...f, content: finalHtml } : f)
          if (finalCss) next = next.map(f => f.type === 'css' ? { ...f, content: finalCss } : f)
          if (finalJs) {
            const hasJs = next.some(f => f.type === 'js')
            if (hasJs) next = next.map(f => f.type === 'js' ? { ...f, content: finalJs } : f)
            else next = [...next, { id: 'script.js', name: 'script.js', type: 'js', content: finalJs }]
          }
          return next
        })
      }
      setGenerationStatus('done')
      setTimeout(() => setGenerationStatus(null), 1500)
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'assistant', text: `Error: ${err.message}`, error: true }])
      setChatError(err.message)
      setGenerationStatus('error')
      setTimeout(() => setGenerationStatus(null), 3000)
    } finally {
      setChatLoading(false)
    }
  }, [chatMessages, files])

  const selectedFile = files.find(f => f.id === selectedFileId)

  return (
    <div className="h-full flex flex-col bg-neutral-950 text-neutral-200 font-sans">
      {/* Main three columns */}
      <div className="flex-1 flex min-h-0">
        <aside className="w-80 flex-shrink-0 border-r border-neutral-800 flex flex-col">
          <ChatPanel
            messages={chatMessages}
            loading={chatLoading}
            status={generationStatus}
            error={chatError}
            onSend={handleSend}
          />
        </aside>

        <main className="flex-1 min-w-0 flex flex-col border-r border-neutral-800">
          <PreviewPanel
            html={getPreviewHtml()}
            tool={tool}
            onPreviewHtmlChange={handlePreviewHtmlChange}
            onElementSelected={handleElementSelected}
            iframeWindowRef={iframeWindowRef}
          />
        </main>

        <aside className="w-96 flex-shrink-0 flex flex-col min-h-0 border-l border-neutral-800">
          <ToolsPanel
            tool={tool}
            setTool={setTool}
            files={files}
            selectedFileId={selectedFileId}
            onSelectFile={setSelectedFileId}
            selectedFile={selectedFile}
            selectedElement={selectedElement}
            onApplyProperty={handleApplyProperty}
            onContentChange={(content) => selectedFile && updateFileContent(selectedFile.id, content)}
          />
        </aside>
      </div>
    </div>
  )
}
