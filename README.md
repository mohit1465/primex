# PrimeX

A personal tool dashboard served directly from the main branch on GitHub Pages. Open index.html or run a local static server. No build step is required.

## Project tour

1. index.html defines navigation, search, category filters and the shared dialog.
2. app.js registers tools, filters the collection in render(), and opens each tool through its run function. Keep each tool ID stable because favorites and recent history refer to it.
3. To add a built-in tool, register its tuple in tools, add the matching SVG paths to icons.js and implement a function using show(name, html). Keep dynamic user text out of HTML strings.
4. style.css defines themes and responsive layouts. hills.svg is the dashboard illustration. Inter and Lucide are bundled with their licenses.

## Data and code availability

The source and assets are in this repository. Notes, shortcuts, favorites, history and preferences use the primex key in browser local storage. No backend or cross-device sync is provided. Clearing site data removes these records. Other pages on the same origin can access this storage. Avoid sensitive notes or URLs with secrets. The focus timer runs in memory and resets on reload.

JSON formatting uses native JavaScript numbers. Very large integers can lose precision.
