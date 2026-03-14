import { useRef, useEffect, useCallback, useState } from 'react'
import { getWixStyleScript } from './previewCanvasScript'

function getTextScript() {
  return `
(function() {
  document.body.addEventListener('dblclick', function(e) {
    if (e.target === document.body || e.target.tagName === 'SCRIPT' || e.target.tagName === 'STYLE') return;
    e.preventDefault();
    var el = e.target;
    el.contentEditable = true;
    el.focus();
    function onBlur() {
      el.contentEditable = false;
      el.removeEventListener('blur', onBlur);
      window.parent.postMessage({ type: 'preview-html-update', html: document.documentElement.outerHTML }, '*');
    }
    el.addEventListener('blur', onBlur);
  });
})();
`
}

const VIEWPORTS = [
  { id: 'desktop', label: 'Desktop', width: '100%', icon: 'M3 5a2 2 0 012-2h10a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V5zm11 1H6v6h8V6zM2 15.5a.5.5 0 01.5-.5h15a.5.5 0 010 1h-15a.5.5 0 01-.5-.5z' },
  { id: 'tablet', label: 'Tablet', width: '768px', icon: 'M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V4a2 2 0 00-2-2H6zm4 14a1 1 0 100-2 1 1 0 000 2z' },
  { id: 'mobile', label: 'Mobile', width: '375px', icon: 'M7 2a2 2 0 00-2 2v12a2 2 0 002 2h6a2 2 0 002-2V4a2 2 0 00-2-2H7zm3 14a1 1 0 100-2 1 1 0 000 2z' },
]

export default function PreviewPanel({ html, tool, onPreviewHtmlChange, onElementSelected, iframeWindowRef }) {
  const iframeRef = useRef(null)
  const skipNextRewriteRef = useRef(false)
  const [viewport, setViewport] = useState('desktop')

  const openInNewTab = useCallback(() => {
    if (!html) return
    const newWindow = window.open('', '_blank')
    if (!newWindow) return
    newWindow.document.open()
    newWindow.document.write(html)
    newWindow.document.close()
  }, [html])

  useEffect(() => {
    if (skipNextRewriteRef.current) {
      skipNextRewriteRef.current = false
      return
    }
    const iframe = iframeRef.current
    if (!iframe || !html) return
    const doc = iframe.contentDocument
    if (!doc) return
    if (iframeWindowRef) iframeWindowRef.current = null
    let htmlToWrite = html
    if (tool === 'pointer' || tool === 'text') {
      const scriptContent = tool === 'pointer' ? getWixStyleScript() : getTextScript()
      htmlToWrite = html.replace('</body>', '<script data-nd-tools="1">' + scriptContent + '<\/script></body>')
    }
    doc.open()
    doc.write(htmlToWrite)
    doc.close()
    if ((tool === 'pointer' || tool === 'text') && iframe.contentWindow) {
      if (iframeWindowRef) iframeWindowRef.current = iframe.contentWindow
    }
  }, [html, tool, iframeWindowRef])

  useEffect(() => {
    const handler = (e) => {
      if (e.data?.type === 'preview-html-update' && e.data.html && onPreviewHtmlChange) {
        skipNextRewriteRef.current = true
        onPreviewHtmlChange(e.data.html)
      }
      if (e.data?.type === 'preview-element-selected' && onElementSelected) {
        onElementSelected(e.data)
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [onPreviewHtmlChange, onElementSelected])

  // When user releases mouse outside the iframe, the iframe never gets mouseup so drag stays stuck. Notify iframe to end drag and sync HTML.
  useEffect(() => {
    if (tool !== 'pointer') return
    const onGlobalMouseUp = () => {
      const win = iframeRef.current?.contentWindow
      if (win) win.postMessage({ type: 'preview-end-drag' }, '*')
    }
    window.addEventListener('mouseup', onGlobalMouseUp)
    return () => window.removeEventListener('mouseup', onGlobalMouseUp)
  }, [tool])

  return (
    <div className="flex flex-col h-full">
      <div className="flex-shrink-0 px-4 py-2 border-b border-neutral-800 flex items-center gap-2">
        <span className="text-sm font-medium text-neutral-400">Live preview</span>
        <div className="flex items-center bg-neutral-800/60 rounded-md p-0.5 border border-neutral-700/50">
          {VIEWPORTS.map(v => (
            <button
              key={v.id}
              type="button"
              onClick={() => setViewport(v.id)}
              title={v.label}
              className={`p-1.5 rounded transition-colors ${viewport === v.id ? 'bg-neutral-700 text-emerald-400' : 'text-neutral-500 hover:text-neutral-300'}`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                <path fillRule="evenodd" d={v.icon} clipRule="evenodd" />
              </svg>
            </button>
          ))}
        </div>
        <span className="text-[10px] text-neutral-600">{VIEWPORTS.find(v => v.id === viewport)?.width}</span>
        <div className="flex-1" />
        <button
          type="button"
          onClick={openInNewTab}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-xs font-medium text-neutral-300 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
            <path fillRule="evenodd" d="M4.25 5.5a.75.75 0 00-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 00.75-.75v-4a.75.75 0 011.5 0v4A2.25 2.25 0 0112.75 17h-8.5A2.25 2.25 0 012 14.75v-8.5A2.25 2.25 0 014.25 4h5a.75.75 0 010 1.5h-5zm7.25-.75a.75.75 0 01.75-.75h3.5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-1.69l-5.22 5.22a.75.75 0 01-1.06-1.06l5.22-5.22H12.5a.75.75 0 01-.75-.75z" clipRule="evenodd" />
          </svg>
          New tab
        </button>
      </div>
      <div className="flex-1 min-h-0 bg-neutral-900 p-4 flex justify-center">
        <iframe
          ref={iframeRef}
          title="Preview"
          style={{ width: VIEWPORTS.find(v => v.id === viewport)?.width || '100%', maxWidth: '100%' }}
          className="h-full rounded-lg border border-neutral-700 bg-white transition-all duration-300"
          sandbox="allow-same-origin allow-scripts"
        />
      </div>
    </div>
  )
}
