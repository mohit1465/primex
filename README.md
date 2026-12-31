# PrimeX

A static dashboard published from main on GitHub Pages. Serve the folder over HTTPS or localhost. No build process, account keys or self-managed server are required.

## Add a tool

index.html and dashboard() in app.js provide search, shortcuts, favorites and recent tools. Register another page with a stable ID and URL in render(). scene.js renders the lime loop. primex.css defines the shared visual system. style.css and meet.css handle page layouts.

## PrimeX Meet

meet.html, meet.css and meet.js implement the lobby, call grid, screen sharing, chat and controls. Edit these files to extend the meeting UI. Meeting links use the page URL and a fragment. The first participant claims the host address and introduces subsequent guests. Keep the host tab open. If the host leaves, guests must rejoin. Anyone with the code can participate. Share privately and use a fresh room for each meeting.

PeerJS 1.5.5 is bundled locally. Its public cloud service exchanges connection setup information including room metadata. Google and Cloudflare STUN servers assist connectivity. These third parties see connection information. Direct WebRTC connections can expose network addresses to other participants. There is no TURN relay, so some networks cannot connect. Each browser sends media to every other participant, which suits small groups. Screen sharing replaces the camera stream on supported browsers. Chat is in memory and has no history for late joiners.

Dashboard preferences, favorites, recent activity, legacy notes and shortcuts use the primex local storage key. The display name uses session storage. Inter, Lucide and PeerJS licenses are included.
## Meeting controls

The preview requests microphone and camera access before joining. Use the arrows beside the microphone and camera to switch sources. The top-right settings button opens Camera effects, layout, captions, recording and whiteboard controls. Effects use the bundled MediaPipe Selfie Segmentation 0.1.1675465747 assets (Apache 2.0, see vision/LICENSE.txt). The model loads on demand. Uploads stay in memory and only the composited video is shared. Effects can miss details and are not a privacy guarantee.

- The participant count opens the roster. Hosts can lock new joins, mute, remove or end the meeting. Controls rely on participants using the standard client. A removed participant can return with the same link unless the host locks the room.
- The host can record the grid and mixed audio locally. Get consent first. Stop and save before closing the tab. The file accumulates in memory. Long recordings, background tabs and device sleep may affect results. While the shared board is open, the full-meeting recording captures the canvas. Save PNG exports the drawing without cursors.
- To share sound, select a browser tab with audio enabled in the browser picker. The shared audio is independent of microphone mute. Screen capture, full screen and picture in picture depend on browser support.
- Live captions are opt-in per speaker. Browser speech recognition may use the device's default microphone and an external transcription service. Participants receive the resulting text. Choose a language tag such as en-US or hi-IN.
- Pin a tile to focus or choose a layout and scaling under Adjust view. Picture in picture offers the grid, self, another participant or a live presentation. Keep the original tab open for audio.

studio.js manages devices, effects, audio mixing and layout. room.js handles the toolbar, sidebar, notifications, host controls and shared whiteboard. features.js handles captions, reactions, recording and picture in picture. See AGENTS.md for new tool conventions.


## Live collaboration

Open Chat or the participant count to switch between chat, people and the transcript. Use My captions to share your own speech. Download the transcript before leaving. It contains the caption messages received during your session. No transcript is stored on GitHub.

The whiteboard takes over the meeting area for everyone and stops existing screen shares. The host browser orders drawing edits and provides the current board to new arrivals. Anyone can draw, erase, undo their last stroke, clear the board or stop presenting. Cursor names are temporary. The expand control fills your own viewport and requests browser full screen where supported.

Auto layout prioritizes a screen share. Speaker emphasizes a speaking guest. Pin a tile for manual focus. Noise suppression and custom select menus depend on browser support, with standard select controls as a fallback.
