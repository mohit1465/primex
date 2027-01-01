# PrimeX project defaults

Use this design direction for every new tool and every UI change in this repository, including in new chats. The user chose Apple-inspired controls, graphite and lime mobile interfaces, and immersive video workspaces. Use the installed apple-design and apple-design-hig skills where available. The rules below apply even without the skills.

## Visual language

- Use primex.css as the shared source of truth. Include it before each page stylesheet. Reuse .brand with .mark, .primary, .field, .round, .bar, native dialogs and the Lucide icons in icons.js. See index.html for navigation, meet.html for tool entry, setup and active states.
- Default to graphite #101110, grouped surfaces #1E201E, raised controls #2B2D2A and ivory text #F7F8F4. Use #B4B7AF for secondary text. The light theme uses warm #F4F5F1, white surfaces, ink text and dark olive for accent text. Respect the saved theme on entry. Keep immersive video stages dark.
- Use electric lime #D4FB51 with #11120F text for the primary action, active speaker, and important selected states. Use red for leave, destructive or recording states. Keep the rest quiet. Avoid purple gradients, full-screen scenic banners, generic marketing slogans, unnecessary badges and rows of placeholder cards.
- Set the system sans with local Inter fallback. Use tightly tracked, medium-bold headings, sentence case, 15–17px body text, 12–14px utility text and tabular numerals for timers. Use whitespace to separate groups.
- Use 44–48px circular icon controls, pill actions, inset segmented filters, 16px fields, 22–30px grouped surfaces and fine translucent separators. Use blur only for floating controls over changing content. Reserve the radial PrimeX mark for branding. Meet's interlocked lime loop represents conversation. Give each future tool one purposeful visual tied to its function.
- On desktop, keep tool entry pages within 1120–1140px. The home dashboard uses the full available width, a full-viewport landscape behind all content (night.svg in dark mode and hills.svg in light mode) and three equal tool columns. Align actions left with one visual on the right. Put the actual work area first after entry. For calls, use large closely spaced tiles, a tabbed chat, people and transcript sidebar, and a floating icon-only dock with accessible names and hover titles. Keep device menus next to their controls and advanced tools in a top-right settings menu. Use dismissible top toasts for status updates. On mobile stack the entry view, keep the primary action reachable, and move secondary controls into a bottom sheet.
- Use immediate pressed feedback and restrained, interruptible transitions. Honor reduced motion. Provide keyboard focus, accessible names and visible selected states. Review screenshots at 320px, 375px and desktop sizes, including light theme and open menus. Test real interactions before publishing.

## Engineering

Keep the app static under GitHub Pages /primex/ with relative URLs, no self-managed backend or secrets. Register tools in app.js with a stable ID and a separate page opened in a new tab. Preserve saved shortcuts and storage keys. Never publish private user reference files.


## Meeting and motion preferences

Keep the desktop header full width. The right sidebar runs from below it to the bottom. Group mic and camera on the left, with other controls on the right. Use pill.js for multi-choice pill groups, with a sliding, stretching selected surface and reduced-motion fallback. Keep presentation, webcam, and microphone controls independent. Personal captions must include speaker labels and remain usable with the viewer muted.

## Publishing and source control

Publish approved PrimeX website updates to mohit1465/primex on main. This is separate from editor users saving their own work. PrimeX Code must use the individual user’s chosen GitHub account, repository and branch for confirmed commits. Never use the website repository as a default target.

Load toast.css and toast.js for shared dismissible status notifications. Call window.pxToast(message) for transient feedback. Respect reduced motion in dashboard and Drop effects.
