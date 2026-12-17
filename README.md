# SetCall

A tiny, mobile-friendly film production call sheet builder.

## Features

- Enter production name, shoot date, location and general call time.
- Keep several call sheets (one per project/day), each with its own preview, PDF and share link.
- Add, edit and remove scenes and cast members.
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

Push this repository to GitHub, then import it into Netlify or Vercel. The included GitHub Pages workflow builds with the repository name as the base path automatically.

- Build command: `npm run build`
- Publish/output directory: `dist`

No environment variables are required.

## AI tools disclosure

Suggested disclosure (edit to match what you actually did): "I used ChatGPT to help plan the feature set, scaffold parts of the implementation and troubleshoot. I reviewed and tested the app, and made manual changes to the UI and application behaviour."

## Scope and next steps

Kept out of scope: user accounts, cloud database, multi-user editing and AI scene-list parsing.

Possible next steps: validate overlapping call times, and optionally add a plain-text scene-list importer.


## Call sheets, dates and times

- Each call sheet is saved separately in the browser. Pick one with the chips above the tabs; Preview, Print/Save PDF and Create share link always use the open sheet.
- The PDF file name is `<production> - <date> - Call Sheet`, so two projects never share a file name.
- New shoot dates cannot be in the past. Times are not restricted, because a call sheet is a planning document and the shoot day itself is when times are most likely to have passed.
- Scene numbers must be unique within a call sheet. Times are sorted by real clock time.
- Data from share links and browser storage is validated before use, and bad data falls back to the saved sheets instead of crashing.
