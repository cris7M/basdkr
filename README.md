# New Draw

Build UI from **prompt + screenshot + URL** reference. One workspace: chat, live preview, and editing.

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## MVP layout

- **Left:** Chat — prompt, attach screenshot, paste reference URL, send.
- **Center:** Live HTML preview (updates as you edit).
- **Right:** Tools — Edit (code) and Write (placeholder for AI writing).
- **Bottom:** File structure — `index.html`, `styles.css`; click to edit in Tools.

## Next steps

- Connect an AI API to turn prompt + screenshot + URL into HTML/CSS.
- Add more file types and tree nodes.
- Expand "Write" panel for per-file generation.
