# SetCall

A tiny, mobile-friendly film production call sheet builder.

## Features

- Enter production name, shoot date, location and general call time.
- Add and remove scenes and cast members.
- Automatically sort scenes and cast by time.
- Save the working sheet in browser LocalStorage.
- Create a shareable, read-only URL snapshot (no sign-in or backend).
- Print the call sheet or save it as PDF from the browser.
- Responsive layout for phones and desktops.

## Run locally

You need Node.js installed.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Tests and production build

```bash
npm test
npm run build
npm run preview
```

## Storage and sharing notes

Your editable sheet is saved only in the current browser. A shared URL contains a snapshot of the sheet in its URL hash. The recipient can open the link without signing in, but cannot edit the original sheet. Anyone who has the link can view its contents, so do not put private information in a public share link.

## Deployment

Push this repository to GitHub, then import it into Netlify or Vercel.

- Build command: `npm run build`
- Publish/output directory: `dist`

No environment variables are required.

## AI tools disclosure

Suggested disclosure (edit to match what you actually did): "I used ChatGPT to help plan the feature set, scaffold parts of the implementation and troubleshoot. I reviewed and tested the app, and made manual changes to the UI and application behaviour."

## Scope and next steps

Kept out of scope: user accounts, cloud database, multi-user editing and AI scene-list parsing.

Possible next steps: add editable existing scene/cast entries, validate overlapping call times, and optionally add a plain-text scene-list importer.


## Date and time validation

- The shoot date picker blocks dates before the visitor's local today.
- If the shoot date is today, general call, scene times and cast call times cannot be earlier than the current local time.
- For a future shoot date, any time of day can be selected.
- The form validates these rules again when submitted, rather than relying only on browser input restrictions.
