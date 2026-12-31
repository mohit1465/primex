# PrimeX

A static dashboard published from main on GitHub Pages. Serve the folder over HTTPS or localhost. No build process, account keys or self-managed server are required.

## Add a tool

index.html and dashboard() in app.js provide search, shortcuts, favorites and recent tools. Register another page with a stable ID and URL in render(). scene.js draws the landscape. style.css handles themes and responsive layout.

## PrimeX Meet

meet.html, meet.css and meet.js implement the lobby, call grid, screen sharing, chat and controls. Edit these files to extend the meeting UI. Meeting links use the page URL and a fragment. The first participant claims the host address and introduces subsequent guests. Keep the host tab open. If the host leaves, guests must rejoin. Anyone with the code can participate. Share privately and use a fresh room for each meeting.

PeerJS 1.5.5 is bundled locally. Its public cloud service exchanges connection setup information including room metadata. Google and Cloudflare STUN servers assist connectivity. These third parties see connection information. Direct WebRTC connections can expose network addresses to other participants. There is no TURN relay, so some networks cannot connect. Each browser sends media to every other participant, which suits small groups. Screen sharing replaces the camera stream on supported browsers. Chat is in memory and has no history for late joiners.

Dashboard preferences, favorites, recent activity, legacy notes and shortcuts use the primex local storage key. The display name uses session storage. Inter, Lucide and PeerJS licenses are included.
