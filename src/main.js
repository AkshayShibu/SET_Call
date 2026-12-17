import "./style.css";
import { loadStore, saveStore } from "./storage.js";
import {
  sortByTime, encodeSheet, decodeSheet, normalizeSheet, blankSheet,
  localDateValue, timeToMinutes, sheetTitle, hasDuplicateScene
} from "./utils.js";

// ---------- State ----------
const params = new URLSearchParams(location.hash.slice(1));
let sharedMode = false;
let store = null;
let sheet = null;

if (params.has("sheet")) {
  try {
    const shared = normalizeSheet(decodeSheet(params.get("sheet")));
    if (shared) {
      sheet = shared;
      sharedMode = true;
    }
  } catch {
    // Invalid or edited share link: fall back to the saved sheets.
  }
}

if (!sharedMode) {
  store = loadStore();
  sheet = store.sheets.find((s) => s.id === store.activeId);
}

let activeTab = sharedMode ? "preview" : "edit";
let noticeMessage = "";
let noticeType = "info";
let shareUrl = "";
let drafts = {};            // unsaved form values, kept across re-renders
let editing = { scene: null, cast: null };

const app = document.querySelector("#app");

// ---------- Helpers ----------
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function timeLabel(value) {
  if (timeToMinutes(value) === Infinity) return "Not set";
  const [hours, minutes] = value.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour = hours % 12 || 12;
  return `${hour}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

function dateLabel(value) {
  if (!value) return "Date not set";
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const blank = (value) => !String(value ?? "").trim();
const draft = (form, key, fallback = "") => escapeHtml(drafts[form]?.[key] ?? fallback);
const sheetName = (s) => s.production || "Untitled production";

function persist() {
  if (sharedMode) return true;
  store.activeId = sheet.id;
  return saveStore(store);
}

function notify(message, type = "info") {
  noticeMessage = message;
  noticeType = type;
  render();
}

// Save, then show a success message (or an error if the browser refused to save).
function saved(message) {
  if (persist()) notify(message, "success");
  else notify("Could not save in this browser (storage is full or blocked). Changes will be lost when you close this page.", "error");
}

function resetUiState() {
  drafts = {};
  editing = { scene: null, cast: null };
  noticeMessage = "";
  shareUrl = "";
}

// "Save as PDF" uses the page title as the file name, so each project gets its own.
let originalTitle = document.title;
window.addEventListener("beforeprint", () => {
  originalTitle = document.title;
  document.title = sheetTitle(sheet);
});
window.addEventListener("afterprint", () => {
  document.title = originalTitle;
});

// Opening a different share link in the same tab only changes the hash.
window.addEventListener("hashchange", () => location.reload());

// ---------- Render ----------
function render() {
  const scenes = sortByTime(sheet.scenes, "time");
  const cast = sortByTime(sheet.cast, "callTime");

  app.innerHTML = `
    <header class="topbar">
      <a class="brand" href="#" aria-label="SetCall home">
        <span class="brand-mark">S</span>
        <span>SetCall</span>
      </a>
      <span class="topbar-note">YOUR DAILY PRODUCTION PLANNER</span>
      <span class="status">
        <span class="status-dot"></span>
        ${sharedMode ? "SHARED VIEW" : "SAVED IN THIS BROWSER"}
      </span>
    </header>

    <main class="shell">
      <section class="intro">
        <div class="intro-copy">
          <p class="eyebrow"><span class="eyebrow-line"></span>PRODUCTION WORKSPACE</p>
          <h1>Make every<br><em>minute count.</em></h1>
          <p class="sub">Everything your cast and crew need for a smooth shoot day.</p>
        </div>
        <div class="date-chip">
          <span class="chip-icon">◷</span>
          <div>
            <span class="chip-label">YOUR SHOOT DAY</span>
            <strong>${escapeHtml(dateLabel(sheet.shoot.date))}</strong>
          </div>
        </div>
      </section>

      ${sharedMode ? `<div class="notice info">You're viewing a shared call sheet. This copy is read-only.</div>` : ""}
      ${noticeMessage
        ? `<div id="notice-message" class="notice ${noticeType}" role="status">${escapeHtml(noticeMessage)}</div>`
        : ""}

      ${sharedMode ? "" : renderProjects()}

      ${sharedMode ? "" : `
      <nav class="tabs" aria-label="Main navigation">
        <button class="${activeTab === "edit" ? "active" : ""}" data-tab="edit">
          <span class="tab-number"></span><span>Edit your sheet</span>
        </button>
        <button class="${activeTab === "preview" ? "active" : ""}" data-tab="preview">
          <span class="tab-number"></span><span>Preview & share</span>
        </button>
      </nav>`}

      ${activeTab === "edit" && !sharedMode ? renderEditor(scenes, cast) : renderPreview(scenes, cast)}
    </main>

    <footer>
      <span class="footer-brand">SETCALL</span>
      <span>Less scrambling. More shooting.</span>
      <span class="footer-right">MADE FOR THE SET</span>
    </footer>
  `;

  bindEvents();
}

// One chip per call sheet, so several projects can be opened, previewed and printed separately.
function renderProjects() {
  return `
    <section class="projects" aria-label="Your call sheets">
      <div class="project-list">
        ${store.sheets.map((s) => `
          <button class="project-chip ${s.id === sheet.id ? "active" : ""}" data-project="${escapeHtml(s.id)}">
            <strong>${escapeHtml(sheetName(s))}</strong>
            <span>${escapeHtml(s.shoot.date || "No date")}</span>
          </button>`).join("")}
        <button class="project-chip project-new" id="new-sheet">＋ New call sheet</button>
      </div>
      <button class="link-button" id="delete-sheet">Delete this call sheet</button>
    </section>`;
}

function renderEditor(scenes, cast) {
  const today = localDateValue();
  const dateMin = sheet.shoot.date && sheet.shoot.date < today ? sheet.shoot.date : today;
  const editScene = sheet.scenes.find((s) => s.id === editing.scene);
  const editCast = sheet.cast.find((c) => c.id === editing.cast);

  return `
    <section class="section-intro">
      <div>
        <p class="eyebrow">LET'S SET THE SCENE</p>
        <h2>Build your call sheet</h2>
        <p>Fill in the day, add the scenes, then add the people who need to be there.</p>
      </div>
      <div class="completion-pill">
        <span class="completion-dot"></span>
        ${plural(scenes.length + cast.length, "item", "items")} added
      </div>
    </section>

    <section class="editor-grid">
      <div class="panel shoot-panel">
        <div class="panel-heading">
          <div class="heading-icon">✦</div>
          <div class="heading-copy">
            <p class="eyebrow">STEP 01</p>
            <h2>Shoot details</h2>
            <span>Set the basics for this production day.</span>
          </div>
        </div>

        <form id="shoot-form" data-draft="shoot" class="form-grid">
          <label class="full">
            Production name
            <span class="optional">OPTIONAL</span>
            <input name="production" placeholder="e.g. Project Name" value="${draft("shoot", "production", sheet.production)}">
          </label>

          <label>
            Shoot date
            <input type="date" name="date" min="${dateMin}" value="${draft("shoot", "date", sheet.shoot.date)}" required>
            <small>Choose today or a future date.</small>
          </label>

          <label>
            General call time
            <input type="time" name="generalCall" value="${draft("shoot", "generalCall", sheet.shoot.generalCall)}" required>
            <small>When the main crew should arrive.</small>
          </label>

          <label class="full">
            Shoot location
            <input name="location" placeholder="Venue, address or location name" value="${draft("shoot", "location", sheet.shoot.location)}" required>
            <small>Use a location everyone can recognise.</small>
          </label>

          <button class="button button-dark full" type="submit">Save shoot details <span>→</span></button>
        </form>
      </div>

      <div class="panel">
        <div class="panel-heading">
          <div class="heading-icon lavender">▤</div>
          <div class="heading-copy">
            <p class="eyebrow">STEP 02</p>
            <h2>Scene schedule</h2>
            <span>What are you filming, and when?</span>
          </div>
          <span class="count">${scenes.length === 1 ? "1 SCENE" : `${scenes.length} SCENES`}</span>
        </div>

        <form id="scene-form" data-draft="scene" class="stack-form">
          <div class="form-grid">
            <label>
              Scene number
              <input name="number" placeholder="e.g. 01" value="${draft("scene", "number", editScene?.number)}" required>
            </label>
            <label>
              Scheduled time
              <input name="time" type="time" value="${draft("scene", "time", editScene?.time)}" required>
              <small>Planned start time.</small>
            </label>
            <label class="full">
              Scene description
              <input name="description" placeholder="Briefly describe what happens..." value="${draft("scene", "description", editScene?.description)}" required>
            </label>
          </div>
          <div class="form-actions">
            <button class="button button-outline add-button" type="submit">
              <span class="plus">${editScene ? "✓" : "＋"}</span> ${editScene ? "Save scene" : "Add a scene"}
            </button>
            ${editScene ? `<button class="button button-outline" type="button" data-cancel="scene">Cancel</button>` : ""}
          </div>
        </form>

        <div class="entry-list">
          ${scenes.length
            ? scenes.map((s) => `
              <div class="entry">
                <div class="entry-time">${timeLabel(s.time)}</div>
                <div class="entry-main">
                  <strong>Scene ${escapeHtml(s.number)}</strong>
                  <span>${escapeHtml(s.description)}</span>
                </div>
                <button class="edit" data-edit-scene="${escapeHtml(s.id)}" aria-label="Edit scene" title="Edit scene">✎</button>
                <button class="remove" data-remove-scene="${escapeHtml(s.id)}" aria-label="Remove scene" title="Remove scene">×</button>
              </div>`).join("")
            : `<div class="empty-state">
                 <span class="empty-icon">▤</span>
                 <strong>Your scene list is empty</strong>
                 <span>Add your first scene above. It'll appear here in time order.</span>
               </div>`}
        </div>
      </div>

      <div class="panel full-panel">
        <div class="panel-heading">
          <div class="heading-icon peach">♙</div>
          <div class="heading-copy">
            <p class="eyebrow">STEP 03</p>
            <h2>Cast call times</h2>
            <span>Let each performer know when they're needed.</span>
          </div>
          <span class="count">${cast.length === 1 ? "1 PERSON" : `${cast.length} PEOPLE`}</span>
        </div>

        <form id="cast-form" data-draft="cast" class="cast-form">
          <label>
            Actor name
            <input name="name" placeholder="e.g. Alex Morgan" value="${draft("cast", "name", editCast?.name)}" required>
          </label>
          <label>
            Character
            <input name="character" placeholder="e.g. The lead" value="${draft("cast", "character", editCast?.character)}" required>
          </label>
          <label>
            Call time
            <input name="callTime" type="time" value="${draft("cast", "callTime", editCast?.callTime)}" required>
            <small>When this actor should arrive.</small>
          </label>
          <button class="button button-dark" type="submit"><span>${editCast ? "✓" : "＋"}</span> ${editCast ? "Save cast" : "Add cast"}</button>
          ${editCast ? `<button class="button button-outline" type="button" data-cancel="cast">Cancel</button>` : ""}
        </form>

        <div class="cast-list">
          ${cast.length
            ? cast.map((c) => `
              <div class="cast-row">
                <div class="avatar">${escapeHtml((c.name || "?").trim().charAt(0).toUpperCase())}</div>
                <div class="entry-main">
                  <strong>${escapeHtml(c.name)}</strong>
                  <span>${escapeHtml(c.character)}</span>
                </div>
                <strong class="cast-time">${timeLabel(c.callTime)}</strong>
                <button class="edit" data-edit-cast="${escapeHtml(c.id)}" aria-label="Edit cast member" title="Edit cast member">✎</button>
                <button class="remove" data-remove-cast="${escapeHtml(c.id)}" aria-label="Remove cast member" title="Remove cast member">×</button>
              </div>`).join("")
            : `<div class="empty-state compact">
                 <span class="empty-icon">♙</span>
                 <strong>No cast added yet</strong>
                 <span>Add actors and their individual arrival times.</span>
               </div>`}
        </div>
      </div>
    </section>

    <section class="action-bar">
      <div class="action-icon">✦</div>
      <div class="action-copy">
        <strong>Your call sheet is taking shape.</strong>
        <span>Preview the full schedule, then share it with your team.</span>
      </div>
      <button class="button button-accent" data-tab="preview">Preview call sheet <span>→</span></button>
    </section>
  `;
}

function renderPreview(scenes, cast) {
  return `
    <section class="preview-wrap">
      <div class="preview-actions">
        <div>
          <p class="eyebrow">ALL TOGETHER NOW</p>
          <h2>Your daily call sheet</h2>
          <p>One clear plan for everyone on set.</p>
        </div>
        <div class="button-row">
          <button class="button button-outline" id="print-btn">↧ Print / Save PDF</button>
          <button class="button button-dark" id="share-btn">↗ ${sharedMode ? "Copy shared link" : "Create share link"}</button>
        </div>
      </div>

      ${shareUrl ? `
        <div class="share-fallback">
          <label>Copy this link manually:
            <input id="share-url" readonly value="${escapeHtml(shareUrl)}">
          </label>
        </div>` : ""}

      <article class="sheet" id="print-area">
        <div class="sheet-head">
          <div>
            <p class="sheet-kicker">DAILY PRODUCTION CALL SHEET</p>
            <h2>${escapeHtml(sheetName(sheet))}</h2>
            <p>${escapeHtml(dateLabel(sheet.shoot.date))}</p>
          </div>
          <div class="general-call">
            <span>GENERAL CALL</span>
            <strong>${timeLabel(sheet.shoot.generalCall)}</strong>
          </div>
        </div>

        <div class="location-strip">
          <span>⌖ &nbsp; SHOOT LOCATION</span>
          <strong>${escapeHtml(sheet.shoot.location || "Location not set")}</strong>
        </div>

        <div class="sheet-columns">
          <section>
            <div class="sheet-section-title">
              <span>01</span><h3>Scene schedule</h3>
              <small>${plural(scenes.length, "scene", "scenes")}</small>
            </div>
            ${scenes.length
              ? scenes.map((s) => `
                <div class="schedule-row">
                  <time>${timeLabel(s.time)}</time>
                  <div>
                    <strong>Scene ${escapeHtml(s.number)}</strong>
                    <p>${escapeHtml(s.description)}</p>
                  </div>
                </div>`).join("")
              : `<p class="empty">No scenes scheduled.</p>`}
          </section>

          <section>
            <div class="sheet-section-title">
              <span>02</span><h3>Cast call times</h3>
              <small>${plural(cast.length, "person", "people")}</small>
            </div>
            ${cast.length
              ? cast.map((c) => `
                <div class="schedule-row">
                  <time>${timeLabel(c.callTime)}</time>
                  <div>
                    <strong>${escapeHtml(c.name)}</strong>
                    <p>${escapeHtml(c.character)}</p>
                  </div>
                </div>`).join("")
              : `<p class="empty">No cast listed.</p>`}
          </section>
        </div>

        <div class="sheet-foot">
          <span>PLEASE ARRIVE READY AT YOUR CALL TIME.</span>
          <span>SETCALL / ${escapeHtml(sheet.production || "PRODUCTION")}</span>
        </div>
      </article>

      <p class="share-help">
        Your share link is a read-only snapshot of this call sheet. Anyone with the link can open it without signing in.
      </p>
    </section>
  `;
}

// ---------- Events ----------
function bindEvents() {
  // Remember unsaved form values so re-renders never wipe what the user typed.
  app.querySelectorAll("form[data-draft]").forEach((form) => {
    form.addEventListener("input", () => {
      drafts[form.dataset.draft] = Object.fromEntries(new FormData(form));
    });
  });

  app.querySelectorAll("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      activeTab = button.dataset.tab;
      noticeMessage = "";
      render();
    });
  });

  // Projects
  app.querySelectorAll("[data-project]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.project === sheet.id) return;
      sheet = store.sheets.find((s) => s.id === button.dataset.project) || sheet;
      store.activeId = sheet.id;
      resetUiState();
      persist();
      render();
    });
  });

  app.querySelector("#new-sheet")?.addEventListener("click", () => {
    sheet = blankSheet();
    store.sheets.push(sheet);
    activeTab = "edit";
    resetUiState();
    saved("New call sheet created. Fill in the shoot details.");
  });

  app.querySelector("#delete-sheet")?.addEventListener("click", () => {
    if (!confirm(`Delete "${sheetName(sheet)}"? This cannot be undone.`)) return;
    store.sheets = store.sheets.filter((s) => s.id !== sheet.id);
    if (!store.sheets.length) store.sheets.push(blankSheet());
    sheet = store.sheets[0];
    activeTab = "edit";
    resetUiState();
    saved("Call sheet deleted.");
  });

  // Shoot details
  app.querySelector("#shoot-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const date = data.get("date");
    const location = String(data.get("location")).trim();

    if (!date) return notify("Please choose a shoot date.", "error");
    // A date that is already saved may stay (e.g. editing a past shoot), but new dates can't be in the past.
    if (date < localDateValue() && date !== sheet.shoot.date) {
      return notify("Please choose today or a future shoot date.", "error");
    }
    if (!location) return notify("Please enter the shoot location.", "error");
    if (timeToMinutes(data.get("generalCall")) === Infinity) {
      return notify("Please enter a valid general call time.", "error");
    }

    sheet.production = String(data.get("production")).trim();
    sheet.shoot = { date, location, generalCall: data.get("generalCall") };
    delete drafts.shoot;
    saved("Shoot details saved.");
  });

  // Add / update scene
  app.querySelector("#scene-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const number = String(data.get("number")).trim();
    const description = String(data.get("description")).trim();
    const time = data.get("time");

    if (blank(number) || blank(description)) return notify("Scene number and description are required.", "error");
    if (timeToMinutes(time) === Infinity) return notify("Please enter a valid scene time.", "error");
    if (hasDuplicateScene(sheet.scenes, number, editing.scene || "")) {
      return notify(`Scene ${number} already exists. Use a different number or edit the existing scene.`, "error");
    }

    const existing = sheet.scenes.find((s) => s.id === editing.scene);
    if (existing) {
      Object.assign(existing, { number, description, time });
    } else {
      sheet.scenes.push({ id: crypto.randomUUID(), number, description, time });
    }

    const message = existing ? "Scene updated." : "Scene added to your schedule.";
    editing.scene = null;
    delete drafts.scene;
    saved(message);
  });

  // Add / update cast
  app.querySelector("#cast-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name")).trim();
    const character = String(data.get("character")).trim();
    const callTime = data.get("callTime");

    if (blank(name) || blank(character)) return notify("Actor name and character are required.", "error");
    if (timeToMinutes(callTime) === Infinity) return notify("Please enter a valid cast call time.", "error");

    const existing = sheet.cast.find((c) => c.id === editing.cast);
    if (existing) {
      Object.assign(existing, { name, character, callTime });
    } else {
      sheet.cast.push({ id: crypto.randomUUID(), name, character, callTime });
    }

    const message = existing ? "Cast member updated." : "Cast member added.";
    editing.cast = null;
    delete drafts.cast;
    saved(message);
  });

  // Edit / cancel
  app.querySelectorAll("[data-edit-scene]").forEach((button) => {
    button.addEventListener("click", () => {
      editing.scene = button.dataset.editScene;
      delete drafts.scene;
      noticeMessage = "";
      render();
      app.querySelector("#scene-form")?.scrollIntoView({ block: "center" });
    });
  });

  app.querySelectorAll("[data-edit-cast]").forEach((button) => {
    button.addEventListener("click", () => {
      editing.cast = button.dataset.editCast;
      delete drafts.cast;
      noticeMessage = "";
      render();
      app.querySelector("#cast-form")?.scrollIntoView({ block: "center" });
    });
  });

  app.querySelectorAll("[data-cancel]").forEach((button) => {
    button.addEventListener("click", () => {
      editing[button.dataset.cancel] = null;
      delete drafts[button.dataset.cancel];
      render();
    });
  });

  // Remove
  app.querySelectorAll("[data-remove-scene]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.removeScene;
      sheet.scenes = sheet.scenes.filter((item) => item.id !== id);
      if (editing.scene === id) editing.scene = null;
      saved("Scene removed.");
    });
  });

  app.querySelectorAll("[data-remove-cast]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.removeCast;
      sheet.cast = sheet.cast.filter((item) => item.id !== id);
      if (editing.cast === id) editing.cast = null;
      saved("Cast member removed.");
    });
  });

  // Print / Save PDF (prints only the open call sheet)
  app.querySelector("#print-btn")?.addEventListener("click", () => window.print());

  // Create or copy share link
  app.querySelector("#share-btn")?.addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}#sheet=${encodeSheet(sheet)}`;
    const long = url.length > 2000
      ? " This link is very long, so some chat apps may cut it off. Try sending it by email instead."
      : "";

    try {
      await navigator.clipboard.writeText(url);
      shareUrl = "";
      noticeMessage = `Share link copied. Anyone with this link can view this call sheet.${long}`;
      noticeType = long ? "info" : "success";
    } catch {
      shareUrl = url;
      noticeMessage = `Could not copy automatically. Copy the link below.${long}`;
      noticeType = "info";
    }

    if (sharedMode) {
      // Notices are hidden in shared mode; show the manual link instead.
      render();
      return;
    }
    render();
    app.querySelector("#share-url")?.select();
  });
}

render();
