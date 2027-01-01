# PrimeX

A static dashboard published from main on GitHub Pages. Serve the folder over HTTPS or localhost. No build process, account keys or self-managed server are required.

## Add a tool

index.html and dashboard() in app.js provide search, shortcuts, favorites and recent tools. Register another page with a stable ID and URL in render(). scene.js renders the lime loop. primex.css defines the shared visual system. style.css and meet.css handle page layouts.

## PrimeX Meet

meet.html, meet.css and meet.js implement the lobby, call grid, screen sharing, chat and controls. Edit these files to extend the meeting UI. Meeting links use the page URL and a fragment. The first participant claims the host address and introduces subsequent guests. Use Leave to transfer hosting to another participant. Closing the tab abruptly may interrupt the room. Optional passwords apply to the live session. Screen capture and shared audio depend on browser support. Anyone with the code can request to join. Share privately and use a fresh room for each meeting.

PeerJS 1.5.5 is bundled locally. Its public cloud service exchanges connection setup information including room metadata. Google and Cloudflare STUN servers assist connectivity. These third parties see connection information. Direct WebRTC connections can expose network addresses to other participants. There is no TURN relay, so some networks cannot connect. Each browser sends media to every other participant, which suits small groups. Screen sharing replaces the camera stream on supported browsers. Chat is in memory and has no history for late joiners.

Dashboard preferences, favorites, recent activity, legacy notes and shortcuts use the primex local storage key. The display name uses session storage. Inter, Lucide and PeerJS licenses are included.
## Meeting controls

The preview requests microphone and camera access before joining. Use the arrows beside the microphone and camera to switch sources. The top-right settings button opens Camera effects, layout, captions, recording and whiteboard controls. Effects use the bundled MediaPipe Selfie Segmentation 0.1.1675465747 assets (Apache 2.0, see vision/LICENSE.txt). The model loads on demand. Uploads stay in memory and only the composited video is shared. Effects can miss details and are not a privacy guarantee.

- The participant count opens the roster. Hosts can lock the room and admit or decline waiting guests, mute, remove or end the meeting. Controls rely on participants using the standard client. A removed participant can return with the same link unless the host locks the room.
- The host can record the grid and mixed audio locally. Get consent first. Stop and save before closing the tab. The file accumulates in memory. Long recordings, background tabs and device sleep may affect results. While the shared board is open, the full-meeting recording captures the canvas. Save PNG exports the drawing without cursors.
- To share sound, select a browser tab with audio enabled in the browser picker. The shared audio is independent of microphone mute. Screen capture, full screen and picture in picture depend on browser support.
- Each viewer can start private captions in Settings or the transcript sidebar. Choose the language being spoken and, optionally, a personal translation target. Keep the microphone muted to listen without sending your own speech.
- Pin a tile to focus or choose a layout and scaling under Adjust view. Picture in picture offers the grid, self, another participant or a live presentation. Keep the original tab open for audio.

studio.js manages devices, effects, audio mixing and layout. room.js handles the toolbar, sidebar, notifications, host controls and shared whiteboard. features.js handles reactions, recording and picture in picture. See AGENTS.md for new tool conventions.


## Live collaboration

Open Chat or the participant count to switch between chat, people and the transcript. Use My captions to transcribe the microphone streams on this device. Download the transcript before leaving. It contains the text processed during your session. No transcript is stored on GitHub.

The whiteboard takes over the meeting area for everyone and stops existing screen shares. The host browser orders drawing edits and provides the current board to new arrivals. Anyone can draw, erase, undo their last stroke, clear the board or stop presenting. Cursor names are temporary. The expand control fills your own viewport and requests browser full screen where supported.

Auto layout prioritizes a screen share. Speaker emphasizes a speaking guest. Pin a tile for manual focus. Noise suppression and custom select menus depend on browser support, with standard select controls as a fallback.

## Presentations and admission

present.js and present.css separate the camera and presentation streams. Share a single screen at a time. The camera button continues to control the presenter tile. Drawing is relative to the presented frame, so marks align across viewport sizes. A scroll or slide change moves content underneath the annotation layer. Clear marks as needed. Screen sharing in recordings and full-meeting picture in picture prioritizes the slide and marks over participant thumbnails.

Under Adjust view, choose Auto, Grid, Focus, Speaker, Spotlight or Sidebar. Choose a side strip, bottom strip or presentation alone. Narrow screens place the strip below the slide. Choices are stored per browser under pxViews. Hide self view is local. Use camera off to stop sending your own video.

Waiting guests have a control connection to the host. They receive meeting streams and the participant list after admission. Unlocking admits all pending requests. This is client-managed moderation on a public signaling service. Chat notifications are in-app.

## Personal captions

captions.js attaches a separate audio worklet (voice.js) to each available microphone stream. Segments are labeled by participant and processed serially by speech-worker.js. The first use downloads the Transformers.js runtime from jsDelivr and Xenova/whisper-tiny model files from Hugging Face. Translation uses an installed browser Translator language pack or an optional Xenova/opus-mt model in translate-worker.js for supported pairs involving English. Some pairs have no available model. Original speech is shown while translation loads or when unavailable. Translation changes text only.

Plan for large initial downloads, especially for translation. Processing speed and accuracy depend on the device, language, microphone and overlapping conversations. Captioning can fall behind or skip segments. Audio and transcript content are processed locally. The downloads require external connectivity. Speech is not transcribed until the viewer enables it.

## PrimeX Code

Use code.html over HTTP or HTTPS. The editor loads Monaco and Emmet from editor/. Ctrl or Cmd + Shift + P opens commands. Ctrl or Cmd + P opens files. Use Alt + click for additional cursors, Ctrl or Cmd + D for the next match, F12 for definitions, F2 for symbol rename and Shift + Alt + F for formatting. Language services vary by language. JavaScript and TypeScript have the most complete support.

Open folder switches from the sample workspace to the selected directory. Use a desktop browser with showDirectoryPicker and grant write access. Creating, importing, renaming and deleting update disk. Ctrl or Cmd + S writes the current file. Save all is in the command palette. Outside edits block saves until you reopen the folder. Browser copies require export. The explorer accepts UTF-8 text up to 2 MB per file, 1,500 files and 20 MB total, skipping hidden entries and common dependency or build directories. ZIP export covers listed files only. Folder renames may use verified copy and removal when native moves are unavailable. That fallback requires all files to be listed and is not atomic.

Ctrl or Cmd + Enter runs the current file. Live updates refresh local HTML and linked CSS and JavaScript, SVG and Markdown after edits. Preview scripts run in a sandbox. Only open trusted projects. Standalone JS, TS, SQLite, Lua, JSON and Python run locally. Python downloads Pyodide on demand. For C, C++, Java (use Main), C#, Go, Ruby, Rust, Swift, PHP, Bash, Perl and R, each run requires confirmation to send the active source and input to Wandbox. Keep private code local. Compiler availability depends on that service.

Source control → Connect GitHub uses a personal fine-grained token held in memory. Select only intended repositories and grant Contents read access for imports or read and write for commits. Commit active file sends one file. Review & commit files compares against an existing branch, previews diffs and creates one commit containing only checked files. Remote deletions are excluded. Updates never force push. Branch creation and per-file history are also available. Use Ctrl or Cmd + Shift + F to search across workspace files. Disconnect or reload to clear the session. Extensions provides built-in editor settings and local JSON snippet packs with prefix, body and optional scope.

The sample workspace provides local Git staging, commits, branch switching and historical file diffs in IndexedDB, separate from laptop Git. Commit before switching. The test explorer runs standalone .test.js, .spec.js and TypeScript equivalents. Use console.assert or throw to fail. F5 starts the ES5 JavaScript step debugger with gutter breakpoints. The workspace terminal (Ctrl + backtick) accepts help, ls, cat, run, open, test, tasks and git. Browser tasks use tasks.json with {"tasks":[{"label":"Run hello","file":"hello.py"}]}. Native shell commands and desktop extensions are unavailable. Profiles are device-local.


## PrimeX Canvas

Open canvas.html from the dashboard. The first board is an editable Launch plan. Use the title menu to start, switch, duplicate or export boards. IndexedDB holds local board copies. Keep project JSON backups for other browsers and devices. PNG and PDF flatten the artwork. SVG preserves vector shapes and embeds imported pictures.

Use Space + drag to pan, wheel or pinch to zoom, drag empty space with Select for box selection, and Shift to extend it. Double-click or double-tap to edit text in place. Enter applies, Shift + Enter adds a line and Escape cancels. Drag the rotation grip above a selection or the side and corner handles to resize. Shift constrains proportions or snaps rotation to 15 degrees. Alt resizes from center. On desktop, Layers and Properties can be collapsed independently. Drag layer rows to change their stacking order. On small screens, use Hand to pan, pinch to zoom and tap the sliders on a selection for properties. Ctrl or Cmd + F focuses the Layers filter. Enter jumps to the first match. In Layers, Ctrl or Cmd toggles individual rows and Shift selects a range. Expand groups and frames with their chevrons. Shift-click on the board toggles individual objects or groups. The shape button remembers the last shape you picked. Draw connectors from one shape to another. Properties contains alignment, grouping, locking and component creation. Duplicate a component to share color, corner and typography settings. Use the star on a sticky note to vote. The presentation button visits frames in layer order or fits the board if no frames exist.

Share → Start live session → Copy invitation link. Keep the host tab open. Anyone with this link can edit, so share it privately. Connected peers exchange board objects, cursor positions and timers through WebRTC with public PeerJS signaling and STUN. Live previews expire. Simultaneous edits of one object may overwrite each other. There is no persistent room service or TURN relay. Networks that block direct connections may prevent collaboration. Click the microphone to join optional voice chat. Open Meet from a live session to join the same separate PrimeX Meet room as other participants.

### Canvas design tools

Use the bottom-left switcher for Layers, Pages, Components, Templates, Comments and Focus. Pages share a board and invitation. Participants navigate independently. The project JSON includes all pages. Visual exports use the current page.

Draw a frame around objects or drop a layer onto the middle of a frame row to nest it. Shift + A wraps a selection in a horizontal auto layout. Set direction, padding, gap, alignment and distribution in Properties. Turn on Wrap to flow into more rows or columns. Each dimension can be fixed, fill a parent or hug the contents of an auto layout frame. The wrapping axis needs a fixed or parent-provided size. With Fill container, a minimum size sets the point where a child wraps. Leave a min or max value blank to remove that limit. Children of free frames can use start, center, end, stretch or scale constraints on each axis. Drag a numeric label to scrub values. Pointer lock permits continuous mouse adjustments where available. Hold Shift for large increments or Alt for finer adjustments.

Drag a blue connection dot to a shape. Attachments keep the chosen side. Drag the white midpoint to insert a bend or adjust the blue bend points. Properties offers straight, elbow and curved paths, line patterns and endpoint styles. Click the floating lime arrow to return to an off-screen selection.

The shared picker provides recent swatches, hex input and screen sampling where supported. Canvas fills and Code CSS insertion support linear and radial gradients with up to 24 stops. Drag the picker by its heading. Click the ramp to add a stop and adjust its position, color and opacity. In Canvas you can also click the gradient line to add stops, drag the colored dots to reposition them and drag the end handles to change the gradient. Close the picker or click away to save a Canvas edit, or press Escape to cancel. Meet uses solid colors for whiteboard and annotation ink. In Code, open Commands and search for Insert color.

## PrimeX Drop

Open drop.html online once. Choose Install or use Add to Home Screen on iOS. Keep one primary tab per device for durable transfers.

Pair by QR or code. For discovery, open the same private phrase in Discovery room on each device within ten minutes. Anyone with that phrase can see your device name and code. Only approve devices you recognize. Auto scan tries to reconnect previously paired devices while both are open online, even across networks. It cannot measure physical distance. Offline, exchange both pairing codes on a reachable local network.

Send up to 200 files at once. Larger transfers depend on available browser storage. Drop keeps outgoing files until completion or removal, and received files and partial blocks locally in IndexedDB. After an interruption reopen both sides, reconnect, and resume from Transfers on both devices. No transfer runs while closed. Save received files individually or use ZIP for batches under 1 GB. Clear entries to free space. Storage eviction or clearing site data can erase recovery information.

## Dashboard weather

Local weather is optional. When enabled, the dashboard sends coordinates rounded to two decimal places to Open-Meteo for current conditions. The clock and time-based landscape work without location access.

## PrimeX Cut

Open cut.html to edit local media. Import video and images in sequence. Use Overlay for a second visual track or Audio for an independent mix. Select a clip in the timeline, then scrub to split it. Drag on the stage to position a layer. Use the inspector for timing, volume, fades, text, transforms and color removal. Magic wand samples connected pixels in each frame and does not track moving subjects.

Presets are stored with media in this browser's IndexedDB. Save before closing the page. Opening a preset can restore the edit or apply its overlays to the current sequence. Browser storage and memory limit project size.

Video export captures the stage and mix in real time. Keep the tab visible. Available containers depend on the browser. WAV uses offline decoding of audible tracks. Mute silent video files if the browser cannot decode their audio.
