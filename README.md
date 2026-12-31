# PrimeX

A static personal dashboard published from main on GitHub Pages. Serve the folder over HTTPS or localhost. No build step is required.

- index.html and dashboard() in app.js provide search, shortcuts, favorites and recent tools. Add future tools to the list in render() with a stable ID and page URL.
- meet.html and meeting() create and validate invite codes locally. The fragment in the invite URL identifies the room. Anyone who knows the code can open the same meeting.
- Calls run on the public Jitsi instance at https://meet.ffmuc.net/ and depend on that service. The first person to join moderates. Share invitations privately.
- scene.js draws the landscape. style.css handles responsive layout, themes and reduced motion. Inter and Lucide licenses are included.

Preferences, favorites, recent activity and shortcuts are browser-local under the primex storage key. Legacy note data is preserved in that key. Avoid saving secrets.
