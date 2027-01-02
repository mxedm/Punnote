# punnote
## A Performer's Notebook--Resurrected? 

* December, 2026 note: This application has moved from a mobile app to a web application. This is to simplify distribution and reduce reliance on walled gardens like the play and app store. *

### About

This app has a page that lists and edits bits, setlists, and shows. There is a function to "play" a setlist. 

This is my first app. I no longer maintain it. Your milage may vary.

### Put it on your phone

Punnote is a web app. You can add it to your home screen, and it works offline after the first visit.

1. Build it with `npm ci` and `npm run build`.
2. Upload everything inside `dist` to your web host. The domain root or any subfolder will do, and no server configuration is needed. The site must use `https://`.
3. Open the address in Chrome on your phone, then choose **Add to Home screen** and **Install** from the menu.

To update, build again and replace the uploaded files. Punnote offers the new version the next time it opens online.

### Your data

Bits, setlists and shows are stored only in the browser on your device, never on the web host. They belong to the exact address you installed from, so a different address starts empty. Clearing the site's data in the browser deletes them. Make regular backups in Settings.

### Recordings

Punnote can record a set from Play, and voice notes on a bit. Recordings stay on the device too, but they are too big for the backup file. Open one under Recordings to save a copy. Keep Punnote open while recording: a phone may cut the microphone when it locks or another app is opened.
