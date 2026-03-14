import { useRef, useEffect } from 'react'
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

export default function PreviewPanel({ html, tool, onPreviewHtmlChange, onElementSelected, iframeWindowRef }) {
  const iframeRef = useRef(null)
  const skipNextRewriteRef = useRef(false)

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
        <span className="text-xs text-neutral-600">Updates in real time</span>
      </div>
      <div className="flex-1 min-h-0 bg-neutral-900 p-4">
        <iframe
          ref={iframeRef}
          title="Preview"
          className="w-full h-full rounded-lg border border-neutral-700 bg-white"
          sandbox="allow-same-origin allow-scripts"
        />
      </div>
    </div>
  )
}
