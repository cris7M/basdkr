export default function FileTree({ files, selectedId, onSelect }) {
  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto scroll-thin py-1">
        <ul className="space-y-0.5 px-1">
          {files.map((file) => (
            <li key={file.id}>
              <button
                type="button"
                onClick={() => onSelect(file.id)}
                className={`w-full text-left px-2 py-1.5 rounded text-sm font-medium flex items-center gap-2 transition-colors ${
                  selectedId === file.id
                    ? 'bg-emerald-900/50 text-emerald-300'
                    : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
                }`}
              >
                <FileIcon type={file.type} />
                <span className="truncate">{file.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function FileIcon({ type }) {
  if (type === 'html') {
    return (
      <span className="text-amber-500" title="HTML">
        &lt;/&gt;
      </span>
    )
  }
  if (type === 'css') {
    return (
      <span className="text-blue-400" title="CSS">
        ◉
      </span>
    )
  }
  if (type === 'js') {
    return (
      <span className="text-emerald-400 font-mono text-xs" title="JavaScript">
        {'{}'}
      </span>
    )
  }
  return <span className="text-neutral-500">📄</span>
}
