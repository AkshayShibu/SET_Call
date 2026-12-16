
import "./style.css";
import { saveSheet, loadSheet } from "./storage.js";
import { sortByTime, encodeSheet, decodeSheet, validSheet } from "./utils.js";

// Date and time helpers
function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function minimumTimeForDate(dateValue) {
  const now = new Date();

  if (dateValue !== localDateValue(now)) {
    return "";
  }

  // Round up to the next minute.
  now.setSeconds(0, 0);
  now.setMinutes(now.getMinutes() + 1);

  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function isValidTime(dateValue, timeValue) {
  if (!dateValue || !timeValue) return false;

  const today = localDateValue();

  if (dateValue < today) return false;
  if (dateValue > today) return true;

  const [hours, minutes] = timeValue.split(":").map(Number);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return false;
  }

  const selected = new Date();
  selected.setHours(hours, minutes, 0, 0);

  return selected.getTime() > Date.now();
}

// Default call sheet
const blankSheet = () => ({
  production: "",
  shoot: {
    date: localDateValue(),
    location: "",
    generalCall: ""
  },
  scenes: [],
  cast: []
});

// Load shared call sheet if a share link is opened
const params = new URLSearchParams(location.hash.slice(1));

let sharedMode = false;
let sheet = blankSheet();

if (params.has("sheet")) {
  try {
    const shared = decodeSheet(params.get("sheet"));

    if (validSheet(shared)) {
      sheet = shared;
      sharedMode = true;
    }
  } catch {
    // Invalid or edited share URL:
    // fall back to the locally saved sheet.
  }
}

if (!sharedMode) {
  sheet = loadSheet() || blankSheet();
}

// App state
let activeTab = "edit";
let noticeMessage = "";
let noticeType = "info";
let timeRefreshInterval;

const app = document.querySelector("#app");

// Escape HTML to prevent user-entered content
// from being interpreted as HTML.
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// Convert 24-hour time to 12-hour display.
function timeLabel(value) {
  if (!value) return "Not set";

  const [hours, minutes] = value.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour = hours % 12 || 12;

  return `${hour}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

// Format date for display.
function dateLabel(value) {
  if (!value) return "Date not set";

  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

// Save the call sheet locally.
function persist() {
  if (!sharedMode) {
    saveSheet(sheet);
  }
}

// Show notification messages.
function showNotice(message, type = "info") {
  noticeMessage = message;
  noticeType = type;

  const existing = app.querySelector("#notice-message");

  if (existing) {
    existing.className = `notice ${type}`;
    existing.textContent = message;
  } else {
    render();
  }
}

// Render the application.
function render() {
  const scenes = sortByTime(sheet.scenes, "time");
  const cast = sortByTime(sheet.cast, "callTime");

  const minTime = minimumTimeForDate(sheet.shoot.date);
  const minDate = localDateValue();

  app.innerHTML = `
    <header class="topbar">
      <a class="brand" href="#" aria-label="SetCall home">
        <span class="brand-mark">CS</span>
        <span>Call Sheet</span>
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
          <p class="eyebrow">
            <span class="eyebrow-line"></span>
            PRODUCTION WORKSPACE
          </p>

          <h1>Make every<br><em>minute count.</em></h1>

          <p class="sub">
            Everything your cast and crew need for a smooth shoot day.
          </p>
        </div>

        <div class="date-chip">
          <span class="chip-icon">◷</span>
          <div>
            <span class="chip-label">YOUR SHOOT DAY</span>
            <strong>${escapeHtml(dateLabel(sheet.shoot.date))}</strong>
          </div>
        </div>
      </section>

      ${sharedMode
        ? `<div class="notice info">You're viewing a shared call sheet. This copy is read-only.</div>`
        : ""
      }

      ${noticeMessage && !sharedMode
        ? `<div id="notice-message" class="notice ${noticeType}">${escapeHtml(noticeMessage)}</div>`
        : ""
      }

      <nav class="tabs" aria-label="Main navigation">
        <button class="${activeTab === "edit" ? "active" : ""}" data-tab="edit">
          <span class="tab-number"></span>
          <span>Edit your sheet</span>
        </button>

        <button class="${activeTab === "preview" ? "active" : ""}" data-tab="preview">
          <span class="tab-number"></span>
          <span>Preview & share</span>
        </button>
      </nav>

      ${
        activeTab === "edit"
          ? renderEditor(
              sortByTime(sheet.scenes, "time"),
              sortByTime(sheet.cast, "callTime"),
              minDate,
              minTime
            )
          : renderPreview(scenes, cast)
      }
    </main>

    <footer>
      <span class="footer-brand">SETCALL</span>
      <span>Less scrambling. More shooting.</span>
      <span class="footer-right">MADE FOR THE SET</span>
    </footer>
  `;

  bindEvents();
}

// Editor screen
function renderEditor(scenes, cast, minDate, minTime) {
  const disabled = sharedMode ? "disabled" : "";

  return `
    <section class="section-intro">
      <div>
        <p class="eyebrow">LET'S SET THE SCENE</p>
        <h2>Build your call sheet</h2>
        <p>Fill in the day, add the scenes, then add the people who need to be there.</p>
      </div>

      <div class="completion-pill">
        <span class="completion-dot"></span>
        ${scenes.length + cast.length} items added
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

        <form id="shoot-form" class="form-grid">
          <label class="full">
            Production name
            <span class="optional">OPTIONAL</span>
            <input
              name="production"
              placeholder="e.g. Project Name"
              value="${escapeHtml(sheet.production)}"
              ${disabled}
            >
          </label>

          <label>
            Shoot date
            <input
              type="date"
              name="date"
              min="${minDate}"
              value="${escapeHtml(sheet.shoot.date)}"
              required
              ${disabled}
            >
            <small>Choose today or a future date.</small>
          </label>

          <label>
            General call time
            <input
              type="time"
              name="generalCall"
              min="${minTime}"
              value="${escapeHtml(sheet.shoot.generalCall)}"
              required
              ${disabled}
            >
            <small>When the main crew should arrive.</small>
          </label>

          <label class="full">
            Shoot location
            <input
              name="location"
              placeholder="Venue, address or location name"
              value="${escapeHtml(sheet.shoot.location)}"
              required
              ${disabled}
            >
            <small>Use a location everyone can recognise.</small>
          </label>

          ${
            sharedMode
              ? ""
              : `<button class="button button-dark full" type="submit">
                   Save shoot details <span>→</span>
                 </button>`
          }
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
          <span class="count">
            ${scenes.length} ${scenes.length === 1 ? "SCENE" : "SCENES"}
          </span>
        </div>

        ${
          sharedMode
            ? ""
            : `<form id="scene-form" class="stack-form">
                <div class="form-grid">
                  <label>
                    Scene number
                    <input name="number" placeholder="e.g. 01" required>
                  </label>

                  <label>
                    Scheduled time
                    <input name="time" type="time" min="${minTime}" required>
                    <small>Planned start time.</small>
                  </label>

                  <label class="full">
                    Scene description
                    <input
                      name="description"
                      placeholder="Briefly describe what happens..."
                      required
                    >
                  </label>
                </div>

                <button class="button button-outline add-button" type="submit">
                  <span class="plus">＋</span> Add a scene
                </button>
              </form>`
        }

        <div class="entry-list">
          ${
            scenes.length
              ? scenes.map((s) => `
                  <div class="entry">
                    <div class="entry-time">${timeLabel(s.time)}</div>

                    <div class="entry-main">
                      <strong>Scene ${escapeHtml(s.number)}</strong>
                      <span>${escapeHtml(s.description)}</span>
                    </div>

                    ${
                      sharedMode
                        ? ""
                        : `<button
                             class="remove"
                             data-remove-scene="${s.id}"
                             aria-label="Remove scene"
                             title="Remove scene"
                           >×</button>`
                    }
                  </div>
                `).join("")
              : `<div class="empty-state">
                   <span class="empty-icon">▤</span>
                   <strong>Your scene list is empty</strong>
                   <span>Add your first scene above. It'll appear here in time order.</span>
                 </div>`
          }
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

          <span class="count">
            ${cast.length} ${cast.length === 1 ? "PERSON" : "PEOPLE"}
          </span>
        </div>

        ${
          sharedMode
            ? ""
            : `<form id="cast-form" class="cast-form">
                <label>
                  Actor name
                  <input name="name" placeholder="e.g. Alex Morgan" required>
                </label>

                <label>
                  Character
                  <input name="character" placeholder="e.g. The lead" required>
                </label>

                <label>
                  Call time
                  <input name="callTime" type="time" min="${minTime}" required>
                  <small>When this actor should arrive.</small>
                </label>

                <button class="button button-dark" type="submit">
                  <span>＋</span> Add cast
                </button>
              </form>`
        }

        <div class="cast-list">
          ${
            cast.length
              ? cast.map((c) => `
                  <div class="cast-row">
                    <div class="avatar">
                      ${escapeHtml((c.name || "?").trim().charAt(0).toUpperCase())}
                    </div>

                    <div class="entry-main">
                      <strong>${escapeHtml(c.name)}</strong>
                      <span>${escapeHtml(c.character)}</span>
                    </div>

                    <strong class="cast-time">${timeLabel(c.callTime)}</strong>

                    ${
                      sharedMode
                        ? ""
                        : `<button
                             class="remove"
                             data-remove-cast="${c.id}"
                             aria-label="Remove cast member"
                             title="Remove cast member"
                           >×</button>`
                    }
                  </div>
                `).join("")
              : `<div class="empty-state compact">
                   <span class="empty-icon">♙</span>
                   <strong>No cast added yet</strong>
                   <span>Add actors and their individual arrival times.</span>
                 </div>`
          }
        </div>
      </div>
    </section>

    <section class="action-bar">
      <div class="action-icon">✦</div>

      <div class="action-copy">
        <strong>Your call sheet is taking shape.</strong>
        <span>Preview the full schedule, then share it with your team.</span>
      </div>

      <button class="button button-accent" data-tab="preview">
        Preview call sheet <span>→</span>
      </button>
    </section>
  `;
}

// Preview screen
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
          <button class="button button-outline" id="print-btn">
            ↧ Print / Save PDF
          </button>

          <button class="button button-dark" id="share-btn">
            ↗ ${sharedMode ? "Copy shared link" : "Create share link"}
          </button>
        </div>
      </div>

      <article class="sheet" id="print-area">
        <div class="sheet-head">
          <div>
            <p class="sheet-kicker">DAILY PRODUCTION CALL SHEET</p>
            <h2>${escapeHtml(sheet.production || "Untitled production")}</h2>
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
              <span>01</span>
              <h3>Scene schedule</h3>
              <small>${scenes.length} scenes</small>
            </div>

            ${
              scenes.length
                ? scenes.map((s) => `
                    <div class="schedule-row">
                      <time>${timeLabel(s.time)}</time>
                      <div>
                        <strong>Scene ${escapeHtml(s.number)}</strong>
                        <p>${escapeHtml(s.description)}</p>
                      </div>
                    </div>
                  `).join("")
                : `<p class="empty">No scenes scheduled.</p>`
            }
          </section>

          <section>
            <div class="sheet-section-title">
              <span>02</span>
              <h3>Cast call times</h3>
              <small>${cast.length} people</small>
            </div>

            ${
              cast.length
                ? cast.map((c) => `
                    <div class="schedule-row">
                      <time>${timeLabel(c.callTime)}</time>
                      <div>
                        <strong>${escapeHtml(c.name)}</strong>
                        <p>${escapeHtml(c.character)}</p>
                      </div>
                    </div>
                  `).join("")
                : `<p class="empty">No cast listed.</p>`
            }
          </section>
        </div>

        <div class="sheet-foot">
          <span>PLEASE ARRIVE READY AT YOUR CALL TIME.</span>
          <span>SETCALL / ${escapeHtml(sheet.production || "PRODUCTION")}</span>
        </div>
      </article>

      <p class="share-help">
        Your share link is a read-only snapshot. Anyone with the link can open it without signing in.
      </p>
    </section>
  `;
}

// Attach all event handlers
function bindEvents() {
  // Clear the previous timer whenever render() runs.
  if (timeRefreshInterval) {
    clearInterval(timeRefreshInterval);
    timeRefreshInterval = undefined;
  }

  // Tab navigation
  app.querySelectorAll("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      activeTab = button.dataset.tab;
      noticeMessage = "";
      render();
    });
  });

  const shootForm = app.querySelector("#shoot-form");
  const dateInput = shootForm?.querySelector('[name="date"]');

  // Refresh date and time restrictions.
  function refreshTimeRestrictions() {
    if (!shootForm || !dateInput) return;

    const today = localDateValue();

    // Prevent selecting a date before today.
    dateInput.min = today;

    const shootDate = dateInput.value;
    const minTime = minimumTimeForDate(shootDate);

    const general = shootForm.querySelector('[name="generalCall"]');

    if (general) {
      general.min = minTime;

      if (
        general.value &&
        !isValidTime(shootDate, general.value)
      ) {
        general.value = "";
      }
    }

    // Update scene and cast time restrictions.
    app.querySelectorAll(
      '#scene-form [name="time"], #cast-form [name="callTime"]'
    ).forEach((input) => {
      input.min = minTime;

      if (
        input.value &&
        !isValidTime(shootDate, input.value)
      ) {
        input.value = "";
      }
    });
  }

  // Update restrictions when the shoot date changes.
  dateInput?.addEventListener("change", refreshTimeRestrictions);

  // Recheck restrictions when the user interacts with the form.
  shootForm?.addEventListener("focusin", refreshTimeRestrictions);
  shootForm?.addEventListener("click", refreshTimeRestrictions);

  // Run once immediately and then every 10 seconds.
  if (shootForm) {
    refreshTimeRestrictions();
    timeRefreshInterval = setInterval(refreshTimeRestrictions, 10000);
  }

  // Save shoot details
  shootForm?.addEventListener("submit", (event) => {
    event.preventDefault();

    const data = new FormData(shootForm);

    const date = data.get("date");
    const generalCall = data.get("generalCall");

    if (date < localDateValue()) {
      return showNotice(
        "Please choose today or a future shoot date.",
        "error"
      );
    }

    if (!isValidTime(date, generalCall)) {
      return showNotice(
        "General call time must be in the future.",
        "error"
      );
    }

    sheet.production = data.get("production").trim();

    sheet.shoot = {
      date,
      location: data.get("location").trim(),
      generalCall
    };

    persist();

    noticeMessage = "Shoot details saved.";
    noticeType = "success";

    render();
  });

  // Add scene
  app.querySelector("#scene-form")?.addEventListener("submit", (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);

    const time = data.get("time");

    if (sheet.shoot.date < localDateValue()) {
      return showNotice(
        "The shoot date is in the past. Update the shoot details first.",
        "error"
      );
    }

    if (!isValidTime(sheet.shoot.date, time)) {
      return showNotice(
        "Scene time must be in the future.",
        "error"
      );
    }

    sheet.scenes.push({
      id: crypto.randomUUID(),
      number: data.get("number").trim(),
      description: data.get("description").trim(),
      time
    });

    persist();

    noticeMessage = "Scene added to your schedule.";
    noticeType = "success";

    render();
  });

  // Add cast member
  app.querySelector("#cast-form")?.addEventListener("submit", (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);

    const callTime = data.get("callTime");

    if (sheet.shoot.date < localDateValue()) {
      return showNotice(
        "The shoot date is in the past. Update the shoot details first.",
        "error"
      );
    }

    if (!isValidTime(sheet.shoot.date, callTime)) {
      return showNotice(
        "Cast call time must be in the future.",
        "error"
      );
    }

    sheet.cast.push({
      id: crypto.randomUUID(),
      name: data.get("name").trim(),
      character: data.get("character").trim(),
      callTime
    });

    persist();

    noticeMessage = "Cast member added.";
    noticeType = "success";

    render();
  });

  // Remove scene
  app.querySelectorAll("[data-remove-scene]").forEach((button) => {
    button.addEventListener("click", () => {
      sheet.scenes = sheet.scenes.filter(
        (item) => item.id !== button.dataset.removeScene
      );

      persist();
      render();
    });
  });

  // Remove cast member
  app.querySelectorAll("[data-remove-cast]").forEach((button) => {
    button.addEventListener("click", () => {
      sheet.cast = sheet.cast.filter(
        (item) => item.id !== button.dataset.removeCast
      );

      persist();
      render();
    });
  });

  // Print / Save PDF
  app.querySelector("#print-btn")?.addEventListener("click", () => {
    window.print();
  });

  // Create or copy share link
  app.querySelector("#share-btn")?.addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}#sheet=${encodeSheet(sheet)}`;

    try {
      await navigator.clipboard.writeText(url);

      showNotice(
        "Share link copied. Anyone with this link can view this call sheet.",
        "success"
      );
    } catch {
      prompt("Copy this share link:", url);
    }
  });
}

// Initial render
render();
