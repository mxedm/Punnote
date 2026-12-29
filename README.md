# punnote
## A Performer's Notebook--NO LONGER BEING MAINTAINED

### About

This app has a page that lists and edits bits, setlists, and shows. There is a function to "play" a setlist. 

This is my first app. I no longer maintain it. Your milage may vary.

### Put it on your phone

Punnote is a web app. You can add it to your home screen, and it works offline after the first visit.

1. Build it with `npm ci` and `npx vite build`. If the Cypress download fails, set `CYPRESS_INSTALL_BINARY=0` first.
2. Upload everything inside `dist` to your web host. The domain root or any subfolder will do, and no server configuration is needed. The site must use `https://`.
3. Open the address in Chrome on your phone, then choose **Add to Home screen** and **Install** from the menu.

To update, build again and replace the uploaded files. Punnote offers the new version the next time it opens online.

### Your data

Bits, setlists and shows are stored only in the browser on your device, never on the web host. They belong to the exact address you installed from, so a different address starts empty. Clearing the site's data in the browser deletes them. Make regular backups in Settings.
