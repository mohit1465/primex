# PrimeX tools

Keep tools deployable as static pages under the GitHub Pages /primex/ path. Use relative links. Register each new tool with a stable ID in app.js and open it in a new tab from the dashboard.

## Shared interface
- Import primex.css for the shared Inter font, palette, branding, focus outlines, fields, buttons and dialogs. Use the existing .brand, .primary and .eyebrow components. Use icons.js for Lucide SVG icons. Keep new tool-specific rules in a separate stylesheet.
- Follow Meet's structure. Start with a clear, short heading, the primary action, and a visible path back to the dashboard. Reuse the twilight landscape from scene.js for entry screens where appropriate. Keep the work area calm and reserve violet for important actions, red for destructive or disabled media controls.
- Put frequent actions in the main toolbar. Put advanced options in a named, keyboard-accessible dialog. Give icon buttons accessible names, visible focus, tooltips and clear state changes.
- Support narrow touch screens and desktop layouts, reduced motion, legible contrast, and text that can wrap. Test keyboard navigation and mobile widths before shipping. Keep a useful fallback when a browser feature is missing.
- Preserve existing dashboard shortcuts and storage keys. Avoid placing private data or secrets in the repository.
