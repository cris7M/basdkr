import { useRef } from 'react'

export default function UploadGallery({ items, onAdd, onRemove }) {
  const inputRef = useRef(null)

  const handleFileChange = (e) => {
    const files = e.target.files
    if (!files?.length) return
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const isPdf = file.type === 'application/pdf'
      const isImage = file.type.startsWith('image/')
      if (isImage || isPdf) onAdd(file)
    }
    e.target.value = ''
  }

  const handleDrop = (e) => {
    e.preventDefault()
    const files = e.dataTransfer?.files
    if (!files?.length) return
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const isPdf = file.type === 'application/pdf'
      const isImage = file.type.startsWith('image/')
      if (isImage || isPdf) onAdd(file)
    }
  }

  const handleDragOver = (e) => e.preventDefault()

  return (
    <div className="flex-1 min-h-0 flex flex-col rounded-lg border border-neutral-700 bg-neutral-900 overflow-hidden">
      <div
        className="flex-shrink-0 border-b border-neutral-700 p-3 text-center"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*,application/pdf"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full py-3 px-4 rounded-lg border-2 border-dashed border-neutral-600 text-neutral-400 hover:border-emerald-500 hover:text-emerald-400 transition-colors text-sm font-medium"
        >
          Upload images or PDF
        </button>
        <p className="text-[10px] text-neutral-500 mt-1">or drag and drop here</p>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-2">
        {items.length === 0 ? (
          <div className="flex items-center justify-center h-24 text-neutral-500 text-xs">
            No uploads yet
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="relative group rounded-lg border border-neutral-700 bg-neutral-800 overflow-hidden aspect-square"
              >
                {item.type === 'image' ? (
                  <img
                    src={item.url}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-2 text-neutral-500">
                    <svg className="w-8 h-8 mb-1" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zM6 20V4h7v5h5v11H6z" />
                    </svg>
                    <span className="text-[10px] truncate w-full text-center">{item.name}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(item.id)}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600/90 text-white text-xs leading-none opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                  aria-label="Remove"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
