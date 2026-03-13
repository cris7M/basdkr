import { useState, useEffect, useCallback } from 'react'
import JSZip from 'jszip'
import { IconPointer, IconText, IconEdit, IconComponents } from './ToolIcons'
import { getComponentIcon } from './ComponentIcons'
import FileTree from './FileTree'
import UploadGallery from './UploadGallery'

const TOOLS = [
  { id: 'pointer', label: 'Pointer', hint: 'Select, move & resize elements', Icon: IconPointer },
  { id: 'text', label: 'Text', hint: 'Double-click text to edit', Icon: IconText },
  { id: 'edit', label: 'Edit', hint: 'Edit HTML/CSS code', Icon: IconEdit },
]

const COMPONENTS = [
  'Accordion', 'Alerts', 'Badge', 'Breadcrumb', 'Buttons', 'Button group', 'Card', 'Carousel',
  'Close button', 'Collapse', 'Dropdowns', 'List group', 'Modal', 'Navbar', 'Navs & tabs',
  'Offcanvas', 'Pagination', 'Placeholders', 'Popovers', 'Progress', 'Scrollspy', 'Spinners',
  'Toasts', 'Tooltips',
]

export default function ToolsPanel({ tool, setTool, files, selectedFileId, onSelectFile, selectedFile, selectedElement, onApplyProperty, onContentChange }) {
  const [content, setContent] = useState(selectedFile?.content ?? '')
  const [activeTab, setActiveTab] = useState('edit')
  const [editStyles, setEditStyles] = useState({})
  const [explorerOpen, setExplorerOpen] = useState(true)
  const [galleryItems, setGalleryItems] = useState([])

  const addGalleryItem = useCallback((file) => {
    const id = Math.random().toString(36).slice(2)
    const isPdf = file.type === 'application/pdf'
    setGalleryItems((prev) => [
      ...prev,
      {
        id,
        file,
        name: file.name,
        type: isPdf ? 'pdf' : 'image',
        url: isPdf ? null : URL.createObjectURL(file),
      },
    ])
  }, [])

  const removeGalleryItem = useCallback((id) => {
    setGalleryItems((prev) => {
      const item = prev.find((i) => i.id === id)
      if (item?.url) URL.revokeObjectURL(item.url)
      return prev.filter((i) => i.id !== id)
    })
  }, [])

  useEffect(() => {
    setContent(selectedFile?.content ?? '')
  }, [selectedFile?.id, selectedFile?.content])

  useEffect(() => {
    if (tool === 'edit') setActiveTab('edit')
  }, [tool])

  useEffect(() => {
    if (selectedElement?.styles) setEditStyles(selectedElement.styles)
  }, [selectedElement?.id, selectedElement?.styles])

  const handleBlur = () => {
    if (selectedFile && content !== (selectedFile.content ?? '')) {
      onContentChange(content)
    }
  }

  const handleChange = (e) => {
    setContent(e.target.value)
    onContentChange(e.target.value)
  }

  const handleDownloadZip = async (e) => {
    e.stopPropagation()
    const list = files || []
    if (list.length === 0) return
    const zip = new JSZip()
    list.forEach((file) => {
      zip.file(file.name, file.content ?? '')
    })
    const blob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'project.zip'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="flex-shrink-0 w-28 flex flex-col border-r border-neutral-800 bg-neutral-900/50">
        <div className="flex-shrink-0 px-1.5 py-1.5 border-b border-neutral-800">
          <h2 className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider px-0.5">Tools</h2>
          <div className="flex flex-col mt-0.5 gap-px" role="toolbar" aria-label="Tools">
            {TOOLS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTool(t.id)}
                title={t.hint}
                className={`flex items-center gap-1.5 w-full px-1.5 py-1 rounded text-left transition-colors min-w-0 ${
                  tool === t.id ? 'bg-emerald-600 text-white' : 'text-neutral-400 hover:bg-neutral-700/80 hover:text-neutral-200'
                }`}
              >
                <t.Icon className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="text-[11px] font-medium truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 min-h-0 flex flex-col border-t border-neutral-800">
          <div className="flex-shrink-0 flex items-center gap-1.5 px-1.5 py-1.5 text-neutral-500 border-b border-neutral-800/80 min-w-0">
            <IconComponents className="w-3 h-3 flex-shrink-0 text-sky-400/90" />
            <span className="text-[10px] font-semibold uppercase tracking-wider truncate">Components</span>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto scroll-thin py-0.5" role="list">
            {COMPONENTS.map((name) => (
              <button
                key={name}
                type="button"
                title={name}
                className="flex items-center gap-1.5 w-full px-1.5 py-1 text-left text-neutral-400 hover:bg-neutral-700/60 hover:text-neutral-200 transition-colors rounded mx-0.5 min-w-0"
              >
                <span className="flex-shrink-0 text-neutral-500 [&>svg]:w-3.5 [&>svg]:h-3.5">
                  {getComponentIcon(name)}
                </span>
                <span className="text-[11px] truncate">{name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0 min-w-0">
      <div className="flex-shrink-0 border-b border-neutral-800 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-1 px-2 py-1.5">
          <button
            type="button"
            onClick={() => setExplorerOpen((o) => !o)}
            className="flex items-center gap-2 flex-1 min-w-0 text-left hover:bg-neutral-800/50 rounded transition-colors px-1 py-1"
            aria-expanded={explorerOpen}
          >
            <span
              className={`text-neutral-500 transition-transform flex-shrink-0 ${explorerOpen ? 'rotate-90' : ''}`}
              aria-hidden
            >
              ▶
            </span>
            <span className="text-neutral-500 flex-shrink-0" aria-hidden>📁</span>
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider truncate">Explorer</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadZip}
            title="Download project as ZIP"
            className="p-1.5 rounded text-neutral-400 hover:bg-neutral-800 hover:text-emerald-400 transition-colors flex-shrink-0"
            aria-label="Download as ZIP"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
        </div>
        {explorerOpen && (
          <div className="min-h-0 flex flex-col" style={{ maxHeight: '180px' }}>
            <FileTree files={files || []} selectedId={selectedFileId} onSelect={onSelectFile} />
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 p-3 flex flex-col overflow-hidden">
        {!selectedFile && (
          <div className="flex-1 flex items-center justify-center text-neutral-500 text-sm">
            Select a file from the explorer above
          </div>
        )}
        {selectedFile && tool === 'pointer' && !selectedElement && (
          <div className="rounded-lg bg-neutral-900/50 border border-neutral-700 p-3 text-xs text-neutral-500 mb-3">
            Click an element in the preview to select it. Drag to move, drag handles to resize. Place anywhere on the page.
          </div>
        )}
        {selectedFile && tool === 'pointer' && selectedElement && (
          <div key={selectedElement.id} className="rounded-lg bg-neutral-900 border border-neutral-700 p-3 mb-3 space-y-3">
            <p className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">Edit selected</p>
            <div>
              <label className="text-xs text-neutral-500 block mb-1">Tag</label>
              <div className="text-sm font-mono text-neutral-400">&lt;{selectedElement.tagName}&gt;</div>
            </div>
            <div>
              <label className="text-xs text-neutral-500 block mb-1">Content</label>
              <textarea
                className="w-full rounded bg-neutral-800 border border-neutral-600 px-2 py-1.5 text-xs text-neutral-200 focus:ring-1 focus:ring-emerald-500 resize-none"
                rows={2}
                defaultValue={selectedElement.textContent}
                onBlur={(e) => onApplyProperty && onApplyProperty(selectedElement.id, 'textContent', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {['width', 'height', 'fontSize', 'color', 'backgroundColor', 'padding'].map((key) => (
                <div key={key}>
                  <label className="text-xs text-neutral-500 block mb-0.5">{key.replace(/([A-Z])/g, ' $1').trim()}</label>
                  <input
                    type="text"
                    className="w-full rounded bg-neutral-800 border border-neutral-600 px-2 py-1 text-xs text-neutral-200 focus:ring-1 focus:ring-emerald-500"
                    placeholder={editStyles[key] || ''}
                    defaultValue={editStyles[key]}
                    onBlur={(e) => {
                      const v = e.target.value.trim()
                      if (v && onApplyProperty) onApplyProperty(selectedElement.id, key, v)
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
        {selectedFile && tool === 'text' && (
          <div className="rounded-lg bg-neutral-900/50 border border-neutral-700 p-3 text-xs text-neutral-500 mb-3">
            Double-click any text in the preview to edit it. Click away to save.
          </div>
        )}
        {selectedFile && tool === 'edit' && (
          <>
            <div className="flex gap-1 mb-2">
              <button
                type="button"
                onClick={() => setActiveTab('edit')}
                className={`px-2 py-1 rounded text-xs ${activeTab === 'edit' ? 'bg-emerald-600 text-white' : 'bg-neutral-800 text-neutral-400'}`}
              >
                Code
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('write')}
                className={`px-2 py-1 rounded text-xs ${activeTab === 'write' ? 'bg-emerald-600 text-white' : 'bg-neutral-800 text-neutral-400'}`}
              >
                Write
              </button>
            </div>
            {activeTab === 'edit' && (
              <textarea
                value={content}
                onChange={handleChange}
                onBlur={handleBlur}
                spellCheck={false}
                className="flex-1 min-h-0 rounded-lg bg-neutral-900 border border-neutral-700 p-3 text-sm font-mono text-neutral-200 placeholder-neutral-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none scroll-thin"
                placeholder={selectedFile.type === 'html' ? '<html>...' : selectedFile.type === 'js' ? '// JavaScript' : '/* CSS */'}
              />
            )}
            {activeTab === 'write' && (
              <div className="flex-1 min-h-0 rounded-lg bg-neutral-900 border border-neutral-700 p-3 text-sm text-neutral-400 scroll-thin overflow-y-auto">
                <p className="text-neutral-500 text-xs mb-2">Writing assistant (placeholder)</p>
                <p>Use the chat to describe changes. Generated code will appear in the editor.</p>
              </div>
            )}
          </>
        )}
        {selectedFile && (tool === 'pointer' || tool === 'text') && (
          <UploadGallery
            items={galleryItems}
            onAdd={addGalleryItem}
            onRemove={removeGalleryItem}
          />
        )}
      </div>
      </div>
    </div>
  )
}
