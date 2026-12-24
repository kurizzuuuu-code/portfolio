/* ============================================================
   KURIZU — interactions
   Renders content from js/site.config.js, then wires up the
   desktop: filters, case studies, search, reel, sound, clocks.
   No dependencies, no build step.
   ============================================================ */
(() => {
  "use strict";

  const config = window.KURIZU;
  if (!config) {
    console.error("KURIZU config not found — check js/site.config.js");
    return;
  }

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  const esc = (value) =>
    String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[ch]);

  const icon = (name, cls = "") =>
    `<svg class="icon${cls ? ` ${cls}` : ""}" aria-hidden="true"><use href="#i-${esc(name)}"/></svg>`;

  const pad = (n) => String(n).padStart(2, "0");
  const projectById = (id) => config.projects.find((project) => project.id === id);

  /* ---------- scroll lock (menus + dialogs) ---------- */
  let scrollLocks = 0;
  function lockScroll() {
    if (scrollLocks === 0) document.body.style.overflow = "hidden";
    scrollLocks += 1;
  }
  function unlockScroll() {
    scrollLocks = Math.max(0, scrollLocks - 1);
    if (scrollLocks === 0) document.body.style.overflow = "";
  }

  /* ---------- toast ---------- */
  let toastTimer = 0;
  function toast(message) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove("is-visible"), 2400);
  }

  /* ============================================================
     8-BIT RETRO WEB AUDIO SFX SYNTHESIZER
     ============================================================ */
  let sfxEnabled = true;
  let audioCtx = null;

  try {
    const savedSfx = window.localStorage.getItem("kurizu.sfx");
    if (savedSfx !== null) sfxEnabled = savedSfx === "true";
  } catch (_) {}

  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  const IS_ROOM_MIRROR = window.location.search.indexOf("room_mirror=1") !== -1;
  function playSfx(kind = "click", force = false) {
    if (IS_ROOM_MIRROR) return;
    if (!sfxEnabled && !force) return;
    const ctx = getAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "click") {
      osc.type = "square";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.045);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.055);
    } else if (kind === "hover") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.018, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.start(now);
      osc.stop(now + 0.028);
    } else if (kind === "pop") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.095);
    } else if (kind === "coin") {
      osc.type = "square";
      osc.frequency.setValueAtTime(987.77, now); // B5
      osc.frequency.setValueAtTime(1318.51, now + 0.06); // E6
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (kind === "powerup") {
      osc.type = "square";
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      });
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (kind === "error") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.linearRampToValueAtTime(130, now + 0.14);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.16);
    }
  }
  const playUiSfx = playSfx;

  function updateSfxUI() {
    const btn = $("#sfxToggle");
    if (!btn) return;
    btn.setAttribute("aria-pressed", String(sfxEnabled));
    btn.classList.toggle("is-off", !sfxEnabled);
    const label = btn.querySelector(".sfx-label");
    if (label) label.textContent = sfxEnabled ? "sfx on" : "sfx off";
  }

  function initSfx() {
    updateSfxUI();
    $("#sfxToggle")?.addEventListener("click", () => {
      sfxEnabled = !sfxEnabled;
      try { window.localStorage.setItem("kurizu.sfx", String(sfxEnabled)); } catch (_) {}
      updateSfxUI();
      if (sfxEnabled) playSfx("coin");
      toast(sfxEnabled ? "8-bit UI sounds on ♪" : "8-bit UI sounds muted");
    });

    // Global subtle click & hover sound delegation
    document.addEventListener("pointerdown", (e) => {
      const target = e.target.closest("button, a, .project-card, .chip-list li, [data-term-cmd], .pet-chip");
      if (target && target.id !== "sfxToggle") {
        playSfx("click");
      }
    }, { passive: true });
  }

  /* ============================================================
     SOCIALS + LINKS
     ============================================================ */
  function renderSocials() {
    const ids = new Set(["youtube", "github", "instagram", "tiktok"]);

    $$("[data-socials]").forEach((slot) => {
      const kind = slot.dataset.socials;

      slot.innerHTML = config.socials.map((social) => {
        const symbol = ids.has(social.id) ? social.id : "globe";
        const url = esc(social.url);
        const label = esc(social.label);
        const handle = esc(social.handle);

        if (kind === "rows") {
          return `<a class="social-row" data-social="${esc(social.id)}" href="${url}" target="_blank" rel="noopener" aria-label="${label} — ${handle}">
            <span class="social-row__icon">${icon(symbol)}</span>
            <span class="social-row__label">${label}</span>
            <span class="social-row__handle">${handle}</span>
            ${icon("arrow-ur", "social-row__arrow")}
          </a>`;
        }

        if (kind === "menu") {
          return `<a class="mobile-social" href="${url}" target="_blank" rel="noopener">
            ${icon(symbol)}<span>${label}</span>
          </a>`;
        }

        if (kind === "icons") {
          return `<a class="social-icon" href="${url}" target="_blank" rel="noopener" aria-label="${label} — ${handle}" title="${label}">${icon(symbol)}</a>`;
        }

        if (kind === "footer") {
          return `<a class="footer__social" href="${url}" target="_blank" rel="noopener">${label}<span>${handle}</span></a>`;
        }

        return "";
      }).join("");
    });
  }

  function renderWebsiteLinks() {
    $$("[data-website]").forEach((link) => {
      link.href = config.website.url;
      link.title = config.website.url;
    });
    $$("[data-website-label]").forEach((el) => { el.textContent = config.website.label; });
    $$("[data-website-label-small]").forEach((el) => { el.textContent = config.website.label; });
  }

  function renderKofiLinks() {
    const donate = config.donate;
    if (!donate || !donate.url) return;

    $$("[data-kofi]").forEach((link) => {
      link.href = donate.url;
      link.target = "_blank";
      link.rel = "noopener";
      link.title = `support me on ${donate.label || "ko-fi"}`;
      link.setAttribute("aria-label", `Support me on ${donate.label || "Ko-fi"}`);
      const label = link.querySelector("[data-kofi-label]");
      if (label && donate.label) label.textContent = donate.label;
    });
  }

  function renderContactActions() {
    const slot = $("#contactActions");
    if (!slot) return;

    const copy = {
      instagram: "DM me on Instagram",
      youtube: "watch on YouTube",
      tiktok: "catch me on TikTok",
      github: "stalk my GitHub",
      email: "send a real email",
    };
    const order = ["instagram", "youtube", "tiktok", "github"];
    const socials = order
      .map((id) => config.socials.find((social) => social.id === id))
      .filter(Boolean);

    let html = "";

    if (config.email) {
      html += `<a class="contact-action" data-social="email" href="mailto:${esc(config.email)}">
        <span class="contact-action__icon">${icon("mail")}</span>
        <span class="contact-action__text"><strong>${esc(copy.email)}</strong><span>${esc(config.email)}</span></span>
        ${icon("arrow-ur", "contact-action__arrow")}
      </a>`;
    }

    html += socials.map((social) => {
      const symbol = ["youtube", "github", "instagram", "tiktok"].includes(social.id) ? social.id : "globe";
      return `<a class="contact-action" data-social="${esc(social.id)}" href="${esc(social.url)}" target="_blank" rel="noopener">
        <span class="contact-action__icon">${icon(symbol)}</span>
        <span class="contact-action__text"><strong>${esc(copy[social.id] || `find me on ${social.label}`)}</strong><span>${esc(social.handle)}</span></span>
        ${icon("arrow-ur", "contact-action__arrow")}
      </a>`;
    }).join("");

    slot.innerHTML = html;
  }

  function renderAvailability() {
    $$("[data-availability]").forEach((el) => {
      el.textContent = config.available ? config.availability : "heads down, building";
    });
  }

  /* ============================================================
     PROJECTS
     ============================================================ */
  const state = { category: "all", view: "grid", skill: "" };

  function filteredProjects() {
    return config.projects.filter((project) => {
      const catMatch = state.category === "all" || project.category === state.category;
      const skillMatch = !state.skill || (project.tags || []).some((t) => t.toLowerCase().includes(state.skill.toLowerCase()));
      return catMatch && skillMatch;
    });
  }

  function renderCategories() {
    const slot = $("#categoryList");
    if (!slot) return;

    slot.innerHTML = config.categories.map((category) => {
      const count = category.id === "all"
        ? config.projects.length
        : config.projects.filter((project) => project.category === category.id).length;
      const active = category.id === state.category;
      return `<button type="button" class="category${active ? " is-active" : ""}" data-category="${esc(category.id)}" aria-pressed="${active}">
        <span class="category__icon">${icon(category.icon || "folder")}</span>
        <span class="category__label">${esc(category.label)}</span>
        <span class="category__count">${count}</span>
      </button>`;
    }).join("");
  }

  function renderProjects() {
    const slot = $("#projectsGrid");
    if (!slot) return;

    slot.innerHTML = config.projects.map((project) => {
      const tags = (project.tags || []).slice(0, 3).map((tag) => `<li>${esc(tag)}</li>`).join("");
      const progress = /progress/i.test(project.status || "");
      return `<article class="project-card" data-id="${esc(project.id)}" data-category="${esc(project.category)}" tabindex="0" role="button" aria-label="Open ${esc(project.title)} case study">
        <div class="project-card__media">
          <img src="${esc(project.image)}" alt="${esc(project.imageAlt || project.title)}" width="640" height="420" loading="lazy">
          <span class="project-card__badge${project.isNew ? " project-card__badge--new" : ""}">${project.isNew ? "✦ NEW" : project.featured ? "★ featured" : esc(project.year)}</span>
          <span class="project-card__open">open case study ${icon("arrow-ur")}</span>
        </div>
        <div class="project-card__body">
          <div class="project-card__top">
            <span class="project-card__cat">${esc(project.categoryLabel)}</span>
            <span class="project-card__year">${esc(project.year)}</span>
          </div>
          <h3>${esc(project.title)}<span class="project-card__sub">${esc(project.subtitle)}</span></h3>
          <p class="project-card__blurb">${esc(project.blurb)}</p>
          <ul class="project-card__tags" aria-label="Tools">${tags}</ul>
          <div class="project-card__foot">
            <span class="project-card__status${progress ? " is-progress" : ""}">${esc(project.status)}</span>
            <span class="project-card__rating" data-rating-badge="${esc(project.id)}" title="Community star rating">☆ rate</span>
            <span class="project-card__more">read more +</span>
          </div>
        </div>
        <span class="project-card__glare" aria-hidden="true"></span>
      </article>`;
    }).join("");

    applyFilter(state.category, true);
  }

  function renderFeaturedMini() {
    const slot = $("#featuredMini");
    if (!slot) return;

    const items = config.projects.filter((project) => project.mini).slice(0, 3);
    const fallback = items.length ? items : config.projects.slice(0, 3);

    slot.innerHTML = fallback.map((project) => `<a class="featured-mini__item" href="#project-${esc(project.id)}" data-project="${esc(project.id)}" aria-label="Open ${esc(project.title)}">
      <img src="${esc(project.image)}" alt="" width="64" height="64" loading="lazy">
      <span class="featured-mini__text">
        <strong>${esc(project.title)}</strong>
        <span>${esc(project.categoryLabel)}</span>
      </span>
      ${icon("arrow-ur")}
    </a>`).join("");
  }

  function renderVideoLinks() {
    const slot = $("#videoLinks");
    if (!slot) return;

    slot.innerHTML = config.videoLinks.map((video) => {
      const thumb = `<span class="video-card__thumb">
        <img src="${esc(video.art)}" alt="" loading="lazy">
        <span class="video-card__play">${icon("play")}</span>
        <span class="video-card__kicker">${esc(video.kicker)}</span>
      </span>`;
      const body = `<span class="video-card__body">
        <strong>${esc(video.title)}</strong>
        <span>${esc(video.note)}</span>
        <span class="video-card__watch">${video.project ? "open the showcase" : "watch on youtube"} ${icon("arrow-ur")}</span>
      </span>`;

      if (video.project) {
        return `<button type="button" class="video-card" data-project="${esc(video.project)}" aria-label="Open ${esc(video.title)}">
          ${thumb}${body}
        </button>`;
      }

      return `<a class="video-card" href="${esc(video.url)}" target="_blank" rel="noopener">
        ${thumb}${body}
      </a>`;
    }).join("");
  }

  function applyFilter(categoryId, initial = false) {
    state.category = categoryId;
    const projects = filteredProjects();
    const visibleIds = new Set(projects.map((p) => p.id));
    const cards = $$("#projectsGrid .project-card");

    cards.forEach((card) => {
      const show = visibleIds.has(card.dataset.id);
      card.classList.toggle("is-hidden", !show);
    });

    $$("#categoryList .category").forEach((button) => {
      const active = button.dataset.category === categoryId;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    $$("#toolkitChips button[data-skill]").forEach((chip) => {
      const active = state.skill !== "" && chip.dataset.skill === state.skill;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });

    const category = config.categories.find((item) => item.id === categoryId);
    const baseLabel = category ? category.label : "everything";
    const label = state.skill ? `${baseLabel} · ${state.skill}` : baseLabel;

    const countEl = $("#resultCount");
    if (countEl) countEl.textContent = `${projects.length} ${projects.length === 1 ? "item" : "items"}`;

    const breadcrumb = $("#breadcrumbCurrent");
    if (breadcrumb) breadcrumb.textContent = label;

    let empty = $("#projectsGrid .projects-empty");
    if (!projects.length && !empty) {
      empty = document.createElement("p");
      empty.className = "projects-empty";
      empty.innerHTML = "nothing in this folder yet<span>try another filter or click a category on the left ♡</span>";
      $("#projectsGrid")?.append(empty);
    } else if (projects.length && empty) {
      empty.remove();
    }

    if (!initial && (categoryId !== "all" || state.skill) && projects.length) {
      const explorer = $(".explorer");
      if (explorer && window.innerWidth < 860) {
        explorer.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      }
    }
  }

  function setView(view) {
    state.view = view;
    $("#projectsGrid")?.classList.toggle("is-list", view === "list");
    $$(".view-btn").forEach((button) => {
      const active = button.dataset.view === view;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  /* ============================================================
     DIALOGS
     ============================================================ */
  const projectDialog = $("#projectDialog");
  const lightbox = $("#lightbox");
  const kurizuGateDialog = $("#kurizuGateDialog");

  function openDialog(dialog) {
    if (!dialog || typeof dialog.showModal !== "function") return false;
    if (!dialog.open) {
      dialog.showModal();
      lockScroll();
    }
    return true;
  }

  [projectDialog, lightbox, kurizuGateDialog].forEach((dialog) => {
    if (!dialog) return;
    dialog.addEventListener("close", unlockScroll);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });

  /* every close button (case study + lightbox) closes its dialog */
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-close-dialog]");
    if (!button) return;
    const dialog = button.closest("dialog");
    if (dialog && typeof dialog.close === "function" && dialog.open) dialog.close();
  });

  let currentCaseGallery = [];

  function caseStudyMarkup(project) {
    const progress = /progress/i.test(project.status || "");
    const highlights = (project.highlights || []).map((item) => `<li>${esc(item)}</li>`).join("");
    const tags = (project.tags || []).map((tag) => `<li>${esc(tag)}</li>`).join("");
    const gallery = (project.gallery || []).map((src, index) =>
      `<img src="${esc(src)}" alt="${esc(project.title)} preview ${index + 1}" data-case-image="${index}" loading="lazy">`
    ).join("");
    const links = (project.links || []).map((link) => {
      const cls = `btn btn--small${link.primary ? " btn--primary" : ""}`;
      if (link.download) {
        return `<a class="${cls}" href="${esc(link.url)}" download="${esc(link.download)}">${icon(link.icon || "download")}${esc(link.label)}</a>`;
      }
      return `<a class="${cls}" href="${esc(link.url)}" target="_blank" rel="noopener">${icon(link.icon || "external")}${esc(link.label)}</a>`;
    }).join("");
    const videos = project.videos && project.videos.length
      ? project.videos
      : project.video
        ? [project.video]
        : [];
    const videoMarkup = videos.map((video) => `<figure class="case__video">
          <video src="${esc(video.src)}" poster="${esc(video.poster)}" controls playsinline preload="none" aria-label="${esc(video.label || `${project.title} showcase`)}"></video>
          ${videos.length > 1 && video.label ? `<figcaption>${esc(video.label)}</figcaption>` : ""}
        </figure>`).join("");

    const compareMarkup = project.id === "pixify" && (project.gallery || []).length >= 2
      ? `<div class="case__section">
          <h3>${icon("sparkle")} interactive before / after inspector</h3>
          <div class="case__compare" id="caseCompare" style="--split: 50%;">
            <img class="case__compare-img case__compare-img--after" src="${esc(project.gallery[1])}" alt="Vector / SVG output">
            <div class="case__compare-before">
              <img class="case__compare-img" src="${esc(project.gallery[0])}" alt="Pixel grid detection">
            </div>
            <div class="case__compare-handle" aria-hidden="true"><span>↔</span></div>
            <span class="case__compare-tag case__compare-tag--l">pixel cleaner</span>
            <span class="case__compare-tag case__compare-tag--r">SVG vectorizer</span>
            <input type="range" class="case__compare-range" id="caseCompareRange" min="5" max="95" value="50" aria-label="Compare pixel cleaner and SVG vectorizer modes">
          </div>
        </div>`
      : "";

    const devlogs = Array.isArray(project.devlogs) ? project.devlogs : [];
    const devlogsMarkup = devlogs.length
      ? `<div class="case__section case__devlogs">
          <div class="case__devlogs-head">
            <h3>${icon("terminal")} devlog.txt · version history</h3>
            <span class="case__devlogs-count">${devlogs.length} ${devlogs.length === 1 ? "release" : "releases"}</span>
          </div>
          <div class="devlog-timeline">
            ${devlogs.map((entry, idx) => {
              const addedItems = Array.isArray(entry.added) ? entry.added : [];
              const changedItems = Array.isArray(entry.changed) ? entry.changed : [];
              return `<article class="devlog-entry${idx === 0 ? " is-latest" : ""}">
                <header class="devlog-entry__head">
                  <span class="devlog-entry__ver">${esc(entry.version || "v1.0")}</span>
                  ${entry.tag ? `<span class="devlog-entry__tag">${esc(entry.tag)}</span>` : ""}
                  ${entry.title ? `<strong class="devlog-entry__title">${esc(entry.title)}</strong>` : ""}
                </header>
                <div class="devlog-entry__body">
                  ${addedItems.length ? `<div class="devlog-group devlog-group--added">
                    <span class="devlog-badge devlog-badge--added">+ WHAT WAS ADDED</span>
                    <ul class="devlog-list">
                      ${addedItems.map((it) => `<li>${esc(it)}</li>`).join("")}
                    </ul>
                  </div>` : ""}
                  ${changedItems.length ? `<div class="devlog-group devlog-group--changed">
                    <span class="devlog-badge devlog-badge--changed">~ WHAT CHANGED / FIXED</span>
                    <ul class="devlog-list">
                      ${changedItems.map((it) => `<li>${esc(it)}</li>`).join("")}
                    </ul>
                  </div>` : ""}
                </div>
              </article>`;
            }).join("")}
          </div>
        </div>`
      : "";

    return `<div class="case__hero">
        <div class="case__hero-tilt">
          <img class="case__hero-img" src="${esc(project.image)}" alt="${esc(project.imageAlt || project.title)}">
          <span class="case__hero-shade" aria-hidden="true"></span>
          <div class="case__hero-text">
            <span class="case__kicker">${esc(project.categoryLabel)} · ${esc(project.year)}</span>
            <h2 id="projectDialogTitle">${esc(project.title)}</h2>
            <p>${esc(project.subtitle)}</p>
          </div>
        </div>
        <span class="case__hero-glare" aria-hidden="true"></span>
      </div>
      <div class="case__body">
        <div class="case__meta">
          <span>${esc(project.categoryLabel)}</span>
          <span>${esc(project.year)}</span>
          <span class="is-status">${esc(project.status)}</span>
        </div>
        <p class="case__summary">${esc(project.description || project.blurb)}</p>
        ${project.play ? `<div class="case__playbar">
          <div class="case__playbar-text">
            <strong>playable right here</strong>
            <span>three lanes · endless trail · keyboard or touch</span>
          </div>
          <button type="button" class="btn btn--small btn--primary" data-play-game>${icon("gamepad")} play the game</button>
        </div>` : ""}
        ${project.extensionInstallNote && links ? `<div class="case__playbar case__downloadbar">
          <div class="case__playbar-text">
            <strong>grab ${esc(project.title)} + browser extension</strong>
            <span>Windows desktop app + Chrome/Edge &amp; Firefox extension .zips</span>
          </div>
          <div class="case__downloadbar-actions">${links}</div>
        </div>` : ""}
        ${compareMarkup}
        ${videos.length ? `<div class="case__section">
          <h3>${icon("play")} ${videos.length > 1 ? "watch the videos" : "watch the showcase"}</h3>
          <div class="case__videos">${videoMarkup}</div>
        </div>` : ""}
        ${highlights ? `<div class="case__section">
          <h3>${icon("sparkle")} what makes it tick</h3>
          <ul class="case__list">${highlights}</ul>
        </div>` : ""}
        ${devlogsMarkup}
        ${gallery ? `<div class="case__section">
          <h3>${icon("folder")} screens & sprites</h3>
          <div class="case__gallery">${gallery}</div>
        </div>` : ""}
        <div class="case__section">
          <h3>${icon("puzzle")} built with</h3>
          <ul class="case__tags">${tags}</ul>
        </div>
        <div class="case__section">
          <h3>${icon("external")} find &amp; download it</h3>
          ${links ? `<div class="case__links">${links}</div>` : `<p class="case__note">${progress ? "still baking — ask me for a build ♡" : "source lives on my laptop (or in a folder named final_final_v3). ask me about it ♡"}</p>`}
          ${project.extensionInstallNote ? `<p class="case__ext-note">${esc(project.extensionInstallNote)}</p>` : ""}
        </div>
        <div class="case__section case__reviews" id="caseReviews" data-review-project="${esc(project.id)}">
          <div class="case-reviews__head">
            <h3>${icon("star")} ratings &amp; comments</h3>
            <div class="case-reviews__summary" id="caseReviewSummary">
              <span class="case-reviews__avg" id="caseReviewAvg">—</span>
              <span class="case-reviews__stars-display" id="caseReviewStarsDisplay" aria-hidden="true">☆☆☆☆☆</span>
              <span class="case-reviews__count" id="caseReviewCount">be the first to rate ♡</span>
            </div>
          </div>
          <form class="case-reviews__form" id="caseReviewForm" novalidate>
            <div class="case-reviews__picker-row">
              <span class="case-reviews__label">your rating:</span>
              <div class="star-picker" id="caseStarPicker" role="radiogroup" aria-label="Rate this project from 1 to 5 stars">
                ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-picker__btn" data-star="${n}" aria-label="${n} star${n > 1 ? "s" : ""}" aria-checked="false" role="radio">★</button>`).join("")}
              </div>
              <span class="case-reviews__picked-text" id="caseStarText">click a star</span>
            </div>
            <div class="case-reviews__inputs">
              <div class="review-admin-identity" id="caseReviewAdminIdentity" hidden>
                <img src="assets/sprites/avatar-still.webp" alt="kurizu" width="34" height="34">
                <div>
                  <strong>kurizu<span>.exe</span> <span class="review-badge--op">★ admin</span></strong>
                  <span>commenting as kurizu</span>
                </div>
              </div>
              <input type="text" id="caseReviewName" class="case-reviews__input" aria-label="Your name (optional)" placeholder="your name (optional)" maxlength="24" autocomplete="nickname">
              <textarea id="caseReviewText" class="case-reviews__textarea" aria-label="Comment or feedback on ${esc(project.title)}" placeholder="leave a comment or feedback on ${esc(project.title)}..." maxlength="400" rows="3"></textarea>
            </div>
            <div class="case-reviews__actions">
              <span class="case-reviews__char" id="caseReviewChar">0 / 400</span>
              <span class="case-reviews__status" id="caseReviewStatus" aria-live="polite"></span>
              <button type="submit" class="btn btn--small btn--primary" id="caseReviewSubmit">post review ★</button>
            </div>
          </form>
          <div class="case-reviews__toolbar">
            <span class="case-reviews__toolbar-info" id="caseCommentsToolbarInfo">comments</span>
            <label class="case-reviews__sort">
              <span>sort</span>
              <select id="caseReviewSort" class="case-reviews__sort-select" aria-label="Sort comments">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="highest">Highest rated</option>
                <option value="lowest">Lowest rated</option>
                <option value="most_replies">Most replies</option>
                <option value="status">Fixed / Not Fixed first</option>
              </select>
            </label>
          </div>
          <div class="case-reviews__list" id="caseCommentsList">
            <p class="case-reviews__empty">loading comments…</p>
          </div>
        </div>
      </div>`;
  }

  function openProject(id, options = {}) {
    const project = projectById(id);
    if (!project) return;

    currentCaseGallery = (project.gallery || []).map((src, index) => ({
      image: src,
      title: `${project.title} · ${index + 1}`,
      meta: project.categoryLabel,
      alt: `${project.title} preview ${index + 1}`,
    }));

    const content = $("#projectContent");
    if (content) content.innerHTML = caseStudyMarkup(project);

    const compareEl = $("#caseCompare");
    const compareRange = $("#caseCompareRange");
    if (compareEl && compareRange) {
      compareRange.addEventListener("input", () => {
        compareEl.style.setProperty("--split", `${compareRange.value}%`);
      });
    }

    initCaseTilt();
    initCaseReviews(project.id);

    const fileTitle = (APP_EXTENSIONS[project.id] && APP_EXTENSIONS[project.id].file) || `${project.id}.exe`;
    const titleEl = $("#appWindowTitleText");
    if (titleEl) titleEl.textContent = fileTitle;
    const appWinInfo = managedWindows.get("app");
    if (appWinInfo) {
      appWinInfo.title = fileTitle;
      openDesktopWindow("app");
      const scroll = $("#projectContent");
      if (scroll) scroll.scrollTop = 0;
    } else if (openDialog(projectDialog)) {
      const scroll = $(".modal__scroll", projectDialog);
      if (scroll) scroll.scrollTop = 0;
    }

    if (options.hash !== false) {
      try {
        history.replaceState(null, "", `#project-${project.id}`);
      } catch (error) {
        /* file:// can refuse history changes — no big deal */
      }
    }
  }

  if (projectDialog) {
    projectDialog.addEventListener("close", () => {
      if (window.location.hash.startsWith("#project-")) {
        try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (error) { /* noop */ }
      }
      // a closed case-study video means the player gets its music back
      if (musicPausedForVideo) resumeMusicAfterVideo();
    });
  }

  /* ============================================================
     PARALLAX TICKET — tilt, depth and glare on cards + hero
     ============================================================ */
  const canTilt = finePointer && !reduceMotion;

  function createTilt(surface, options = {}) {
    const target = options.target || surface;
    const glare = options.glare ? surface.querySelector(options.glare) : null;
    const max = options.max == null ? 8 : options.max;
    const lift = options.lift == null ? 0 : options.lift;
    const scale = options.scale == null ? 1 : options.scale;
    const baseScale = options.baseScale == null ? 1 : options.baseScale;
    const ease = options.ease == null ? 0.16 : options.ease;
    const s = { tx: 0, ty: 0, x: 0, y: 0, lift: 0, tlift: 0, g: 0, tg: 0, gx: 50, gy: 30 };
    let raf = 0;
    let hover = false;

    function apply() {
      surface.style.setProperty("--tx", s.x.toFixed(4));
      surface.style.setProperty("--ty", s.y.toFixed(4));
      if (glare) {
        glare.style.opacity = s.g.toFixed(3);
        glare.style.setProperty("--gx", `${s.gx.toFixed(1)}%`);
        glare.style.setProperty("--gy", `${s.gy.toFixed(1)}%`);
      }
      const lr = lift ? Math.min(1, Math.max(0, s.lift / lift)) : 0;
      target.style.transform =
        `perspective(900px) rotateX(${(-s.y * max).toFixed(3)}deg) rotateY(${(s.x * max).toFixed(3)}deg)` +
        ` translateY(${(-lift * lr).toFixed(2)}px) scale(${(baseScale + (scale - 1) * lr).toFixed(4)})`;
    }

    function frame() {
      raf = 0;
      s.x += (s.tx - s.x) * ease;
      s.y += (s.ty - s.y) * ease;
      s.lift += (s.tlift - s.lift) * ease;
      s.g += (s.tg - s.g) * 0.12;
      apply();

      const settled =
        Math.abs(s.tx - s.x) < 0.0006 &&
        Math.abs(s.ty - s.y) < 0.0006 &&
        Math.abs(s.tlift - s.lift) < 0.01 &&
        Math.abs(s.tg - s.g) < 0.004;

      if (settled && !hover) {
        target.style.transform = "";
        surface.style.removeProperty("--tx");
        surface.style.removeProperty("--ty");
        if (glare) glare.style.opacity = "";
        surface.classList.remove("is-tilting");
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (!raf) raf = requestAnimationFrame(frame);
    }

    function track(event) {
      const rect = surface.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      s.tx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      s.ty = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
      s.gx = (s.tx + 1) * 50;
      s.gy = (s.ty + 1) * 50;
    }

    surface.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse") return;
      hover = true;
      surface.classList.add("is-tilting");
      s.tlift = lift;
      s.tg = glare ? 1 : 0;
      track(event);
      wake();
    });
    surface.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || !hover) return;
      track(event);
      wake();
    });
    surface.addEventListener("pointerleave", () => {
      hover = false;
      s.tx = 0;
      s.ty = 0;
      s.tlift = 0;
      s.tg = 0;
      wake();
    });
  }

  function initCardTilt() {
    if (!canTilt) return;
    document.documentElement.classList.add("tilt-js");
    $$("#projectsGrid .project-card").forEach((card) => {
      createTilt(card, { max: 7, lift: 5, scale: 1.02, glare: ".project-card__glare" });
    });
  }

  function initCaseTilt() {
    if (!canTilt) return;
    const hero = $("#projectContent .case__hero");
    if (!hero) return;
    createTilt(hero, {
      target: $(".case__hero-tilt", hero),
      max: 5,
      baseScale: 1.06,
      glare: ".case__hero-glare",
    });
  }

  /* ---------- gallery + lightbox ---------- */
  const galleryFilters = [
    { id: "all", label: "everything" },
    { id: "digital", label: "digital" },
    { id: "traditional", label: "traditional" },
    { id: "projects", label: "projects" },
  ];
  const galleryState = { filter: "all" };
  let galleryItems = config.gallery;
  let lightboxItems = config.gallery;
  let lightboxIndex = 0;

  const AUTO_ART_CATEGORIES = ["digital", "traditional"];
  const ART_IMAGE_RE = /\.(webp|png|jpe?g|gif|avif)$/i;
  const ART_FULL_SUFFIX_RE = /-full$/i;

  function encodeArtPath(category, filename) {
    return `assets/arts/${category}/${encodeURIComponent(filename)}`;
  }

  function decodeBasename(pathStr) {
    const clean = String(pathStr || "").split(/[?#]/)[0];
    const raw = clean.split("/").pop() || "";
    try {
      return decodeURIComponent(raw);
    } catch (_) {
      return raw;
    }
  }

  function fileKeyFromPath(pathStr) {
    return decodeBasename(pathStr).toLowerCase();
  }

  function stemKeyFromPath(pathStr) {
    return fileKeyFromPath(pathStr)
      .replace(/\.[^.]+$/, "")
      .replace(ART_FULL_SUFFIX_RE, "");
  }

  function formatArtTitle(filename) {
    const clean = decodeBasename(filename)
      .replace(/\.[^.]+$/, "")
      .replace(ART_FULL_SUFFIX_RE, "")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return clean || "untitled piece";
  }

  function groupRawArtFilenames(filenames) {
    const groups = new Map();
    for (const rawName of filenames) {
      const name = decodeBasename(rawName).trim();
      if (!name || name.startsWith(".") || !ART_IMAGE_RE.test(name)) continue;
      const stem = stemKeyFromPath(name);
      let group = groups.get(stem);
      if (!group) {
        group = { thumb: null, full: null };
        groups.set(stem, group);
      }
      const isFull = ART_FULL_SUFFIX_RE.test(name.replace(/\.[^.]+$/, ""));
      if (isFull) {
        if (!group.full) group.full = name;
      } else if (!group.thumb) {
        group.thumb = name;
      }
    }

    const entries = [];
    for (const group of groups.values()) {
      const file = group.thumb || group.full;
      if (!file) continue;
      entries.push({
        file,
        full: group.full && group.full !== file ? group.full : null,
        animated: /\.gif$/i.test(file),
      });
    }
    return entries;
  }

  function mergeAutoGalleryEntries(categoryData, options = {}) {
    if (!categoryData || typeof categoryData !== "object") return false;
    const pruneMissing = Boolean(options.pruneMissing);
    const current = Array.isArray(config.gallery) ? config.gallery : [];

    const existingByCat = new Map();
    const otherItems = [];
    for (const item of current) {
      const cat = item.category || "digital";
      if (AUTO_ART_CATEGORIES.includes(cat)) {
        if (!existingByCat.has(cat)) existingByCat.set(cat, []);
        existingByCat.get(cat).push(item);
      } else {
        otherItems.push(item);
      }
    }

    let changed = false;
    const rebuiltByCat = new Map();

    for (const cat of AUTO_ART_CATEGORIES) {
      const existingList = existingByCat.get(cat) || [];
      const incoming = Array.isArray(categoryData[cat]) ? categoryData[cat] : null;
      if (!incoming) {
        rebuiltByCat.set(cat, existingList);
        continue;
      }

      const incomingFileKeys = new Set();
      const incomingStemKeys = new Set();
      const incomingByKey = new Map();
      for (const entry of incoming) {
        if (!entry || !entry.file) continue;
        const fKey = fileKeyFromPath(entry.file);
        const sKey = stemKeyFromPath(entry.file);
        incomingFileKeys.add(fKey);
        incomingStemKeys.add(sKey);
        if (!incomingByKey.has(fKey)) incomingByKey.set(fKey, entry);
      }

      const seenExistingFiles = new Set();
      const seenExistingStems = new Set();
      const keptExisting = [];
      for (const item of existingList) {
        const fKey = fileKeyFromPath(item.image);
        const sKey = stemKeyFromPath(item.image);
        if (pruneMissing && incoming.length > 0 && !incomingFileKeys.has(fKey) && !incomingStemKeys.has(sKey)) {
          changed = true;
          continue;
        }
        seenExistingFiles.add(fKey);
        seenExistingStems.add(sKey);
        keptExisting.push(item);
      }

      const newItems = [];
      for (const entry of incoming) {
        if (!entry || !entry.file) continue;
        const fKey = fileKeyFromPath(entry.file);
        const sKey = stemKeyFromPath(entry.file);
        if (seenExistingFiles.has(fKey) || seenExistingStems.has(sKey)) continue;

        seenExistingFiles.add(fKey);
        seenExistingStems.add(sKey);
        const title = formatArtTitle(entry.file);
        const imagePath = encodeArtPath(cat, entry.file);
        const fullPath = entry.full ? encodeArtPath(cat, entry.full) : imagePath;
        const isTrad = cat === "traditional";
        newItems.push({
          image: imagePath,
          full: fullPath,
          title,
          meta: isTrad ? "traditional · sketchbook" : "digital art",
          alt: `${title} — ${isTrad ? "pencil drawing from the sketchbook" : "digital artwork"}`,
          category: cat,
          animated: Boolean(entry.animated || /\.gif$/i.test(entry.file)),
        });
      }

      if (newItems.length > 0) changed = true;
      rebuiltByCat.set(cat, [...newItems, ...keptExisting]);
    }

    if (!changed) return false;

    config.gallery = [
      ...(rebuiltByCat.get("digital") || []),
      ...(rebuiltByCat.get("traditional") || []),
      ...otherItems,
    ];
    renderGalleryFilters();
    renderGallery();
    return true;
  }

  async function scanLocalDirectoryArt(category) {
    const res = await fetch(`assets/arts/${category}/`, { cache: "no-cache" });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) return null;
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    const links = Array.from(doc.querySelectorAll("a[href]"));
    const filenames = [];
    for (const a of links) {
      const href = a.getAttribute("href") || "";
      if (!href || href.startsWith("?") || href.startsWith("#") || href === "../" || href.endsWith("/")) continue;
      const base = decodeBasename(href);
      if (ART_IMAGE_RE.test(base)) filenames.push(base);
    }
    if (!filenames.length) return null;
    return groupRawArtFilenames(filenames);
  }

  async function fetchGitHubArtFallback() {
    const CACHE_KEY = "kurizu.art.gh.v1";
    const CACHE_TTL = 5 * 60 * 1000;
    try {
      const raw = window.sessionStorage?.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Date.now() - parsed.ts < CACHE_TTL && parsed.data) {
          return parsed.data;
        }
      }
    } catch (_) {}

    const result = {};
    for (const cat of AUTO_ART_CATEGORIES) {
      try {
        const res = await fetch(
          `https://api.github.com/repos/kurizzuuuu-code/portfolio/contents/assets/arts/${cat}`,
          { headers: { Accept: "application/vnd.github+json" } }
        );
        if (!res.ok) continue;
        const list = await res.json();
        if (!Array.isArray(list)) continue;
        const names = list
          .filter((item) => item && item.type === "file" && ART_IMAGE_RE.test(item.name || ""))
          .map((item) => item.name);
        if (names.length) result[cat] = groupRawArtFilenames(names);
      } catch (_) {}
    }

    if (result.digital || result.traditional) {
      try {
        window.sessionStorage?.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: result }));
      } catch (_) {}
    }
    return result;
  }

  async function syncAutoGallery() {
    if (window.location.protocol === "file:") return;

    let manifestLoaded = false;
    try {
      const res = await fetch("assets/arts/manifest.json", { cache: "no-cache" });
      if (res.ok) {
        const data = await res.json();
        if (data && (Array.isArray(data.digital) || Array.isArray(data.traditional))) {
          manifestLoaded = true;
          mergeAutoGalleryEntries(data, { pruneMissing: true });
        }
      }
    } catch (_) {}

    const host = window.location.hostname;
    const isLocalHost = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
    if (isLocalHost) {
      try {
        const localData = {};
        const results = await Promise.all(AUTO_ART_CATEGORIES.map((cat) => scanLocalDirectoryArt(cat)));
        AUTO_ART_CATEGORIES.forEach((cat, idx) => {
          if (results[idx]) localData[cat] = results[idx];
        });
        if (localData.digital || localData.traditional) {
          mergeAutoGalleryEntries(localData, { pruneMissing: true });
        }
      } catch (_) {}
      return;
    }

    if (window.location.protocol.startsWith("http")) {
      try {
        const ghData = await fetchGitHubArtFallback();
        if (ghData && (ghData.digital || ghData.traditional)) {
          mergeAutoGalleryEntries(ghData, { pruneMissing: !manifestLoaded });
        }
      } catch (_) {}
    }
  }

  function filteredGallery() {
    return galleryState.filter === "all"
      ? config.gallery
      : config.gallery.filter((item) => (item.category || "digital") === galleryState.filter);
  }

  function renderGalleryFilters() {
    const slot = $("#galleryFilters");
    if (!slot) return;

    slot.innerHTML = galleryFilters.map((filter) => {
      const count = filter.id === "all"
        ? config.gallery.length
        : config.gallery.filter((item) => (item.category || "digital") === filter.id).length;
      const active = galleryState.filter === filter.id;
      return `<button type="button" class="gallery-filter${active ? " is-active" : ""}" data-gallery-filter="${esc(filter.id)}" aria-pressed="${active}">
        ${esc(filter.label)} <span>${count}</span>
      </button>`;
    }).join("");
  }

  function renderGallery() {
    const slot = $("#gallery");
    if (!slot) return;

    galleryItems = filteredGallery();
    slot.innerHTML = galleryItems.map((item, index) => `<button type="button" class="gallery__item" data-index="${index}" aria-label="View ${esc(item.title)}">
      <img src="${esc(item.image)}" alt="${esc(item.alt || item.title)}" loading="lazy">
      ${item.animated ? '<span class="gallery__badge">gif</span>' : ""}
      <span class="gallery__zoom">${icon("search")}</span>
      <span class="gallery__info">
        <strong>${esc(item.title)}</strong>
        <span>${esc(item.meta)}</span>
      </span>
    </button>`).join("");

    const count = $("#galleryCount");
    if (count) count.textContent = String(galleryItems.length);
  }

  function setGalleryFilter(id) {
    galleryState.filter = id;
    renderGalleryFilters();
    renderGallery();
  }

  $("#galleryFilters")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-gallery-filter]");
    if (!button) return;
    setGalleryFilter(button.dataset.galleryFilter);
  });

  function updateLightbox() {
    const item = lightboxItems[lightboxIndex];
    if (!item) return;

    const image = $("#lightboxImage");
    if (image) {
      image.src = item.full || item.image;
      image.alt = item.alt || item.title;
    }
    const title = $("#lightboxTitle");
    if (title) title.textContent = `${item.title} · ${lightboxIndex + 1}/${lightboxItems.length}`;
    const meta = $("#lightboxMeta");
    if (meta) meta.textContent = `${item.meta || "art"} · ${lightboxIndex + 1} of ${lightboxItems.length}`;
    const caption = $("#lightboxCaption");
    if (caption) caption.textContent = item.title;
  }

  function openLightbox(index, items) {
    if (Array.isArray(items) && items.length) lightboxItems = items;
    else lightboxItems = galleryItems;
    lightboxIndex = (index + lightboxItems.length) % lightboxItems.length;
    updateLightbox();
    openDialog(lightbox);
  }

  function stepLightbox(delta) {
    if (!lightboxItems.length) return;
    lightboxIndex = (lightboxIndex + delta + lightboxItems.length) % lightboxItems.length;
    updateLightbox();
  }

  $("#lightboxPrev")?.addEventListener("click", () => stepLightbox(-1));
  $("#lightboxNext")?.addEventListener("click", () => stepLightbox(1));

  if (lightbox) {
    lightbox.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") { event.preventDefault(); stepLightbox(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); stepLightbox(1); }
    });
  }

  /* ============================================================
     EVENT DELEGATION — projects / featured / gallery
     ============================================================ */
  function wireProjectOpeners() {
    $("#projectsGrid")?.addEventListener("click", (event) => {
      const card = event.target.closest(".project-card");
      if (card) openProject(card.dataset.id);
    });

    $("#projectsGrid")?.addEventListener("keydown", (event) => {
      const card = event.target.closest(".project-card");
      if (!card) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openProject(card.dataset.id);
      }
    });

    $("#featuredMini")?.addEventListener("click", (event) => {
      const link = event.target.closest("[data-project]");
      if (!link) return;
      event.preventDefault();
      openProject(link.dataset.project);
    });

    $("#videoLinks")?.addEventListener("click", (event) => {
      const card = event.target.closest("[data-project]");
      if (!card) return;
      openProject(card.dataset.project);
    });

    $("#gallery")?.addEventListener("click", (event) => {
      const item = event.target.closest(".gallery__item");
      if (!item) return;
      openLightbox(Number(item.dataset.index));
    });

    $("#projectContent")?.addEventListener("click", (event) => {
      const image = event.target.closest("[data-case-image]");
      if (!image || !currentCaseGallery.length) return;
      openLightbox(Number(image.dataset.caseImage), currentCaseGallery);
    });

    $("#categoryList")?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-category]");
      if (!btn) return;
      state.skill = "";
      applyFilter(btn.dataset.category);
    });

    $$(".view-btn").forEach((btn) => {
      btn.addEventListener("click", () => setView(btn.dataset.view));
    });

    $("#toolkitChips")?.addEventListener("click", (event) => {
      const chip = event.target.closest("button[data-skill]");
      if (!chip) return;
      const skill = chip.dataset.skill;
      state.skill = state.skill === skill ? "" : skill;
      applyFilter("all");
      if (state.skill) {
        toast(`filtering projects by ${state.skill} ✨`);
        $("#work")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      }
    });
  }

  /* ============================================================
     SHOWREEL
     ============================================================ */
  const reelWindow = $("#reel");
  const reelSlidesEl = $("#reelSlides");
  let reelIndex = 0;
  let reelPlaying = false;
  let reelTimer = 0;
  let reelProgress = 0;

  function setReel(index) {
    const slides = config.showreel.slides || [];
    if (!slides.length) return;

    reelIndex = (index + slides.length) % slides.length;
    reelProgress = 0;

    $$(".reel__slide", reelSlidesEl).forEach((slide, i) => {
      slide.classList.toggle("is-active", i === reelIndex);
    });
    $$(".reel__dot", $("#reelDots")).forEach((dot, i) => {
      dot.classList.toggle("is-active", i === reelIndex);
      dot.setAttribute("aria-label", `Show slide ${i + 1}: ${slides[i].kicker}`);
    });

    const slide = slides[reelIndex];
    const kicker = $("#reelKicker");
    const title = $("#reelTitle");
    const counter = $("#reelCounter");
    const bar = $("#reelProgress");
    if (kicker) kicker.textContent = slide.kicker;
    if (title) title.textContent = slide.caption;
    if (counter) counter.textContent = `${pad(reelIndex + 1)} / ${pad(slides.length)}`;
    if (bar) bar.style.width = "0%";
  }

  function buildReel() {
    if (!reelSlidesEl) return;
    const slides = config.showreel.slides || [];
    const dots = $("#reelDots");

    reelSlidesEl.innerHTML = slides.map((slide, i) => `<figure class="reel__slide${i === 0 ? " is-active" : ""}">
      <img src="${esc(slide.image)}" alt="${esc(slide.caption || slide.kicker)}" ${i > 0 ? 'loading="lazy"' : ""}>
    </figure>`).join("");

    if (dots) {
      dots.innerHTML = slides.map((slide, i) =>
        `<button type="button" class="reel__dot${i === 0 ? " is-active" : ""}" data-slide="${i}" aria-label="Show slide ${i + 1}: ${esc(slide.kicker)}"></button>`
      ).join("");
    }

    setReel(0);
  }

  function setReelPlaying(playing) {
    if (!reelWindow) return;
    if (playing === reelPlaying) return;
    reelPlaying = playing;

    reelWindow.classList.toggle("is-playing", playing);
    const toggle = $("#reelToggle");
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(playing));
      toggle.setAttribute("aria-label", playing ? "Pause showreel" : "Play showreel");
    }
    const label = $(".reel__play-label");
    if (label) label.textContent = playing ? "pause reel" : "play reel";
    const badge = $("#reelState");
    if (badge) badge.textContent = playing ? "playing" : "paused";

    window.clearInterval(reelTimer);
    if (playing) {
      reelProgress = 0;
      reelTimer = window.setInterval(() => {
        const slides = config.showreel.slides || [];
        if (!slides.length) return;
        reelProgress += (80 / 4600) * 100;
        if (reelProgress >= 100) {
          setReel(reelIndex + 1);
        } else {
          const bar = $("#reelProgress");
          if (bar) bar.style.width = `${Math.min(100, reelProgress)}%`;
        }
      }, 80);
    }
  }

  $("#reelToggle")?.addEventListener("click", () => setReelPlaying(!reelPlaying));
  $("#reelStageBtn")?.addEventListener("click", () => setReel(reelIndex + 1));
  $("#reelDots")?.addEventListener("click", (event) => {
    const dot = event.target.closest("[data-slide]");
    if (!dot) return;
    setReel(Number(dot.dataset.slide));
    if (reelPlaying) setReelPlaying(false);
  });
  $$("[data-start-reel]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      $("#media")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
      window.setTimeout(() => setReelPlaying(true), reduceMotion ? 120 : 520);
    });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && reelPlaying) setReelPlaying(false);
  });

  /* ============================================================
     SEARCH
     ============================================================ */
  const searchForm = $("#siteSearchForm");
  const searchWrap = searchForm ? searchForm.closest(".search") : null;
  const searchInput = $("#siteSearch");
  const searchResults = $("#searchResults");
  const searchCloseBtn = $("#searchClose");
  let searchActive = -1;

  const sectionIndex = [
    { id: "about", title: "about me", sub: "the human behind the pixels", icon: "heart", href: "#about" },
    { id: "work", title: "selected work", sub: "projects, apps & experiments", icon: "folder", href: "#work" },
    { id: "arcade", title: "the arcade", sub: "play do not stop — forest run", icon: "gamepad", href: "#arcade" },
    { id: "media", title: "motion & art", sub: "the showreel and the gallery", icon: "play", href: "#media" },
    { id: "contact", title: "say hi", sub: "collabs, commissions & nice people", icon: "mail", href: "#contact" },
  ];

  const categoryIcons = { web: "globe", desktop: "desktop", games: "gamepad", mobile: "phone", extension: "puzzle" };

  function searchIndex() {
    return [
      ...sectionIndex.map((section) => ({ ...section, type: "section", haystack: `${section.title} ${section.sub}`.toLowerCase() })),
      ...config.projects.map((project) => ({
        id: project.id,
        type: "project",
        title: project.title,
        sub: `${project.categoryLabel} · ${project.subtitle}`,
        icon: categoryIcons[project.category] || "folder",
        href: `#project-${project.id}`,
        haystack: [project.title, project.subtitle, project.categoryLabel, project.blurb, project.year, (project.tags || []).join(" ")]
          .join(" ").toLowerCase(),
      })),
    ];
  }

  function closeSearch(clear = false) {
    if (searchResults) {
      searchResults.hidden = true;
      searchResults.innerHTML = "";
    }
    searchInput?.setAttribute("aria-expanded", "false");
    searchWrap?.classList.remove("is-open");
    searchActive = -1;
    if (clear && searchInput) searchInput.value = "";
  }

  function showSearch() {
    if (!searchInput || !searchResults) return;
    const query = searchInput.value.trim().toLowerCase();
    searchActive = -1;

    if (!query) {
      closeSearch(false);
      return;
    }

    const hits = searchIndex().filter((item) => item.haystack.includes(query)).slice(0, 8);

    if (!hits.length) {
      searchResults.innerHTML = `<p class="search-empty">nothing matches “<strong>${esc(query)}</strong>”<br>try “pixel”, “app”, “game” or “art”.</p>`;
    } else {
      searchResults.innerHTML = hits.map((item) => `<a class="search-result" role="option" aria-selected="false" href="${esc(item.href)}"${item.type === "project" ? ` data-search-project="${esc(item.id)}"` : ""}>
        <span class="search-result__icon">${icon(item.icon)}</span>
        <span class="search-result__text"><strong>${esc(item.title)}</strong><small>${esc(item.sub)}</small></span>
        <span class="search-result__type">${item.type}</span>
      </a>`).join("");
    }

    searchResults.hidden = false;
    searchInput.setAttribute("aria-expanded", "true");
  }

  function moveSearchActive(delta) {
    if (!searchResults) return;
    const results = $$(".search-result", searchResults);
    if (!results.length) return;

    searchActive = (searchActive + delta + results.length) % results.length;
    results.forEach((result, i) => {
      const active = i === searchActive;
      result.classList.toggle("is-active", active);
      result.setAttribute("aria-selected", String(active));
      if (active) result.scrollIntoView({ block: "nearest" });
    });
  }

  searchInput?.addEventListener("input", showSearch);
  searchInput?.addEventListener("focus", () => {
    if (searchInput.value.trim()) showSearch();
  });
  searchInput?.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); moveSearchActive(1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); moveSearchActive(-1); }
    else if (event.key === "Enter" && searchActive >= 0) {
      const active = $$(".search-result", searchResults)[searchActive];
      if (active) { event.preventDefault(); active.click(); }
    } else if (event.key === "Escape") {
      closeSearch(true);
      searchInput.blur();
    }
  });

  searchForm?.addEventListener("submit", (event) => {
    event.preventDefault();

    if (window.innerWidth <= 760 && searchWrap && !searchWrap.classList.contains("is-open")) {
      searchWrap.classList.add("is-open");
      searchInput?.focus();
      return;
    }

    if (!searchInput || !searchInput.value.trim()) {
      searchInput?.focus();
      return;
    }

    if (searchResults?.hidden) showSearch();

    const first = $(".search-result", searchResults);
    if (first) first.click();
    else toast("no matches — try “pixel” or “app” ♡");
  });

  searchCloseBtn?.addEventListener("click", (event) => {
    event.preventDefault();
    closeSearch(true);
    searchInput?.blur();
  });

  searchResults?.addEventListener("click", (event) => {
    const projectLink = event.target.closest("[data-search-project]");
    if (projectLink) {
      event.preventDefault();
      const id = projectLink.dataset.searchProject;
      closeSearch(true);
      searchInput?.blur();
      openProject(id);
      return;
    }

    if (event.target.closest("a.search-result")) {
      closeSearch(true);
    }
  });

  document.addEventListener("click", (event) => {
    if (!searchWrap || searchWrap.contains(event.target)) return;
    closeSearch(false);
  });

  /* keyboard: ⌘K / Ctrl+K */
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (window.innerWidth <= 760) searchWrap?.classList.add("is-open");
      searchInput?.focus();
      searchInput?.select();
    }
  });

  /* ============================================================
     MENUS
     ============================================================ */
  const mobileMenu = $("#mobileMenu");
  const menuToggle = $("#menuToggle");
  const startMenu = $("#startMenu");
  const startToggle = $("#startToggle");
  let menuOpen = false;
  let startOpen = false;

  function setMobileMenu(open) {
    if (!mobileMenu || open === menuOpen) return;
    menuOpen = open;
    mobileMenu.classList.toggle("is-open", open);
    mobileMenu.setAttribute("aria-hidden", String(!open));
    menuToggle?.setAttribute("aria-expanded", String(open));
    if (open) lockScroll();
    else unlockScroll();
  }

  function setStartMenu(open) {
    if (!startMenu || open === startOpen) return;
    startOpen = open;
    startMenu.hidden = !open;
    startToggle?.setAttribute("aria-expanded", String(open));
  }

  menuToggle?.addEventListener("click", () => setMobileMenu(!menuOpen));
  startToggle?.addEventListener("click", () => setStartMenu(!startOpen));

  mobileMenu?.addEventListener("click", (event) => {
    if (event.target === mobileMenu) setMobileMenu(false);
    if (event.target.closest("a")) setMobileMenu(false);
  });

  startMenu?.addEventListener("click", (event) => {
    if (event.target.closest("a")) setStartMenu(false);
  });

  $("#startRestart")?.addEventListener("click", () => {
    setStartMenu(false);
    toast("soft resetting kurizu.exe... ♡");
    window.setTimeout(() => window.location.reload(), 650);
  });

  document.addEventListener("click", (event) => {
    if (startOpen && !startMenu?.contains(event.target) && !startToggle?.contains(event.target)) {
      setStartMenu(false);
    }
    if (menuOpen && !mobileMenu?.querySelector(".mobile-menu__panel")?.contains(event.target) && !menuToggle?.contains(event.target)) {
      setMobileMenu(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (startOpen) setStartMenu(false);
    if (menuOpen) setMobileMenu(false);
    if (searchWrap?.classList.contains("is-open")) closeSearch(false);
  });

  /* ============================================================
     MUSIC — playlist with autoplay, volume, shuffle & repeat
     ============================================================ */
  const musicTracks = Array.isArray(config.music) ? config.music : [];
  const player = new Audio();
  if (window.location.protocol !== "file:") {
    player.crossOrigin = "anonymous";
  }
  window.__kurizuBgAudio = player;
  if (IS_ROOM_MIRROR) {
    player.muted = true;
    player.volume = 0;
    player.play = () => Promise.resolve();
  }
  player.preload = "metadata";
  player.className = "bg-music";
  player.hidden = true;
  document.body.appendChild(player);

  let trackIndex = 0;
  let soundOn = false;
  let shuffleOn = false;
  let repeatMode = "off"; // off | all | one
  let gestureArmed = false;
  let playErrors = 0;

  /* Always start up at 15% volume (0.15) so the background theme is gentle on launch */
  player.volume = 0.15;
  try {
    const stored = JSON.parse(window.localStorage.getItem("kurizu.player.v2") || "{}");
    if (typeof stored.shuffle === "boolean") shuffleOn = stored.shuffle;
    if (stored.repeat === "all" || stored.repeat === "one") repeatMode = stored.repeat;
  } catch (error) { /* private mode — defaults are fine */ }

  function savePlayer() {
    try {
      window.localStorage.setItem("kurizu.player.v2", JSON.stringify({
        volume: player.volume,
        shuffle: shuffleOn,
        repeat: repeatMode,
      }));
    } catch (error) { /* noop */ }
  }

  function updatePlayerUI() {
    const track = musicTracks[trackIndex];
    $$("[data-track-title]").forEach((el) => { el.textContent = track ? track.title : "no tracks yet"; });

    document.body.classList.toggle("is-sound", soundOn);
    $$("[data-sound-toggle]").forEach((button) => {
      button.setAttribute("aria-pressed", String(soundOn));
      button.setAttribute("aria-label", soundOn ? "Pause music" : "Play music");
    });
    $$(".sound-label").forEach((label) => { label.textContent = soundOn ? "sound on" : "sound off"; });

    const shuffleBtn = $("#shuffleBtn");
    if (shuffleBtn) {
      shuffleBtn.classList.toggle("is-active", shuffleOn);
      shuffleBtn.setAttribute("aria-pressed", String(shuffleOn));
    }

    const repeatBtn = $("#repeatBtn");
    if (repeatBtn) {
      repeatBtn.dataset.state = repeatMode;
      repeatBtn.classList.toggle("is-active", repeatMode !== "off");
      repeatBtn.classList.toggle("is-one", repeatMode === "one");
      repeatBtn.setAttribute("aria-pressed", String(repeatMode !== "off"));
      repeatBtn.setAttribute("aria-label", `Repeat ${repeatMode === "one" ? "this track" : repeatMode === "all" ? "the playlist" : "off"}`);
    }

    const slider = $("#volumeSlider");
    const volPct = $("#volumePct");
    if (slider) {
      const value = Math.round(player.volume * 100);
      if (String(slider.value) !== String(value)) {
        slider.value = String(value);
      }
      slider.style.setProperty("--vol", `${value}%`);
      if (volPct) volPct.textContent = `${value}%`;
    }
  }

  function play() {
    if (IS_ROOM_MIRROR) return;
    // Wait until BIOS boot + Welcome screen finishes before starting desktop BGM
    const bootVisible = document.getElementById("osBootScreen") && !document.getElementById("osBootScreen").hidden;
    const welVisible  = document.getElementById("osWelcomeScreen") && !document.getElementById("osWelcomeScreen").hidden;
    if (bootVisible || welVisible) return;
    if (!musicTracks.length) return;
    if (!player.getAttribute("src")) { loadTrack(trackIndex); return; }
    player.play().then(() => {
      soundOn = true;
      playErrors = 0;
      updatePlayerUI();
    }).catch(() => {
      soundOn = false;
      updatePlayerUI();
      armGestureStart();
    });
  }
  window.__kurizuAutoStartDesktopBgm = play;

  function pause() {
    player.pause();
    soundOn = false;
    updatePlayerUI();
  }

  function applyPlayerPitchAndRate(rate = 1) {
    try {
      const slow = rate < 0.96;
      if ("preservesPitch" in player) player.preservesPitch = !slow;
      if ("mozPreservesPitch" in player) player.mozPreservesPitch = !slow;
      if ("webkitPreservesPitch" in player) player.webkitPreservesPitch = !slow;
      player.playbackRate = rate;
    } catch (_) {}
  }

  function loadTrack(index, autoplay = true) {
    if (!musicTracks.length) return;
    trackIndex = ((index % musicTracks.length) + musicTracks.length) % musicTracks.length;
    player.src = encodeURI(musicTracks[trackIndex].src);
    if (document.body.classList.contains("is-wisteria-mad")) {
      applyPlayerPitchAndRate(0.52);
    } else {
      applyPlayerPitchAndRate(1);
    }
    updatePlayerUI();
    if (autoplay) play();
  }

  function nextTrack() {
    if (!musicTracks.length) return;
    let index = trackIndex + 1;
    if (shuffleOn && musicTracks.length > 1) {
      do { index = Math.floor(Math.random() * musicTracks.length); } while (index === trackIndex);
    }
    loadTrack(index);
  }

  function prevTrack() {
    if (!musicTracks.length) return;
    if (player.currentTime > 3) { player.currentTime = 0; return; }
    const index = shuffleOn && musicTracks.length > 1
      ? Math.floor(Math.random() * musicTracks.length)
      : trackIndex - 1;
    loadTrack(index);
  }

  /* browsers block autoplay with sound — start on the first interaction instead */
  function armGestureStart() {
    if (gestureArmed) return;
    gestureArmed = true;
    const start = () => {
      ["pointerdown", "keydown", "touchstart"].forEach((type) => document.removeEventListener(type, start, true));
      gestureArmed = false;
      play();
    };
    ["pointerdown", "keydown", "touchstart"].forEach((type) => document.addEventListener(type, start, true));
    toast("tap anywhere to start the music ♡");
  }

  player.addEventListener("play", () => {
    soundOn = true;
    if (document.body.classList.contains("is-wisteria-mad")) {
      applyPlayerPitchAndRate(0.52);
    }
    updatePlayerUI();
  });
  player.addEventListener("loadedmetadata", () => {
    if (document.body.classList.contains("is-wisteria-mad")) {
      applyPlayerPitchAndRate(0.52);
    }
  });
  player.addEventListener("pause", () => {
    if (!player.ended) {
      soundOn = false;
      updatePlayerUI();
    }
  });
  player.addEventListener("ended", () => {
    if (repeatMode === "one") {
      player.currentTime = 0;
      player.play().catch(armGestureStart);
      return;
    }
    const isLast = trackIndex === musicTracks.length - 1;
    if (shuffleOn || repeatMode === "all" || !isLast) nextTrack();
    else {
      soundOn = false;
      updatePlayerUI();
    }
  });
  player.addEventListener("error", () => {
    if (!player.getAttribute("src") || !musicTracks.length) return;
    playErrors += 1;
    if (playErrors > musicTracks.length) {
      toast("music could not be loaded ♡");
      soundOn = false;
      updatePlayerUI();
      return;
    }
    toast("that track wouldn't load — skipping ♡");
    window.setTimeout(nextTrack, 500);
  });

  $$("[data-sound-toggle]").forEach((button) => {
    button.addEventListener("click", () => { if (soundOn) pause(); else play(); });
  });
  $("#musicPrev")?.addEventListener("click", prevTrack);
  $("#musicNext")?.addEventListener("click", nextTrack);
  $("#shuffleBtn")?.addEventListener("click", () => {
    shuffleOn = !shuffleOn;
    savePlayer();
    updatePlayerUI();
    toast(shuffleOn ? "shuffle on ♡" : "shuffle off");
  });
  $("#repeatBtn")?.addEventListener("click", () => {
    repeatMode = repeatMode === "off" ? "all" : repeatMode === "all" ? "one" : "off";
    savePlayer();
    updatePlayerUI();
    toast(repeatMode === "one" ? "repeating this track ♡" : repeatMode === "all" ? "repeating the playlist ♡" : "repeat off");
  });
  const volumeSlider = $("#volumeSlider");
  const volumeContainer = $(".volume");
  const volumePct = $("#volumePct");
  let volumeMoveTimer = 0;

  function initVolumeSliderBubble() {
    if (!volumeSlider) return;
    const inject = () => {
      if (volumeSlider.shadowRoot && !volumeSlider.shadowRoot.querySelector("#skBubbleMoveStyle")) {
        const style = document.createElement("style");
        style.id = "skBubbleMoveStyle";
        style.textContent = `
          .val {
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.16s ease, transform 0.16s ease;
            z-index: 20;
          }
          :host(.is-moving) .val,
          .sld:hover .val,
          .sld:has(input:active) .val,
          .sld:has(input:focus-visible) .val {
            opacity: 1;
            pointer-events: auto;
          }
        `;
        volumeSlider.shadowRoot.appendChild(style);
      }
    };
    if (customElements.get("sakuga-slider")) inject();
    else customElements.whenDefined("sakuga-slider").then(inject);
  }
  initVolumeSliderBubble();

  const setVolumeMoving = (moving) => {
    if (moving) {
      volumeContainer?.classList.add("is-moving");
      volumeSlider?.classList.add("is-moving");
      window.clearTimeout(volumeMoveTimer);
      volumeMoveTimer = window.setTimeout(() => {
        volumeContainer?.classList.remove("is-moving");
        volumeSlider?.classList.remove("is-moving");
      }, 700);
    } else {
      window.clearTimeout(volumeMoveTimer);
      volumeMoveTimer = window.setTimeout(() => {
        volumeContainer?.classList.remove("is-moving");
        volumeSlider?.classList.remove("is-moving");
      }, 400);
    }
  };

  const onVolumeInput = (event) => {
    const rawVal = event.target.value ?? volumeSlider?.value ?? 15;
    const numVal = Math.round(Number(rawVal));
    player.volume = Math.min(1, Math.max(0, numVal / 100));
    savePlayer();
    if (volumePct) volumePct.textContent = `${numVal}%`;
    setVolumeMoving(true);
  };
  volumeSlider?.addEventListener("input", onVolumeInput);
  volumeSlider?.addEventListener("change", onVolumeInput);
  volumeSlider?.addEventListener("pointerdown", () => setVolumeMoving(true));
  volumeSlider?.addEventListener("pointerup", () => setVolumeMoving(false));

  /* pause the site music whenever a showcase video starts playing */
  let musicPausedForVideo = false;
  const pauseMusicForVideo = () => {
    if (musicPausedForVideo) return;
    musicPausedForVideo = true;
    try { player.pause(); } catch (error) { /* noop */ }
  };
  const resumeMusicAfterVideo = () => {
    if (!musicPausedForVideo) return;
    musicPausedForVideo = false;
    if (soundOn) {
      try {
        const result = player.play();
        if (result && typeof result.catch === "function") result.catch(() => {});
      } catch (error) { /* noop */ }
    }
  };
  document.addEventListener("play", (event) => {
    if (event.target && event.target.tagName === "VIDEO") pauseMusicForVideo();
  }, true);
  document.addEventListener("pause", (event) => {
    if (event.target && event.target.tagName === "VIDEO") resumeMusicAfterVideo();
  }, true);

  function initMusic() {
    player.volume = 0.15;
    updatePlayerUI();
    if (!musicTracks.length) return;
    player.src = encodeURI(musicTracks[0].src);
    play(); // auto-start; falls back to the first click/keypress if the browser says no
  }

  /* ============================================================
     ARCADE — Do Not Stop: Forest Run, embedded and self-contained
     ============================================================ */
  const gameDialog = $("#gameDialog");
  const gameIframe = $("#gameIframe");
  const gameLoading = $("[data-game-loading]");
  const gameWisteriaPilot = $("#gameWisteriaPilot");
  const gameWisteriaSprite = $("#gameWisteriaSprite");
  const gameWisteriaText = $("#gameWisteriaText");
  const gameBotToggle = $("#gameBotToggle");
  let gameFrameReady = false;
  let gameMusicWasOn = false;
  let pendingWisteriaBot = false;
  let pendingWisteriaMode = "story";
  let gameBotActive = false;

  function formatGameBest(value) {
    return String(Math.max(0, Math.floor(Number(value) || 0))).padStart(6, "0");
  }

  function refreshArcadeBest() {
    let best = 0;
    try { best = parseInt(window.localStorage.getItem("doNotStopMomentumBest"), 10) || 0; } catch (error) { best = 0; }
    $$("[data-arcade-best]").forEach((el) => { el.textContent = formatGameBest(best); });
  }

  function setGameLoading(loading) {
    if (gameLoading) gameLoading.hidden = !loading;
  }

  function sendArcadeCmd(cmd) {
    if (!gameIframe || !gameIframe.contentWindow) return;
    try {
      gameIframe.contentWindow.postMessage({ type: "kurizu-arcade-cmd", ...cmd }, "*");
    } catch (error) { /* noop */ }
  }

  function updateGameWisteriaOverlay(active, text = "", mood = "idle") {
    gameBotActive = Boolean(active);
    if (gameBotToggle) {
      gameBotToggle.classList.toggle("is-active", gameBotActive);
      gameBotToggle.textContent = gameBotActive ? "take over controls" : "let Wisteria play";
    }
    if (!gameWisteriaPilot) return;
    gameWisteriaPilot.hidden = !gameBotActive;
    if (!gameBotActive) return;

    gameWisteriaPilot.classList.toggle("is-hyped", mood === "action" || mood === "talk");
    if (text && gameWisteriaText) gameWisteriaText.textContent = text;

    if (gameWisteriaSprite && config.pet && config.pet.moods) {
      const pool = config.pet.moods[mood] || config.pet.moods.action || config.pet.moods.idle || [];
      const src = pool[0];
      if (src) gameWisteriaSprite.src = encodeURI(String(src));
    }
  }

  function openGame() {
    if (!gameDialog) return;
    gameMusicWasOn = soundOn;
    if (soundOn) pause();
    // don't let a case-study video talk over the game
    document.querySelectorAll("video").forEach((video) => {
      if (!video.paused && !video.ended) {
        try { video.pause(); } catch (error) { /* noop */ }
      }
    });
    if (!gameFrameReady) {
      setGameLoading(true);
      gameIframe.src = "game/index.html";
      gameFrameReady = true;
    } else if (pendingWisteriaBot) {
      sendArcadeCmd({ action: "start-wisteria-bot", mode: pendingWisteriaMode });
      pendingWisteriaBot = false;
    }
    openDialog(gameDialog);
    if (typeof syncPetGameWindowState === "function") syncPetGameWindowState();
    window.setTimeout(() => {
      try { gameIframe.focus(); } catch (error) { /* noop */ }
    }, 300);
  }

  function openGameWithWisteria(mode = "story") {
    pendingWisteriaBot = true;
    pendingWisteriaMode = mode;
    updateGameWisteriaOverlay(true, "stretching my pixels... let's run!! 🐾✨", "action");
    openGame();
  }

  function stopGame() {
    if (!gameIframe) return;
    gameFrameReady = false;
    pendingWisteriaBot = false;
    updateGameWisteriaOverlay(false);
    gameIframe.src = "about:blank";
    setGameLoading(true);
    refreshArcadeBest();
  }

  if (gameIframe) {
    gameIframe.addEventListener("load", () => {
      if (!gameFrameReady) return;
      setGameLoading(false);
      try { gameIframe.focus(); } catch (error) { /* noop */ }
      if (pendingWisteriaBot) {
        window.setTimeout(() => {
          sendArcadeCmd({ action: "start-wisteria-bot", mode: pendingWisteriaMode });
          pendingWisteriaBot = false;
        }, 120);
      }
    });
  }

  if (gameDialog) {
    gameDialog.addEventListener("close", () => {
      if (document.fullscreenElement) {
        try {
          const result = document.exitFullscreen();
          if (result && typeof result.catch === "function") result.catch(() => {});
        } catch (error) { /* noop */ }
      }
      unlockScroll();
      stopGame();
      if (typeof syncPetGameWindowState === "function") syncPetGameWindowState();
      if (gameMusicWasOn) {
        gameMusicWasOn = false;
        play();
      }
    });
    gameDialog.addEventListener("click", (event) => {
      if (event.target === gameDialog) gameDialog.close();
    });
  }

  /* delegated so the play button inside case studies works too */
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-wisteria-play]")) {
      openGameWithWisteria("story");
      return;
    }
    if (event.target.closest("[data-play-game]")) openGame();
  });

  gameBotToggle?.addEventListener("click", () => {
    if (!gameFrameReady) {
      openGameWithWisteria("story");
      return;
    }
    sendArcadeCmd({ action: "toggle-wisteria-bot" });
    try { gameIframe.focus(); } catch (error) { /* noop */ }
  });

  $("#gameFullscreen")?.addEventListener("click", () => {
    if (!gameDialog) return;
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen();
        return;
      }
      const target = gameDialog.querySelector(".game-modal__window") || gameDialog;
      const result = target.requestFullscreen();
      if (result && typeof result.catch === "function") {
        result.catch(() => toast("fullscreen isn't available here ♡"));
      }
    } catch (error) {
      toast("fullscreen isn't available here ♡");
    }
  });

  document.addEventListener("fullscreenchange", () => {
    const button = $("#gameFullscreen");
    if (button) button.setAttribute("aria-label", document.fullscreenElement ? "Exit fullscreen" : "Fullscreen");
  });

  window.addEventListener("message", (event) => {
    if (!gameIframe || event.source !== gameIframe.contentWindow) return;
    const data = event.data;
    if (!data || data.type !== "kurizu-arcade") return;
    if (data.state === "playing" && soundOn) {
      gameMusicWasOn = true;
      pause();
    }
    if (typeof data.botActive === "boolean") {
      gameBotActive = data.botActive;
      if (gameBotToggle) {
        gameBotToggle.classList.toggle("is-active", gameBotActive);
        gameBotToggle.textContent = gameBotActive ? "take over controls" : "let Wisteria play";
      }
      if (!gameBotActive && data.event !== "gameover" && data.event !== "win") {
        updateGameWisteriaOverlay(false);
      }
    }
    if (data.event === "bot-start") {
      updateGameWisteriaOverlay(true, "okaay!! watch my footwork down the trail!! ⚡", "action");
    } else if (data.event === "coin-streak") {
      updateGameWisteriaOverlay(true, `FLOW ×${data.multiplier || 2}!! look at all these RAM coins!! ✨`, "headpat");
    } else if (data.event === "clean-clear") {
      updateGameWisteriaOverlay(true, "woohoo!! too clean!! 🐾", "action");
    } else if (data.event === "hit") {
      updateGameWisteriaOverlay(true, "waaah!! my paws slipped!! still running!! ><", "poke");
    } else if (data.event === "phase4") {
      updateGameWisteriaOverlay(true, "uh oh... Phase 4 dark woods... being super sneaky now! 👀", "talk");
    } else if (data.event === "spotted") {
      updateGameWisteriaOverlay(true, data.charging ? "EEP!! IT'S SPRINTING AT ME — HIDE!!" : "shhh! that monster almost saw me!!", "poke");
    } else if (data.event === "win") {
      updateGameWisteriaOverlay(true, `I ESCAPED THE FOREST!! score: ${formatGameBest(data.score)} ♡✨`, "headpat");
      petSay(`yay!! i escaped Into the Forest with ${data.score} pts!! ♡`, 4000);
    } else if (data.event === "gameover") {
      updateGameWisteriaOverlay(true, `oof!! got caught at ${data.distance || 0}m (${data.score || 0} pts)... rematch? :3`, "poke");
    } else if (data.event === "bot-takeover") {
      updateGameWisteriaOverlay(false);
      petSay("your turn human!! don't stop running!! ✨", 2800);
    }
    if (data.state === "gameover" || data.state === "menu") refreshArcadeBest();
  });

  /* ---- 3D Chess Easy-Mode Horror Easter Egg (Music Slowdown + Glitched Desktop Icons) ---- */
  let chessGlitchTimer = 0;
  const CHESS_GLITCH_LABELS = ["wisteria.exe", "DON'T_WIN", "ERR_0x666", "LOOK_BACK", "CHECKMATE", "???_VOID"];

  function setDesktopChessGlitch(active) {
    const on = Boolean(active);
    document.body.classList.toggle("is-chess-glitched", on);
    if (chessGlitchTimer) {
      window.clearInterval(chessGlitchTimer);
      chessGlitchTimer = 0;
    }
    const labels = $$(".desktop-icon__label");
    if (on) {
      labels.forEach((lbl) => {
        if (lbl.dataset.chessOrigLabel === undefined) {
          lbl.dataset.chessOrigLabel = lbl.textContent;
        }
      });
      const scrambleTick = () => {
        labels.forEach((lbl) => {
          if (lbl.dataset.chessOrigLabel !== undefined) {
            lbl.textContent = lbl.dataset.chessOrigLabel;
          }
        });
        const count = Math.min(2, labels.length);
        for (let i = 0; i < count; i++) {
          const idx = Math.floor(Math.random() * labels.length);
          const pick = labels[idx];
          if (pick) {
            pick.textContent = CHESS_GLITCH_LABELS[Math.floor(Math.random() * CHESS_GLITCH_LABELS.length)];
          }
        }
      };
      scrambleTick();
      chessGlitchTimer = window.setInterval(scrambleTick, 380);
    } else {
      labels.forEach((lbl) => {
        if (lbl.dataset.chessOrigLabel !== undefined) {
          lbl.textContent = lbl.dataset.chessOrigLabel;
          delete lbl.dataset.chessOrigLabel;
        }
      });
    }
  }

  function isChessWindowOpen() {
    const win = $("#chessWindow");
    return Boolean(win && !win.classList.contains("is-closed") && !win.classList.contains("is-minimized"));
  }

  function nudgePetOutsideChessWindow() {
    if (!petStage || !isChessWindowOpen()) return;
    const win = $("#chessWindow");
    if (!win) return;
    const wRect = win.getBoundingClientRect();
    const pRect = petStage.getBoundingClientRect();
    if (wRect.width < 10 || pRect.width < 10) return;

    const overlapsX = pRect.right > wRect.left + 8 && pRect.left < wRect.right - 8;
    const overlapsY = pRect.bottom > wRect.top + 8 && pRect.top < wRect.bottom - 8;
    if (!overlapsX || !overlapsY) return;

    const vw = window.innerWidth;
    const currentRightAnchor = pRect.left - petX;
    const leftSlotLeft = Math.max(8, wRect.left - pRect.width - 14);
    const rightSlotLeft = vw - pRect.width - 12;
    const targetLeft = leftSlotLeft + pRect.width <= wRect.left + 12 ? leftSlotLeft : rightSlotLeft;
    petX = Math.round(targetLeft - currentRightAnchor);
    petY = 0;
    petStage.style.transition = "transform 0.25s ease";
    petStage.style.transform = `translate3d(${petX}px, 0, 0)`;
    petChoiceActive = false;
    petBubble?.classList.remove("is-visible", "has-choice");
  }

  function clearChessEggEffects() {
    setDesktopChessGlitch(false);
    if (!document.body.classList.contains("is-wisteria-mad")) {
      applyPlayerPitchAndRate(1);
    }
    const urlInput = $("#chessUrlInput");
    if (urlInput) urlInput.value = "kurizu://games/wisteria-chess";
  }

  let secretUtBossAudio = null;
  function getSecretUtBossAudio() {
    if (!secretUtBossAudio) {
      secretUtBossAudio = new Audio("chess/wisteria-ut-boss.mp3");
      secretUtBossAudio.loop = true;
      secretUtBossAudio.volume = 0.46;
      secretUtBossAudio.preload = "auto";
    }
    return secretUtBossAudio;
  }
  function stopSecretUtBossAudio() {
    if (!secretUtBossAudio) return;
    try {
      secretUtBossAudio.pause();
      secretUtBossAudio.currentTime = 0;
    } catch (_) {}
  }

  window.addEventListener("message", (event) => {
    const chessFrame = $("#chessIframe");
    const secretUtFrame = $("#secretUndertaleFrame");
    const fromChess = Boolean(chessFrame && event.source === chessFrame.contentWindow);
    const fromSecretUt = Boolean(secretUtFrame && event.source === secretUtFrame.contentWindow);
    if (!fromChess && !fromSecretUt) return;
    const data = event.data;
    if (!data || data.type !== "kurizu-chess-egg") return;
    if (typeof data.rate === "number" && !document.body.classList.contains("is-wisteria-mad")) {
      applyPlayerPitchAndRate(data.rate);
    }
    if (typeof data.glitchIcons === "boolean") {
      setDesktopChessGlitch(data.glitchIcons);
    }
    if (data.stage === "undertale-music-start" && fromSecretUt) {
      try { bgAudio?.pause(); } catch (_) {}
      document.querySelectorAll("audio").forEach((a) => {
        try { if (!a.paused) a.pause(); } catch (_) {}
      });
      const bossA = getSecretUtBossAudio();
      try {
        bossA.muted = false;
        bossA.volume = 0.46;
        bossA.currentTime = 0;
        bossA.play().catch(() => {});
      } catch (_) {}
      return;
    }
    if (data.stage === "undertale-music-stop" && fromSecretUt) {
      stopSecretUtBossAudio();
      return;
    }
    if (data.stage === "undertale-exit" && fromSecretUt) {
      stopSecretUtBossAudio();
      $("#secretUndertaleOverlay")?.remove();
      petSay("ok ok you won sheesh..", 4200);
      return;
    }
    const urlInput = $("#chessUrlInput");
    if (data.stage === "snap-backrooms") {
      if (urlInput && fromChess) {
        urlInput.value = data.realm === "level0"
          ? "kurizu://games/wisteria-chess-level0"
          : "kurizu://games/wisteria-chess-plains";
      }
    } else if (data.stage === "undertale-enter") {
      if (urlInput && fromChess) urlInput.value = "kurizu://games/wisteria-chess-undertale";
      try { bgAudio?.pause(); } catch (_) {}
      document.querySelectorAll("audio").forEach((a) => {
        try { if (!a.paused) a.pause(); } catch (_) {}
      });
    } else if (data.stage === "caught-close-site") {
      stopSecretUtBossAudio();
      $("#secretUndertaleOverlay")?.remove();
      triggerWebsiteShutdownByWisteria(data.reason);
    } else if (data.stage === "pc-restart-reset") {
      triggerWebsiteResetByPcRestart();
    } else if (data.stage === "reset") {
      if (urlInput && fromChess) urlInput.value = "kurizu://games/wisteria-chess";
    }
  });

  window.addEventListener("message", (event) => {
    const lsFrame = $("#lastStandIframe");
    if (!lsFrame || event.source !== lsFrame.contentWindow) return;
    const data = event.data;
    if (!data || data.type !== "kurizu-laststand-bsod-close") return;
    const info = managedWindows.get("laststand");
    if (info) {
      info.el.classList.remove("is-maximized", "is-minimized", "is-focused");
      info.el.classList.add("is-closed");
      lsFrame.src = "about:blank";
      updateTaskbarTray();
    }
    toast("BSOD! MALFOID.EXE deleted System32 & closed last_stand.exe!");
    if (typeof petSay === "function") {
      petSay("WAAAH!! MALFOID.EXE BSOD'd last_stand.exe!! ask me to play last stand again to reboot it!! 💀💙", 4600);
    }
  });

  function playMetaverseBytebeat(durationSec) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      const rate = 8000;
      const len = Math.floor(rate * durationSec);
      const buf = ctx.createBuffer(1, len, rate);
      const ch = buf.getChannelData(0);
      for (let t = 0; t < len; t++) {
        // Classic Metaverse/MEMZ bytebeat glitch melody
        const v = t < len * 0.45
          ? ((t * ((t >> 5) | (t >> 8))) >> (t >> 16)) & 255
          : ((t * 5 & (t >> 7)) | (t * 3 & (t >> 10))) & 255;
        ch[t] = (v / 127.5 - 1.0) * 0.65;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = 0.11;
      src.connect(g);
      g.connect(ctx.destination);
      src.start();
      return {
        stop: () => {
          try { src.stop(); } catch (_) {}
          try { ctx.close(); } catch (_) {}
        },
      };
    } catch (_) {
      return null;
    }
  }

  function runMemzGlitchOverlay({ headerText, accentColor, durationMs, onComplete }) {
    try { bgAudio?.pause(); } catch (_) {}
    if ($("#metaverseGlitchCanvas") || $("#siteShutdownOverlay") || $("#siteRebootOverlay")) return;

    const cvs = document.createElement("canvas");
    cvs.id = "metaverseGlitchCanvas";
    const w = Math.max(320, Math.min(960, window.innerWidth));
    const h = Math.max(240, Math.min(600, window.innerHeight));
    cvs.width = w;
    cvs.height = h;
    cvs.style.cssText =
      "position:fixed;inset:0;z-index:999998;width:100vw;height:100vh;pointer-events:auto;image-rendering:pixelated;";
    document.body.appendChild(cvs);

    const g = cvs.getContext("2d");
    // Seed canvas with stylized snapshot of the desktop + live chess canvas so GDI feedback looks real
    g.fillStyle = "#160726";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(192,132,252,0.16)";
    for (let x = 0; x < w; x += 28) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    try {
      const iframeCvs = $("#chessIframe")?.contentDocument?.getElementById("chessCanvas");
      if (iframeCvs) {
        g.drawImage(iframeCvs, Math.floor(w * 0.18), Math.floor(h * 0.1), Math.floor(w * 0.74), Math.floor(h * 0.76));
      }
    } catch (_) {}
    g.fillStyle = accentColor || "#c084fc";
    g.font = "bold 22px monospace";
    g.fillText(headerText || "KURIZU.EXE // FATAL_ERR_0x000", 24, 38);

    const totalMs = durationMs || 2850;
    const bytebeat = playMetaverseBytebeat((totalMs + 250) / 1000);
    const startMs = performance.now();
    let rafId = 0;

    function drawCursor(cx, cy) {
      g.save();
      g.translate(cx, cy);
      g.fillStyle = "#ffffff";
      g.strokeStyle = "#000000";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(0, 18); g.lineTo(5, 14); g.lineTo(9, 22); g.lineTo(12, 20); g.lineTo(8, 13); g.lineTo(14, 13);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }

    function tickGlitch(now) {
      const elapsed = now - startMs;
      if (elapsed >= totalMs) {
        cancelAnimationFrame(rafId);
        try { bytebeat?.stop(); } catch (_) {}
        cvs.remove();
        onComplete?.();
        return;
      }

      const p1 = totalMs * 0.33;
      const p2 = totalMs * 0.67;
      if (elapsed < p1) {
        // Phase 1: MEMZ zoom tunnel + PATINVERT flashes + cursor spam
        const inset = 12 + Math.floor(Math.random() * 14);
        const jx = Math.floor((Math.random() - 0.5) * 18);
        const jy = Math.floor((Math.random() - 0.5) * 18);
        g.drawImage(cvs, 0, 0, w, h, inset + jx, inset + jy, w - inset * 2, h - inset * 2);
        if (Math.random() < 0.35) {
          g.save();
          g.globalCompositeOperation = "difference";
          g.fillStyle = Math.random() < 0.5 ? "#ff2a6d" : (accentColor || "#c084fc");
          g.fillRect(0, 0, w, h);
          g.restore();
        }
        for (let i = 0; i < 6; i++) drawCursor(Math.random() * w, Math.random() * h);
      } else if (elapsed < p2) {
        // Phase 2: Screen melt dripping strips + rotated skew feedback + rainbow floods
        for (let i = 0; i < 16; i++) {
          const sx = Math.floor(Math.random() * w);
          const sw = 10 + Math.floor(Math.random() * 34);
          const drop = 8 + Math.floor(Math.random() * 28);
          g.drawImage(cvs, sx, 0, sw, h - drop, sx, drop, sw, h - drop);
        }
        g.save();
        g.translate(w * 0.5, h * 0.5);
        g.rotate((Math.random() - 0.5) * 0.08);
        g.drawImage(cvs, -w * 0.48, -h * 0.48, w * 0.96, h * 0.96);
        g.restore();
        if (Math.random() < 0.4) {
          g.save();
          g.globalCompositeOperation = "exclusion";
          g.fillStyle = `hsl(${Math.floor(Math.random() * 360)}, 95%, 55%)`;
          g.fillRect(0, Math.random() * h, w, 18 + Math.random() * 90);
          g.restore();
        }
      } else {
        // Phase 3: Bitwise Sierpinski / XOR RGB corruption (FenXingSanJiao style)
        const img = g.getImageData(0, 0, w, h);
        const d = img.data;
        const shift = (Math.floor(elapsed / 40) * 19) & 255;
        for (let y = 0; y < h; y += 2) {
          for (let x = 0; x < w; x += 2) {
            const idx = (y * w + x) * 4;
            const pat = ((x + shift) ^ (y + shift)) & 255;
            d[idx] = (d[idx] + pat) & 255;
            d[idx + 1] = (d[idx + 1] ^ (x | y)) & 255;
            d[idx + 2] = (d[idx + 2] + ((x & y) + shift)) & 255;
            d[idx + 3] = 255;
          }
        }
        g.putImageData(img, 0, 0);
        // Horizontal tear bands
        for (let k = 0; k < 5; k++) {
          const sy = Math.floor(Math.random() * h);
          const sh = 6 + Math.floor(Math.random() * 24);
          g.drawImage(cvs, 0, sy, w, sh, (Math.random() - 0.5) * 60, sy, w, sh);
        }
      }

      rafId = requestAnimationFrame(tickGlitch);
    }
    rafId = requestAnimationFrame(tickGlitch);
  }

  function triggerWebsiteShutdownByWisteria(reasonText) {
    const shutdownSubtitle = String(reasonText || "wisteria caught you in level 0.");
    runMemzGlitchOverlay({
      headerText: "KURIZU.EXE // FATAL_ERR_0x000",
      accentColor: "#c084fc",
      durationMs: 2850,
      onComplete: showFinalShutdownOverlay,
    });
  }

  function triggerWebsiteResetByPcRestart() {
    try { window.localStorage.removeItem(PET_MAD_KEY); } catch (_) {}
    setDesktopChessGlitch(false);
    window.__pcRestartGlitchActive = true;
    runMemzGlitchOverlay({
      headerText: "KURIZU.EXE // SYSTEM_REBOOT_0x001",
      accentColor: "#34d399",
      durationMs: 2350,
      onComplete: showPcRebootAndReloadOverlay,
    });
  }

  function showPcRebootAndReloadOverlay() {
    if ($("#siteRebootOverlay")) return;
    const ov = document.createElement("div");
    ov.id = "siteRebootOverlay";
    ov.style.cssText =
      "position:fixed;inset:0;z-index:999999;background:#020a09;display:grid;place-items:center;color:#a7f3d0;font-family:monospace;text-align:center;opacity:0;transition:opacity 0.18s ease;";
    ov.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;gap:14px;padding:24px;">
        <div style="width:min(90vw,420px);height:2px;background:linear-gradient(90deg,transparent,#34d399,#fff,#34d399,transparent);box-shadow:0 0 24px #34d399;"></div>
        <div style="font-size:16px;letter-spacing:0.2em;color:#6ee7b7;font-weight:700;">SYSTEM RESTORED</div>
        <div style="font-size:12px;letter-spacing:0.1em;color:#a7f3d0;opacity:0.85;">rebooting kurizu.exe...</div>
      </div>
    `;
    document.body.appendChild(ov);
    requestAnimationFrame(() => {
      ov.style.opacity = "1";
    });
    window.__pcRestartReloadScheduled = true;
    setTimeout(() => {
      window.__pcRestartReloadCalled = true;
      if (!window.__preventReloadForTest) {
        window.location.reload();
      } else {
        window.__pcRestartGlitchActive = false;
        ov.remove();
        $("#chessWindow")?.classList.add("is-closed");
        const frame = $("#chessIframe");
        if (frame) frame.src = "about:blank";
        if ($("#chessUrlInput")) $("#chessUrlInput").value = "kurizu://games/wisteria-chess";
      }
    }, 350);
  }

  function showFinalShutdownOverlay() {
    if ($("#siteShutdownOverlay")) return;
    const ov = document.createElement("div");
    ov.id = "siteShutdownOverlay";
    ov.style.cssText =
      "position:fixed;inset:0;z-index:999999;background:#030106;display:grid;place-items:center;color:#e9d5ff;font-family:monospace;text-align:center;opacity:0;transition:opacity 0.22s ease;";
    ov.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;gap:14px;padding:24px;">
        <div style="width:min(90vw,420px);height:2px;background:linear-gradient(90deg,transparent,#ff2a6d,#fff,#ff2a6d,transparent);box-shadow:0 0 24px #ff2a6d;"></div>
        <div style="font-size:16px;letter-spacing:0.2em;color:#ff2a6d;font-weight:700;">CONNECTION TERMINATED</div>
        <div style="font-size:12px;letter-spacing:0.1em;color:#c084fc;opacity:0.8;">${shutdownSubtitle}</div>
      </div>
    `;
    document.body.appendChild(ov);
    requestAnimationFrame(() => {
      ov.style.opacity = "1";
    });
    setTimeout(() => {
      try {
        window.open("", "_self");
        window.close();
      } catch (_) {}
    }, 550);
  }

  function submitChessUrlCommand() {
    const input = $("#chessUrlInput");
    const frame = $("#chessIframe");
    if (!input || !frame) return;
    const raw = input.value.trim().toLowerCase();
    input.blur();

    if (/omori|white[-_\s]?space|white[-_\s]?room|neighbor'?s?[-_\s]?room|omocat/.test(raw)) {
      openDesktopWindow("omori");
      return;
    }
    if (/undertale|ut[-_\s]?battle|full[-_\s]?control[-_\s]?boss/.test(raw)) {
      input.value = "kurizu://games/wisteria-chess-undertale";
      if (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank") {
        frame.src = "chess/index.html?windowed=1&egg=undertale&v=37";
      } else {
        try {
          frame.contentWindow?.postMessage({ type: "kurizu-chess-cmd", action: "trigger-undertale" }, "*");
        } catch (_) {}
      }
      frame.focus();
    } else if (/level[-_\s]?0|lvl[-_\s]?0|lobby/.test(raw)) {
      input.value = "kurizu://games/wisteria-chess-level0";
      if (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank") {
        frame.src = "chess/index.html?windowed=1&egg=level0&v=37";
      } else {
        try {
          frame.contentWindow?.postMessage({ type: "kurizu-chess-cmd", action: "trigger-snap-level0" }, "*");
        } catch (_) {}
      }
      frame.focus();
    } else if (/plains|level[-_\s]?94|backrooms|snap/.test(raw)) {
      input.value = "kurizu://games/wisteria-chess-plains";
      if (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank") {
        frame.src = "chess/index.html?windowed=1&egg=plains&v=37";
      } else {
        try {
          frame.contentWindow?.postMessage({ type: "kurizu-chess-cmd", action: "trigger-snap-plains" }, "*");
        } catch (_) {}
      }
      frame.focus();
    } else if (/wisteria-chess|chess/.test(raw)) {
      input.value = "kurizu://games/wisteria-chess";
      if (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank") {
        frame.src = "chess/index.html?windowed=1&v=38";
      } else {
        try {
          frame.contentWindow?.postMessage({ type: "kurizu-chess-cmd", action: "reset-chess" }, "*");
        } catch (_) {}
      }
      frame.focus();
    }
  }

  $("#chessUrlForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    submitChessUrlCommand();
  });

  $("#chessUrlInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      submitChessUrlCommand();
    }
  });

  $("#chessUrlInput")?.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
  });

  refreshArcadeBest();

  /* ============================================================
     CLOCK, YEAR, COPY, AVAILABILITY
     ============================================================ */
  let timeFormatter = null;
  try {
    timeFormatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: config.timezone || "Asia/Manila",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch (error) {
    timeFormatter = null;
  }

  function tickClock() {
    let value = "--:--";
    try {
      value = timeFormatter
        ? timeFormatter.format(new Date())
        : new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch (error) { /* noop */ }
    $$("[data-clock]").forEach((el) => { el.textContent = value; });
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      let worked = false;
      try { worked = document.execCommand("copy"); } catch (copyError) { worked = false; }
      area.remove();
      return worked;
    }
  }

  function wireCopy() {
    const button = $("[data-copy-website]");
    if (!button) return;
    button.addEventListener("click", async () => {
      const worked = await copyText(config.website.url);
      toast(worked ? "website link copied ♡" : `copy failed — ${config.website.url}`);
      if (worked) {
        const original = button.innerHTML;
        button.innerHTML = icon("check");
        window.setTimeout(() => { button.innerHTML = original; }, 1400);
      }
    });
  }

  /* ============================================================
     REVEAL, CURSOR HEARTS, SCROLLSPY
     ============================================================ */
  function initReveal() {
    const elements = $$("[data-reveal]");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      elements.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    document.documentElement.classList.add("js-reveal");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });

    elements.forEach((el) => observer.observe(el));
  }

  function initCustomCursor() {
    const cursor = $("#customCursor");
    if (!cursor || !finePointer || reduceMotion) return;

    document.documentElement.classList.add("has-custom-cursor");

    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let visible = false;
    let loading = true;
    const buffering = new Set();

    function place() {
      cursor.style.transform = `translate3d(${Math.round(x - 16)}px, ${Math.round(y - 16)}px, 0)`;
    }

    function refresh() {
      document.body.classList.toggle("is-busy", loading || buffering.size > 0);
    }

    document.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      x = event.clientX;
      y = event.clientY;
      place();
      if (!visible) {
        visible = true;
        cursor.classList.add("is-visible");
      }
    }, { passive: true });

    document.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse") return;
      cursor.classList.add("is-down");
    });
    document.addEventListener("pointerup", (event) => {
      if (event.pointerType !== "mouse") return;
      cursor.classList.remove("is-down");
    });
    document.addEventListener("mouseleave", () => {
      visible = false;
      cursor.classList.remove("is-visible");
    });
    window.addEventListener("blur", () => {
      visible = false;
      cursor.classList.remove("is-visible");
    });

    /* wait.gif while the page loads or a video buffers */
    refresh();
    window.addEventListener("load", () => {
      loading = false;
      refresh();
    });
    document.addEventListener("waiting", (event) => {
      if (event.target && event.target.tagName === "VIDEO") {
        buffering.add(event.target);
        refresh();
      }
    }, true);
    ["playing", "canplay", "pause", "error", "ended"].forEach((type) => {
      document.addEventListener(type, (event) => {
        if (event.target && event.target.tagName === "VIDEO" && buffering.delete(event.target)) refresh();
      }, true);
    });
  }

  function initCursorHearts() {
    if (!finePointer || reduceMotion) return;
    const layer = $("#cursorHearts");
    if (!layer) return;
    let last = 0;

    document.addEventListener("pointermove", (event) => {
      const now = performance.now();
      if (now - last < 85) return;
      last = now;
      if (Math.random() < 0.45) return;
      if (layer.childElementCount > 14) layer.firstElementChild?.remove();

      const heart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      heart.setAttribute("class", "heart-particle");
      heart.setAttribute("viewBox", "0 0 12 11");
      heart.style.left = `${event.clientX + (Math.random() * 10 - 5)}px`;
      heart.style.top = `${event.clientY + (Math.random() * 10 - 5)}px`;
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "#i-heart");
      heart.appendChild(use);
      layer.appendChild(heart);
      window.setTimeout(() => heart.remove(), 950);
    }, { passive: true });
  }

  function initScrollSpy() {
    const links = $$(".mainnav a");
    const sections = ["about", "work", "arcade", "media", "contact"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (!links.length || !sections.length || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const hash = `#${entry.target.id}`;
        links.forEach((link) => link.classList.toggle("is-active", link.getAttribute("href") === hash));
      });
    }, { rootMargin: "-42% 0px -52% 0px", threshold: 0 });

    sections.forEach((section) => observer.observe(section));

    window.addEventListener("scroll", () => {
      if (window.scrollY < 220) links.forEach((link) => link.classList.remove("is-active"));
    }, { passive: true });
  }

  /* ============================================================
     INIT
     ============================================================ */
  renderSocials();
  renderWebsiteLinks();
  renderKofiLinks();
  renderContactActions();
  renderAvailability();
  renderCategories();
  renderProjects();
  initCardTilt();
  renderFeaturedMini();
  renderVideoLinks();
  renderGalleryFilters();
  renderGallery();
  syncAutoGallery();
  wireProjectOpeners();
  buildReel();
  wireCopy();
  setView("grid");

  $$("[data-year]").forEach((el) => { el.textContent = String(new Date().getFullYear()); });
  tickClock();
  window.setInterval(tickClock, 15000);

  initReveal();
  initCustomCursor();
  initCursorHearts();
  initScrollSpy();
  initMusic();
  initSfx();

  $("#backToTop")?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });

  /* ============================================================
     HEART CONFETTI BURST + LIVE COUNTER
     ============================================================ */
  let heartLikes = 142;
  try {
    const savedLikes = parseInt(window.localStorage.getItem("kurizu.hearts"), 10);
    if (!Number.isNaN(savedLikes) && savedLikes > 0) heartLikes = savedLikes;
  } catch (_) {}

  function spawnHeartShower(originX, originY, count = 16) {
    const layer = $("#cursorHearts");
    if (!layer) return;
    const cx = originX ?? window.innerWidth / 2;
    const cy = originY ?? window.innerHeight / 2;
    for (let i = 0; i < count; i++) {
      const heart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      heart.setAttribute("class", "heart-particle heart-particle--burst");
      heart.setAttribute("viewBox", "0 0 12 11");
      const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.4 - 0.2);
      const dist = 35 + Math.random() * 90;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 30;
      heart.style.left = `${cx}px`;
      heart.style.top = `${cy}px`;
      heart.style.setProperty("--dx", `${dx.toFixed(1)}px`);
      heart.style.setProperty("--dy", `${dy.toFixed(1)}px`);
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", i % 3 === 0 ? "#i-star" : "#i-heart");
      heart.appendChild(use);
      layer.appendChild(heart);
      window.setTimeout(() => heart.remove(), 1000);
    }
  }

  function spawnHeartRain(count = 38) {
    const layer = $("#cursorHearts");
    if (!layer) return;
    const palette = ["#ff5ea8", "#ff8fd8", "#c084fc", "#ffd166", "#f472b6", "#a855f7"];
    for (let i = 0; i < count; i++) {
      const heart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      heart.setAttribute("class", "heart-particle heart-particle--rain");
      heart.setAttribute("viewBox", "0 0 12 11");
      const dur = 1.8 + Math.random() * 1.4;
      const delay = Math.random() * 0.9;
      const drift = (Math.random() - 0.5) * 140;
      const spin = (Math.random() < 0.5 ? -1 : 1) * (140 + Math.random() * 240);
      heart.style.left = `${(Math.random() * 96 + 2).toFixed(1)}vw`;
      heart.style.top = `0px`;
      heart.style.color = palette[i % palette.length];
      heart.style.setProperty("--dur", `${dur.toFixed(2)}s`);
      heart.style.setProperty("--delay", `${delay.toFixed(2)}s`);
      heart.style.setProperty("--drift", `${drift.toFixed(0)}px`);
      heart.style.setProperty("--spin", `${spin.toFixed(0)}deg`);
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", i % 4 === 0 ? "#i-star" : "#i-heart");
      heart.appendChild(use);
      layer.appendChild(heart);
      window.setTimeout(() => heart.remove(), Math.ceil((dur + delay + 0.2) * 1000));
    }
  }

  function initHeartCounter() {
    const countEl = $("#browserHeartCount");
    const heartBtn = $("#browserHeartBtn");
    const urlHeartBtn = $("#browserUrlHeartBtn");
    if (countEl) countEl.textContent = String(heartLikes);

    const addHeart = (e) => {
      heartLikes += 1;
      try { window.localStorage.setItem("kurizu.hearts", String(heartLikes)); } catch (_) {}
      if (countEl) countEl.textContent = String(heartLikes);
      playSfx("coin");
      const rect = e.currentTarget.getBoundingClientRect();
      spawnHeartShower(rect.left + rect.width / 2, rect.top + rect.height / 2, 14);
      heartBtn?.classList.remove("is-pulsing");
      void heartBtn?.offsetWidth;
      heartBtn?.classList.add("is-pulsing");
      if (heartLikes % 10 === 0) {
        toast(`woah, ${heartLikes} hearts sent! wisteria loves you ♡`);
      }
    };

    heartBtn?.addEventListener("click", addHeart);
    urlHeartBtn?.addEventListener("click", addHeart);
  }
  initHeartCounter();

  /* ============================================================
     HERO BROWSER TABS & DRAGGABLE FLOATING WINDOWS
     ============================================================ */
  const draggableOffsets = new Map();
  let topZ = 15;

  function resetAllDraggableWindows() {
    $$("[data-draggable]").forEach((win) => {
      win.style.transform = "";
      win.style.zIndex = "";
      win.classList.remove("is-dragged");
    });
    draggableOffsets.clear();
    playSfx("pop");
    toast("desktop windows tidied up ✨");
  }

  function initDraggableWindows() {
    $$("[data-draggable]").forEach((win) => {
      if (win.dataset.dragBound === "1") return;
      win.dataset.dragBound = "1";
      const handle = $("[data-drag-handle]", win) || win;
      let dragging = false;
      let startX = 0;
      let startY = 0;
      let baseX = 0;
      let baseY = 0;

      handle.addEventListener("pointerdown", (e) => {
        if (window.innerWidth <= 860) return; // keep stacked layout clean on mobile
        if (e.target.closest("button, a, input, sakuga-slider, sakuga-button")) return;
        dragging = true;
        topZ += 1;
        win.style.zIndex = String(topZ);
        win.classList.add("is-dragging", "is-dragged");
        const cur = draggableOffsets.get(win) || { x: 0, y: 0 };
        baseX = cur.x;
        baseY = cur.y;
        startX = e.clientX;
        startY = e.clientY;
        try { handle.setPointerCapture(e.pointerId); } catch (_) {}
      });

      handle.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const nx = baseX + (e.clientX - startX);
        const ny = baseY + (e.clientY - startY);
        draggableOffsets.set(win, { x: nx, y: ny });
        win.style.transform = `translate3d(${Math.round(nx)}px, ${Math.round(ny)}px, 0)`;
      });

      const stopDrag = (e) => {
        if (!dragging) return;
        dragging = false;
        win.classList.remove("is-dragging");
        try { handle.releasePointerCapture(e.pointerId); } catch (_) {}
      };
      handle.addEventListener("pointerup", stopDrag);
      handle.addEventListener("pointercancel", stopDrag);

      handle.addEventListener("dblclick", (e) => {
        if (e.target.closest("button, a, input")) return;
        draggableOffsets.delete(win);
        win.style.transform = "";
        win.classList.remove("is-dragged");
        playSfx("pop");
      });
    });
  }
  initDraggableWindows();

  function initHeroBrowser() {
    const tabsWrap = $("#browserTabs");
    const urlText = $("#browserUrlText");
    const catTab = $("#browserCatTab");
    const plusBtn = $("#browserPlusBtn");
    const backBtn = $("#browserBackBtn");
    const fwdBtn = $("#browserForwardBtn");
    const refreshBtn = $("#browserRefreshBtn");
    const restoreTabsBtn = $("#browserRestoreTabsBtn");
    if (!tabsWrap) return;

    const tabOrder = ["home", "apps", "secret", "cat"];
    const tabUrls = {
      home: "https://kurizu.exe",
      apps: "kurizu://desktop/my-apps",
      secret: "kurizu://new-tab/workbench",
      cat: "kurizu://secret/wisteria_dance.webp",
      empty: "kurizu://no-tabs-open",
    };
    let currentTab = "home";

    function getOpenTabs() {
      return tabOrder.filter((id) => {
        const el = tabsWrap.querySelector(`.browser__tab[data-tab="${id}"]`);
        return el && !el.hidden;
      });
    }

    function switchBrowserTab(tabId) {
      const targetBtn = tabsWrap.querySelector(`.browser__tab[data-tab="${tabId}"]`);
      if (targetBtn && targetBtn.hidden) targetBtn.hidden = false;
      currentTab = tabId;

      $$(".browser__tab", tabsWrap).forEach((t) => {
        const active = t.dataset.tab === tabId && !t.hidden;
        t.classList.toggle("is-active", active);
        t.classList.toggle("browser__tab--ghost", !active);
      });

      $$("[data-tab-pane]").forEach((pane) => {
        const active = pane.dataset.tabPane === tabId;
        pane.hidden = !active;
        pane.classList.toggle("is-active", active);
      });

      if (urlText && tabUrls[tabId]) {
        urlText.textContent = tabUrls[tabId];
      }
      playSfx("pop");
    }

    function closeBrowserTab(tabId) {
      const tabBtn = tabsWrap.querySelector(`.browser__tab[data-tab="${tabId}"]`);
      if (!tabBtn) return;
      tabBtn.hidden = true;
      tabBtn.classList.remove("is-active");
      const remaining = getOpenTabs();
      if (remaining.length > 0) {
        if (currentTab === tabId) {
          switchBrowserTab(remaining[0]);
        } else {
          playSfx("pop");
        }
        toast(`closed tab "${tabId}" — click + to reopen ✨`);
      } else {
        switchBrowserTab("empty");
        toast("all tabs closed! click + to reopen");
      }
    }

    function restoreClosedTab() {
      const closed = tabOrder.find((id) => {
        const el = tabsWrap.querySelector(`.browser__tab[data-tab="${id}"]`);
        return el && el.hidden;
      });
      if (closed) {
        const el = tabsWrap.querySelector(`.browser__tab[data-tab="${closed}"]`);
        if (el) el.hidden = false;
        switchBrowserTab(closed);
        if (closed === "cat") toast("secret tab unlocked: wisteria_dance.webp ♪");
        else toast(`reopened ${closed} tab ✨`);
      } else {
        const open = getOpenTabs();
        const idx = open.indexOf(currentTab);
        switchBrowserTab(open[(idx + 1) % open.length]);
      }
    }

    tabsWrap.addEventListener("click", (e) => {
      const closeBtn = e.target.closest("[data-close-tab]");
      if (closeBtn) {
        e.stopPropagation();
        closeBrowserTab(closeBtn.dataset.closeTab);
        return;
      }
      const tab = e.target.closest(".browser__tab[data-tab]");
      if (!tab) return;
      switchBrowserTab(tab.dataset.tab);
    });

    tabsWrap.addEventListener("keydown", (e) => {
      const closeBtn = e.target.closest("[data-close-tab]");
      if (closeBtn && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        e.stopPropagation();
        closeBrowserTab(closeBtn.dataset.closeTab);
      }
    });

    plusBtn?.addEventListener("click", () => {
      restoreClosedTab();
    });

    restoreTabsBtn?.addEventListener("click", () => {
      ["home", "apps", "secret"].forEach((id) => {
        const el = tabsWrap.querySelector(`.browser__tab[data-tab="${id}"]`);
        if (el) el.hidden = false;
      });
      switchBrowserTab("home");
      toast("default browser tabs restored ✨");
    });

    backBtn?.addEventListener("click", () => {
      const visibleTabs = getOpenTabs();
      if (!visibleTabs.length) return;
      const idx = Math.max(0, visibleTabs.indexOf(currentTab));
      switchBrowserTab(visibleTabs[(idx - 1 + visibleTabs.length) % visibleTabs.length]);
    });

    fwdBtn?.addEventListener("click", () => {
      const visibleTabs = getOpenTabs();
      if (!visibleTabs.length) return;
      const idx = Math.max(0, visibleTabs.indexOf(currentTab));
      switchBrowserTab(visibleTabs[(idx + 1) % visibleTabs.length]);
    });

    refreshBtn?.addEventListener("click", () => {
      const body = $("#browserBody");
      if (body) {
        body.classList.remove("is-refreshing");
        void body.offsetWidth;
        body.classList.add("is-refreshing");
      }
      playSfx("powerup");
      toast("refreshed kurizu.exe — 100% purple ✨");
    });

    // Lab actions inside secret tabs
    $("#browserBody")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-lab-action]");
      if (!btn) return;
      const act = btn.dataset.labAction;
      if (act === "feed") {
        feedPet();
      } else if (act === "terminal") {
        restoreWindowById("about");
        $("#about")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        window.setTimeout(() => $("#terminalInput")?.focus(), 450);
      } else if (act === "party") {
        togglePartyMode();
      } else if (act === "arcade") {
        openGame();
      } else if (act === "sound") {
        playSfx("powerup", true);
        toast("♪ 8-bit chiptune powerup! ♪");
      } else if (act === "reset-win") {
        restoreAllDesktopWindows();
      } else if (act === "heart-shower") {
        const r = btn.getBoundingClientRect();
        playSfx("coin", true);
        spawnHeartShower(r.left + r.width / 2, r.top + r.height / 2, 18);
        spawnHeartRain(38);
        toast("♥ raining hearts! ♥");
      }
    });
  }
  initHeroBrowser();

  /* ============================================================
     WINDOWS-STYLE DESKTOP OS: ICONS, FLOATING WINDOWS, TASKBAR & START SEARCH
     ============================================================ */
  const APP_EXTENSIONS = {
    drift: { file: "drift.apk", ext: ".APK", color: "#ff8ecb" },
    kizuna: { file: "kizuna.apk", ext: ".APK", color: "#ff4fa0" },
    "free-game-claimer": { file: "free_games.crx", ext: ".CRX", color: "#ff4fa0" },
    wisp: { file: "wisp.exe", ext: ".EXE", color: "#c084fc" },
    aipet: { file: "AIPet.exe", ext: ".EXE", color: "#a855f7" },
    pixify: { file: "pixify.app", ext: ".WEB", color: "#ec4899" },
    wobble: { file: "wobble.app", ext: ".WEB", color: "#f59e0b" },
    malfoy: { file: "malfoy.exe", ext: ".EXE", color: "#ef4444" },
    "forest-run": { file: "forest_run.exe", ext: ".GAME", color: "#10b981" },
    "ai-blocker": { file: "ai_blocker.crx", ext: ".CRX", color: "#3b82f6" },
    "dns-changer": { file: "dns_ph.apk", ext: ".APK", color: "#06b6d4" },
    lanshare: { file: "kurizu.dropship", ext: ".APP", color: "#8b5cf6" },
    firesword: { file: "firesword.mc", ext: ".MOD", color: "#f97316" },
  };

  /* Bespoke vector/pixel app icons for all desktop shortcuts (no photo thumbnails) */
  const CUSTOM_APP_ICONS = {
    "win-launchpad": {
      bg: "linear-gradient(145deg, #6d28d9, #2e1065)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M5 12a3 3 0 0 1 3-3h11l3 4h18a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V12Z" fill="#c084fc" stroke="#1e0936" stroke-width="2.5"/>
        <rect x="9" y="13" width="11" height="10" rx="2" fill="#bef264" stroke="#1e0936" stroke-width="2"/>
        <rect x="19" y="11" width="11" height="11" rx="2" fill="#ff5ea8" stroke="#1e0936" stroke-width="2"/>
        <rect x="28" y="13" width="11" height="10" rx="2" fill="#38bdf8" stroke="#1e0936" stroke-width="2"/>
        <path d="M5 20h38v16a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V20Z" fill="#a855f7" stroke="#1e0936" stroke-width="2.5"/>
        <rect x="15" y="25" width="5" height="5" rx="1" fill="#fde047" stroke="#1e0936" stroke-width="1.5"/>
        <rect x="22" y="25" width="5" height="5" rx="1" fill="#bef264" stroke="#1e0936" stroke-width="1.5"/>
        <rect x="29" y="25" width="5" height="5" rx="1" fill="#ff8fd8" stroke="#1e0936" stroke-width="1.5"/>
      </svg>`,
    },
    "win-work": {
      bg: "linear-gradient(145deg, #4c1d95, #2e1065)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M6 13a3 3 0 0 1 3-3h10l3 4h17a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V13Z" fill="#fbbf24" stroke="#1e0936" stroke-width="2.5"/>
        <rect x="10" y="15" width="28" height="14" rx="2" fill="#fef3c7" stroke="#1e0936" stroke-width="2"/>
        <path d="M6 20h36v15a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V20Z" fill="#f59e0b" stroke="#1e0936" stroke-width="2.5"/>
        <path d="m19 25-3 3.5 3 3.5M29 25l3 3.5-3 3.5M25.5 24l-3 9" stroke="#1e0936" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
    },
    "win-gallery": {
      bg: "linear-gradient(145deg, #831843, #500724)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M24 8C14.6 8 7 15 7 23.6 7 32.2 14.3 39 23 39c2.7 0 4.5-1.9 4.5-4.1 0-1.1-.5-2-.5-3 0-1.6 1.3-2.9 3-2.9h3.4c4.3 0 7.6-3.4 7.6-7.8C41 13.7 33.4 8 24 8Z" fill="#fde68a" stroke="#1e0936" stroke-width="2.5"/>
        <circle cx="15.5" cy="20" r="2.8" fill="#ff5ea8" stroke="#1e0936" stroke-width="1.6"/>
        <circle cx="22" cy="15" r="2.8" fill="#38bdf8" stroke="#1e0936" stroke-width="1.6"/>
        <circle cx="29.5" cy="16.5" r="2.8" fill="#a855f7" stroke="#1e0936" stroke-width="1.6"/>
        <circle cx="33.5" cy="22.5" r="2.5" fill="#4ade80" stroke="#1e0936" stroke-width="1.6"/>
        <circle cx="16.5" cy="28" r="2.5" fill="#fb923c" stroke="#1e0936" stroke-width="1.6"/>
        <circle cx="22.5" cy="33" r="2.4" fill="#831843" stroke="#1e0936" stroke-width="1.6"/>
      </svg>`,
    },
    "win-kurizu3d": {
      bg: "linear-gradient(145deg, #701a75, #3b0764)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M24 7 39 15.5v17L24 41 9 32.5v-17L24 7Z" fill="#e879f9" stroke="#1e0936" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M24 7 39 15.5 24 24 9 15.5 24 7Z" fill="#f5d0fe" stroke="#1e0936" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M24 24v17L9 32.5v-17L24 24Z" fill="#d946ef" stroke="#1e0936" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M24 24 39 15.5v17L24 41V24Z" fill="#a21caf" stroke="#1e0936" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="24" cy="24" r="2.6" fill="#bef264" stroke="#1e0936" stroke-width="1.6"/>
      </svg>`,
    },
    "win-about": {
      bg: "linear-gradient(145deg, #065f46, #064e3b)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M11 8h19l8 8v24a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z" fill="#fef9c3" stroke="#1e0936" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="M30 8v8h8" fill="#fde047" stroke="#1e0936" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="13" y="18" width="13" height="8" rx="2" fill="#1e0936"/>
        <path d="m15.5 20.5 2.2 1.7-2.2 1.8M19.5 24h3" stroke="#4ade80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M14 31h20M14 35.5h14" stroke="#1e0936" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`,
    },
    "win-reel": {
      bg: "linear-gradient(145deg, #9d174d, #4c0519)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="7" y="17" width="34" height="23" rx="3" fill="#311042" stroke="#1e0936" stroke-width="2.5"/>
        <path d="M7 11a2 2 0 0 1 2-2h30a2 2 0 0 1 2 2v6H7v-6Z" fill="#f472b6" stroke="#1e0936" stroke-width="2.5"/>
        <path d="m13 9 4 8M23 9l4 8M33 9l4 8" stroke="#1e0936" stroke-width="2.5"/>
        <path d="m20 23 11 5.5L20 34V23Z" fill="#bef264" stroke="#1e0936" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>`,
    },
    "win-contact": {
      bg: "linear-gradient(145deg, #155e75, #083344)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="6" y="13" width="36" height="24" rx="3" fill="#e0f2fe" stroke="#1e0936" stroke-width="2.5"/>
        <path d="m7 14 17 13L41 14" fill="#7dd3fc"/>
        <path d="m7 14 17 13L41 14" stroke="#1e0936" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M24 22.5c-1.8-2-4.8-1.5-4.8 1.2 0 2.5 4.8 5.3 4.8 5.3s4.8-2.8 4.8-5.3c0-2.7-3-3.2-4.8-1.2Z" fill="#ff5ea8" stroke="#1e0936" stroke-width="1.8"/>
      </svg>`,
    },
    "win-browser": {
      bg: "linear-gradient(145deg, #6d28d9, #3b0764)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="6" y="9" width="36" height="30" rx="4" fill="#f3e8ff" stroke="#1e0936" stroke-width="2.5"/>
        <path d="M6 13a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v4H6v-4Z" fill="#c084fc" stroke="#1e0936" stroke-width="2.5"/>
        <circle cx="11" cy="13" r="1.5" fill="#ff5ea8"/>
        <circle cx="15.5" cy="13" r="1.5" fill="#fbbf24"/>
        <circle cx="20" cy="13" r="1.5" fill="#4ade80"/>
        <circle cx="24" cy="28" r="8" fill="#a855f7" stroke="#1e0936" stroke-width="2.2"/>
        <ellipse cx="24" cy="28" rx="3.8" ry="8" stroke="#fef08a" stroke-width="1.8"/>
        <path d="M16.5 28h15" stroke="#fef08a" stroke-width="1.8"/>
      </svg>`,
    },
    "win-profile": {
      bg: "linear-gradient(145deg, #b45309, #451a03)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="7" y="10" width="34" height="28" rx="4" fill="#fef3c7" stroke="#1e0936" stroke-width="2.5"/>
        <path d="M7 14a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v4H7v-4Z" fill="#f59e0b" stroke="#1e0936" stroke-width="2.5"/>
        <circle cx="17" cy="26" r="4.2" fill="#c084fc" stroke="#1e0936" stroke-width="2"/>
        <path d="M11.5 34.5c1-3 3-4.2 5.5-4.2s4.5 1.2 5.5 4.2" fill="#c084fc" stroke="#1e0936" stroke-width="2" stroke-linecap="round"/>
        <path d="M26 24h10M26 28.5h7" stroke="#1e0936" stroke-width="2.3" stroke-linecap="round"/>
        <circle cx="34.5" cy="32.5" r="4" fill="#bef264" stroke="#1e0936" stroke-width="1.8"/>
        <path d="m32.8 32.5 1.2 1.3 2.4-2.4" stroke="#1e0936" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
    },
    drift: {
      bg: "linear-gradient(145deg, #f3e0ff, #8b4fd0)",
      img: "assets/images/drift-icon.png",
    },
    kizuna: {
      bg: "linear-gradient(145deg, #f3e0ff, #8b4fd0)",
      img: "assets/images/kizuna-icon.png",
    },
    "free-game-claimer": {
      bg: "linear-gradient(145deg, #f3e0ff, #b57ae8)",
      img: "assets/images/free-game-claimer-icon.png",
    },
    wisp: {
      bg: "linear-gradient(145deg, #7a3bc4, #2f0a44)",
      img: "assets/images/wisp-icon.svg",
    },
    aipet: {
      bg: "linear-gradient(145deg, #7e22ce, #3b0764)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="m11 20 2-11 8 6h6l8-6 2 11v14a6 6 0 0 1-6 6H17a6 6 0 0 1-6-6V20Z" fill="#d8b4fe" stroke="#1e0936" stroke-width="2.5" stroke-linejoin="round"/>
        <path d="m14 17 1-5 4 3M34 17l-1-5-4 3" fill="#ff8fd8"/>
        <circle cx="18.5" cy="26" r="2.2" fill="#1e0936"/>
        <circle cx="29.5" cy="26" r="2.2" fill="#1e0936"/>
        <ellipse cx="15" cy="29" rx="2" ry="1.2" fill="#ff5ea8"/>
        <ellipse cx="33" cy="29" rx="2" ry="1.2" fill="#ff5ea8"/>
        <path d="M21 29.5c1 1.4 2 1.4 3 0 1 1.4 2 1.4 3 0" stroke="#1e0936" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
    },
    pixify: {
      bg: "linear-gradient(145deg, #86198f, #3b0764)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="8" y="14" width="10" height="10" fill="#ff5ea8" stroke="#1e0936" stroke-width="2.2"/>
        <rect x="18" y="14" width="10" height="10" fill="#c084fc" stroke="#1e0936" stroke-width="2.2"/>
        <rect x="8" y="24" width="10" height="10" fill="#38bdf8" stroke="#1e0936" stroke-width="2.2"/>
        <rect x="18" y="24" width="10" height="10" fill="#fde047" stroke="#1e0936" stroke-width="2.2"/>
        <path d="m24 28 14-14 3 3-14 14-3-3Z" fill="#bef264" stroke="#1e0936" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M37 8v5M34.5 10.5h5" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`,
    },
    wobble: {
      bg: "linear-gradient(145deg, #9a3412, #431407)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="7" y="9" width="34" height="30" rx="5" fill="#1e1b4b" stroke="#1e0936" stroke-width="2.5"/>
        <path d="M11 24c3-9 6-9 9 0s6 9 9 0 5-9 8 0" stroke="#bef264" stroke-width="3" stroke-linecap="round"/>
        <path d="M11 29c3-6 6-6 9 0s6 6 9 0 5-6 8 0" stroke="#ff5ea8" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="20" cy="14" r="2.2" fill="#fbbf24"/>
        <circle cx="28" cy="14" r="2.2" fill="#38bdf8"/>
      </svg>`,
    },
    malfoy: {
      bg: "linear-gradient(145deg, #2b4c3f, #181028)",
      img: "assets/images/malfoid-icon.png",
    },
    "forest-run": {
      bg: "linear-gradient(145deg, #065f46, #1e1b4b)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="m17 9 9 12h-5l6 10H11l6-10h-5l5-12Z" fill="#34d399" stroke="#1e0936" stroke-width="2.3" stroke-linejoin="round"/>
        <path d="m31 12 8 11h-4l5 9H24l5-9h-4l6-11Z" fill="#10b981" stroke="#1e0936" stroke-width="2.3" stroke-linejoin="round"/>
        <rect x="13" y="27" width="22" height="12" rx="6" fill="#c084fc" stroke="#1e0936" stroke-width="2.4"/>
        <path d="M19 31v4M17 33h4" stroke="#1e0936" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="28" cy="32" r="1.5" fill="#fde047"/>
        <circle cx="31" cy="34" r="1.5" fill="#ff5ea8"/>
      </svg>`,
    },
    "ai-blocker": {
      bg: "linear-gradient(145deg, #991b1b, #450a0a)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M24 7 38 12v11c0 9.5-6 16-14 19-8-3-14-9.5-14-19V12L24 7Z" fill="#ef4444" stroke="#1e0936" stroke-width="2.5" stroke-linejoin="round"/>
        <rect x="16" y="17" width="16" height="13" rx="3" fill="#fef2f2" stroke="#1e0936" stroke-width="2.2"/>
        <circle cx="21" cy="23.5" r="1.8" fill="#1e0936"/>
        <circle cx="27" cy="23.5" r="1.8" fill="#1e0936"/>
        <path d="m14 33 20-19" stroke="#fde047" stroke-width="3.4" stroke-linecap="round"/>
      </svg>`,
    },
    "dns-changer": {
      bg: "linear-gradient(145deg, #0369a1, #1e1b4b)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <circle cx="24" cy="24" r="15" fill="#38bdf8" stroke="#1e0936" stroke-width="2.5"/>
        <ellipse cx="24" cy="24" rx="7" ry="15" stroke="#1e0936" stroke-width="2"/>
        <path d="M9 24h30" stroke="#1e0936" stroke-width="2"/>
        <path d="m26 11-9 14h7l-2 12 11-15h-7l2-11Z" fill="#fde047" stroke="#1e0936" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>`,
    },
    lanshare: {
      bg: "linear-gradient(160deg, #ffb0d6, #ff99c8)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M15 5H33V22H42L24 44L6 22H15V5Z" fill="#340542" stroke="#0d0214" stroke-width="2" stroke-linejoin="round"/>
        <path d="M18 8H30V25H36.5L24 40L11.5 25H18V8Z" fill="#9d3fa8" stroke="#0d0214" stroke-width="1.4" stroke-linejoin="round"/>
      </svg>`,
    },
    firesword: {
      bg: "linear-gradient(145deg, #9a3412, #311042)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M28 9c3 4-1 7 2 10 3-2 5-6 5-6 3 5 1 11-3 15-4 4-11 4-15 0-4-4-3-11 2-15 0 0 0 4 3 4 1-3 3-6 6-8Z" fill="#fb923c"/>
        <path d="m35 10 3 3-17 17-3-3L35 10Z" fill="#fde047" stroke="#1e0936" stroke-width="2.3" stroke-linejoin="round"/>
        <path d="m13 25 10 10M15 33l-5 5" stroke="#1e0936" stroke-width="3" stroke-linecap="round"/>
        <circle cx="10" cy="38" r="2.5" fill="#ef4444" stroke="#1e0936" stroke-width="1.8"/>
      </svg>`,
    },
    "win-chess": {
      bg: "linear-gradient(145deg, #c084fc, #4c1d95)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="8" y="34" width="32" height="6" rx="2.5" fill="#fde047" stroke="#1e0936" stroke-width="2.3"/>
        <path d="M15 34c1-6 4-10 6-14-3 1-6 0-7-3 0-4 4-8 10-9l2-3 4 3c4 2 6 6 6 11 0 6-3 10-3 15H15Z" fill="#f5f3ff" stroke="#1e0936" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="20.5" cy="14" r="1.7" fill="#1e0936"/>
      </svg>`,
    },
    "win-laststand": {
      bg: "linear-gradient(145deg, #ec4899, #4c1d95)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M35 8 23 20l5 5L40 13V8h-5Z" fill="#fde047" stroke="#1e0936" stroke-width="2.3" stroke-linejoin="round"/>
        <path d="m19 24-6 6 3 3 6-6" fill="#ff5ea8" stroke="#1e0936" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="m17 19 12 12" stroke="#bef264" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M13 8 25 20l-5 5L8 13V8h5Z" fill="#c084fc" stroke="#1e0936" stroke-width="2.3" stroke-linejoin="round"/>
        <circle cx="24" cy="36" r="4" fill="#22d3ee" stroke="#1e0936" stroke-width="2"/>
      </svg>`,
    },
    "win-buckshot": {
      bg: "linear-gradient(145deg, #ef4444, #3b0764)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="11" y="10" width="11" height="20" rx="2" fill="#ef4444" stroke="#1e0936" stroke-width="2.3"/>
        <rect x="10" y="30" width="13" height="8" rx="1.5" fill="#fde047" stroke="#1e0936" stroke-width="2.3"/>
        <rect x="26" y="10" width="11" height="20" rx="2" fill="#38bdf8" stroke="#1e0936" stroke-width="2.3"/>
        <rect x="25" y="30" width="13" height="8" rx="1.5" fill="#fde047" stroke="#1e0936" stroke-width="2.3"/>
      </svg>`,
    },
    "win-wiggly": {
      bg: "linear-gradient(145deg, #f472b6, #6d28d9)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M9 32c4-8 8-8 12 0s8 8 12 0 4-8 6-6" stroke="#fde047" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M32 9 39 16 22 33 13 35 15 26 32 9Z" fill="#fff" stroke="#1e0936" stroke-width="2.3" stroke-linejoin="round"/>
        <circle cx="13" cy="14" r="3" fill="#38bdf8"/>
        <circle cx="36" cy="34" r="2.5" fill="#4ade80"/>
      </svg>`,
    },
    "win-terminal": {
      bg: "linear-gradient(145deg, #18181b, #09090b)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="6" y="9" width="36" height="30" rx="5" fill="#11131a" stroke="#4ade80" stroke-width="2.4"/>
        <path d="M13 19l7 5-7 5" stroke="#4ade80" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M23 29h12" stroke="#c084fc" stroke-width="3" stroke-linecap="round"/>
      </svg>`,
    },
    "win-files": {
      bg: "linear-gradient(145deg, #f59e0b, #b45309)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M7 14a3 3 0 0 1 3-3h10l4 4h14a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V14Z" fill="#fde047" stroke="#1e0936" stroke-width="2.3"/>
        <path d="M7 19h34v17a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V19Z" fill="#fbbf24" stroke="#1e0936" stroke-width="2.3"/>
        <rect x="15" y="25" width="18" height="3" rx="1.5" fill="#1e0936" opacity="0.35"/>
      </svg>`,
    },
    "win-kinito": {
      bg: "linear-gradient(145deg, #f472b6, #7e22ce)",
      svg: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <circle cx="24" cy="26" r="14" fill="#c084fc" stroke="#1e0936" stroke-width="2.4"/>
        <path d="M12 18 10 8l9 5M36 18l2-10-9 5" fill="#c084fc" stroke="#1e0936" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="19" cy="25" r="2.6" fill="#1e0936"/>
        <circle cx="29" cy="25" r="2.6" fill="#1e0936"/>
        <path d="M20 31c2 2 6 2 8 0" stroke="#1e0936" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    },
  };

  function getCustomAppIcon(id) {
    return CUSTOM_APP_ICONS[id] || CUSTOM_APP_ICONS["win-work"];
  }

  function getDesktopShortcutItems() {
    const projectList = config.projects || [];
    const projectCount = projectList.length;
    const hasNewApp = projectList.some((p) => p.isNew);
    const systemItems = [
      {
        id: "win-launchpad",
        kind: "os-win",
        targetWin: "launchpad",
        title: "My Apps Folder",
        subtitle: `${projectCount} Apps Made by Kurizu`,
        file: "my_apps.dir",
        ext: "DIR",
        color: "#a855f7",
        image: "assets/sprites/idle-still.webp",
        isNew: hasNewApp,
      },
      {
        id: "win-work",
        kind: "os-win",
        targetWin: "work",
        title: "Projects Explorer",
        subtitle: "Case Studies & Details",
        file: "projects.exe",
        ext: ".EXE",
        color: "#8b5cf6",
        image: "assets/sprites/idle-still.webp",
      },
      {
        id: "win-gallery",
        kind: "os-win",
        targetWin: "gallery",
        title: "Art Gallery",
        subtitle: "57 Hand-drawn Pieces & Sketches",
        file: "art_gallery.exe",
        ext: ".ART",
        color: "#f43f5e",
        image: "assets/arts/digital/wisteria-night.webp",
      },
      {
        id: "win-kurizu3d",
        kind: "os-win",
        targetWin: "kurizu3d",
        title: "Kurizu 3D Rig",
        subtitle: "Interactive WebGL Character",
        file: "kurizu_3d.exe",
        ext: ".3D",
        color: "#d946ef",
        image: "assets/sprites/mascot-still.webp",
      },
      {
        id: "win-about",
        kind: "os-win",
        targetWin: "about",
        title: "About & Terminal",
        subtitle: "Bio, Toolkit & Shell",
        file: "about_me.txt",
        ext: ".TXT",
        color: "#22c55e",
        image: "assets/sprites/avatar-still.webp",
      },
      {
        id: "win-reel",
        kind: "os-win",
        targetWin: "reel",
        title: "Showreel.mp4",
        subtitle: "2026 Motion & Video Montage",
        file: "showreel.mp4",
        ext: ".MP4",
        color: "#ec4899",
        image: "assets/images/malfoy-desktop.webp",
      },
      {
        id: "win-contact",
        kind: "os-win",
        targetWin: "contact",
        title: "Say Hi / Contact",
        subtitle: "Socials, Links & Collabs",
        file: "contact.exe",
        ext: ".MSG",
        color: "#06b6d4",
        image: "assets/sprites/pet-still.webp",
      },
      {
        id: "win-browser",
        kind: "os-win",
        targetWin: "browser",
        title: "kurizu.exe Browser",
        subtitle: "Welcome & 3am Lab Workbench",
        file: "kurizu.exe",
        ext: ".WWW",
        color: "#a855f7",
        image: "assets/sprites/dance-still.webp",
      },
      {
        id: "win-profile",
        kind: "os-win",
        targetWin: "profile",
        title: "Official Account",
        subtitle: "Verified Profile Card",
        file: "profile.card",
        ext: ".ID",
        color: "#eab308",
        image: "assets/sprites/avatar.webp",
      },
      {
        id: "win-chess",
        kind: "os-win",
        targetWin: "chess",
        title: "Wisteria 3D Chess",
        subtitle: "Easy → Grandmaster vs. 3D Wisteria",
        file: "chess.exe",
        ext: ".3D",
        color: "#c084fc",
        image: "assets/sprites/pet-still.webp",
      },
      {
        id: "win-buckshot",
        kind: "os-win",
        targetWin: "buckshot",
        title: "Buckshot Roulette",
        subtitle: "12-Gauge Showdown vs. 3D Wisteria",
        file: "buckshot.exe",
        ext: ".3D",
        color: "#ef4444",
        image: "assets/sprites/pet-still.webp",
        isNew: true,
      },
      {
        id: "win-wiggly",
        kind: "os-win",
        targetWin: "wiggly",
        title: "WigglyPaint",
        subtitle: "Animated Wobble MS Paint + GIF Export",
        file: "wigglypaint.exe",
        ext: ".APP",
        color: "#f472b6",
        isNew: true,
      },
      {
        id: "win-terminal",
        kind: "os-win",
        targetWin: "terminal",
        title: "KURIZU.OS Terminal",
        subtitle: "Linux Bash Shell · Launch Any App",
        file: "terminal.sh",
        ext: ".SH",
        color: "#4ade80",
        isNew: true,
      },
      {
        id: "win-files",
        kind: "os-win",
        targetWin: "files",
        title: "File Explorer",
        subtitle: "Browse Desktop, Games & Files",
        file: "explorer.exe",
        ext: ".DIR",
        color: "#f59e0b",
        isNew: true,
      },
    ];

    const projectApps = (config.projects || []).map((p) => {
      const meta = APP_EXTENSIONS[p.id] || { file: `${p.id}.exe`, ext: ".APP", color: "#a855f7" };
      return {
        id: p.id,
        kind: p.play ? "game-or-case" : "project",
        title: p.title,
        subtitle: p.subtitle || p.categoryLabel,
        file: meta.file,
        ext: meta.ext,
        color: meta.color,
        image: p.image,
        tags: (p.tags || []).join(" "),
        isNew: Boolean(p.isNew),
      };
    });

    return [...systemItems, ...projectApps];
  }

  function launchDesktopApp(item) {
    playSfx("powerup");
    if (item.kind === "os-win") {
      openDesktopWindow(item.targetWin);
      toast(`opened ${item.file} ✨`);
    } else if (item.kind === "game-or-case" && item.id === "forest-run") {
      openDesktopWindow("arcade");
      toast("opened forest_run.exe arcade cabinet ✨");
    } else if (item.id === "lanshare") {
      openDesktopWindow("dropship");
      toast("opened kurizu.dropship desktop window ✨");
    } else if (item.kind === "project" || item.kind === "game-or-case") {
      openProject(item.id);
      toast(`opened ${item.file} window ✨`);
    } else if (item.kind === "terminal") {
      openDesktopWindow("about");
      window.setTimeout(() => $("#terminalInput")?.focus(), 180);
      toast("opened terminal.sh — type help!");
    }
  }

  const desktopIconOffsets = new Map();

  function initDesktopAppIcons() {
    const osGrid = $("#osDesktopIcons");
    const folderGrids = [$("#desktopAppsGrid"), $("#browserAppsGrid")].filter(Boolean);
    const grids = [osGrid, ...folderGrids].filter(Boolean);
    if (!grids.length) return;
    const allItems = getDesktopShortcutItems();
    // Main desktop shows only the folders & system icons (including the my_apps.dir folder);
    // Opening my_apps.dir reveals the apps made by Kurizu (and a few open-source picks).
    const desktopOnlyItems = allItems.filter((item) => item.kind === "os-win");
    const myAppsOnlyItems = allItems.filter((item) => item.kind !== "os-win");
    const statusEl = $("#desktopSelectionStatus");

    const renderIconButtons = (list) => list.map((item) => {
      const iconMeta = getCustomAppIcon(item.id);
      const artMarkup = iconMeta.img
        ? `<span class="desktop-icon__art desktop-icon__art--img"><img src="${esc(iconMeta.img)}" alt="" loading="lazy"></span>`
        : `<span class="desktop-icon__art">${iconMeta.svg}</span>`;
      return `
      <button type="button" class="desktop-icon${item.isNew ? " is-new" : ""}" role="listitem" data-app-id="${esc(item.id)}" title="${esc(item.title)} — ${esc(item.subtitle)} (Click to open)">
        <span class="desktop-icon__frame" style="--icon-bg:${esc(iconMeta.bg)}">
          ${item.isNew ? '<span class="desktop-icon__new">NEW</span>' : ""}
          ${artMarkup}
          <span class="desktop-icon__ext" style="--ext-bg:${esc(item.color)}">${esc(item.ext)}</span>
          <span class="desktop-icon__shortcut" aria-hidden="true">↗</span>
        </span>
        <span class="desktop-icon__label">${esc(item.file)}</span>
      </button>
    `;
    }).join("");

    if (osGrid) osGrid.innerHTML = renderIconButtons(desktopOnlyItems);
    const myAppsMarkup = renderIconButtons(myAppsOnlyItems);
    folderGrids.forEach((grid) => {
      grid.innerHTML = myAppsMarkup;
    });

    grids.forEach((grid) => {
      grid.addEventListener("click", (e) => {
        const btn = e.target.closest(".desktop-icon[data-app-id]");
        if (!btn || btn.dataset.justDragged === "1") return;
        const appId = btn.dataset.appId;
        const item = allItems.find((x) => x.id === appId);
        if (!item) return;

        $$(".desktop-icon").forEach((ic) => ic.classList.toggle("is-selected", ic.dataset.appId === appId));
        if (statusEl) {
          statusEl.textContent = `Opened: ${item.file} — ${item.subtitle}`;
        }
        launchDesktopApp(item);
      });

      // Drag icons around on the desktop
      $$(".desktop-icon", grid).forEach((iconBtn) => {
        let dragging = false;
        let moved = false;
        let sx = 0, sy = 0, bx = 0, by = 0;

        iconBtn.addEventListener("pointerdown", (e) => {
          if (e.button !== 0 || window.innerWidth <= 720) return;
          dragging = true;
          moved = false;
          const cur = desktopIconOffsets.get(iconBtn) || { x: 0, y: 0 };
          bx = cur.x; by = cur.y;
          sx = e.clientX; sy = e.clientY;
          try { iconBtn.setPointerCapture(e.pointerId); } catch (_) {}
        });

        iconBtn.addEventListener("pointermove", (e) => {
          if (!dragging) return;
          const dx = e.clientX - sx;
          const dy = e.clientY - sy;
          if (!moved && Math.hypot(dx, dy) < 6) return;
          moved = true;
          iconBtn.classList.add("is-dragging");
          const nx = bx + dx;
          const ny = by + dy;
          desktopIconOffsets.set(iconBtn, { x: nx, y: ny });
          iconBtn.style.transform = `translate3d(${Math.round(nx)}px, ${Math.round(ny)}px, 0)`;
        });

        const endIconDrag = (e) => {
          if (!dragging) return;
          dragging = false;
          iconBtn.classList.remove("is-dragging");
          try { iconBtn.releasePointerCapture(e.pointerId); } catch (_) {}
          if (moved) {
            iconBtn.dataset.justDragged = "1";
            window.setTimeout(() => { delete iconBtn.dataset.justDragged; }, 80);
          }
        };
        iconBtn.addEventListener("pointerup", endIconDrag);
        iconBtn.addEventListener("pointercancel", endIconDrag);
      });
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".desktop-icon")) {
        $$(".desktop-icon.is-selected").forEach((ic) => ic.classList.remove("is-selected"));
      }
    });
  }

  // Track managed desktop windows for floating OS window management
  const managedWindows = new Map();
  let focusedWinId = "browser";

  function focusDesktopWindow(id) {
    const info = managedWindows.get(id);
    if (!info) return;
    topZ += 1;
    info.el.style.zIndex = String(topZ);
    focusedWinId = id;
    managedWindows.forEach((w, wid) => {
      w.el.classList.toggle("is-focused", wid === id && !w.el.classList.contains("is-minimized") && !w.el.classList.contains("is-closed"));
    });
    updateTaskbarTray();
  }

  function syncPetGameWindowState() {
    let anyAppWindowOpen = false;
    managedWindows.forEach((info, wid) => {
      if (wid === "profile") return; // Default home desktop profile card stays visible alongside Wisteria
      if (info && !info.el.classList.contains("is-closed") && !info.el.classList.contains("is-minimized")) {
        anyAppWindowOpen = true;
      }
    });
    const modalOpen = Boolean(gameDialog && gameDialog.open);
    document.body.classList.toggle("is-playing-game", anyAppWindowOpen || modalOpen);
  }

  function openDesktopWindow(id) {
    if (document.body.classList.contains("is-wisteria-mad")) {
      const madInput = $("#madCmdInput");
      if (madInput) madInput.focus();
      return;
    }
    const info = managedWindows.get(id);
    if (!info) return;
    // On mobile phones, auto-minimize other open windows so only 1 window is shown at a time
    if (window.innerWidth <= 860) {
      managedWindows.forEach((w, wid) => {
        if (wid !== id && !w.el.classList.contains("is-closed")) {
          w.el.classList.add("is-minimized");
          w.el.classList.remove("is-focused", "is-maximized");
        }
      });
    }
    info.el.classList.remove("is-closed", "is-minimized");
    focusDesktopWindow(id);
    if (id === "kurizu3d") {
      window.setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
    } else if (id === "dropship") {
      const frame = $("#dropshipIframe");
      if (frame && (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank")) {
        frame.src = "dropship/index.html?windowed=1";
      }
    } else if (id === "chess") {
      const frame = $("#chessIframe");
      if (frame && (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank")) {
        frame.src = "chess/index.html?windowed=1&v=38";
      }
      window.setTimeout(nudgePetOutsideChessWindow, 40);
    } else if (id === "laststand") {
      const frame = $("#lastStandIframe");
      if (frame && (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank")) {
        frame.src = "last-stand/index.html?windowed=1&v=37";
      }
    } else if (id === "buckshot") {
      const frame = $("#buckshotIframe");
      if (frame && (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank")) {
        frame.src = "buckshot/index.html?windowed=1&v=30";
      }
    } else if (id === "wiggly") {
      const frame = $("#wigglyIframe");
      if (frame && (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank")) {
        frame.src = "wigglypaint/index.html?windowed=1&v=7";
      }
    } else if (id === "omori") {
      // Stop desktop background music when entering OMORI (it has its own BGM!)
      try { pause(); } catch (_) {}
      const frame = $("#omoriIframe");
      if (frame) {
        if (!frame.getAttribute("src") || frame.getAttribute("src") === "about:blank") {
          frame.src = "omori/index.html?windowed=1&v=35";
        } else {
          try { frame.contentWindow?.postMessage({ type: "omori-resume-audio" }, "*"); } catch (_) {}
        }
      }
    } else if (id === "terminal") {
      window.setTimeout(() => {
        if (typeof window.__bootKurizuTerminal === "function") window.__bootKurizuTerminal();
        $("#linuxTermInput")?.focus();
      }, 40);
    } else if (id === "files") {
      if (typeof window.__renderKurizuFiles === "function") window.__renderKurizuFiles();
    } else if (id === "kinito") {
      // Instead of opening a separate wizard window, start the KinitoPET interview right on top of the desktop pet!
      const kw = $("#kinitoWindow");
      if (kw) kw.classList.add("is-closed");
      updateTaskbarTray();
      syncPetGameWindowState();
      if (typeof window.__startPetKinitoInterview === "function") window.__startPetKinitoInterview(0);
      return;
    } else if (id === "kinitoWorld") {
      if (typeof window.__renderKinitoWorld === "function") window.__renderKinitoWorld();
    }
    syncPetGameWindowState();
  }

  function stopOmoriAudio(unload = true) {
    const frame = $("#omoriIframe");
    if (!frame) return;
    try {
      frame.contentWindow?.postMessage({ type: unload ? "omori-stop-audio" : "omori-pause-audio" }, "*");
    } catch (_) {}
    if (unload) {
      frame.src = "about:blank";
    }
  }

  function restoreWindowById(id) {
    openDesktopWindow(id);
  }

  function updateTaskbarTray() {
    const tray = $("#taskbarTray");
    if (!tray) return;
    const pills = [];
    managedWindows.forEach((info, id) => {
      const isClosed = info.el.classList.contains("is-closed");
      if (isClosed) return; // Closed windows leave the taskbar just like Windows OS!
      const isMin = info.el.classList.contains("is-minimized");
      const isFocused = focusedWinId === id && !isMin;
      pills.push(`
        <div class="taskbar__tab-group ${isFocused ? "is-active-tab" : ""} ${isMin ? "is-min-tab" : ""}">
          <button type="button" class="taskbar__tray-btn ${isFocused ? "is-active-pill" : ""} ${isMin ? "is-min-pill" : ""}" data-taskbar-win="${esc(id)}" title="${isMin ? "Restore" : (isFocused ? "Minimize" : "Focus")} ${esc(info.title)}">
            <span class="taskbar__tray-dot"></span>
            <span>${esc(info.title)}</span>
          </button>
          <button type="button" class="taskbar__tab-close" data-taskbar-close="${esc(id)}" aria-label="Close ${esc(info.title)}" title="Close ${esc(info.title)}">×</button>
        </div>
      `);
    });
    tray.innerHTML = pills.join("");
    syncPetGameWindowState();
  }

  function restoreAllDesktopWindows() {
    managedWindows.forEach((info, id) => {
      info.el.classList.remove("is-minimized", "is-maximized");
      // Return to clean initial desktop: profile.card open, kurizu.exe closed
      if (id === "profile") info.el.classList.remove("is-closed");
      else info.el.classList.add("is-closed");
      info.el.style.transform = "";
    });
    draggableOffsets.clear();
    document.body.classList.remove("has-maximized-window");
    desktopIconOffsets.forEach((_, iconEl) => {
      iconEl.style.transform = "";
    });
    desktopIconOffsets.clear();
    clearChessEggEffects();
    stopOmoriAudio(true);
    if (typeof window.__stopKinitoCam === "function") window.__stopKinitoCam();
    focusDesktopWindow("profile");
    playSfx("pop");
    toast("desktop reset to clean workspace ✨");
  }

  function toggleShowDesktop() {
    const anyOpenVisible = Array.from(managedWindows.values()).some(
      (info) => !info.el.classList.contains("is-closed") && !info.el.classList.contains("is-minimized")
    );
    managedWindows.forEach((info, id) => {
      if (!info.el.classList.contains("is-closed")) {
        info.el.classList.remove("is-maximized");
        info.el.classList.toggle("is-minimized", anyOpenVisible);
        if (id === "omori") {
          if (anyOpenVisible) stopOmoriAudio(false);
          else {
            try { pause(); } catch (_) {}
            try { $("#omoriIframe")?.contentWindow?.postMessage({ type: "omori-resume-audio" }, "*"); } catch (_) {}
          }
        }
      }
    });
    document.body.classList.remove("has-maximized-window");
    playSfx("pop");
    updateTaskbarTray();
    toast(anyOpenVisible ? "showing clean desktop ✨" : "restored open windows ✨");
  }

  function initStartMenuPrograms() {
    const listEl = $("#startMenuPrograms");
    const searchInput = $("#startMenuSearch");
    const labelEl = $("#startMenuSectionLabel");
    if (!listEl) return;

    const allItems = getDesktopShortcutItems();

    function renderStartItems(query = "") {
      const q = query.trim().toLowerCase();
      const filtered = q
        ? allItems.filter((it) => `${it.title} ${it.subtitle} ${it.file} ${it.tags || ""}`.toLowerCase().includes(q))
        : allItems;

      if (labelEl) {
        labelEl.textContent = q ? `search results (${filtered.length})` : "all apps & desktop folders";
      }

      if (!filtered.length) {
        listEl.innerHTML = `<p class="start-menu__empty">no apps matching "${esc(query)}"</p>`;
        return;
      }

      listEl.innerHTML = filtered.map((it) => {
        const iconMeta = getCustomAppIcon(it.id);
        const artMarkup = iconMeta.img
          ? `<img src="${esc(iconMeta.img)}" alt="" loading="lazy">`
          : (iconMeta.svg || "");
        return `
        <button type="button" class="start-prog-btn" role="menuitem" data-start-app="${esc(it.id)}">
          <span class="start-prog-btn__art${iconMeta.img ? " start-prog-btn__art--img" : ""}" style="--icon-bg:${esc(iconMeta.bg)}">${artMarkup}</span>
          <span class="start-prog-btn__text">
            <strong>${esc(it.title)}</strong>
            <small>${esc(it.subtitle)}</small>
          </span>
          <span class="start-prog-btn__ext" style="--ext-bg:${esc(it.color)}">${esc(it.ext)}</span>
        </button>
      `;
      }).join("");
    }

    renderStartItems();

    searchInput?.addEventListener("input", () => {
      renderStartItems(searchInput.value);
    });

    searchInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const firstBtn = listEl.querySelector(".start-prog-btn[data-start-app]");
        if (firstBtn) firstBtn.click();
      }
    });

    listEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".start-prog-btn[data-start-app]");
      if (!btn) return;
      const item = allItems.find((x) => x.id === btn.dataset.startApp);
      if (!item) return;
      launchDesktopApp(item);
      const sm = $("#startMenu");
      const st = $("#startToggle");
      if (sm) sm.hidden = true;
      if (st) st.setAttribute("aria-expanded", "false");
    });

    $("#startToggle")?.addEventListener("click", () => {
      window.setTimeout(() => {
        const sm = $("#startMenu");
        if (sm && !sm.hidden && searchInput) {
          searchInput.value = "";
          renderStartItems("");
          searchInput.focus();
        }
      }, 40);
    });
  }

  function initDesktopWindowManager() {
    const osLayer = $("#osDesktop");
    const windowSpecs = [
      { id: "browser", sel: "#heroBrowser", title: "kurizu.exe", barSel: "#browserTabs", startOpen: false },
      { id: "work", sel: ".explorer", title: "projects.exe", startOpen: false },
      { id: "gallery", sel: ".gallery-window", title: "art_gallery.exe", startOpen: false },
      { id: "kurizu3d", sel: "#kurizu3d", title: "kurizu_3d.exe", startOpen: false },
      { id: "arcade", sel: ".arcade-window", title: "forest_run.exe", startOpen: false },
      { id: "about", sel: ".about-window", title: "about_me.txt", startOpen: false },
      { id: "reel", sel: "#reel", title: "showreel.mp4", startOpen: false },
      { id: "contact", sel: ".contact-window", title: "contact.exe", startOpen: false },
      { id: "profile", sel: ".profile-card", title: "profile.card", startOpen: true },
      { id: "dropship", sel: "#dropshipWindow", title: "kurizu.dropship", startOpen: false },
      { id: "chess", sel: "#chessWindow", title: "wisteria_chess.exe", startOpen: false },
      { id: "laststand", sel: "#lastStandWindow", title: "last_stand.exe", startOpen: false },
      { id: "buckshot", sel: "#buckshotWindow", title: "buckshot_roulette.exe", startOpen: false },
      { id: "wiggly", sel: "#wigglyWindow", title: "wigglypaint.exe", startOpen: false },
      { id: "omori", sel: "#omoriWindow", title: "whitespace.exe", startOpen: false },
      { id: "terminal", sel: "#terminalWindow", title: "terminal.sh", startOpen: false },
      { id: "files", sel: "#filesWindow", title: "explorer.exe", startOpen: false },
      { id: "kinito", sel: "#kinitoWindow", title: "wisteria_buddy.exe", startOpen: false },
      { id: "kinitoWorld", sel: "#kinitoWorldWindow", title: "your_room.exe", startOpen: false },
      { id: "kinitoSearch", sel: "#kinitoSearchWindow", title: "kurizu_search.exe", startOpen: false },
      { id: "app", sel: "#appWindow", title: "case_study.exe", startOpen: false },
      { id: "launchpad", sel: "#desktopLaunchpad", title: "my_apps.dir", startOpen: false },
    ];

    const omoriBulb = $("#omoriSecretBulb");
    if (omoriBulb && !omoriBulb.dataset.bound) {
      omoriBulb.dataset.bound = "1";
      omoriBulb.addEventListener("click", () => {
        openDesktopWindow("omori");
      });
    }

    windowSpecs.forEach((spec, index) => {
      const win = $(spec.sel);
      if (!win) return;
      const bar = spec.barSel ? $(spec.barSel, win) : $(".window__bar", win);
      if (!bar) return;

      win.dataset.winId = spec.id;
      win.classList.add("os-floating-win");
      win.removeAttribute("data-reveal");
      win.classList.add("is-visible");
      // Move window into the fixed Desktop OS workspace layer so parent sections don't clip or scroll
      if (osLayer && win.parentElement !== osLayer) {
        osLayer.appendChild(win);
      }

      if (!spec.startOpen) {
        win.classList.add("is-closed");
      } else {
        topZ += 1;
        win.style.zIndex = String(topZ);
        win.classList.add("is-focused");
      }

      managedWindows.set(spec.id, { id: spec.id, el: win, bar, title: spec.title, idx: index });

      // Make window draggable by its titlebar if not already marked data-draggable
      if (!win.hasAttribute("data-draggable")) {
        win.setAttribute("data-draggable", spec.id);
        bar.setAttribute("data-drag-handle", "");
      }

      // Clicking anywhere on the window brings it to the front!
      win.addEventListener("pointerdown", () => {
        if (!win.classList.contains("is-closed") && !win.classList.contains("is-minimized")) {
          focusDesktopWindow(spec.id);
        }
      });

      // Make the 3 retro traffic dots interactive (dot 1 = close, dot 2 = minimize, dot 3 = maximize)
      const dots = $(".win-dots", bar);
      if (dots) {
        dots.removeAttribute("aria-hidden");
        const dotItems = $$("i", dots);
        if (dotItems[0]) { dotItems[0].title = "Close window"; dotItems[0].dataset.winAct = "close"; }
        if (dotItems[1]) { dotItems[1].title = "Minimize to taskbar"; dotItems[1].dataset.winAct = "minimize"; }
        if (dotItems[2]) { dotItems[2].title = "Maximize / restore"; dotItems[2].dataset.winAct = "maximize"; }
      }

      // Inject crisp OS window control buttons [ — ] [ □ ] [ × ] on the right side of the titlebar
      if (!$(".win-controls", bar)) {
        const ctrls = document.createElement("div");
        ctrls.className = "win-controls";
        ctrls.innerHTML = `
          <button type="button" class="win-ctrl win-ctrl--min" data-win-act="minimize" aria-label="Minimize ${esc(spec.title)}" title="Minimize to taskbar">—</button>
          <button type="button" class="win-ctrl win-ctrl--max" data-win-act="maximize" aria-label="Maximize or restore ${esc(spec.title)}" title="Maximize / Restore">□</button>
          <button type="button" class="win-ctrl win-ctrl--close" data-win-act="close" aria-label="Close ${esc(spec.title)}" title="Close window">×</button>
        `;
        bar.appendChild(ctrls);
      }

      bar.addEventListener("click", (e) => {
        const actEl = e.target.closest("[data-win-act]");
        if (!actEl) return;
        e.stopPropagation();
        const act = actEl.dataset.winAct;

        if (act === "minimize") {
          win.classList.remove("is-maximized", "is-focused");
          document.body.classList.toggle("has-maximized-window", !!$(".window.is-maximized"));
          win.classList.add("is-minimized");
          if (spec.id === "omori") stopOmoriAudio(false);
          playSfx("pop");
          updateTaskbarTray();
          syncPetGameWindowState();
          toast(`minimized ${spec.title} to taskbar`);
        } else if (act === "maximize") {
          win.classList.remove("is-minimized");
          const max = win.classList.toggle("is-maximized");
          document.body.classList.toggle("has-maximized-window", !!$(".window.is-maximized"));
          focusDesktopWindow(spec.id);
          playSfx("pop");
          syncPetGameWindowState();
          if (spec.id === "kurizu3d") window.setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
        } else if (act === "close") {
          if (typeof window.__interceptKinitoWindowClose === "function" && window.__interceptKinitoWindowClose(spec.id)) {
            return;
          }
          if (spec.id === "kinitoWorld" && typeof window.__interceptKinitoWorldClose === "function" && window.__interceptKinitoWorldClose()) {
            return;
          }
          win.classList.remove("is-maximized", "is-minimized", "is-focused");
          document.body.classList.toggle("has-maximized-window", !!$(".window.is-maximized"));
          win.classList.add("is-closed");
          if (spec.id === "chess") clearChessEggEffects();
          if (spec.id === "omori") stopOmoriAudio(true);
          if (spec.id === "kinito" && typeof window.__stopKinitoCam === "function") window.__stopKinitoCam();
          if (spec.id === "wiggly" && typeof window.__onWigglyClosed === "function") window.__onWigglyClosed();
          playSfx("pop");
          updateTaskbarTray();
          syncPetGameWindowState();
        }
      });

      // Add smooth bottom-right drag-to-resize handle on every floating window!
      if (!$(".win-resize-handle", win)) {
        const resizer = document.createElement("div");
        resizer.className = "win-resize-handle";
        resizer.title = "Drag to resize window";
        win.appendChild(resizer);

        let resizing = false, startX = 0, startY = 0, startW = 0, startH = 0;
        resizer.addEventListener("pointerdown", (e) => {
          if (win.classList.contains("is-maximized")) return;
          e.preventDefault();
          e.stopPropagation();
          focusDesktopWindow(spec.id);
          const rect = win.getBoundingClientRect();
          resizing = true;
          startX = e.clientX;
          startY = e.clientY;
          startW = rect.width;
          startH = rect.height;
          document.body.classList.add("is-resizing-win");
          resizer.setPointerCapture(e.pointerId);
        });
        resizer.addEventListener("pointermove", (e) => {
          if (!resizing) return;
          const maxW = Math.max(460, window.innerWidth - 28);
          const maxH = Math.max(340, window.innerHeight - 68);
          const nw = Math.max(420, Math.min(maxW, Math.round(startW + (e.clientX - startX))));
          const nh = Math.max(320, Math.min(maxH, Math.round(startH + (e.clientY - startY))));
          win.style.width = `${nw}px`;
          win.style.height = `${nh}px`;
          win.style.maxWidth = "none";
          win.style.maxHeight = "none";
        });
        const endResize = () => {
          if (!resizing) return;
          resizing = false;
          document.body.classList.remove("is-resizing-win");
          const frame = $("iframe", win);
          if (frame && frame.contentWindow) {
            try { frame.contentWindow.dispatchEvent(new Event("resize")); } catch (_) {}
          }
          if (spec.id === "kurizu3d") window.dispatchEvent(new Event("resize"));
        };
        resizer.addEventListener("pointerup", endResize);
        resizer.addEventListener("pointercancel", endResize);
      }
    });

    // Move the floating Music Player widget onto the desktop surface corner (toggled by bottom-right taskbar icon)
    const musicWidget = $(".now-playing");
    const musicTrayBtn = $("#musicTrayToggle");
    if (osLayer && musicWidget) {
      musicWidget.classList.add("os-desktop__music", "is-hidden");
      osLayer.appendChild(musicWidget);

      const setMusicPopupOpen = (open) => {
        musicWidget.classList.toggle("is-hidden", !open);
        musicTrayBtn?.classList.toggle("is-active", open);
        musicTrayBtn?.setAttribute("aria-expanded", String(open));
        playSfx("pop");
      };

      musicTrayBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = !musicWidget.classList.contains("is-hidden");
        setMusicPopupOpen(!isOpen);
      });
    }

    // Start with kurizu.exe closed so only profile.card is open on initial load
    focusDesktopWindow("profile");

    $("#dropshipInfoBtn")?.addEventListener("click", () => {
      openProject("lanshare");
    });

    // Re-bind draggable behavior now that all floating windows have data-draggable
    initDraggableWindows();
    updateTaskbarTray();

    // Taskbar tab clicks (minimize if focused, otherwise restore & focus) and × close button
    $("#taskbarTray")?.addEventListener("click", (e) => {
      const closeBtn = e.target.closest("[data-taskbar-close]");
      if (closeBtn) {
        e.stopPropagation();
        const id = closeBtn.dataset.taskbarClose;
        const info = managedWindows.get(id);
        if (info) {
          if (typeof window.__interceptKinitoWindowClose === "function" && window.__interceptKinitoWindowClose(id)) {
            return;
          }
          info.el.classList.remove("is-maximized", "is-minimized", "is-focused");
          info.el.classList.add("is-closed");
          if (id === "chess") clearChessEggEffects();
          if (id === "omori") stopOmoriAudio(true);
          if (id === "kinito" && typeof window.__stopKinitoCam === "function") window.__stopKinitoCam();
          if (id === "wiggly" && typeof window.__onWigglyClosed === "function") window.__onWigglyClosed();
          playSfx("pop");
          updateTaskbarTray();
        }
        return;
      }
      const btn = e.target.closest("[data-taskbar-win]");
      if (!btn) return;
      const id = btn.dataset.taskbarWin;
      const info = managedWindows.get(id);
      if (!info) return;
      const isMin = info.el.classList.contains("is-minimized");
      const isFocused = focusedWinId === id && !isMin;
      if (isFocused) {
        info.el.classList.add("is-minimized");
        info.el.classList.remove("is-focused", "is-maximized");
        if (id === "omori") stopOmoriAudio(false);
        playSfx("pop");
        updateTaskbarTray();
      } else {
        openDesktopWindow(id);
        playSfx("pop");
      }
    });

    $("#desktopRestoreAllBtn")?.addEventListener("click", restoreAllDesktopWindows);
    $("#showDesktopBtn")?.addEventListener("click", toggleShowDesktop);
    $("#startShowDesktop")?.addEventListener("click", () => {
      toggleShowDesktop();
      const sm = $("#startMenu");
      if (sm) sm.hidden = true;
    });

    // Intercept #hash navigation links (#about, #work, #arcade, #media, #contact, #home, #kurizu3d) to open floating desktop windows instead of scrolling!
    document.addEventListener("click", (e) => {
      const link = e.target.closest('a[href^="#"]');
      if (!link) return;
      const hash = link.getAttribute("href");
      const map = {
        "#home": "browser",
        "#about": "about",
        "#work": "work",
        "#arcade": "arcade",
        "#media": "gallery",
        "#reel": "reel",
        "#kurizu3d": "kurizu3d",
        "#contact": "contact",
      };
      if (map[hash]) {
        e.preventDefault();
        if (window.innerWidth <= 860 && hash === "#home" && link.classList.contains("taskbar__app")) {
          toggleShowDesktop();
        } else {
          openDesktopWindow(map[hash]);
          playSfx("pop");
        }
        const sm = $("#startMenu");
        if (sm) sm.hidden = true;
        const mm = $("#mobileMenu");
        if (mm && mm.getAttribute("aria-hidden") === "false") {
          $("#menuToggle")?.click();
        }
      }
    });

    // Escape exits maximized window
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const maxWin = $(".window.is-maximized");
        if (maxWin) {
          maxWin.classList.remove("is-maximized");
          document.body.classList.remove("has-maximized-window");
          playSfx("pop");
        }
      }
    });
  }

  initDesktopAppIcons();
  initDesktopWindowManager();
  initStartMenuPrograms();

  /* ============================================================
     PARTY MODE + INTERACTIVE TERMINAL (about_me.txt)
     ============================================================ */
  let partyMode = false;
  let partyInterval = null;
  function togglePartyMode(force) {
    partyMode = typeof force === "boolean" ? force : !partyMode;
    document.body.classList.toggle("is-party", partyMode);
    playSfx(partyMode ? "powerup" : "pop", true);
    if (partyInterval) { clearInterval(partyInterval); partyInterval = null; }
    if (partyMode) {
      spawnHeartShower(window.innerWidth / 2, window.innerHeight / 2, 28);
      partyInterval = window.setInterval(() => {
        if (!partyMode) return;
        const rx = window.innerWidth * (0.15 + Math.random() * 0.7);
        const ry = window.innerHeight * (0.2 + Math.random() * 0.5);
        spawnHeartShower(rx, ry, 10);
      }, 1600);
      toast("★ PARTY MODE ACTIVATED ★");
    } else {
      toast("party mode off — back to cozy purple");
    }
  }

  function initInteractiveTerminal() {
    const termLines = $("#terminalLines");
    const termForm = $("#terminalForm");
    const termInput = $("#terminalInput");
    const termBox = $("#interactiveTerminal");
    if (!termLines || !termForm || !termInput) return;

    function pushTermLine(html, isCmd = false) {
      const p = document.createElement("p");
      if (isCmd) {
        p.innerHTML = `<span class="term-pink">$</span> ${esc(html)}`;
      } else {
        p.innerHTML = html;
      }
      termLines.appendChild(p);
      while (termLines.childElementCount > 14) {
        termLines.firstElementChild?.remove();
      }
      termLines.scrollTop = termLines.scrollHeight;
    }

    function runTermCommand(raw) {
      const cmdLine = (raw || "").trim();
      if (!cmdLine) return;
      pushTermLine(cmdLine, true);
      const parts = cmdLine.toLowerCase().split(/\s+/);
      const cmd = parts[0];
      const arg = parts.slice(1).join(" ");

      if (cmd === "help" || cmd === "?") {
        playSfx("pop");
        pushTermLine(`available: <b>projects</b> · <b>open &lt;id&gt;</b> · <b>party</b> · <b>pet</b> · <b>malfoy</b> · <b>whoami</b> · <b>clear</b>`);
      } else if (cmd === "clear" || cmd === "cls") {
        termLines.innerHTML = "";
        pushTermLine(`terminal cleared. type <b>help</b> for commands.`);
      } else if (cmd === "whoami" || cmd === "kurizu") {
        playSfx("pop");
        pushTermLine(`<b>kurizu</b> — self-taught dev, designer &amp; level 99 purple pixel collector from PH.`);
      } else if (cmd === "projects" || cmd === "ls") {
        playSfx("pop");
        const ids = (config.projects || []).map((p) => `<b>${esc(p.id)}</b>`).join(" · ");
        pushTermLine(`shipped (${config.projects.length}): ${ids}`);
        pushTermLine(`tip: type <b>open aipet</b> or <b>open pixify</b> to inspect!`);
      } else if (cmd === "open") {
        const target = (config.projects || []).find(
          (p) => p.id.toLowerCase() === arg || p.title.toLowerCase().includes(arg)
        );
        if (target && arg) {
          playSfx("coin");
          pushTermLine(`launching <b>${esc(target.title)}</b> case_study.exe...`);
          window.setTimeout(() => openProject(target.id), 250);
        } else {
          playSfx("error");
          pushTermLine(`project not found. try: <b>open aipet</b>, <b>open pixify</b>, <b>open wobble</b>`);
        }
      } else if (cmd === "party" || cmd === "disco" || cmd === "rave") {
        togglePartyMode();
        pushTermLine(`party_mode = <b>${partyMode ? "ON ✨" : "OFF"}</b>`);
      } else if (cmd === "pet" || cmd === "feed" || cmd === "wisteria") {
        feedPet();
        pushTermLine(`fed Wisteria a pixel cookie! happiness = <b>${petHappiness}%</b> ♡`);
      } else if (cmd === "malfoy" || cmd === "malfoy.exe" || cmd === "hack") {
        playSfx("error");
        termBox?.classList.add("is-glitching");
        pushTermLine(`<span class="term-pink">[WARNING]</span> malfoid.exe intercepting System32... jk! type <b>i love you malfoid</b> ♡`);
        window.setTimeout(() => termBox?.classList.remove("is-glitching"), 900);
      } else if (cmd === "play" || cmd === "arcade" || cmd === "game") {
        playSfx("coin");
        pushTermLine(`booting <b>forest_run.exe</b>...`);
        window.setTimeout(openGame, 250);
      } else if (cmd === "sudo") {
        playSfx("error");
        pushTermLine(`nice try! only Wisteria has root access on kurizu.exe :3`);
      } else {
        playSfx("error");
        pushTermLine(`command not found: <b>${esc(cmd)}</b>. type <b>help</b> for a list.`);
      }
    }

    termForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = termInput.value;
      termInput.value = "";
      runTermCommand(val);
    });

    termBox?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-term-cmd]");
      if (chip) {
        runTermCommand(chip.dataset.termCmd);
        return;
      }
      if (!e.target.closest("input, button, a")) {
        termInput.focus();
      }
    });
  }
  initInteractiveTerminal();

  /* ============================================================
     WISTERIA · the little pet + chat
     ============================================================ */
  const petRoot = $("#pet");
  const petStage = $(".pet__stage", petRoot);
  const petAnimWrap = $("#petAnimWrap");
  const petImg = $("#petImg");
  const petBubble = $("#petBubble");
  const petChat = $("#petChat");
  const petChatToggle = $("#petChatToggle");
  const petChatLog = $("#petChatLog");
  const petChatForm = $("#petChatForm");
  const petChatInput = $("#petChatInput");

  let petMoodCurrent = "idle";
  let petBusy = false;
  let petChatOpen = false;
  let petIdleTimer = 0;
  let petChattyTimer = 0;
  let petBubbleTimer = 0;
  let petBounceTimer = 0;
  let petActionTimer = 0;
  let petTeleportTimer = 0;
  let petChoiceActive = false;
  let lastPromptIdx = -1;
  let petRAF = 0;
  let petDir = 1;
  let petX = 0;
  let petY = 0;
  let petHappiness = 85;
  const PET_MAD_KEY = "kurizu.wisteriaMad";
  const PET_MAD_STARE_SPRITE = "assets/Pet/poke animation/SampleCharacter7_Hurt_2026-11-17-16-32-43.webp";
  let petIsMad = false;
  let petWasAppeasedOnce = false;
  let petPokeCount = 0;
  let petPokeDecayTimer = 0;
  let petMadTimers = [];
  let musicRateTimer = 0;

  try {
    petIsMad = window.localStorage.getItem(PET_MAD_KEY) === "1";
    const savedHappy = parseInt(window.localStorage.getItem("kurizu.petHappy"), 10);
    if (!Number.isNaN(savedHappy)) petHappiness = petIsMad ? 0 : Math.min(100, Math.max(20, savedHappy));
  } catch (_) {}

  function updatePetHappyUI(delta = 0) {
    if (petIsMad) {
      petHappiness = 0;
    } else {
      petHappiness = Math.min(100, Math.max(10, petHappiness + delta));
    }
    try { window.localStorage.setItem("kurizu.petHappy", String(petHappiness)); } catch (_) {}
    const fill = $("#petHappyFill");
    const val = $("#petHappyVal");
    if (fill) fill.style.width = `${petHappiness}%`;
    if (val) val.textContent = `${petHappiness}%`;
  }
  updatePetHappyUI(0);

  function rampMusicPlaybackRate(targetRate, durationMs = 600) {
    window.clearInterval(musicRateTimer);
    if (!durationMs) {
      applyPlayerPitchAndRate(targetRate);
      return;
    }
    const startRate = Number(player.playbackRate) || 1;
    const steps = 12;
    let step = 0;
    musicRateTimer = window.setInterval(() => {
      step += 1;
      const t = step / steps;
      const next = +(startRate + (targetRate - startRate) * t).toFixed(3);
      applyPlayerPitchAndRate(next);
      if (step >= steps) {
        window.clearInterval(musicRateTimer);
        applyPlayerPitchAndRate(targetRate);
      }
    }, Math.max(20, Math.floor(durationMs / steps)));
  }

  function clearPetMadSequenceTimers() {
    petMadTimers.forEach((id) => window.clearTimeout(id));
    petMadTimers = [];
  }

  function pushMadCmdLine(text, kind = "") {
    const logEl = $("#madCmdLog");
    if (!logEl) return;
    const p = document.createElement("p");
    p.className = "mad-cmd__line" + (kind ? ` mad-cmd__line--${kind}` : "");
    p.textContent = text;
    logEl.appendChild(p);
    while (logEl.childElementCount > 40) {
      logEl.firstElementChild?.remove();
    }
    logEl.scrollTop = logEl.scrollHeight;
  }

  function closeAllDesktopForMadPet() {
    if (petChatOpen) chatClose();
    if (partyMode) togglePartyMode(false);
    setStartMenu(false);
    setMobileMenu(false);
    [gameDialog, projectDialog, lightbox].forEach((dlg) => {
      try { if (dlg && dlg.open) dlg.close(); } catch (_) {}
    });
    managedWindows.forEach((info) => {
      info.el.classList.remove("is-maximized", "is-minimized", "is-focused");
      info.el.classList.add("is-closed");
    });
    document.body.classList.remove("has-maximized-window");
    const musicWidget = $(".now-playing");
    if (musicWidget) musicWidget.classList.add("is-hidden");
    const tray = $("#taskbarTray");
    if (tray) tray.innerHTML = "";
  }

  function setPetSilentStare() {
    petStopTimers();
    stopWalk();
    petChoiceActive = false;
    if (petBubble) {
      petBubble.classList.remove("is-visible", "has-choice");
      petBubble.textContent = "";
    }
    if (petImg) {
      petImg.src = petSrc(PET_MAD_STARE_SPRITE);
    }
    // Center Wisteria slightly and lock her on the floor staring straight ahead
    petY = 0;
    if (petStage) {
      petStage.style.transition = "transform 0.35s ease";
      petStage.style.transform = `translate3d(${Math.round(petX)}px, 0, 0)`;
    }
  }

  function triggerPetMadMode(options = {}) {
    const fromReload = Boolean(options.fromReload);
    petIsMad = true;
    try { window.localStorage.setItem(PET_MAD_KEY, "1"); } catch (_) {}
    updatePetHappyUI(0);
    clearPetMadSequenceTimers();

    document.body.classList.add("is-wisteria-mad");
    setPetSilentStare();
    rampMusicPlaybackRate(0.52, fromReload ? 0 : 750);

    const madCmd = $("#wisteriaMadCmd");
    const madLog = $("#madCmdLog");
    const madInput = $("#madCmdInput");
    if (madLog) madLog.innerHTML = "";
    if (madCmd) madCmd.hidden = false;

    const desktopIcons = $$("#osDesktopIcons .desktop-icon");

    if (fromReload) {
      closeAllDesktopForMadPet();
      document.body.classList.add("is-desktop-wiped");
      desktopIcons.forEach((ic) => ic.classList.add("is-deleted"));
      pushMadCmdLine("Microsoft Windows [Version 10.0.26100.1] — WISTERIA_OVERRIDE", "sys");
      pushMadCmdLine("C:\\WINDOWS\\system32> wisteria_boot_lock.sys", "err");
      pushMadCmdLine("[NICE TRY] You refreshed the website, but Wisteria is STILL mad.", "warn");
      pushMadCmdLine("[STATUS] All desktop windows closed. Desktop files deleted. Wallpaper = BLACK.", "err");
      pushMadCmdLine("[WISTERIA] \"...\" (She is just staring at you in complete silence.)", "sys");
      pushMadCmdLine("[RECOVERY] Type \"give cookies\" or \"give ram\" below to make her happy again.", "ok");
      window.setTimeout(() => madInput?.focus(), 120);
      return;
    }

    // Live dramatic meltdown sequence when poked too many times!
    playSfx("error");
    pushMadCmdLine("C:\\WINDOWS\\system32> wisteria_revenge.bat --force", "err");
    pushMadCmdLine("[CRITICAL] Poke limit exceeded! Wisteria mood dropped to 0% (FURIOUS).", "warn");

    petMadTimers.push(window.setTimeout(() => {
      playSfx("error");
      pushMadCmdLine("C:\\WINDOWS\\system32> taskkill /F /IM explorer_windows.exe", "err");
      pushMadCmdLine("Closing all open desktop windows ... TERMINATED", "warn");
      closeAllDesktopForMadPet();
    }, 380));

    const filesToDelete = [
      "C:\\kurizu\\desktop\\kurizu.exe",
      "C:\\kurizu\\desktop\\my_apps.dir",
      "C:\\kurizu\\desktop\\projects.exe",
      "C:\\kurizu\\desktop\\aipet.exe",
      "C:\\kurizu\\desktop\\forest_run.exe",
      "C:\\kurizu\\desktop\\kurizu_3d.exe",
      "C:\\kurizu\\desktop\\art_gallery.exe",
      "C:\\kurizu\\desktop\\kurizu.dropship",
      "C:\\kurizu\\desktop\\about_me.txt",
      "C:\\kurizu\\desktop\\contact.exe",
      "C:\\kurizu\\system\\purple_wallpaper.sys",
    ];

    filesToDelete.forEach((filePath, idx) => {
      petMadTimers.push(window.setTimeout(() => {
        playSfx("error");
        pushMadCmdLine(`del /F /Q ${filePath} ... DELETED`, "err");
        const iconEl = desktopIcons[idx];
        if (iconEl) {
          iconEl.classList.add("is-deleting");
          window.setTimeout(() => iconEl.classList.add("is-deleted"), 260);
        }
      }, 720 + idx * 170));
    });

    const finishDelay = 720 + filesToDelete.length * 170 + 180;
    petMadTimers.push(window.setTimeout(() => {
      document.body.classList.add("is-desktop-wiped");
      desktopIcons.forEach((ic) => ic.classList.add("is-deleted"));
      pushMadCmdLine("------------------------------------------------------------", "sys");
      pushMadCmdLine("[VOID] Desktop wiped. Wallpaper set to #000000. Audio slowed to 52%.", "warn");
      pushMadCmdLine("[WISTERIA] \"...\" (She is staring right at you and refuses to speak.)", "sys");
      pushMadCmdLine("[RECOVERY] Type \"give cookies\" or \"give ram\" to appease her and restore the site.", "ok");
      madInput?.focus();
    }, finishDelay));
  }

  function appeaseMadPet(offeringType = "cookies") {
    if (!petIsMad) return;
    clearPetMadSequenceTimers();
    const isRam = offeringType === "ram";
    pushMadCmdLine(
      `[OFFERING ACCEPTED] ${isRam ? "64GB DDR5 RGB RAM sticks" : "Warm batch of purple pixel cookies 🍪"} delivered to Wisteria!`,
      "ok"
    );
    pushMadCmdLine("Restoring C:\\kurizu\\system\\purple_wallpaper.sys ... OK", "ok");
    pushMadCmdLine("Restoring desktop files, saturation, and audio speed ... OK", "ok");
    pushMadCmdLine("wisteria.mood = HAPPY (100%) ♡Rebooting desktop...", "ok");
    playSfx("powerup");

    window.setTimeout(() => {
      petIsMad = false;
      petWasAppeasedOnce = true;
      petPokeCount = 0;
      try { window.localStorage.removeItem(PET_MAD_KEY); } catch (_) {}

      const madCmd = $("#wisteriaMadCmd");
      if (madCmd) madCmd.hidden = true;

      document.body.classList.remove("is-wisteria-mad", "is-desktop-wiped", "is-wisteria-poke-warn");
      $$("#osDesktopIcons .desktop-icon").forEach((ic) => {
        ic.classList.remove("is-deleting", "is-deleted");
      });

      rampMusicPlaybackRate(1, 500);
      petHappiness = 100;
      updatePetHappyUI(100);
      restoreAllDesktopWindows();

      petMoodCurrent = "headpat";
      petPlay("headpat");
      triggerPetBounce();
      if (petStage) {
        const r = petStage.getBoundingClientRect();
        spawnHeartShower(r.left + r.width / 2, r.top + r.height / 3, 24);
      }
      petSay(
        isRam
          ? "munch munch!! ⚡ 64GB of tasty RAM?! okay i forgive you... i brought your desktop back! don't poke me like that again ♡"
          : "nom nom nom!! 🍪 warm pixel cookies?! okay i forgive you... i brought your desktop back! be nice to me now ♡",
        5200
      );

      window.setTimeout(() => {
        petBusy = false;
        goIdle();
        petChatty();
        scheduleNextPetTeleport(12000);
      }, 2200);
    }, 650);
  }

  function initMadCmdTerminal() {
    const madCmd = $("#wisteriaMadCmd");
    const madForm = $("#madCmdForm");
    const madInput = $("#madCmdInput");
    const denyCloseBtn = $("#madCmdDenyClose");
    if (!madCmd || !madForm || !madInput) return;

    function handleMadCommand(raw) {
      const val = (raw || "").trim();
      if (!val) return;
      pushMadCmdLine(`C:\\kurizu\\void> ${val}`, "sys");
      const q = val.toLowerCase();

      if (/\b(ram|ddr|memory|megabyte|gigabyte)\b/i.test(q)) {
        appeaseMadPet("ram");
      } else if (/\b(cookie|cookies|biscuit|snack|treat|food|eat|feed)\b/i.test(q)) {
        appeaseMadPet("cookies");
      } else if (/\b(help|\?|commands)\b/i.test(q)) {
        playSfx("pop");
        pushMadCmdLine("Available recovery commands: \"give cookies\" or \"give ram\"", "warn");
      } else if (/\b(sorry|apologize|forgive|please|love)\b/i.test(q)) {
        playSfx("error");
        pushMadCmdLine("[WISTERIA] \"...\" (Words aren't enough. She wants snacks: type \"give cookies\" or \"give ram\".)", "warn");
      } else {
        playSfx("error");
        pushMadCmdLine(`'${val}' is not recognized by Wisteria. Type "give cookies" or "give ram" to fix her mood.`, "err");
      }
    }

    madForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = madInput.value;
      madInput.value = "";
      handleMadCommand(v);
    });

    madCmd.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-mad-cmd]");
      if (chip) {
        madInput.value = "";
        handleMadCommand(chip.dataset.madCmd);
        return;
      }
      if (!e.target.closest("button, input")) {
        madInput.focus();
      }
    });

    denyCloseBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      playSfx("error");
      pushMadCmdLine("[ACCESS DENIED] You cannot close cmd.exe while Wisteria is mad! Type \"give cookies\" or \"give ram\".", "err");
      madInput.focus();
    });
  }
  initMadCmdTerminal();

  function feedPet() {
    if (petIsMad) {
      appeaseMadPet("cookies");
      return;
    }
    petPokeCount = 0;
    rampMusicPlaybackRate(1, 250);
    if (petChatOpen) chatClose();
    petStopWalk();
    updatePetHappyUI(15);
    playSfx("powerup");
    petMoodCurrent = "headpat";
    petPlay("headpat");
    triggerPetBounce();
    petBusy = true;
    const snacks = [
      "nom nom nom!! pixel cookie acquired ♡ (+15% happy)",
      "munch munch! best snack in the whole browser! ✨",
      "yummy!! ram coins and cookies are my favourite diet ♡",
      "waaah thank you for the treat!! happiness at " + petHappiness + "%!",
    ];
    petSay(petPick(snacks));
    if (petStage) {
      const r = petStage.getBoundingClientRect();
      spawnHeartShower(r.left + r.width / 2, r.top + r.height / 3, 12);
    }
    window.clearTimeout(petActionTimer);
    petActionTimer = window.setTimeout(() => { petBusy = false; petToIdle(); }, 1500);
  }

  $("#petFeedBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    feedPet();
  });

  const petAnims = (mood) => (config.pet && config.pet.moods && config.pet.moods[mood]) || [];
  const petPick = (arr) => (arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : "");
  const petSrc = (src) => (src ? encodeURI(String(src)) : "");
  const petBubblesFor = (kind) => (config.pet && config.pet.bubbles && config.pet.bubbles[kind]) || [];

  const petStopTimers = () => {
    window.clearTimeout(petIdleTimer);
    window.clearTimeout(petChattyTimer);
    window.clearTimeout(petBubbleTimer);
    window.clearTimeout(petBounceTimer);
    window.clearTimeout(petActionTimer);
    window.clearTimeout(petTeleportTimer);
    petChoiceActive = false;
    petBubble?.classList.remove("has-choice");
    if (petAnimWrap) petAnimWrap.classList.remove("is-bouncing", "is-teleporting-out", "is-teleporting-in");
    if (petImg) petImg.classList.remove("is-bouncing");
    if (petStage) petStage.classList.remove("is-bouncing");
  };

  function triggerPetBounce() {
    const targets = [petAnimWrap, petImg, petStage].filter(Boolean);
    if (!targets.length) return;
    targets.forEach((el) => el.classList.remove("is-bouncing"));
    // Trigger reflow to restart animation on every click
    void (petAnimWrap || petImg || petStage).offsetWidth;
    targets.forEach((el) => el.classList.add("is-bouncing"));
    window.clearTimeout(petBounceTimer);
    petBounceTimer = window.setTimeout(() => {
      targets.forEach((el) => el.classList.remove("is-bouncing"));
    }, 560);
  }

  const petStopWalk = () => {
    cancelAnimationFrame(petRAF);
    petRAF = 0;
    if (petStage && petX === 0 && petY === 0) petStage.style.transform = "";
  };

  function petSay(text, duration = 2800) {
    if (!petBubble || petIsMad) return;
    petChoiceActive = false;
    petBubble.classList.remove("has-choice");
    petBubble.textContent = text;
    petBubble.classList.add("is-visible");
    window.clearTimeout(petBubbleTimer);
    petBubbleTimer = window.setTimeout(() => petBubble.classList.remove("is-visible"), duration);
  }

  /* Magical Pixel Portal + Sparkle Burst VFX on Wisteria Teleport */
  function spawnTeleportVfx(originX, originY) {
    const layer = $("#cursorHearts");
    if (!layer) return;
    const cx = originX ?? window.innerWidth / 2;
    const cy = originY ?? window.innerHeight / 2;

    // 1. Expanding portal ring + flash core
    const portal = document.createElement("div");
    portal.className = "teleport-vfx";
    portal.style.left = `${Math.round(cx)}px`;
    portal.style.top = `${Math.round(cy)}px`;
    portal.innerHTML = `<span class="teleport-vfx__core"></span><span class="teleport-vfx__ring"></span><span class="teleport-vfx__ring teleport-vfx__ring--outer"></span>`;
    layer.appendChild(portal);
    window.setTimeout(() => portal.remove(), 750);

    // 2. Radial burst of glowing pixel sparkles, bolts & stars
    const colors = ["#bef264", "#38bdf8", "#ff5ea8", "#fde047", "#e879f9", "#ffffff"];
    const icons = ["#i-sparkle", "#i-star", "#i-bolt", "#i-heart"];
    const count = 14;
    for (let i = 0; i < count; i++) {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      p.setAttribute("class", "teleport-particle");
      p.setAttribute("viewBox", "0 0 24 24");
      const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.35 - 0.175);
      const dist = 48 + Math.random() * 76;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;
      p.style.left = `${Math.round(cx)}px`;
      p.style.top = `${Math.round(cy)}px`;
      p.style.color = colors[i % colors.length];
      p.style.setProperty("--tx", `${dx.toFixed(1)}px`);
      p.style.setProperty("--ty", `${dy.toFixed(1)}px`);
      p.style.setProperty("--rot", `${Math.round((Math.random() - 0.5) * 260)}deg`);
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", icons[i % icons.length]);
      p.appendChild(use);
      layer.appendChild(p);
      window.setTimeout(() => p.remove(), 720);
    }
  }

  const PET_TELEPORT_PROMPTS = [
    {
      question: "🐾 *zwoop!* wanna watch ME play Into the Forest by myself?! 🎮✨",
      yesReply: "hold my cookies!! jumping into forest_run.exe right now!! 🐾⚡",
      act: () => openGameWithWisteria("story"),
    },
    {
      question: "♟️ *knocks over a pawn* wanna play 3D Chess against me?! Easy to Grandmaster!! ✨",
      yesReply: "opening wisteria_chess.exe right now!! sit across from me, human!! ♟️💜",
      act: () => openDesktopWindow("chess"),
    },
    {
      question: "⚡ *zwoop!* hey human! would you like to play Do Not Stop (forest_run.exe)? 🎮",
      yesReply: "yay!! opening the arcade cabinet! don't stop running! ✨",
      act: () => openDesktopWindow("arcade"),
    },
    {
      question: "✨ *poof!* wanna spin Kurizu's 3D rigged character model in 360°? 🧊",
      yesReply: "ta-da!! try the flip jump and turntable controls! ♡",
      act: () => openDesktopWindow("kurizu3d"),
    },
    {
      question: "🎨 *blink!* would you like to explore Kurizu's 57 hand-drawn artworks & pixel sketches?",
      yesReply: "opening art_gallery.exe! so many purple pixels ♡",
      act: () => openDesktopWindow("gallery"),
    },
    {
      question: "📁 *warp!* wanna check out all 10 apps & projects in projects.exe?",
      yesReply: "here's projects.exe! click any app to rate or leave a comment ✨",
      act: () => openDesktopWindow("work"),
    },
    {
      question: "🧪 *zap!* would you like to try KURIZU.pixify (pixel art cleaner & vectorizer)?",
      yesReply: "opening pixify! crispy pixel grids incoming ✨",
      act: () => openProject("pixify"),
    },
    {
      question: "〰️ *boing!* wanna try Wobble Studio and paint bouncy motion onto drawings?",
      yesReply: "wobble wobble!! everything looks better when it jiggles ♡",
      act: () => openProject("wobble"),
    },
    {
      question: "🌙 *shazam!* dare to inspect Malfoy.exe — the polite desktop prank?",
      yesReply: "hehe remember the secret password: 'i love you malfoid'!",
      act: () => openProject("malfoy"),
    },
    {
      question: "💖 *sparkle!* wanna make it rain hearts and stars across the desktop right now?",
      yesReply: "HEART STORM ACTIVATED!! ♡♡♡",
      act: () => {
        playSfx("powerup");
        spawnHeartRain(48);
      },
    },
    {
      question: "🎉 *pop!* would you like to toggle Party Mode on the desktop?",
      yesReply: "untz untz!! party vibes engaged! ✨",
      act: () => {
        const partyBtn = document.querySelector('[data-lab-action="party"]');
        if (partyBtn) partyBtn.click();
        else spawnHeartRain(36);
      },
    },
    {
      question: "🎬 *flash!* wanna watch the 2026 motion showreel.mp4 together?",
      yesReply: "grab some pixel popcorn! 🍿✨",
      act: () => openDesktopWindow("reel"),
    },
    {
      question: "📡 *beam!* wanna try KURIZU.dropship — local Wi-Fi file & note sharing?",
      yesReply: "opening KURIZU.dropship! no cloud, just purple Wi-Fi magic ✨",
      act: () => openProject("lanshare"),
    },
    {
      question: "🍪 *poof!* i teleported all this way! will you feed me a pixel cookie snack?",
      yesReply: "NOM NOM NOM!! best human on the internet ♡",
      act: () => feedPet(),
    },
  ];

  const PET_NO_REPLIES = [
    "oki doki! maybe next teleport~ ♡",
    "fair enough! i'll just vibe right here :3",
    "no worries human! poke me if you need me ✨",
    " Roger that! keeping watch over your desktop ♡",
  ];

  function petAskChoice(promptItem) {
    if (!petBubble || !promptItem) return;
    petChoiceActive = true;
    window.clearTimeout(petBubbleTimer);
    petBubble.classList.add("is-visible", "has-choice");
    petBubble.innerHTML = `
      <div class="pet__ask-text">${esc(promptItem.question)}</div>
      <div class="pet__ask-actions">
        <button type="button" class="pet__ask-btn pet__ask-btn--yes" data-pet-choice="yes">yes! ✨</button>
        <button type="button" class="pet__ask-btn pet__ask-btn--no" data-pet-choice="no">no</button>
      </div>
    `;

    // Auto-dismiss after 14s if ignored
    petBubbleTimer = window.setTimeout(() => {
      if (!petChoiceActive) return;
      petChoiceActive = false;
      petBubble.classList.remove("is-visible", "has-choice");
    }, 14000);
  }

  petBubble?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-pet-choice]");
    if (!btn) return;
    e.stopPropagation();
    const choice = btn.dataset.petChoice;
    const currentPrompt = PET_TELEPORT_PROMPTS[lastPromptIdx] || PET_TELEPORT_PROMPTS[0];
    petChoiceActive = false;
    petBubble.classList.remove("has-choice");

    if (choice === "yes" && currentPrompt) {
      playSfx("coin");
      updatePetHappyUI(8);
      triggerPetBounce();
      if (petStage) {
        const r = petStage.getBoundingClientRect();
        spawnHeartShower(r.left + r.width / 2, r.top + r.height / 3, 12);
      }
      currentPrompt.act?.();
      if (currentPrompt.act !== feedPet) {
        petSay(currentPrompt.yesReply || "yay!! let's go! ✨", 3400);
      }
    } else {
      playSfx("pop");
      petSay(petPick(PET_NO_REPLIES), 2600);
    }
    scheduleNextPetTeleport(16000 + Math.random() * 9000);
  });

  function scheduleNextPetTeleport(delayMs) {
    window.clearTimeout(petTeleportTimer);
    if (petIsMad) return;
    const wait = delayMs ?? (16000 + Math.random() * 10000);
    petTeleportTimer = window.setTimeout(() => {
      if (petIsMad) return;
      if (petChatOpen || document.hidden || petChoiceActive) {
        scheduleNextPetTeleport(8000);
        return;
      }
      teleportPetWithPrompt();
    }, wait);
  }

  function teleportPetWithPrompt() {
    if (!petStage || petChatOpen || petIsMad) return;
    if (isChessWindowOpen()) {
      nudgePetOutsideChessWindow();
      scheduleNextPetTeleport(12000);
      return;
    }
    petStopWalk();
    petBusy = true;

    // 1. Departure VFX at current position
    const oldRect = (petAnimWrap || petStage).getBoundingClientRect();
    spawnTeleportVfx(oldRect.left + oldRect.width / 2, oldRect.top + oldRect.height / 2);
    playSfx("powerup");

    if (petAnimWrap) {
      petAnimWrap.classList.remove("is-teleporting-in", "is-bouncing");
      petAnimWrap.classList.add("is-teleporting-out");
    }

    // 2. After 230ms warp-out, relocate left/right along the desktop taskbar floor (petY = 0)
    window.setTimeout(() => {
      const vw = window.innerWidth;
      const isPhone = vw <= 780;
      const minX = isPhone ? -Math.max(40, vw - 170) : -Math.max(80, vw - 290);
      const maxX = isPhone ? -28 : -16;

      let nextX = petX;
      for (let attempt = 0; attempt < 8; attempt++) {
        nextX = Math.round(minX + Math.random() * (maxX - minX));
        if (Math.abs(nextX - petX) > (isPhone ? 65 : 150)) break;
      }

      petX = nextX;
      petY = 0;
      petStage.style.transition = "none";
      petStage.style.transform = `translate3d(${petX}px, 0, 0)`;

      petPlay("action");
      if (petAnimWrap) {
        petAnimWrap.classList.remove("is-teleporting-out");
        petAnimWrap.classList.add("is-teleporting-in");
        window.setTimeout(() => petAnimWrap.classList.remove("is-teleporting-in"), 420);
      }

      // 3. Arrival VFX at new position + low (20%) chance to show a Yes/No suggestion bubble
      const newRect = (petAnimWrap || petStage).getBoundingClientRect();
      spawnTeleportVfx(newRect.left + newRect.width / 2, newRect.top + newRect.height / 2);

      if (Math.random() < 0.2) {
        let idx = Math.floor(Math.random() * PET_TELEPORT_PROMPTS.length);
        if (idx === lastPromptIdx && PET_TELEPORT_PROMPTS.length > 1) {
          idx = (idx + 1) % PET_TELEPORT_PROMPTS.length;
        }
        lastPromptIdx = idx;
        petAskChoice(PET_TELEPORT_PROMPTS[idx]);
      } else {
        petChoiceActive = false;
        petBubble?.classList.remove("is-visible", "has-choice");
      }

      window.setTimeout(() => {
        petBusy = false;
      }, 450);

      scheduleNextPetTeleport(19000 + Math.random() * 9000);
    }, 230);
  }

  function petPlay(mood) {
    const src = petPick(petAnims(mood));
    const url = petSrc(src);
    if (!petImg || !url) return false;
    petImg.src = url;
    return true;
  }

  function petToIdle() {
    if (petIsMad) {
      setPetSilentStare();
      return;
    }
    petStopWalk();
    if (petAnimWrap) petAnimWrap.classList.remove("is-bouncing");
    if (petImg) petImg.classList.remove("is-bouncing");
    if (petStage) petStage.classList.remove("is-bouncing");
    petMoodCurrent = "idle";
    petBusy = false;
    window.clearTimeout(petIdleTimer);
    petIdleTimer = window.setTimeout(() => {
      if (petIsMad || petMoodCurrent !== "idle") return;
      if (petBusy || petChatOpen || document.hidden) return;
      goIdle();
    }, 6500 + Math.random() * 9500);
  }

  function goIdle() {
    if (petIsMad || window.__wisteriaBuddyActive) {
      if (petIsMad) setPetSilentStare();
      return;
    }
    petToIdle();
    if (petPlay("idle")) {
      petBusy = true;
      window.setTimeout(() => { petBusy = false; }, 2400);
    }
  }

  function goWalk(dir) {
    if (window.__wisteriaBuddyActive) {
      petStopWalk();
      return;
    }
    if (isChessWindowOpen()) {
      petStopWalk();
      nudgePetOutsideChessWindow();
      return;
    }
    petMoodCurrent = "walk";
    window.clearTimeout(petIdleTimer);
    petStopWalk();
    petDir = dir;
    const step = () => {
      const el = petStage;
      const img = petImg;
      if (el && img) {
        const elRect = el.getBoundingClientRect();
        const stageW = img.offsetWidth || 56;
        const maxX = Math.max(0, elRect.width - stageW - 16);
        petX += petDir > 0 ? 5 : -5;
        if (petDir > 0 && petX > maxX) { petX = maxX; petDir = -1; }
        if (petDir < 0 && petX < -stageW + 6) { petX = -(stageW - 6); petDir = 1; }
        el.style.transform = `translateX(${petX}px)`;
      }
      petRAF = requestAnimationFrame(step);
    };
    petRAF = requestAnimationFrame(step);
  }

  function stopWalk() {
    cancelAnimationFrame(petRAF);
    petRAF = 0;
    if (petStage && petX === 0 && petY === 0) petStage.style.transform = "";
  }

  function headPat() {
    if (petIsMad || !finePointer || petBusy || petChatOpen || petChoiceActive) return;
    petStopWalk();
    petMoodCurrent = "headpat";
    petPlay("headpat");
    petBusy = true;
    petSay(petPick(petBubblesFor("pat")) || "pat pat ♡ best pats in the whole wide web");
    window.clearTimeout(petActionTimer);
    petActionTimer = window.setTimeout(() => { petBusy = false; petToIdle(); }, 900);
  }

  function triggerSecretUndertaleBossFromPet() {
    petWasAppeasedOnce = false;
    petPokeCount = 0;
    petStopWalk();
    petBusy = true;
    playSfx("error");
    // Unlock boss theme Audio synchronously inside this user poke gesture so autoplay NEVER blocks it!
    try {
      const bossA = getSecretUtBossAudio();
      bossA.muted = true;
      bossA.play().then(() => {
        bossA.pause();
        bossA.currentTime = 0;
        bossA.muted = false;
      }).catch(() => { bossA.muted = false; });
    } catch (_) {}
    if (petImg) petImg.src = petSrc(PET_MAD_STARE_SPRITE);
    document.body.classList.remove("is-wisteria-poke-warn");
    void document.body.offsetWidth;
    document.body.classList.add("is-wisteria-poke-warn");
    petSay("...you poked me AGAIN?! after i literally just forgave you?! ...okay. THAT'S IT.", 3000);

    window.setTimeout(() => {
      document.body.classList.remove("is-wisteria-poke-warn");
      petBusy = false;
      petToIdle();

      // Launch fullscreen Undertale Boss Battle directly over the desktop (NO chess window!)
      $("#secretUndertaleOverlay")?.remove();
      const wrap = document.createElement("div");
      wrap.id = "secretUndertaleOverlay";
      wrap.style.cssText =
        "position:fixed;inset:0;z-index:99995;background:transparent;pointer-events:auto;";
      const frame = document.createElement("iframe");
      frame.id = "secretUndertaleFrame";
      frame.title = "Wisteria Secret Undertale Boss Battle";
      frame.allow = "autoplay";
      frame.style.cssText =
        "width:100%;height:100%;border:0;display:block;background:transparent;";
      frame.src = "chess/index.html?windowed=1&egg=undertale&standalone=1&source=pet&v=70";
      wrap.appendChild(frame);
      document.body.appendChild(wrap);
      try { frame.focus(); } catch (_) {}
    }, 1250);
  }

  function poke() {
    if (petIsMad) {
      setPetSilentStare();
      pushMadCmdLine("[!] Wisteria is ignoring your pokes. She is just staring at you. Type \"give cookies\" or \"give ram\".", "warn");
      $("#madCmdInput")?.focus();
      return;
    }
    if (petChatOpen) return;

    petPokeCount += 1;
    window.clearTimeout(petPokeDecayTimer);
    petPokeDecayTimer = window.setTimeout(() => {
      if (!petIsMad) {
        petPokeCount = 0;
        rampMusicPlaybackRate(1, 300);
      }
    }, 18000);

    updatePetHappyUI(-15);

    // 5th poke: 1st time opens wisteria_revenge.bat; 2nd time (after appeasing with RAM/cookies) skips .bat and launches Secret Undertale Boss Battle!
    if (petPokeCount >= 5) {
      if (petWasAppeasedOnce) {
        triggerSecretUndertaleBossFromPet();
      } else {
        triggerPetMadMode({ fromReload: false });
      }
      return;
    }

    petStopWalk();
    petMoodCurrent = "poke";
    petPlay("poke");
    triggerPetBounce();
    petBusy = true;

    if (petPokeCount === 3) {
      playSfx("error");
      document.body.classList.remove("is-wisteria-poke-warn");
      void document.body.offsetWidth;
      document.body.classList.add("is-wisteria-poke-warn");
      petSay("hey!! i'm serious... stop poking me or i'll get really mad!!", 3200);
    } else if (petPokeCount === 4) {
      playSfx("error");
      document.body.classList.remove("is-wisteria-poke-warn");
      void document.body.offsetWidth;
      document.body.classList.add("is-wisteria-poke-warn");
      if (petImg) petImg.src = petSrc(PET_MAD_STARE_SPRITE);
      rampMusicPlaybackRate(0.84, 300);
      petSay(
        petWasAppeasedOnce
          ? "FINAL WARNING. no wisteria_revenge.bat this time — one more poke and you're fighting ME."
          : "FINAL WARNING. one more poke and i'm deleting your desktop.",
        3600
      );
    } else {
      petSay(petPick(petBubblesFor("poke")) || "stop poking me!!");
    }

    window.clearTimeout(petActionTimer);
    petActionTimer = window.setTimeout(() => {
      if (petIsMad) return;
      petBusy = false;
      petToIdle();
    }, 1300);
  }

  function petChatty() {
    if (petIsMad) return;
    if (petBusy || petChatOpen || document.hidden || petChoiceActive) {
      petChattyTimer = window.setTimeout(petChatty, 14000);
      return;
    }
    petMoodCurrent = "talk";
    petPlay("talk");
    petBusy = true;
    petSay(petPick(petBubblesFor("talk")) || "did you know i once talked a whole weekend away?");
    window.setTimeout(() => { petBusy = false; petToIdle(); }, 2400);
    petChattyTimer = window.setTimeout(petChatty, 26000 + Math.random() * 22000);
  }

  function petActAndRoute(target) {
    petMoodCurrent = "action";
    petPlay("action");
    petBusy = true;
    petSay(petPick(petBubblesFor("action")) || "ooh! ooh! show me something!!");
    window.setTimeout(() => {
      petBusy = false;
      petToIdle();
      if (target && target.kind === "project" && target.id) openProject(target.id);
      else if (target && target.kind === "art") {
        const el = document.querySelector("#media");
        if (el) el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
      } else if (target && target.kind === "social") {
        const social = (config.socials || []).find((item) => item.id === target.id);
        if (social && social.url) window.open(social.url, "_blank", "noopener");
      }
    }, 1500);
  }

  const petProjectProfiles = {
    wisp: {
      id: "wisp",
      title: "Wisp",
      subtitle: "Purple pixel download manager, BitTorrent + extension",
      desc: "Wisp is Kurizu's open-source purple pixel Windows download manager built with Tauri 2 + Rust! It splits downloads across up to 16 parallel workers, supports native BitTorrent & magnet links, downloads YouTube + 1,000+ sites via yt-dlp, runs in Midnight dark mode & the system tray, and pairs with auto-intercept Chrome/Edge/Brave & Firefox extensions.\n\n✨ Grab the Windows installer, Chrome/Edge or Firefox extension .zip, or GitHub source right from wisp.exe!",
    },
    aipet: {
      id: "aipet",
      title: "AIPet",
      subtitle: "Desktop virtual pet",
      desc: "A transparent, always-on-top desktop companion for Windows! Drop in your own GIF, WebP or PNG sprites for every mood, then drag it around, pet it, and listen to it ramble in a speech bubble. It remembers its position, settings and happiness between launches, and hides in the tray when you need to focus.\n\n✨ Built with Tauri v2 + Rust — no bundled Chromium!",
    },
    pixify: {
      id: "pixify",
      title: "KURIZU.pixify",
      subtitle: "Pixel art cleaner + vectorizer",
      desc: "A browser-only cleanup tool for AI-generated pixel art, plus a raster-to-SVG vectorizer. It detects the pixel grid with two independent estimators, samples cells, quantizes the palette, and cleans up stray pixels and holes.\n\n✨ Runs 100% locally in your browser — your images never leave your device!",
    },
    wobble: {
      id: "wobble",
      title: "Wobble Studio",
      subtitle: "Paint-on motion animator",
      desc: "Wobble Studio turns a still drawing into a looping animation by painting motion onto it! Every paint colour gets its own motion preset (sway, jiggle, breathe, flutter, flame, ripple, and more). The renderer uses a soft rubber-sheet pull weight on WebGL2 instead of hard cut-outs.\n\n✨ Pseudo-Live2D without complex rigging!",
    },
    malfoy: {
      id: "malfoy",
      title: "Malfoy.exe",
      subtitle: "Harry Potter–inspired desktop prank",
      desc: "A Harry Potter–inspired desktop prank shipped as a Windows app. A little white-haired gremlin walks onto your desktop, waves, insults you, then 'takes your PC': the screen melts, fake cmd windows claim to delete System32, and a fake BSOD rolls into a fake shutdown.\n\n✨ Don't worry, nothing is actually deleted! Type 'i love you malfoid' anywhere to stop it, or tap DELETE three times.",
    },
    "forest-run": {
      id: "forest-run",
      title: "Do Not Stop — Forest Run",
      subtitle: "Browser endless runner",
      desc: "A Three.js endless runner built around a single shrinking momentum bar! You sprint down a low-poly purple trail in three lanes, jumping fallen logs, sliding under branches, dodging stumps and hopping pits while collecting golden ram coins to keep your momentum alive before the creature behind catches up.\n\n✨ Playable directly in your browser with Web Audio chiptunes!",
    },
    "ai-blocker": {
      id: "ai-blocker",
      title: "AI Blocker",
      subtitle: "Browser extension",
      desc: "A Manifest V3 Chrome/Brave extension that hides AI buttons, overviews, sidebars, and assistants across Google, YouTube, Reddit, X and more. It blocks third-party requests to known AI APIs with a global switch and per-site allowlist, while leaving tools you intentionally open usable.\n\n✨ Keeps your search feeds clean and AI-free!",
    },
    "dns-changer": {
      id: "dns-changer",
      title: "DNS Changer PH",
      subtitle: "Android app",
      desc: "A lightweight, no-root Kotlin app for Philippine networks that routes only DNS through a local VPN (Cloudflare, Google, Quad9) to unblock Discord and sites without slowing down your traffic!",
    },
  };

  function resolvePetCommand(raw) {
    const q = (raw || "").trim().toLowerCase();
    if (!q) return null;
    const testRegex = (re) => re.test(q);

    // 1. Greetings
    if (testRegex(/^(hi+|hello+|hey+|heyy+|heya|hewwo|yo+|sup|hiya|howdy|good\s*(morning|afternoon|evening))\b/i) || testRegex(/\b(say\s*hi|say\s*hello)\b/i)) {
      const list = (config.pet && config.pet.dialogue && config.pet.dialogue.greetings) || [
        "hewwo! (•ᴗ•)ﾉ wisteria at your service! happy you stopped by my corner of the web ♡",
        "hi hi human! did you come here to give me headpats or check out Kurizu's projects? (˶ᵔ ᵕ ᵔ˶)",
        "yooo! wisteria's online, vibes are at 100%, and ready to chat! what's on your mind?",
        "hey there! don't forget to poke me on the desktop so i can do my bouncy jump! ✨",
        "hello hello! welcome to kurizu.exe! ask me anything about the projects or just vibe with me ♡",
      ];
      return { kind: "chat", reply: petPick(list) };
    }

    // 2. How are you
    if (testRegex(/\b(how\s*(are|r)\s*(you|u)|how's\s*it\s*going|hows\s*it\s*going|what'?s\s*up|wassup)\b/i)) {
      const list = (config.pet && config.pet.dialogue && config.pet.dialogue.howAreYou) || [
        "i'm doing wonderful! vibing on the taskbar, dodging bugs, and soaking in all the purple pixels ♡",
        "feeling bouncy and full of energy! (•̀ᴗ•́)و how are you doing today, human?",
        "living my best gremlin life! 100% vibes, zero frameworks harmed. what about you?",
      ];
      return { kind: "chat", reply: petPick(list) };
    }

    // 3. Who are you / Identity
    if (testRegex(/\b(who\s*(are|r)\s*(you|u)|what\s*(are|r)\s*(you|u)|your\s*name|what('?s|\s+is)\s+your\s+name)\b/i)) {
      return {
        kind: "chat",
        reply: (config.pet && config.pet.dialogue && config.pet.dialogue.whoAreYou) ||
          "i'm Wisteria! Kurizu's purple desktop companion & resident gremlin mascot ♡ i live on this website, chat with visitors, bounce when poked, and show off cool projects!",
      };
    }

    // 4. Who is Kurizu / Creator
    if (testRegex(/\b(who\s*is\s*kurizu|who\s*made\s*(you|u)|who\s*created\s*(you|u)|about\s*kurizu|creator|developer)\b/i)) {
      return {
        kind: "chat",
        reply: (config.pet && config.pet.dialogue && config.pet.dialogue.whoIsKurizu) ||
          "Kurizu is a self-taught developer, designer & pixel collector from the Philippines! He builds desktop apps (like AIPet and Malfoy), creative tools (Pixify, Wobble Studio), pixel games, and this whole retro desktop website!",
      };
    }

    // 5. Love / Affection
    if (testRegex(/\b(i\s*love\s*(you|u)|love\s*(you|u)|ily|<3|marry\s*me)\b/i)) {
      return {
        kind: "chat",
        reply: (config.pet && config.pet.dialogue && config.pet.dialogue.love) ||
          "waaah! ♡ (⸝⸝ᴗ﹏ᴗ⸝⸝) my pixels are blushing! wait... is this the secret passphrase to shut down Malfoy.exe or do you really mean it? either way, headpats accepted!",
      };
    }

    // 6. Cute / Praise
    if (testRegex(/\b(cute|so\s*cute|adorable|pretty|kawaii)\b/i)) {
      return {
        kind: "chat",
        reply: (config.pet && config.pet.dialogue && config.pet.dialogue.cute) ||
          "hehe thank you!! (´｡• ᵕ •｡`) purple gremlins have the most charisma, it's scientifically verified by Kurizu!",
      };
    }

    // 7. Thanks
    if (testRegex(/\b(thank\s*(you|u)|thanks|thx|ty|arigato)\b/i)) {
      return {
        kind: "chat",
        reply: (config.pet && config.pet.dialogue && config.pet.dialogue.thanks) ||
          "you're very welcome! (•̀ᴗ•́)و wisteria's always happy to help. you can tip me in ram coins and headpats!",
      };
    }

    // 8. Bye / Goodnight
    if (testRegex(/\b(bye|goodbye|see\s*(ya|you)|cya|good\s*night|goodnight|gn|farewell)\b/i)) {
      return {
        kind: "chat",
        reply: (config.pet && config.pet.dialogue && config.pet.dialogue.bye) ||
          "bye bye! don't be a stranger, come back and poke me again soon~ ♡ (•ᴗ•)ﾉ",
      };
    }

    // 9. Poke / Bounce
    if (testRegex(/\b(bounce|poke|jump|boing)\b/i)) {
      triggerPetBounce();
      return {
        kind: "chat",
        reply: (config.pet && config.pet.dialogue && config.pet.dialogue.bounce) ||
          "boing!! if you poke me directly on my desktop sprite, i'll do a big bouncy jump into the sky for you! ✨ try clicking me!",
      };
    }

    // 10. Headpat
    if (testRegex(/\b(headpat|pat|pet)\b/i)) {
      updatePetHappyUI(5);
      return {
        kind: "chat",
        reply: (config.pet && config.pet.dialogue && config.pet.dialogue.pat) ||
          "soft hands only! headpats give me +100 happiness and keep my mischievous gremlin side under control ♡",
      };
    }

    // 10b. Feed / Snack
    if (testRegex(/\b(feed|cookie|snack|treat|eat|food)\b/i)) {
      updatePetHappyUI(15);
      playSfx("powerup");
      return {
        kind: "chat",
        reply: `nom nom nom!! 🍪 pixel cookie devoured! my happiness is now at ${petHappiness}%! best human ever ♡`,
      };
    }

    // 11. Help / Commands
    if (testRegex(/\b(help|commands|what\s*can\s*(you|u)\s*do|options|menu)\b/i)) {
      return {
        kind: "chat",
        reply: "here's what you can ask me:\n• Say 'hi' or 'how are you'\n• Ask: 'tell me about AIPET', 'pixify', 'wobble studio', 'malfoy exe', 'do not stop game', or 'ai blocker'\n• Ask 'who is kurizu' or 'who are you'\n• Ask for socials like 'github' or 'instagram'\n• Type 'open <project>' to open its case study in the work browser!",
      };
    }

    // 12. Social media
    const socialMap = [
      ["instagram", "instagram"],
      ["github", "github"],
      ["youtube", "youtube"],
      ["tiktok", "tiktok"],
    ];
    for (const [word, id] of socialMap) {
      if (q.includes(word)) {
        const social = (config.socials || []).find((item) => item.id === id);
        return {
          kind: "social",
          id,
          route: testRegex(/\b(open|visit|link|go\s*to)\b/i),
          reply: `that's ${social ? social.label : id} — ${social ? social.handle : ""}. i'm not the boss of you, but go say hi! ✨`,
        };
      }
    }

    // 13. Art / Gallery
    if (testRegex(/\b(art|gallery|drawing|drawings|sketches|media)\b/i)) {
      return {
        kind: "art",
        route: testRegex(/\b(open|show|scroll|go)\b/i),
        reply: "the art lives over at the media bay — digital illustrations, pixel sprites, and the showreel! scroll down to take a peek ✨",
      };
    }

    // 13b. Let Wisteria play Into the Forest herself!
    if (
      testRegex(/\b(play|watch|demo|auto)\b.*\b(forest|into\s*the\s*forest|game|runner|arcade)\b/i) ||
      testRegex(/\b(play\s+(?:by\s+)?yourself|play\s+it\s+yourself|let\s+you\s+play|wisteria\s+play)\b/i)
    ) {
      openGameWithWisteria("story");
      return {
        kind: "chat",
        reply: "say less!! booting up forest_run.exe and taking the controls myself! watch my lane dodges (you can press any key anytime to take over) 🐾✨",
      };
    }

    // Chess vs Wisteria
    if (/\bchess\b/i.test(raw)) {
      petSay("opening wisteria_chess.exe!! I'll move the pieces with my actual 3D hands!! ♟️✨", 3600);
      openDesktopWindow("chess");
      return {
        kind: "chat",
        reply: "♟️ Let's play! Launching Wisteria 3D Chess (wisteria_chess.exe) — pick Easy, Medium, Hard, or Grandmaster and face me across the board!",
      };
    }

    // Secret OMORI × WISTERIA Easter Egg (WHITE SPACE & NEIGHBOR'S ROOM)
    if (/\b(omori|omocat|white\s*space|white\s*room|neighbor'?s?\s*room|headspace|mewo)\b/i.test(raw)) {
      petSay("shhh... you found the white door? welcome to WHITE SPACE~", 4000);
      openDesktopWindow("omori");
      return {
        kind: "chat",
        reply: "Opening secret easter egg whitespace.exe! Explore WHITE SPACE and step through the White Door into NEIGHBOR'S ROOM as pixel-art Wisteria (WASD / Arrows to walk, Z / Enter / Click to interact).",
      };
    }

    // WigglyPaint Animated Paint App
    if (/\b(wiggly\s*paint|wigglypaint|ms\s*paint|mspaint|paint|draw|doodle)\b/i.test(raw)) {
      petSay("ooh~ art time?! opening wigglypaint.exe so your doodles wiggle to life~", 3600);
      openDesktopWindow("wiggly");
      return {
        kind: "chat",
        reply: "Launching wigglypaint.exe! Draw with 8 wobbling brushes (Pen, Marker, Rainbow, Dither, Spray, Sparkle, Fill, Eraser) and export looping animated GIFs!",
      };
    }

    // Buckshot Roulette vs 3D Wisteria (with Desktop Memory!)
    if (/\b(buckshot|roulette|shotgun)\b/i.test(raw)) {
      let mem = null;
      try { mem = JSON.parse(localStorage.getItem("wisteria_buckshot_memory") || "null"); } catch (_) {}
      let taunt = "ooh~ buckshot roulette?! sign the waiver and sit across from me~";
      if (mem && mem.beatGodmode) {
        taunt = `still not over you killing wisteria_godmode.dll in Task Manager btw... (${mem.wins || 1}-${mem.losses || 0}). rematch?!`;
      } else if (mem && mem.lastResult === "lose") {
        taunt = `hehe, ${mem.losses || 1}-${mem.wins || 0} me in buckshot. wanna get flatlined again?`;
      } else if (mem && mem.lastResult === "win") {
        taunt = `ok ok you got lucky last time (${mem.wins || 1}-${mem.losses || 0}). sit back down!`;
      }
      petSay(taunt, 4200);
      openDesktopWindow("buckshot");
      return {
        kind: "chat",
        reply: `${taunt} Launching buckshot_roulette.exe now!`,
      };
    }

    // Wisteria: Last Stand 3D Survivor (Secret Gamemode via Wisteria Chat!)
    if (/\b(last\s*stand|laststand|secret\s*(game|mode|gamemode)|vampire|survivor|virus\s*game|gremlin\s*boss)\b/i.test(raw)) {
      petSay("shhh!! secret gamemode unlocked!! arming my Rocket Blaster & warping to last_stand.exe!! ⚔️💜", 3800);
      openDesktopWindow("laststand");
      return {
        kind: "chat",
        reply: "⚡ [SECRET GAMEMODE UNLOCKED] Taking you to Wisteria: Last Stand (last_stand.exe)! Defend the Magic Tree Core against the Gun-Bots, Malfoid.exe, and Gremlin.exe! ⚔️💜",
      };
    }

    // 14. Projects (AIPET, pixify, wobble, malfoy, forest run, ai blocker, etc.)
    const wantsOpen = testRegex(/\b(open|launch|play|view|show\s*me)\b/i);

    const projectKeys = [
      { key: "aipet", regex: /\b(aipet|ai\s*pet|virtual\s*pet|desktop\s*pet)\b/i },
      { key: "pixify", regex: /\b(pixify|pixel\s*clean|cleaner|vectorizer|vectorize)\b/i },
      { key: "wobble", regex: /\b(wobble|wobble\s*studio)\b/i },
      { key: "malfoy", regex: /\b(malfoy|malfoid|malfoy\.exe|virus|prank)\b/i },
      { key: "forest-run", regex: /\b(do\s*not\s*stop|forest\s*run|endless\s*runner|runner\s*game|arcade\s*game)\b/i },
      { key: "ai-blocker", regex: /\b(ai\s*blocker|blocker\s*extension)\b/i },
      { key: "dns-changer", regex: /\b(dns\s*changer|dns)\b/i },
    ];

    for (const item of projectKeys) {
      if (item.regex.test(q)) {
        const profile = petProjectProfiles[item.key];
        if (profile) {
          if (wantsOpen) {
            return {
              kind: "project",
              id: item.key,
              route: true,
              reply: `opening ${profile.title} for you in the work browser! ✨`,
            };
          }
          return {
            kind: "project",
            id: item.key,
            route: false,
            reply: `✨ **${profile.title}** (${profile.subtitle}):\n\n${profile.desc}\n\n*(Type "open ${profile.title}" if you'd like to inspect the full case study!)*`,
          };
        }
      }
    }

    // Fallback search across all config.projects
    const matchedProject = (config.projects || []).find((p) => {
      const title = (p.title || "").toLowerCase();
      const id = (p.id || "").toLowerCase();
      return q.includes(id) || q.includes(title);
    });
    if (matchedProject) {
      if (wantsOpen) {
        return {
          kind: "project",
          id: matchedProject.id,
          route: true,
          reply: `opening ${matchedProject.title} for you! ✨`,
        };
      }
      return {
        kind: "project",
        id: matchedProject.id,
        route: false,
        reply: `✨ **${matchedProject.title}** (${matchedProject.subtitle || matchedProject.categoryLabel || ""}):\n\n${matchedProject.description || matchedProject.blurb}`,
      };
    }

    return null;
  }

  function petPickFact() {
    const facts = (config.pet && config.pet.facts) || [];
    return facts.length ? facts[Math.floor(Math.random() * facts.length)] : "i vibed really hard today.";
  }

  function launchSecretLevelEditor() {
    $("#secretUndertaleOverlay")?.remove();
    const wrap = document.createElement("div");
    wrap.id = "secretUndertaleOverlay";
    wrap.style.cssText =
      "position:fixed;inset:0;z-index:99995;background:#000;pointer-events:auto;";
    const frame = document.createElement("iframe");
    frame.id = "secretUndertaleFrame";
    frame.title = "Wisteria Secret Undertale Level Designer";
    frame.allow = "autoplay";
    frame.style.cssText =
      "width:100%;height:100%;border:0;display:block;background:#000;";
    frame.src = "chess/index.html?windowed=1&egg=undertale&standalone=1&source=editor&v=70";
    wrap.appendChild(frame);
    document.body.appendChild(wrap);
    try { frame.focus(); } catch (_) {}
  }

  function sendPetChat(raw) {
    const value = (raw || "").trim();
    if (!value) return;
    if (petChatInput) petChatInput.value = "";
    chatPush("user", value);
    // Secret: asking Wisteria to make/design your own custom Undertale level unlocks the Secret Level Designer!
    if (/\b(my own|custom)\s*(level|boss|stage|map|fight|attack)\b|\b(make|create|design|build|edit)\b.*\b(level|boss|stage|map)\b|\b(level editor|level maker|boss maker)\b/i.test(value)) {
      chatPush("bot", "oh?? you wanna make your own boss level?! hehe~ okay fine, i'll lend you my secret attack editor... don't make it impossible!! ♡");
      try {
        secretUtBossAudio.currentTime = 0;
        secretUtBossAudio.volume = 0;
        const p = secretUtBossAudio.play();
        if (p && p.then) p.then(() => { secretUtBossAudio.pause(); secretUtBossAudio.currentTime = 0; }).catch(() => {});
      } catch (_) {}
      window.setTimeout(() => {
        chatClose();
        launchSecretLevelEditor();
      }, 950);
      return;
    }
    const target = resolvePetCommand(value);
    if (target) {
      chatPush("bot", target.reply);
      if (target.route) {
        petActAndRoute(target);
      }
    } else {
      chatPush("bot", petPickFact());
      petChatty();
    }
  }

  function chatPush(kind, text) {
    if (!petChatLog) return;
    const el = document.createElement("div");
    el.className = "pet-chat__msg " + (kind === "user" ? "pet-chat__msg--user" : "pet-chat__msg--bot");
    el.textContent = text;
    petChatLog.appendChild(el);
    petChatLog.scrollTop = petChatLog.scrollHeight;
  }

  function chatOpen() {
    if (petIsMad) {
      playSfx("error");
      pushMadCmdLine("[WISTERIA] \"...\" (She refuses to open chat or talk to you. Type \"give cookies\" or \"give ram\" in cmd.exe.)", "warn");
      $("#madCmdInput")?.focus();
      return;
    }
    if (!petChat) return;
    petChatOpen = true;
    petChat.hidden = false;
    if (petChatToggle) petChatToggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("pet-chat-open");
    petStopTimers();
    stopWalk();
    if (petChatLog) petChatLog.innerHTML = "";
    chatPush("bot", (config.pet && config.pet.greeting) || "hi!! i'm wisteria ♡ ask me anything (no ai, just vibes, lots of purple).");
    if (petChatInput) petChatInput.focus();
  }

  function chatClose() {
    if (!petChat) return;
    petChatOpen = false;
    petChat.hidden = true;
    if (petChatToggle) petChatToggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("pet-chat-open");
    petStopTimers();
    stopWalk();
    petToIdle();
  }

  petChatToggle?.addEventListener("click", (event) => {
    event.preventDefault();
    if (petChatOpen) chatClose();
    else chatOpen();
  });

  const helpTooltip = $("#helpTooltip");
  if (window.SakugaFX) {
    if (window.SakugaFX.P) {
      Object.assign(window.SakugaFX.P, {
        fill: "#fff8ff",
        shade: "#dcc4f7",
        line: "#2f0a44",
        accent: "#ff4fa0",
        ink: "#2f0a44",
        sfx: ["#2f0a44", "#fff8ff"]
      });
    }
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery?.matches) {
      motionQuery.dispatchEvent(Object.assign(new Event("change"), { matches: false }));
    }
  }
  helpTooltip?.addEventListener("click", () => {
    helpTooltip.hide?.();
    chatOpen();
  });

  const paypalUrl = config.paypal || "https://paypal.me/KurizuDev";
  const donateButtons = $$("sakuga-button[data-donate], #donateBtn, #contactDonateBtn");
  donateButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.done?.(2.5);
      window.setTimeout(() => {
        window.open(paypalUrl, "_blank", "noopener,noreferrer");
      }, 350);
    });
  });

  petChat?.addEventListener("click", (event) => {
    if (event.target.closest("[data-close-chat]")) chatClose();
    const chip = event.target.closest("[data-pet-ask]");
    if (chip) {
      sendPetChat(chip.dataset.petAsk);
    }
  });

  petChatForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    sendPetChat(petChatInput ? petChatInput.value : "");
  });

  if (petStage) {
    let petDragging = false;
    let petMoved = false;
    let activePetPointerId = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let basePetX = 0;
    let basePetY = 0;
    let gravityRAF = 0;

    function applyPetTransform() {
      petStage.style.transform = `translate3d(${Math.round(petX)}px, ${Math.round(petY)}px, 0)`;
    }

    function dropPetWithGravity() {
      cancelAnimationFrame(gravityRAF);
      let vy = 0;
      const gravity = 1.65;
      const bounceFactor = -0.36;

      const stepGravity = () => {
        if (petY < 0) {
          vy += gravity;
          petY += vy;
          if (petY >= 0) {
            petY = 0;
            if (Math.abs(vy) > 4.5) {
              vy *= bounceFactor;
              playSfx("pop");
            } else {
              vy = 0;
            }
          }
          applyPetTransform();
          if (petY < 0 || Math.abs(vy) > 0.5) {
            gravityRAF = requestAnimationFrame(stepGravity);
            return;
          }
        }
        petY = 0;
        applyPetTransform();
        triggerPetBounce();
        petSay("wheee! safe landing ♡");
      };

      if (petY < 0) {
        petStage.style.transition = "none";
        gravityRAF = requestAnimationFrame(stepGravity);
      } else {
        petY = 0;
        applyPetTransform();
      }
    }

    petStage.addEventListener("pointerenter", () => {
      if (finePointer && !petBusy && !petDragging && !petChoiceActive) {
        updatePetHappyUI(2);
        headPat();
      }
    });

    petStage.addEventListener("pointerdown", (event) => {
      if (event.target.closest("#petFeedBtn, #petBubble")) return;
      if (petDragging) return;
      event.preventDefault();
      if (petIsMad) {
        poke();
        return;
      }
      cancelAnimationFrame(gravityRAF);
      petDragging = true;
      petMoved = false;
      activePetPointerId = event.pointerId;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      basePetX = petX;
      basePetY = petY;
      petStage.style.transition = "none";
      try { petStage.setPointerCapture(event.pointerId); } catch (_) {}
    });

    petStage.addEventListener("touchmove", (event) => {
      if (petDragging) event.preventDefault();
    }, { passive: false });

    window.addEventListener("pointermove", (event) => {
      if (!petDragging || (activePetPointerId !== null && event.pointerId !== activePetPointerId)) return;
      const dx = event.clientX - dragStartX;
      const dy = event.clientY - dragStartY;
      if (!petMoved && Math.hypot(dx, dy) > 7) {
        petMoved = true;
        petStopWalk();
        petBusy = true;
        petPlay("action");
        petSay("woah!! where are we flying?!");
      }
      if (petMoved) {
        const stageRect = petStage.getBoundingClientRect();
        const stageW = Math.max(72, stageRect.width || 110);
        const stageH = Math.max(96, stageRect.height || 140);
        const minX = -(window.innerWidth - stageW - 12);
        const minY = -Math.max(80, window.innerHeight - stageH - 70);
        petX = Math.max(minX, Math.min(12, basePetX + dx));
        petY = Math.min(0, Math.max(minY, basePetY + dy));
        applyPetTransform();
      }
    });

    const endPetPointer = (event) => {
      if (!petDragging || (activePetPointerId !== null && event.pointerId !== activePetPointerId)) return;
      const pointerId = activePetPointerId;
      activePetPointerId = null;
      petDragging = false;
      try { if (pointerId !== null) petStage.releasePointerCapture(pointerId); } catch (_) {}
      if (petMoved) {
        petBusy = false;
        dropPetWithGravity();
      } else {
        petStage.style.transition = "";
        poke();
      }
    };

    window.addEventListener("pointerup", endPetPointer);
    window.addEventListener("pointercancel", endPetPointer);
    petStage.addEventListener("click", (event) => {
      if (!event.target.closest("#petFeedBtn, #petBubble")) event.preventDefault();
    });
    petStage.addEventListener("dblclick", (event) => {
      if (event.target.closest("#petFeedBtn, #petBubble")) return;
      teleportPetWithPrompt();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (petChatOpen) chatClose();
  });

  function initPet() {
    if (petIsMad) {
      triggerPetMadMode({ fromReload: true });
      return;
    }
    goIdle();
    petChatty();
    scheduleNextPetTeleport(5500);
  }

  if (petRoot) initPet();

  /* ============================================================
     PROJECT STAR RATINGS, COMMENTS, REPLIES, SORTING & KURIZU OPERATOR GATE
     ============================================================ */
  const REVIEWS_API = window.KURIZU_REVIEWS_API || "https://kurizu-game-server.onrender.com/api/reviews";
  const ADMIN_API_BASE = REVIEWS_API.replace(/\/api\/reviews\/?$/, "/api/admin");
  const REVIEWS_CACHE_KEY = "kurizu_reviews_cache_v1";
  const REVIEWER_NAME_KEY = "kurizu_reviewer_name";
  const REVIEWER_CID_KEY = "kurizu_client_id";
  const OP_SESSION_KEY = "kurizu_op_session_v1";
  const OP_LOCK_KEY = "kurizu_op_lock_v1";
  const OPERATOR_HASH_SPEC =
    "pbkdf2_sha256$310000$55a8f83169ae893b5dad6f03fa246b58$7cbc55208c357e1fdf0d17e5684115aefae903d5f683fdded84ff02fa56a2d11";
  const OP_SESSION_TTL_MS = 4 * 60 * 60 * 1000;
  const OP_LOCK_MAX_FAILS = 5;
  const OP_LOCK_DURATION_MS = 15 * 60 * 1000;

  let activeReviewRefresh = null;
  let activeNotifOperatorRefresh = null;

  function loadOpSession() {
    try {
      const raw = window.sessionStorage?.getItem(OP_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.expiresAt || parsed.expiresAt <= Date.now()) {
        window.sessionStorage?.removeItem(OP_SESSION_KEY);
        return null;
      }
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function saveOpSession(session) {
    try {
      window.sessionStorage?.setItem(OP_SESSION_KEY, JSON.stringify(session));
    } catch (_) {}
  }

  function clearOpSession() {
    try {
      window.sessionStorage?.removeItem(OP_SESSION_KEY);
    } catch (_) {}
  }

  function isOperatorLoggedIn() {
    return Boolean(loadOpSession());
  }

  function getOpAuthHeaders() {
    const sess = loadOpSession();
    if (!sess || !sess.token || sess.mode !== "server") return {};
    return { Authorization: `Bearer ${sess.token}` };
  }

  function loadOpLockState() {
    try {
      const raw = window.localStorage?.getItem(OP_LOCK_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        fails: Number(parsed?.fails || 0),
        lockedUntil: Number(parsed?.lockedUntil || 0),
      };
    } catch (_) {
      return { fails: 0, lockedUntil: 0 };
    }
  }

  function saveOpLockState(state) {
    try {
      window.localStorage?.setItem(OP_LOCK_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function clearOpLockState() {
    try {
      window.localStorage?.removeItem(OP_LOCK_KEY);
    } catch (_) {}
  }

  function recordOpFailure(retryAfterSec = 0) {
    const now = Date.now();
    const cur = loadOpLockState();
    const fails = cur.fails + 1;
    let lockedUntil = cur.lockedUntil;
    if (retryAfterSec > 0) {
      lockedUntil = Math.max(lockedUntil, now + retryAfterSec * 1000);
    } else if (fails >= OP_LOCK_MAX_FAILS) {
      lockedUntil = now + OP_LOCK_DURATION_MS;
    }
    saveOpLockState({ fails, lockedUntil });
    return { fails, lockedUntil, remaining: Math.max(0, OP_LOCK_MAX_FAILS - fails) };
  }

  async function verifyPasswordLocalPBKDF2(password) {
    if (typeof password !== "string" || !password || !window.crypto?.subtle) return false;
    const parts = OPERATOR_HASH_SPEC.split("$");
    if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
    const iterations = Number(parts[1]);
    const salt = parts[2];
    const expectedHex = parts[3];
    const enc = new TextEncoder();
    const keyMat = await window.crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      { name: "PBKDF2" },
      false,
      ["deriveBits"]
    );
    const derivedBuf = await window.crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: enc.encode(salt), iterations, hash: "SHA-256" },
      keyMat,
      (expectedHex.length / 2) * 8
    );
    const actual = new Uint8Array(derivedBuf);
    const expected = new Uint8Array(expectedHex.length / 2);
    for (let i = 0; i < expected.length; i++) {
      expected[i] = parseInt(expectedHex.slice(i * 2, i * 2 + 2), 16);
    }
    if (actual.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
    return diff === 0;
  }

  async function attemptOperatorLogin(password) {
    const now = Date.now();
    const lock = loadOpLockState();
    if (lock.lockedUntil > now) {
      const waitSec = Math.max(1, Math.ceil((lock.lockedUntil - now) / 1000));
      return { ok: false, locked: true, error: `too many tries! wait ${Math.ceil(waitSec / 60)}m before retrying.` };
    }

    let serverResponded = false;
    try {
      const res = await fetch(`${ADMIN_API_BASE}/login`, {
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.status !== 404) {
        serverResponded = true;
        const data = await res.json().catch(() => ({}));
        if (res.ok && data && data.ok && data.token) {
          clearOpLockState();
          saveOpSession({
            token: data.token,
            mode: "server",
            expiresAt: Number(data.expiresAt || Date.now() + OP_SESSION_TTL_MS),
          });
          applyOperatorUiState();
          return { ok: true, mode: "server" };
        }
        const failInfo = recordOpFailure(Number(data?.retryAfterSec || 0));
        if (res.status === 429) {
          return { ok: false, locked: true, error: data?.error || "Too many attempts. Locked temporarily." };
        }
        return {
          ok: false,
          error: failInfo.remaining > 0
            ? `wrong passphrase! (${failInfo.remaining} tries left)`
            : "too many failed tries — locked for 15 minutes.",
        };
      }
    } catch (_) {
      serverResponded = false;
    }

    if (!serverResponded) {
      const ok = await verifyPasswordLocalPBKDF2(password);
      if (ok) {
        clearOpLockState();
        saveOpSession({
          token: "local",
          mode: "local",
          expiresAt: Date.now() + OP_SESSION_TTL_MS,
        });
        applyOperatorUiState();
        return { ok: true, mode: "local" };
      }
      const failInfo = recordOpFailure(0);
      return {
        ok: false,
        error: failInfo.remaining > 0
          ? `wrong passphrase! (${failInfo.remaining} tries left)`
          : "too many failed tries — locked for 15 minutes.",
      };
    }

    return { ok: false, error: "could not verify passphrase." };
  }

  async function logoutOperator() {
    const sess = loadOpSession();
    if (sess && sess.mode === "server" && sess.token) {
      try {
        await fetch(`${ADMIN_API_BASE}/logout`, {
          method: "POST",
          mode: "cors",
          headers: { Authorization: `Bearer ${sess.token}` },
        });
      } catch (_) {}
    }
    clearOpSession();
    applyOperatorUiState();
  }

  function applyOperatorUiState() {
    const sess = loadOpSession();
    const active = Boolean(sess);
    document.body.classList.toggle("is-kurizu-operator", active);
    const badge = $("#startOpBadge");
    if (badge) badge.hidden = !active;
    const profileBadge = $("#profileAdminBadge");
    if (profileBadge) profileBadge.hidden = !active;

    const authView = $("#kurizuGateAuthView");
    const sessView = $("#kurizuGateSessionView");
    const modeEl = $("#kurizuGateMode");
    if (authView) authView.hidden = active;
    if (sessView) sessView.hidden = !active;
    if (modeEl && sess) {
      modeEl.textContent = sess.mode === "server"
        ? "verified operator session · synced with server"
        : "local operator session · offline/cache mode";
    }

    if (typeof activeReviewRefresh === "function") {
      activeReviewRefresh();
    }
    if (typeof activeNotifOperatorRefresh === "function") {
      activeNotifOperatorRefresh();
    }
  }

  function verifyStoredOperatorSession() {
    const sess = loadOpSession();
    if (!sess) {
      applyOperatorUiState();
      return;
    }
    applyOperatorUiState();
    if (sess.mode === "server" && sess.token) {
      fetch(`${ADMIN_API_BASE}/verify`, {
        mode: "cors",
        headers: { Authorization: `Bearer ${sess.token}` },
      })
        .then((res) => {
          if (res.status === 401) {
            clearOpSession();
            applyOperatorUiState();
          }
        })
        .catch(() => {});
    }
  }

  function initKurizuGate() {
    const trigger = $("#startSecretLoginTrigger");
    const gate = $("#kurizuGateDialog");
    const form = $("#kurizuGateForm");
    const pwdInput = $("#kurizuGatePassword");
    const eyeBtn = $("#kurizuGateEye");
    const errorEl = $("#kurizuGateError");
    const submitBtn = $("#kurizuGateSubmit");
    const logoutBtn = $("#kurizuLogoutBtn");
    const spriteEl = $("#kurizuGateSprite");
    const speechEl = $("#kurizuGateSpeech");
    const subEl = $("#kurizuGateSub");

    const SPRITE_ASK = "assets/Pet/idle animation/Idea.webp";
    const SPRITE_DENY = "assets/Pet/poke animation/SampleCharacter7_Hurt_2026-11-17-16-32-43.webp";

    function resetPromptText() {
      if (spriteEl) spriteEl.src = SPRITE_ASK;
      if (speechEl) speechEl.textContent = "are you kurizu?";
      if (subEl) subEl.textContent = "prove it to unlock operator controls ♡";
      if (errorEl) errorEl.textContent = "";
      if (pwdInput) {
        pwdInput.value = "";
        pwdInput.type = "password";
      }
      if (eyeBtn) {
        eyeBtn.textContent = "show";
        eyeBtn.setAttribute("aria-pressed", "false");
      }
    }

    trigger?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      setStartMenu(false);
      resetPromptText();
      applyOperatorUiState();
      openDialog(gate);
      playSfx("pop");
      if (!isOperatorLoggedIn()) {
        window.setTimeout(() => pwdInput?.focus(), 60);
      }
    });

    gate?.addEventListener("close", () => {
      resetPromptText();
    });

    eyeBtn?.addEventListener("click", () => {
      if (!pwdInput) return;
      const reveal = pwdInput.type === "password";
      pwdInput.type = reveal ? "text" : "password";
      eyeBtn.textContent = reveal ? "hide" : "show";
      eyeBtn.setAttribute("aria-pressed", String(reveal));
      pwdInput.focus();
    });

    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!pwdInput) return;
      const candidate = pwdInput.value;
      pwdInput.value = "";
      if (!candidate) {
        if (errorEl) errorEl.textContent = "type the passphrase first ♡";
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (errorEl) errorEl.textContent = "checking…";

      const result = await attemptOperatorLogin(candidate);
      if (submitBtn) submitBtn.disabled = false;

      if (result.ok) {
        playSfx("powerup");
        toast("welcome back, kurizu! operator tools unlocked ★");
        gate?.close();
      } else {
        playSfx("error");
        if (spriteEl) spriteEl.src = SPRITE_DENY;
        if (speechEl) speechEl.textContent = "hmm... you're not kurizu!!";
        if (errorEl) errorEl.textContent = result.error || "wrong passphrase.";
        pwdInput.focus();
      }
    });

    logoutBtn?.addEventListener("click", async () => {
      await logoutOperator();
      playSfx("pop");
      toast("logged out of operator mode");
      gate?.close();
    });

    verifyStoredOperatorSession();
  }

  initKurizuGate();

  function getClientId() {
    try {
      let id = localStorage.getItem(REVIEWER_CID_KEY);
      if (!id) {
        id = "c_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem(REVIEWER_CID_KEY, id);
      }
      return id;
    } catch (_) {
      return "c_anon";
    }
  }

  function loadReviewCache() {
    try {
      return JSON.parse(localStorage.getItem(REVIEWS_CACHE_KEY) || "{}") || {};
    } catch (_) {
      return {};
    }
  }

  function saveReviewCache(cache) {
    try {
      localStorage.setItem(REVIEWS_CACHE_KEY, JSON.stringify(cache));
    } catch (_) {}
  }

  function formatStarsStr(avg) {
    const rounded = Math.round(Number(avg) || 0);
    let s = "";
    for (let i = 1; i <= 5; i++) s += i <= rounded ? "★" : "☆";
    return s;
  }

  function formatTimeAgo(ts) {
    const diff = Math.max(0, Math.floor((Date.now() - Number(ts || 0)) / 1000));
    if (diff < 45) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 2592000) return `${Math.floor(diff / 86400)}d ago`;
    return new Date(ts).toLocaleDateString();
  }

  function updateCardRatingBadge(projectId, summary) {
    const el = document.querySelector(`[data-rating-badge="${CSS.escape(projectId)}"]`);
    if (!el) return;
    const count = Number(summary?.count || 0);
    const avg = Number(summary?.avg || 0);
    const cCount = Number(summary?.commentsCount ?? (summary?.comments ? summary.comments.length : 0));
    if (count > 0) {
      el.textContent = `★ ${avg.toFixed(1)} (${count})${cCount ? ` · 💬 ${cCount}` : ""}`;
      el.classList.add("has-rating");
    } else if (cCount > 0) {
      el.textContent = `☆ rate · 💬 ${cCount}`;
      el.classList.remove("has-rating");
    } else {
      el.textContent = "☆ rate";
      el.classList.remove("has-rating");
    }
  }

  function normalizeCommentTag(tag) {
    return tag === "fixed" || tag === "not_fixed" ? tag : null;
  }

  function mergeReplies(srvReplies, locReplies, deletedReplySet) {
    const byKey = new Map();
    const seenIds = new Set();
    const list = [...(Array.isArray(srvReplies) ? srvReplies : []), ...(Array.isArray(locReplies) ? locReplies : [])];
    for (const r of list) {
      if (!r || !r.text) continue;
      if (r.id && deletedReplySet.has(r.id)) continue;
      const k = `${(r.name || "anonymous").trim().toLowerCase()}::${(r.text || "").trim().toLowerCase()}`;
      if (r.id && seenIds.has(r.id)) continue;
      if (byKey.has(k)) continue;
      if (r.id) seenIds.add(r.id);
      byKey.set(k, {
        id: r.id || "rep_" + Math.random().toString(36).slice(2, 8),
        name: r.name || "anonymous",
        text: r.text,
        ts: Number(r.ts || 0),
        isOperator: Boolean(r.isOperator),
      });
    }
    return Array.from(byKey.values()).sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
  }

  function mergeProjectReviews(localEntry, serverEntry) {
    const loc = localEntry || {};
    const srv = serverEntry || {};
    const locComments = Array.isArray(loc.comments) ? loc.comments : [];
    const srvComments = Array.isArray(srv.comments) ? srv.comments : [];

    const deletedSet = new Set([...(Array.isArray(srv.deletedIds) ? srv.deletedIds : []), ...(Array.isArray(loc.deletedIds) ? loc.deletedIds : [])]);
    const deletedReplySet = new Set([...(Array.isArray(srv.deletedReplyIds) ? srv.deletedReplyIds : []), ...(Array.isArray(loc.deletedReplyIds) ? loc.deletedReplyIds : [])]);

    // Deduplicate comments by id or (name + text) so local comments never vanish when Render restarts
    const byKey = new Map();
    const byId = new Map();
    const makeKey = (c) => `${(c.name || "anonymous").trim().toLowerCase()}::${(c.text || "").trim().toLowerCase()}`;

    srvComments.forEach((c) => {
      if (!c || !c.text) return;
      if (c.id && deletedSet.has(c.id)) return;
      const k = makeKey(c);
      const item = {
        ...c,
        tag: normalizeCommentTag(c.tag),
        isOperator: Boolean(c.isOperator),
        replies: mergeReplies(c.replies, [], deletedReplySet),
      };
      if (c.id) byId.set(c.id, item);
      byKey.set(k, item);
    });

    locComments.forEach((c) => {
      if (!c || !c.text) return;
      if (c.id && deletedSet.has(c.id)) return;
      const k = makeKey(c);
      const existing = (c.id && byId.get(c.id)) || byKey.get(k);
      if (existing) {
        if (existing.tag == null && c.tag) existing.tag = normalizeCommentTag(c.tag);
        existing.replies = mergeReplies(existing.replies, c.replies, deletedReplySet);
        return;
      }
      const item = {
        ...c,
        tag: normalizeCommentTag(c.tag),
        isOperator: Boolean(c.isOperator),
        replies: mergeReplies([], c.replies, deletedReplySet),
      };
      if (c.id) byId.set(c.id, item);
      byKey.set(k, item);
    });

    const mergedComments = Array.from(byKey.values()).sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));

    const srvCount = Number(srv.count || 0);
    const locCount = Number(loc.count || 0);
    let count = Math.max(srvCount, locCount);
    let avg = srvCount >= locCount && srvCount > 0 ? Number(srv.avg || 0) : Number(loc.avg || 0);

    // If ratings exist on merged comments, make sure count is at least the number of rated comments
    const ratedComments = mergedComments.filter((c) => Number(c.rating) >= 1 && Number(c.rating) <= 5);
    if (ratedComments.length > count) {
      count = ratedComments.length;
      avg = +(ratedComments.reduce((sum, c) => sum + Number(c.rating), 0) / count).toFixed(1);
    }

    const commentsCount = mergedComments.length;

    return {
      avg,
      count,
      comments: mergedComments,
      commentsCount,
      myRating: Number(loc.myRating || srv.myRating || 0),
      deletedIds: Array.from(deletedSet).slice(0, 500),
      deletedReplyIds: Array.from(deletedReplySet).slice(0, 500),
    };
  }

  function resyncMissingReviewsToServer(projectId, localEntry, serverEntry) {
    const loc = localEntry || {};
    const srv = serverEntry || {};
    const deletedSet = new Set(Array.isArray(srv.deletedIds) ? srv.deletedIds : []);
    const locComments = Array.isArray(loc.comments) ? loc.comments : [];
    const srvComments = Array.isArray(srv.comments) ? srv.comments : [];
    const srvKeys = new Set(
      srvComments.map((c) => `${(c.name || "anonymous").trim().toLowerCase()}::${(c.text || "").trim().toLowerCase()}`)
    );
    const missingComments = locComments.filter(
      (c) =>
        c &&
        c.text &&
        !(c.id && deletedSet.has(c.id)) &&
        !srvKeys.has(`${(c.name || "anonymous").trim().toLowerCase()}::${(c.text || "").trim().toLowerCase()}`)
    );
    const hasMissingRating = Number(loc.myRating || 0) > 0 && Number(srv.count || 0) === 0;

    if (!missingComments.length && !hasMissingRating) return;

    fetch(REVIEWS_API, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        project: projectId,
        sync: true,
        clientId: getClientId(),
        rating: Number(loc.myRating || loc.avg || 0),
        syncComments: missingComments,
      }),
    }).catch(() => {});
  }

  function syncAllReviewSummaries() {
    const cache = loadReviewCache();
    Object.keys(cache).forEach((pid) => updateCardRatingBadge(pid, cache[pid]));

    fetch(REVIEWS_API, { mode: "cors" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !data.projects) return;
        const nextCache = loadReviewCache();
        const allPids = new Set([...Object.keys(nextCache), ...Object.keys(data.projects)]);
        allPids.forEach((pid) => {
          const localCur = nextCache[pid];
          const srvSum = data.projects[pid];
          nextCache[pid] = mergeProjectReviews(localCur, srvSum);
          updateCardRatingBadge(pid, nextCache[pid]);
          if (localCur && ((localCur.comments && localCur.comments.length) || localCur.myRating)) {
            if (!srvSum || Number(srvSum.commentsCount || 0) < (localCur.comments || []).length || Number(srvSum.count || 0) === 0) {
              resyncMissingReviewsToServer(pid, localCur, srvSum || {});
            }
          }
        });
        saveReviewCache(nextCache);
      })
      .catch(() => { /* offline or server waking up — local cache is already shown */ });
  }

  function sortComments(comments, sortKey = "newest") {
    const list = Array.isArray(comments) ? [...comments] : [];
    const tagRank = (tag) => (tag === "fixed" ? 2 : tag === "not_fixed" ? 1 : 0);
    list.sort((a, b) => {
      if (sortKey === "oldest") {
        return Number(a.ts || 0) - Number(b.ts || 0);
      }
      if (sortKey === "highest") {
        const diff = (Number(b.rating) || 0) - (Number(a.rating) || 0);
        return diff !== 0 ? diff : Number(b.ts || 0) - Number(a.ts || 0);
      }
      if (sortKey === "lowest") {
        const ra = Number(a.rating) > 0 ? Number(a.rating) : 99;
        const rb = Number(b.rating) > 0 ? Number(b.rating) : 99;
        const diff = ra - rb;
        return diff !== 0 ? diff : Number(b.ts || 0) - Number(a.ts || 0);
      }
      if (sortKey === "most_replies") {
        const diff = (Array.isArray(b.replies) ? b.replies.length : 0) - (Array.isArray(a.replies) ? a.replies.length : 0);
        return diff !== 0 ? diff : Number(b.ts || 0) - Number(a.ts || 0);
      }
      if (sortKey === "status") {
        const diff = tagRank(b.tag) - tagRank(a.tag);
        return diff !== 0 ? diff : Number(b.ts || 0) - Number(a.ts || 0);
      }
      return Number(b.ts || 0) - Number(a.ts || 0);
    });
    return list;
  }

  function initCaseReviews(projectId) {
    const root = $("#caseReviews");
    if (!root) return;

    const avgEl = $("#caseReviewAvg", root);
    const starsDisp = $("#caseReviewStarsDisplay", root);
    const countEl = $("#caseReviewCount", root);
    const picker = $("#caseStarPicker", root);
    const starBtns = Array.from(picker ? picker.querySelectorAll(".star-picker__btn") : []);
    const starText = $("#caseStarText", root);
    const form = $("#caseReviewForm", root);
    const nameInput = $("#caseReviewName", root);
    const textInput = $("#caseReviewText", root);
    const charEl = $("#caseReviewChar", root);
    const statusEl = $("#caseReviewStatus", root);
    const submitBtn = $("#caseReviewSubmit", root);
    const listEl = $("#caseCommentsList", root);
    const sortSelect = $("#caseReviewSort", root);
    const toolbarInfoEl = $("#caseCommentsToolbarInfo", root);
    const adminIdentityEl = $("#caseReviewAdminIdentity", root);

    const STAR_LABELS = ["click a star", "1 / 5 · needs work", "2 / 5 · okay", "3 / 5 · pretty cool", "4 / 5 · love it!", "5 / 5 · masterpiece ★"];
    let selectedStar = 0;
    let currentSort = sortSelect?.value || "newest";
    let openReplyForId = null;
    const pendingDeletes = new Map(); // confirmKey -> timerId

    function syncReviewFormIdentity() {
      const isOp = isOperatorLoggedIn();
      if (adminIdentityEl) adminIdentityEl.hidden = !isOp;
      if (nameInput) nameInput.hidden = isOp;
    }

    try {
      const savedName = localStorage.getItem(REVIEWER_NAME_KEY);
      if (savedName && nameInput) nameInput.value = savedName;
    } catch (_) {}
    syncReviewFormIdentity();

    function paintStars(val) {
      starBtns.forEach((btn) => {
        const n = Number(btn.dataset.star);
        btn.classList.toggle("is-lit", n <= val);
        btn.setAttribute("aria-checked", String(n === selectedStar));
      });
      if (starText) starText.textContent = STAR_LABELS[val] || STAR_LABELS[0];
    }

    starBtns.forEach((btn) => {
      const n = Number(btn.dataset.star);
      btn.addEventListener("mouseenter", () => paintStars(n));
      btn.addEventListener("focus", () => paintStars(n));
      btn.addEventListener("click", () => {
        selectedStar = n;
        paintStars(selectedStar);
        if (typeof playUiSfx === "function") playUiSfx("pop");
      });
    });
    if (picker) {
      picker.addEventListener("mouseleave", () => paintStars(selectedStar));
    }

    if (textInput && charEl) {
      textInput.addEventListener("input", () => {
        charEl.textContent = `${textInput.value.length} / 400`;
      });
    }

    function getCurrentProjectData() {
      const c = loadReviewCache();
      return c[projectId] || { avg: 0, count: 0, comments: [], deletedIds: [], deletedReplyIds: [] };
    }

    function renderData(data) {
      syncReviewFormIdentity();
      const count = Number(data?.count || 0);
      const avg = Number(data?.avg || 0);
      const rawComments = Array.isArray(data?.comments) ? data.comments : [];
      const comments = sortComments(rawComments, currentSort);
      const isOp = isOperatorLoggedIn();

      if (avgEl) avgEl.textContent = count > 0 ? avg.toFixed(1) : "—";
      if (starsDisp) starsDisp.textContent = formatStarsStr(avg);
      if (countEl) {
        countEl.textContent = count > 0
          ? `${count} rating${count === 1 ? "" : "s"} · ${comments.length} comment${comments.length === 1 ? "" : "s"}`
          : (comments.length ? `${comments.length} comment${comments.length === 1 ? "" : "s"} · be the first to rate ♡` : "be the first to rate or comment ♡");
      }
      if (toolbarInfoEl) {
        const totalReplies = comments.reduce((acc, c) => acc + (Array.isArray(c.replies) ? c.replies.length : 0), 0);
        toolbarInfoEl.textContent = comments.length
          ? `${comments.length} comment${comments.length === 1 ? "" : "s"}${totalReplies ? ` · ${totalReplies} repl${totalReplies === 1 ? "y" : "ies"}` : ""}`
          : "comments";
      }

      updateCardRatingBadge(projectId, { avg, count, commentsCount: comments.length });

      if (!listEl) return;
      if (!comments.length) {
        listEl.innerHTML = `<p class="case-reviews__empty">no comments yet — drop the first thought below ♡</p>`;
        return;
      }

      let defaultReplyName = "";
      try {
        defaultReplyName = localStorage.getItem(REVIEWER_NAME_KEY) || "";
      } catch (_) {}
      if (!defaultReplyName && isOp) defaultReplyName = "kurizu";

      listEl.innerHTML = comments.map((c) => {
        const displayName = c.isOperator ? "kurizu" : (c.name || "anonymous");
        const initial = (String(displayName).trim()[0] || "A").toUpperCase();
        const avatarHtml = c.isOperator
          ? `<img class="review-item__avatar review-item__avatar--kurizu" src="assets/sprites/avatar-still.webp" alt="kurizu" width="32" height="32">`
          : `<span class="review-item__avatar" aria-hidden="true">${esc(initial)}</span>`;
        const rStars = c.rating >= 1 && c.rating <= 5
          ? `<span class="review-item__stars" aria-label="Rated ${c.rating} out of 5">${formatStarsStr(c.rating)}</span>`
          : "";
        const opAuthorBadge = c.isOperator ? `<span class="review-badge--op">★ admin</span>` : "";
        const statusBadge = c.tag === "fixed"
          ? `<span class="review-tag review-tag--fixed">✓ fixed</span>`
          : c.tag === "not_fixed"
            ? `<span class="review-tag review-tag--not-fixed">✕ not fixed</span>`
            : "";

        const replies = Array.isArray(c.replies) ? c.replies : [];
        const repliesHtml = replies.length
          ? `<div class="review-replies">
              ${replies.map((r) => {
                const rName = r.isOperator ? "kurizu" : (r.name || "anonymous");
                const rAvatar = r.isOperator
                  ? `<img class="review-reply__avatar review-item__avatar--kurizu" src="assets/sprites/avatar-still.webp" alt="kurizu" width="22" height="22">`
                  : "";
                const rOpBadge = r.isOperator ? `<span class="review-badge--op">★ admin</span>` : "";
                const rDelKey = `rep:${c.id}:${r.id}`;
                const rConfirm = pendingDeletes.has(rDelKey);
                const rDelBtn = isOp
                  ? `<button type="button" class="review-op-btn review-op-btn--del${rConfirm ? " is-confirm" : ""}" data-op-delete-reply="${esc(r.id)}" data-comment-id="${esc(c.id)}">${rConfirm ? "confirm?" : "delete"}</button>`
                  : "";
                return `<div class="review-reply" data-reply-id="${esc(r.id)}">
                  <div class="review-reply__head">
                    ${rAvatar}
                    <strong>${esc(rName)}</strong>
                    ${rOpBadge}
                    <span class="review-reply__time">${esc(formatTimeAgo(r.ts))}</span>
                    ${rDelBtn}
                  </div>
                  <p class="review-reply__text">${esc(r.text || "")}</p>
                </div>`;
              }).join("")}
            </div>`
          : "";

        const cDelKey = `com:${c.id}`;
        const cConfirm = pendingDeletes.has(cDelKey);
        const opControls = isOp
          ? `<div class="review-op-tools">
              <button type="button" class="review-op-btn review-op-btn--fixed${c.tag === "fixed" ? " is-active" : ""}" data-op-tag="fixed" data-comment-id="${esc(c.id)}" aria-pressed="${c.tag === "fixed"}">✓ fixed</button>
              <button type="button" class="review-op-btn review-op-btn--not-fixed${c.tag === "not_fixed" ? " is-active" : ""}" data-op-tag="not_fixed" data-comment-id="${esc(c.id)}" aria-pressed="${c.tag === "not_fixed"}">✕ not fixed</button>
              <button type="button" class="review-op-btn review-op-btn--del${cConfirm ? " is-confirm" : ""}" data-op-delete-comment="${esc(c.id)}">${cConfirm ? "confirm delete?" : "delete"}</button>
            </div>`
          : "";

        const replyNameSlot = isOp
          ? `<div class="review-admin-identity review-admin-identity--compact">
              <img src="assets/sprites/avatar-still.webp" alt="kurizu" width="26" height="26">
              <div><strong>kurizu<span>.exe</span> <span class="review-badge--op">★ admin</span></strong></div>
            </div>`
          : `<input type="text" class="review-reply-form__input" data-reply-name aria-label="Your name (optional)" placeholder="your name (optional)" maxlength="24" value="${esc(defaultReplyName)}">`;

        const replyFormHtml = openReplyForId === c.id
          ? `<form class="review-reply-form" data-reply-form="${esc(c.id)}" novalidate>
              ${replyNameSlot}
              <textarea class="review-reply-form__textarea" data-reply-text aria-label="Write a reply" placeholder="write a reply..." maxlength="300" rows="2"></textarea>
              <div class="review-reply-form__actions">
                <span class="review-reply-form__status" data-reply-status aria-live="polite"></span>
                <button type="button" class="btn btn--small" data-reply-cancel>cancel</button>
                <button type="submit" class="btn btn--small btn--primary">post reply</button>
              </div>
            </form>`
          : "";

        return `<article class="review-item" data-comment-id="${esc(c.id)}">
          <div class="review-item__head">
            ${avatarHtml}
            <strong class="review-item__name">${esc(displayName)}</strong>
            ${opAuthorBadge}
            ${statusBadge}
            ${rStars}
            <span class="review-item__time">${esc(formatTimeAgo(c.ts))}</span>
          </div>
          <p class="review-item__text">${esc(c.text || "")}</p>
          <div class="review-item__foot">
            <button type="button" class="review-reply-btn" data-reply-toggle="${esc(c.id)}">↩ reply${replies.length ? ` (${replies.length})` : ""}</button>
            ${opControls}
          </div>
          ${replyFormHtml}
          ${repliesHtml}
        </article>`;
      }).join("");
    }

    activeReviewRefresh = () => renderData(getCurrentProjectData());

    sortSelect?.addEventListener("change", () => {
      currentSort = sortSelect.value || "newest";
      renderData(getCurrentProjectData());
    });

    async function handleOperatorTag(commentId, clickedTag) {
      if (!isOperatorLoggedIn()) return;
      const cache = loadReviewCache();
      const entry = cache[projectId] || { avg: 0, count: 0, comments: [], deletedIds: [], deletedReplyIds: [] };
      const target = (entry.comments || []).find((c) => c.id === commentId);
      if (!target) return;
      const nextTag = target.tag === clickedTag ? null : clickedTag;
      target.tag = nextTag;
      cache[projectId] = entry;
      saveReviewCache(cache);
      renderData(entry);
      playSfx("pop");

      const sess = loadOpSession();
      if (sess && sess.mode === "server") {
        try {
          const res = await fetch(REVIEWS_API, {
            method: "POST",
            mode: "cors",
            headers: { "Content-Type": "application/json", ...getOpAuthHeaders() },
            body: JSON.stringify({ action: "tag", project: projectId, commentId, tag: nextTag }),
          });
          if (res.status === 401) {
            clearOpSession();
            applyOperatorUiState();
            toast("operator session expired — please log in again");
            return;
          }
          const data = await res.json().catch(() => null);
          if (res.ok && data) {
            const c = loadReviewCache();
            c[projectId] = mergeProjectReviews(c[projectId], data);
            saveReviewCache(c);
            renderData(c[projectId]);
          }
        } catch (_) {}
      }
      toast(nextTag === "fixed" ? "tagged as Fixed ✓" : nextTag === "not_fixed" ? "tagged as Not Fixed ✕" : "status tag cleared");
    }

    async function handleOperatorDelete(commentId, replyId = null) {
      if (!isOperatorLoggedIn()) return;
      const confirmKey = replyId ? `rep:${commentId}:${replyId}` : `com:${commentId}`;
      if (!pendingDeletes.has(confirmKey)) {
        const timer = window.setTimeout(() => {
          pendingDeletes.delete(confirmKey);
          renderData(getCurrentProjectData());
        }, 4000);
        pendingDeletes.set(confirmKey, timer);
        renderData(getCurrentProjectData());
        return;
      }

      window.clearTimeout(pendingDeletes.get(confirmKey));
      pendingDeletes.delete(confirmKey);

      const cache = loadReviewCache();
      const entry = cache[projectId] || { avg: 0, count: 0, comments: [], deletedIds: [], deletedReplyIds: [] };
      if (!Array.isArray(entry.deletedIds)) entry.deletedIds = [];
      if (!Array.isArray(entry.deletedReplyIds)) entry.deletedReplyIds = [];

      if (replyId) {
        const target = (entry.comments || []).find((c) => c.id === commentId);
        if (target && Array.isArray(target.replies)) {
          target.replies = target.replies.filter((r) => r.id !== replyId);
        }
        if (!entry.deletedReplyIds.includes(replyId)) entry.deletedReplyIds.unshift(replyId);
      } else {
        entry.comments = (entry.comments || []).filter((c) => c.id !== commentId);
        entry.commentsCount = entry.comments.length;
        if (!entry.deletedIds.includes(commentId)) entry.deletedIds.unshift(commentId);
      }
      cache[projectId] = entry;
      saveReviewCache(cache);
      renderData(entry);
      playSfx("pop");

      const sess = loadOpSession();
      if (sess && sess.mode === "server") {
        try {
          const res = await fetch(REVIEWS_API, {
            method: "POST",
            mode: "cors",
            headers: { "Content-Type": "application/json", ...getOpAuthHeaders() },
            body: JSON.stringify({ action: "delete", project: projectId, commentId, replyId: replyId || undefined }),
          });
          if (res.status === 401) {
            clearOpSession();
            applyOperatorUiState();
            toast("operator session expired — please log in again");
            return;
          }
          const data = await res.json().catch(() => null);
          if (res.ok && data) {
            const c = loadReviewCache();
            c[projectId] = mergeProjectReviews(c[projectId], data);
            saveReviewCache(c);
            renderData(c[projectId]);
          }
        } catch (_) {}
      }
      toast(replyId ? "reply deleted" : "comment deleted");
    }

    listEl?.addEventListener("click", (event) => {
      const replyToggle = event.target.closest("[data-reply-toggle]");
      if (replyToggle) {
        const cid = replyToggle.dataset.replyToggle;
        openReplyForId = openReplyForId === cid ? null : cid;
        renderData(getCurrentProjectData());
        if (openReplyForId) {
          listEl.querySelector(`[data-reply-form="${CSS.escape(openReplyForId)}"] [data-reply-text]`)?.focus();
        }
        return;
      }

      if (event.target.closest("[data-reply-cancel]")) {
        openReplyForId = null;
        renderData(getCurrentProjectData());
        return;
      }

      const tagBtn = event.target.closest("[data-op-tag]");
      if (tagBtn) {
        handleOperatorTag(tagBtn.dataset.commentId, tagBtn.dataset.opTag);
        return;
      }

      const delCommentBtn = event.target.closest("[data-op-delete-comment]");
      if (delCommentBtn) {
        handleOperatorDelete(delCommentBtn.dataset.opDeleteComment, null);
        return;
      }

      const delReplyBtn = event.target.closest("[data-op-delete-reply]");
      if (delReplyBtn) {
        handleOperatorDelete(delReplyBtn.dataset.commentId, delReplyBtn.dataset.opDeleteReply);
      }
    });

    listEl?.addEventListener("submit", async (event) => {
      const rForm = event.target.closest("[data-reply-form]");
      if (!rForm) return;
      event.preventDefault();

      const cid = rForm.dataset.replyForm;
      const rNameEl = rForm.querySelector("[data-reply-name]");
      const rTextEl = rForm.querySelector("[data-reply-text]");
      const rStatusEl = rForm.querySelector("[data-reply-status]");
      const isOp = isOperatorLoggedIn();
      const rawName = (rNameEl?.value || "").trim().slice(0, 24);
      const name = isOp ? "kurizu" : (rawName || "anonymous");
      const text = (rTextEl?.value || "").trim().slice(0, 300);

      if (!text) {
        if (rStatusEl) rStatusEl.textContent = "type a reply first ♡";
        return;
      }

      try {
        if (rawName && !isOp) localStorage.setItem(REVIEWER_NAME_KEY, rawName);
      } catch (_) {}

      const replyId = "rep_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const nowTs = Date.now();

      const cLocal = loadReviewCache();
      const curLocal = cLocal[projectId] || { avg: 0, count: 0, comments: [], deletedIds: [], deletedReplyIds: [] };
      const target = (curLocal.comments || []).find((c) => c.id === cid);
      if (target) {
        if (!Array.isArray(target.replies)) target.replies = [];
        target.replies.push({ id: replyId, name, text, ts: nowTs, isOperator: isOp });
        cLocal[projectId] = curLocal;
        saveReviewCache(cLocal);
      }
      openReplyForId = null;
      renderData(curLocal);
      playSfx("pop");

      try {
        const res = await fetch(REVIEWS_API, {
          method: "POST",
          mode: "cors",
          headers: { "Content-Type": "application/json", ...getOpAuthHeaders() },
          body: JSON.stringify({
            action: "reply",
            project: projectId,
            commentId: cid,
            replyId,
            name,
            text,
            clientId: getClientId(),
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          const c = loadReviewCache();
          c[projectId] = mergeProjectReviews(c[projectId], data);
          saveReviewCache(c);
          renderData(c[projectId]);
        }
      } catch (_) {}
      toast("reply posted ♡");
    });

    // 1. Render cached data immediately
    const cache = loadReviewCache();
    if (cache[projectId]) {
      renderData(cache[projectId]);
      if (cache[projectId].myRating) {
        selectedStar = Number(cache[projectId].myRating);
        paintStars(selectedStar);
      }
    }

    // 2. Fetch live data from Render backend & merge with local cache (never overwrite local comments with an empty cold-boot response)
    fetch(`${REVIEWS_API}?project=${encodeURIComponent(projectId)}`, { mode: "cors" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        const c = loadReviewCache();
        const localBefore = c[projectId];
        c[projectId] = mergeProjectReviews(localBefore, {
          avg: data.avg,
          count: data.count,
          comments: data.comments || [],
          commentsCount: (data.comments || []).length,
          deletedIds: data.deletedIds || [],
          deletedReplyIds: data.deletedReplyIds || [],
        });
        saveReviewCache(c);
        renderData(c[projectId]);
        resyncMissingReviewsToServer(projectId, localBefore, data);
      })
      .catch(() => {
        if (!cache[projectId] && listEl) {
          listEl.innerHTML = `<p class="case-reviews__empty">no comments yet — drop the first thought below ♡</p>`;
        }
      });

    // 3. Handle new rating / comment submission
    if (form) {
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const isOp = isOperatorLoggedIn();
        const rawName = (nameInput?.value || "").trim().slice(0, 24);
        const name = isOp ? "kurizu" : (rawName || "anonymous");
        const text = (textInput?.value || "").trim().slice(0, 400);
        if (!selectedStar && !text) {
          if (statusEl) statusEl.textContent = "pick a star or type a comment first ♡";
          return;
        }
        try {
          if (rawName && !isOp) localStorage.setItem(REVIEWER_NAME_KEY, rawName);
        } catch (_) {}

        if (submitBtn) submitBtn.disabled = true;
        if (statusEl) statusEl.textContent = "posting…";

        const commentId = "rev_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const nowTs = Date.now();

        // Save optimistically to local cache first so comments/ratings never disappear even if the tab closes or server sleeps
        const cLocal = loadReviewCache();
        const curLocal = cLocal[projectId] || { avg: 0, count: 0, comments: [], myRating: 0, deletedIds: [], deletedReplyIds: [] };
        if (text) {
          curLocal.comments = [
            { id: commentId, name, rating: selectedStar, text, ts: nowTs, tag: null, isOperator: isOp, replies: [] },
            ...(curLocal.comments || []),
          ];
        }
        if (selectedStar) {
          const prevMyRating = Number(curLocal.myRating || 0);
          if (prevMyRating > 0 && curLocal.count > 0) {
            const total = Math.max(0, curLocal.avg * curLocal.count - prevMyRating) + selectedStar;
            curLocal.avg = +(total / curLocal.count).toFixed(1);
          } else {
            const total = curLocal.avg * curLocal.count + selectedStar;
            curLocal.count += 1;
            curLocal.avg = +(total / curLocal.count).toFixed(1);
          }
          curLocal.myRating = selectedStar;
        }
        curLocal.commentsCount = (curLocal.comments || []).length;
        cLocal[projectId] = curLocal;
        saveReviewCache(cLocal);
        renderData(curLocal);

        try {
          const res = await fetch(REVIEWS_API, {
            method: "POST",
            mode: "cors",
            headers: { "Content-Type": "application/json", ...getOpAuthHeaders() },
            body: JSON.stringify({
              id: commentId,
              project: projectId,
              name,
              rating: selectedStar,
              text,
              clientId: getClientId(),
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Could not post");
          const c = loadReviewCache();
          c[projectId] = mergeProjectReviews(c[projectId], {
            avg: data.avg,
            count: data.count,
            comments: data.comments || [],
            commentsCount: (data.comments || []).length,
            deletedIds: data.deletedIds || [],
            deletedReplyIds: data.deletedReplyIds || [],
            myRating: selectedStar || c[projectId]?.myRating || 0,
          });
          saveReviewCache(c);
          renderData(c[projectId]);
          if (textInput) textInput.value = "";
          if (charEl) charEl.textContent = "0 / 400";
          if (statusEl) statusEl.textContent = "posted! thank you ♡";
          toast("review posted! thank you ♡");
        } catch (err) {
          if (textInput) textInput.value = "";
          if (charEl) charEl.textContent = "0 / 400";
          if (statusEl) statusEl.textContent = "saved! thank you ♡";
          toast("review saved ♡");
        } finally {
          if (submitBtn) submitBtn.disabled = false;
        }
      });
    }
  }

  syncAllReviewSummaries();

  /* ============================================================
     LIVE SITE UPDATES & FIXES NOTIFICATIONS + AURA CLASH <aura-toast>
     ============================================================ */
  function initSiteNotifications() {
    const NOTIF_API = REVIEWS_API.replace(/\/api\/reviews\/?$/, "/api/notifications");
    const NOTIF_CACHE_KEY = "kurizu_site_notifications_v1";
    const NOTIF_SEEN_KEY = "kurizu_seen_notifs_v1";

    const bellBtn = $("#notifBellBtn");
    const badgeEl = $("#notifBadge");
    const panelEl = $("#notifPanel");
    const closeBtn = $("#notifCloseBtn");
    const refreshBtn = $("#notifRefreshBtn");
    const listEl = $("#notifList");
    const composerForm = $("#notifOpComposer");
    const typeInput = $("#notifTypeInput");
    const appInput = $("#notifAppInput");
    const headingInput = $("#notifHeadingInput");
    const messageInput = $("#notifMessageInput");
    const durationInput = $("#notifDurationInput");
    const composerStatus = $("#notifComposerStatus");
    const sendBtn = $("#notifSendBtn");
    const auraToast = $("#siteAuraToast");
    const gateOpenBtn = $("#kurizuOpenNotifComposerBtn");

    const auraDock = $("#auraNotifDock");

    if (!bellBtn || !panelEl || !listEl) return;

    // Match Aura Clash theme to Kurizu's purple midnight desktop
    if (!document.documentElement.dataset.auraTheme) {
      document.documentElement.dataset.auraTheme = "dark";
    }

    function polishAuraShadow() {
      const sr = auraToast?.shadowRoot;
      if (!sr || sr.querySelector("#kurizuAuraCleanStyle")) return;
      const st = document.createElement("style");
      st.id = "kurizuAuraCleanStyle";
      st.textContent = `
        .nm-send, .line, .nm .dim { display: none !important; }
        .ac-body, .cell, .stage, .nm-outer, .nm, .ac-body.dark .nm {
          background: transparent !important;
          border: none !important;
          box-shadow: none !important;
          padding: 0 !important;
          min-height: 0 !important;
          pointer-events: none !important;
        }
        .nm {
          height: 152px !important;
          overflow: visible !important;
        }
        .nm .toast-slot {
          pointer-events: none !important;
        }
        .nm .toast, .nm .toast button {
          pointer-events: auto !important;
        }
      `;
      sr.appendChild(st);
    }

    let notifications = [];
    let panelOpen = false;
    let auraQueue = [];
    let currentAuraId = null;
    let hideDockTimer = 0;
    let bc = null;
    try {
      if ("BroadcastChannel" in window) bc = new BroadcastChannel("kurizu_live_notifications");
    } catch (_) {}

    function loadLocalNotifs() {
      try {
        const raw = window.localStorage.getItem(NOTIF_CACHE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (_) {
        return [];
      }
    }

    function saveLocalNotifs(list) {
      try {
        window.localStorage.setItem(NOTIF_CACHE_KEY, JSON.stringify(list));
      } catch (_) {}
    }

    function getSeenSet() {
      try {
        const raw = window.sessionStorage.getItem(NOTIF_SEEN_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr : []);
      } catch (_) {
        return new Set();
      }
    }

    function markSeen(id) {
      if (!id) return;
      const set = getSeenSet();
      set.add(id);
      try {
        window.sessionStorage.setItem(NOTIF_SEEN_KEY, JSON.stringify([...set].slice(-80)));
      } catch (_) {}
    }

    function pruneExpired(list) {
      const now = Date.now();
      return (Array.isArray(list) ? list : [])
        .filter((n) => n && typeof n === "object" && Number(n.expiresAt) > now)
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    }

    function formatRemaining(expiresAt) {
      const diff = Math.max(0, Number(expiresAt) - Date.now());
      const mins = Math.ceil(diff / 60000);
      if (mins < 60) return `${mins}m left`;
      const hrs = Math.ceil(diff / 3600000);
      if (hrs < 48) return `${hrs}h left`;
      const days = Math.ceil(diff / 86400000);
      if (days < 45) return `${days}d left`;
      const months = Math.max(1, Math.round(days / 30));
      return `${months}mo left`;
    }

    function formatAgo(createdAt) {
      const diff = Math.max(0, Date.now() - Number(createdAt || Date.now()));
      const mins = Math.floor(diff / 60000);
      if (mins < 1) return "just now";
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs}h ago`;
      const days = Math.floor(hrs / 24);
      return `${days}d ago`;
    }

    function pulseBell() {
      bellBtn.classList.remove("is-popping");
      void bellBtn.offsetWidth;
      bellBtn.classList.add("is-popping");
    }

    function showAuraToast(item, { force = false } = {}) {
      if (!auraToast || !item) return;
      const headingText = `${item.type || "UPDATE"} · ${item.heading || item.app || "kurizu.exe"}`;
      const bodyText = item.app && item.app !== "Website"
        ? `[${item.app}] ${item.message || ""}`
        : (item.message || "");

      if (!force && auraToast.open && currentAuraId && currentAuraId !== item.id) {
        if (!auraQueue.some((q) => q.id === item.id)) auraQueue.push(item);
        return;
      }

      const trigger = () => {
        window.clearTimeout(hideDockTimer);
        polishAuraShadow();
        if (auraDock) auraDock.classList.add("is-active");
        currentAuraId = item.id || null;
        auraToast.setAttribute("heading", headingText);
        const headingEl = auraToast.shadowRoot?.querySelector(".toast b");
        if (headingEl) headingEl.textContent = headingText;
        if (typeof auraToast.arrive === "function") {
          auraToast.arrive(bodyText);
        }
        pulseBell();
      };

      if (window.customElements && !window.customElements.get("aura-toast")) {
        // Fallback: dynamically load classic build if module script was blocked (e.g. file:// or strict CSP)
        if (!document.querySelector('script[data-aura-classic-fallback]')) {
          const fb = document.createElement("script");
          fb.src = "aura-clash-ui/toast/toast.classic.js";
          fb.dataset.auraClassicFallback = "1";
          document.head.appendChild(fb);
        }
        window.customElements.whenDefined("aura-toast").then(() => {
          window.setTimeout(trigger, 60);
        });
      } else {
        trigger();
      }
    }

    auraToast?.addEventListener("aura-dismiss", () => {
      if (currentAuraId) {
        markSeen(currentAuraId);
        currentAuraId = null;
      }
      renderNotifications();
      if (auraQueue.length) {
        const next = auraQueue.shift();
        window.setTimeout(() => showAuraToast(next, { force: true }), 650);
      } else {
        hideDockTimer = window.setTimeout(() => {
          if (auraDock && !auraToast?.open) auraDock.classList.remove("is-active");
        }, 760);
      }
    });

    function updateBadge() {
      const seen = getSeenSet();
      const activeCount = notifications.length;
      const unreadCount = notifications.filter((n) => !seen.has(n.id)).length;
      const count = unreadCount > 0 ? unreadCount : activeCount;
      if (badgeEl) {
        badgeEl.hidden = count === 0;
        badgeEl.textContent = count > 9 ? "9+" : String(count);
        badgeEl.classList.toggle("is-unread", unreadCount > 0);
      }
      bellBtn.classList.toggle("has-notifs", activeCount > 0);
      bellBtn.classList.toggle("has-unread", unreadCount > 0);
    }

    function renderNotifications() {
      notifications = pruneExpired(notifications);
      const isOp = isOperatorLoggedIn();
      if (composerForm) composerForm.hidden = !isOp;
      updateBadge();

      if (!notifications.length) {
        listEl.innerHTML = `<p class="notif-list__empty">no active updates or fixes right now ♡${isOp ? "<br><small>ready to publish an operator update.</small>" : ""}</p>`;
        return;
      }

      const seen = getSeenSet();
      listEl.innerHTML = notifications.map((n) => {
        const typeKey = String(n.type || "UPDATE").toLowerCase();
        const isUnread = !seen.has(n.id);
        return `
          <article class="notif-card${isUnread ? " is-unread" : ""}" role="listitem" data-notif-id="${esc(n.id)}">
            <div class="notif-card__top">
              <span class="notif-pill notif-pill--${esc(typeKey)}">${esc(n.type || "UPDATE")}</span>
              <span class="notif-card__app">${esc(n.app || "Website")}</span>
              <span class="notif-card__exp" title="Auto-expires">${esc(formatRemaining(n.expiresAt))}</span>
            </div>
            <h4 class="notif-card__heading">${esc(n.heading || "Site Update")}</h4>
            <p class="notif-card__msg">${esc(n.message || "")}</p>
            <div class="notif-card__foot">
              <span class="notif-card__meta">by kurizu · ${esc(formatAgo(n.createdAt))}</span>
              <div class="notif-card__actions">
                <button type="button" class="notif-mini-btn" data-notif-replay="${esc(n.id)}" title="Replay Aura Clash cut-in"><svg class="icon" aria-hidden="true"><use href="#i-bolt"/></svg> cut-in</button>
                ${isOp ? `<button type="button" class="notif-mini-btn notif-mini-btn--del" data-notif-del="${esc(n.id)}" title="Delete notification (operator)">delete</button>` : ""}
              </div>
            </div>
          </article>
        `;
      }).join("");
    }

    function setPanelOpen(open) {
      panelOpen = Boolean(open);
      panelEl.hidden = !panelOpen;
      bellBtn.setAttribute("aria-expanded", String(panelOpen));
      if (panelOpen) {
        playSfx("pop");
        setStartMenu(false);
        renderNotifications();
      }
    }

    bellBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setPanelOpen(!panelOpen);
    });
    closeBtn?.addEventListener("click", () => setPanelOpen(false));
    refreshBtn?.addEventListener("click", () => {
      playSfx("click");
      fetchNotifications({ announceNew: true });
    });

    gateOpenBtn?.addEventListener("click", () => {
      if (kurizuGateDialog?.open) kurizuGateDialog.close();
      setPanelOpen(true);
      window.setTimeout(() => headingInput?.focus(), 60);
    });

    document.addEventListener("click", (e) => {
      if (panelOpen && !panelEl.contains(e.target) && !bellBtn.contains(e.target)) {
        setPanelOpen(false);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && panelOpen) setPanelOpen(false);
    });

    listEl.addEventListener("click", async (e) => {
      const replayBtn = e.target.closest("[data-notif-replay]");
      if (replayBtn) {
        const item = notifications.find((n) => n.id === replayBtn.dataset.notifReplay);
        if (item) {
          playSfx("powerup");
          showAuraToast(item, { force: true });
        }
        return;
      }

      const delBtn = e.target.closest("[data-notif-del]");
      if (delBtn) {
        if (!isOperatorLoggedIn()) {
          toast("operator login required ★");
          return;
        }
        const id = delBtn.dataset.notifDel;
        notifications = notifications.filter((n) => n.id !== id);
        saveLocalNotifs(notifications);
        renderNotifications();
        try {
          bc?.postMessage({ type: "sync", notifications });
        } catch (_) {}
        try {
          const res = await fetch(`${NOTIF_API}?id=${encodeURIComponent(id)}`, {
            method: "DELETE",
            mode: "cors",
            headers: { "Content-Type": "application/json", ...getOpAuthHeaders() },
          });
          if (res.ok) {
            const data = await res.json().catch(() => ({}));
            if (Array.isArray(data.notifications)) {
              notifications = pruneExpired(data.notifications);
              saveLocalNotifs(notifications);
              renderNotifications();
            }
          }
        } catch (_) {}
        toast("notification deleted ★");
      }
    });

    composerForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!isOperatorLoggedIn()) {
        toast("only kurizu (operator) can send live notifications ★");
        return;
      }
      const type = typeInput ? typeInput.value : "UPDATE";
      const app = appInput ? appInput.value : "Website";
      const heading = (headingInput?.value || "").trim();
      const message = (messageInput?.value || "").trim();
      const durationMs = Number(durationInput?.value || 86400000);
      if (!heading || !message) {
        if (composerStatus) composerStatus.textContent = "add heading & message first!";
        return;
      }

      const now = Date.now();
      const newItem = {
        id: `n_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        app,
        heading,
        message,
        createdAt: now,
        expiresAt: now + durationMs,
        durationMs,
        author: "kurizu",
      };

      if (sendBtn) sendBtn.disabled = true;
      if (composerStatus) composerStatus.textContent = "broadcasting live...";

      // Optimistically show & trigger the Aura Clash cut-in right away
      notifications = pruneExpired([newItem, ...notifications]);
      saveLocalNotifs(notifications);
      renderNotifications();
      if (headingInput) headingInput.value = "";
      if (messageInput) messageInput.value = "";
      playSfx("powerup");
      showAuraToast(newItem, { force: true });
      try {
        bc?.postMessage({ type: "push", item: newItem, notifications });
      } catch (_) {}

      let syncedServer = false;
      try {
        const res = await fetch(NOTIF_API, {
          method: "POST",
          mode: "cors",
          headers: { "Content-Type": "application/json", ...getOpAuthHeaders() },
          body: JSON.stringify(newItem),
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (Array.isArray(data.notifications)) {
            notifications = pruneExpired(data.notifications);
            saveLocalNotifs(notifications);
            renderNotifications();
            syncedServer = true;
          }
        }
      } catch (_) {}

      if (composerStatus) {
        composerStatus.textContent = syncedServer ? "sent live to all visitors! ⚡" : "saved & pushed locally! ⚡";
      }
      if (sendBtn) sendBtn.disabled = false;
    });

    async function fetchNotifications({ announceNew = false } = {}) {
      const prevIds = new Set(notifications.map((n) => n.id));
      let merged = pruneExpired(loadLocalNotifs());

      try {
        const res = await fetch(NOTIF_API, { mode: "cors", cache: "no-store" });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (Array.isArray(data.notifications)) {
            const byId = new Map();
            data.notifications.forEach((n) => { if (n && n.id) byId.set(n.id, n); });
            // Keep locally created offline-operator notifications if not yet expired
            merged.forEach((n) => { if (n && n.id && !byId.has(n.id)) byId.set(n.id, n); });
            merged = pruneExpired([...byId.values()]);
            saveLocalNotifs(merged);
          }
        }
      } catch (_) {}

      notifications = merged;
      renderNotifications();

      if (announceNew && notifications.length) {
        const seen = getSeenSet();
        const unseen = notifications.filter((n) => !seen.has(n.id) && !prevIds.has(n.id));
        if (unseen.length) {
          pulseBell();
          const [first, ...rest] = unseen;
          rest.forEach((item) => {
            if (!auraQueue.some((q) => q.id === item.id)) auraQueue.push(item);
          });
          showAuraToast(first);
        }
      }
    }

    if (bc) {
      bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg) return;
        if (Array.isArray(msg.notifications)) {
          notifications = pruneExpired(msg.notifications);
          saveLocalNotifs(notifications);
          renderNotifications();
        }
        if (msg.type === "push" && msg.item) {
          showAuraToast(msg.item, { force: true });
        }
      };
    }

    window.addEventListener("storage", (ev) => {
      if (ev.key === NOTIF_CACHE_KEY) {
        const next = pruneExpired(loadLocalNotifs());
        const prevIds = new Set(notifications.map((n) => n.id));
        const newest = next.find((n) => !prevIds.has(n.id));
        notifications = next;
        renderNotifications();
        if (newest) showAuraToast(newest, { force: true });
      }
    });

    activeNotifOperatorRefresh = () => renderNotifications();

    // Load immediately on site open; announce unseen active notifications on the right side!
    notifications = pruneExpired(loadLocalNotifs());
    renderNotifications();
    window.setTimeout(() => {
      const seen = getSeenSet();
      const localUnseen = notifications.filter((n) => !seen.has(n.id));
      if (localUnseen.length) {
        const [first, ...rest] = localUnseen;
        rest.forEach((item) => auraQueue.push(item));
        showAuraToast(first);
      }
      fetchNotifications({ announceNew: true });
    }, 900);

    // Poll live every 30s for new operator broadcasts + prune expired notifications
    window.setInterval(() => {
      if (!document.hidden) fetchNotifications({ announceNew: true });
    }, 30000);

    window.kurizuNotifications = {
      open: () => setPanelOpen(true),
      close: () => setPanelOpen(false),
      preview: (heading = "Saved", message = "Your changes are live on kurizu.exe!") => {
        showAuraToast({ id: "preview_" + Date.now(), type: "UPDATE", app: "Website", heading, message }, { force: true });
      },
      list: () => notifications.slice(),
    };
  }

  initSiteNotifications();

  /* deep link: #project-aipet */
  const hashMatch = /^#project-(.+)$/.exec(window.location.hash);
  if (hashMatch) {
    const project = projectById(decodeURIComponent(hashMatch[1]));
    if (project) window.setTimeout(() => openProject(project.id, { hash: false }), 180);
  }

  // Secret Dev/Cheat URL Bar for Buckshot Roulette (kurizu://games/buckshot-roulette -> type god_mode or xray + Enter!)
  const buckshotUrlInput = $("#buckshotUrlInput");
  if (buckshotUrlInput) {
    const sendBuckshotCheat = (rawVal) => {
      const val = String(rawVal || "").trim().toLowerCase();
      const frame = $("#buckshotIframe");
      const cw = frame && frame.contentWindow;
      let matched = false;
      if (/\bgod_mode\b|\bgodmode\b/.test(val)) {
        if (cw) cw.postMessage({ type: "buckshot-cheat", cheat: "god_mode" }, "*");
        matched = true;
      }
      if (/\bxray\b|\bx_ray\b/.test(val)) {
        if (cw) cw.postMessage({ type: "buckshot-cheat", cheat: "xray" }, "*");
        matched = true;
      }
      const lvlMatch = val.match(/\blvl\s*([1234])\b|\blevel\s*([1234])\b/);
      if (lvlMatch) {
        const lvlNum = Number(lvlMatch[1] || lvlMatch[2]);
        if (cw) cw.postMessage({ type: "buckshot-cheat", cheat: "level", level: lvlNum }, "*");
        matched = true;
      }
      if (/\breset\b|\bnormal\b|\boff\b/.test(val)) {
        if (cw) cw.postMessage({ type: "buckshot-cheat", cheat: "reset" }, "*");
        matched = true;
      }
      if (matched) {
        buckshotUrlInput.value = "kurizu://games/buckshot-roulette";
        buckshotUrlInput.blur();
      }
    };
    buckshotUrlInput.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") {
        e.preventDefault();
        sendBuckshotCheat(buckshotUrlInput.value);
      }
    });
    buckshotUrlInput.addEventListener("focus", () => {
      window.setTimeout(() => buckshotUrlInput.select(), 0);
    });
  }

  // Desktop OS Wisteria remembers your Buckshot Roulette match outcome live!
  window.addEventListener("message", (ev) => {
    const d = ev.data;
    if (!d) return;
    if (d.type === "wisteria-buckshot-close-to-desktop") {
      const win = $("#buckshotWindow");
      if (win) win.classList.add("is-closed");
      updateTaskbarTray();
      syncPetGameWindowState();
      petSay("ughhh fine, you survived my godmode... welcome back to the desktop, tryhard~", 5600);
      return;
    }
    if (d.type !== "wisteria-buckshot-result") return;
    if (d.lastResult === "win") {
      petSay(
        d.beatGodmode
          ? "HEY!! i can't believe you killed wisteria_godmode.dll in Task Manager... rude!!"
          : `ok ok you beat me in buckshot (${d.wins || 1}-${d.losses || 0})... pure luck btw!`,
        5200
      );
    } else {
      petSay(`hehe~ flatlined on my table (${d.losses || 1}-${d.wins || 0} me). wanna run it back?`, 5000);
    }
  });

  /* ============================================================
     KURIZU.OS LINUX TERMINAL + WINDOWS FILE EXPLORER (SHARED VFS)
     ============================================================ */
  (() => {
    const KURIZU_ASCII = [
      " _  __ _   _ ____  ___ __________   ___  ____  ",
      "| |/ /| | | |  _ \\|_ _|__  / | | | / _ \\/ ___| ",
      "| ' / | | | | |_) || |  / /| | | || | | \\___ \\ ",
      "| . \\ | |_| |  _ < | | / /_| |_| || |_| |___) |",
      "|_|\\_\\ \\___/|_| \\_\\___/____|\\___(_)___/|____/ ",
    ].join("\n");

    const APP_LAUNCH_MAP = {
      omori:      { win: "omori",      label: "whitespace.exe (OMORI × Wisteria)" },
      whitespace: { win: "omori",      label: "whitespace.exe (OMORI × Wisteria)" },
      buckshot:   { win: "buckshot",   label: "buckshot_roulette.exe" },
      roulette:   { win: "buckshot",   label: "buckshot_roulette.exe" },
      chess:      { win: "chess",      label: "chess.exe (3D Chess vs Wisteria)" },
      wiggly:     { win: "wiggly",     label: "wigglypaint.exe" },
      wigglypaint:{ win: "wiggly",     label: "wigglypaint.exe" },
      paint:      { win: "wiggly",     label: "wigglypaint.exe" },
      laststand:  { win: "laststand",  label: "last_stand.exe" },
      "last-stand":{ win: "laststand", label: "last_stand.exe" },
      dropship:   { win: "dropship",   label: "dropship.exe" },
      kurizu3d:   { win: "kurizu3d",   label: "kurizu_3d.exe" },
      "3d":       { win: "kurizu3d",   label: "kurizu_3d.exe" },
      gallery:    { win: "gallery",    label: "art_gallery.exe" },
      art:        { win: "gallery",    label: "art_gallery.exe" },
      work:       { win: "work",       label: "projects.exe" },
      projects:   { win: "work",       label: "projects.exe" },
      about:      { win: "about",      label: "about_me.txt" },
      reel:       { win: "reel",       label: "showreel.mp4" },
      contact:    { win: "contact",    label: "contact.exe" },
      browser:    { win: "browser",    label: "kurizu.exe" },
      profile:    { win: "profile",    label: "profile.card" },
      arcade:     { win: "arcade",     label: "forest_run.exe" },
      launchpad:  { win: "launchpad",  label: "my_apps.dir" },
      files:      { win: "files",      label: "explorer.exe" },
      explorer:   { win: "files",      label: "explorer.exe" },
      terminal:       { win: "terminal",   label: "terminal.sh" },
      wisteriabuddy:  { win: "kinito",     label: "wisteria_buddy.exe" },
      wisteria_buddy: { win: "kinito",     label: "wisteria_buddy.exe" },
      kinito:         { win: "kinito",     label: "wisteria_buddy.exe" },
      buddy:          { win: "kinito",     label: "wisteria_buddy.exe" },
      room:           { win: "kinitoWorld",label: "your_room.exe" },
    };

    const VFS = {
      "/": {
        type: "dir",
        winPath: "C:\\",
        children: {
          Users: {
            type: "dir",
            winPath: "C:\\Users",
            children: {
              KURIZU: {
                type: "dir",
                winPath: "C:\\Users\\KURIZU",
                children: {
                  Desktop: {
                    type: "dir",
                    winPath: "C:\\Users\\KURIZU\\Desktop",
                    children: {
                      "kurizu.exe":       { type: "app", app: "browser",  size: "420 KB", desc: "KURIZU.OS Web Browser" },
                      "terminal.sh":      { type: "app", app: "terminal", size: "12 KB",  desc: "KURIZU.OS Linux Bash Shell" },
                      "explorer.exe":     { type: "app", app: "files",    size: "256 KB", desc: "Windows File Explorer" },
                      "wigglypaint.exe":  { type: "app", app: "wiggly",   size: "1.4 MB", desc: "Animated Wobble MS Paint" },
                      "buckshot.exe":     { type: "app", app: "buckshot", size: "8.2 MB", desc: "Buckshot Roulette vs 3D Wisteria" },
                      "chess.exe":        { type: "app", app: "chess",    size: "6.5 MB", desc: "3D Chess vs Wisteria" },
                      "kurizu_3d.exe":    { type: "app", app: "kurizu3d", size: "5.1 MB", desc: "Interactive 3D Character Viewer" },
                      "art_gallery.exe":  { type: "app", app: "gallery",  size: "14.8 MB",desc: "57 Hand-drawn Pieces & Sketches" },
                      "projects.exe":     { type: "app", app: "work",     size: "3.2 MB", desc: "Portfolio Case Studies" },
                      "README.txt":       { type: "file", size: "1 KB", content: "Welcome to KURIZU.OS!\n\nTip: Open terminal.sh and type:\n  help\n  launch <app>\n  ls -a\n\nRumour has it there's a hidden room if you check hidden files or type 'launch omori'..." },
                    },
                  },
                  Documents: {
                    type: "dir",
                    winPath: "C:\\Users\\KURIZU\\Documents",
                    children: {
                      "about_kurizu.txt": { type: "file", size: "2 KB", content: "KURIZU — Developer, Designer & Friendly Gremlin :3\n\nBuilt with HTML5, CSS3, Three.js, Canvas 2D & lots of 3am caffeine.\nCheck out Projects Explorer or run 'launch work' from Terminal!" },
                      "commands.md":      { type: "file", size: "1 KB", content: "# KURIZU.OS Terminal Cheatsheet\n- launch <app>  : open any app (buckshot, chess, wiggly, omori, files, gallery, work, 3d...)\n- ls / ls -a    : list files (including hidden)\n- cd <folder>   : change directory\n- cat <file>    : read a text file\n- neofetch      : system info + KURIZU.OS ASCII art\n- music play|pause|next : control desktop BGM" },
                      "wisteria_note.txt":{ type: "file", size: "1 KB", content: "heyyy!! stop snooping in my documents!!\n...unless you brought chocolate chip cookies.\n\n- Wisteria :3" },
                    },
                  },
                  Games: {
                    type: "dir",
                    winPath: "C:\\Users\\KURIZU\\Games",
                    children: {
                      "buckshot_roulette.exe": { type: "app", app: "buckshot",  size: "8.2 MB", desc: "12-Gauge Showdown vs 3D Wisteria" },
                      "chess_3d.exe":          { type: "app", app: "chess",     size: "6.5 MB", desc: "3D Chess vs Wisteria" },
                      "last_stand.exe":        { type: "app", app: "laststand", size: "4.1 MB", desc: "Last Stand Survival" },
                      "forest_run.exe":        { type: "app", app: "arcade",    size: "2.4 MB", desc: "Into The Forest Arcade" },
                      "dropship.exe":          { type: "app", app: "dropship",  size: "1.9 MB", desc: "Dropship LAN Share" },
                      ".whitespace.exe":       { type: "app", app: "omori",     size: "???",    hidden: true, desc: "Welcome to WHITE SPACE." },
                    },
                  },
                  Pictures: {
                    type: "dir",
                    winPath: "C:\\Users\\KURIZU\\Pictures",
                    children: {
                      "wisteria_avatar.webp":  { type: "image", src: "assets/sprites/avatar.webp", size: "94 KB" },
                      "wisteria_mascot.webp":  { type: "image", src: "assets/sprites/mascot.webp", size: "142 KB" },
                      "wisteria_night.webp":   { type: "image", src: "assets/arts/digital/wisteria-night.webp", size: "218 KB" },
                      "mirror_group.gif":      { type: "image", src: "omori/assets/pictures/mirror_wisteria.gif", size: "310 KB" },
                    },
                  },
                  Music: {
                    type: "dir",
                    winPath: "C:\\Users\\KURIZU\\Music",
                    children: {
                      "playlist.txt": { type: "file", size: "1 KB", content: "KURIZU.OS Desktop BGM Playlist\n\nControl playback from the taskbar widget or type:\n  music play\n  music pause\n  music next" },
                    },
                  },
                  ".secret": {
                    type: "dir",
                    hidden: true,
                    winPath: "C:\\Users\\KURIZU\\.secret",
                    children: {
                      "whitespace.exe": { type: "app", app: "omori", size: "0 KB", hidden: true, desc: "A white door casts a faint shadow..." },
                      "note.txt":       { type: "file", size: "1 KB", hidden: true, content: "You found the hidden directory!\nDouble-click whitespace.exe or run 'launch omori' in Terminal." },
                    },
                  },
                },
              },
            },
          },
          System: {
            type: "dir",
            winPath: "C:\\System",
            children: {
              "os-release.txt": { type: "file", size: "1 KB", content: "NAME=\"KURIZU.OS\"\nVERSION=\"2026.12 LTS\"\nKERNEL=\"kurizu-linux 6.12.0-wisteria\"\nSHELL=\"/bin/bash\"\nPET=\"Wisteria.exe (running)\"" },
            },
          },
        },
      },
    };

    const HOME_PATH = ["Users", "KURIZU"];

    function resolveNode(parts) {
      let node = VFS["/"];
      for (const p of parts) {
        if (!node || node.type !== "dir" || !node.children || !node.children[p]) return null;
        node = node.children[p];
      }
      return node;
    }

    function normalizePath(baseParts, targetStr) {
      let cur = [...baseParts];
      let str = String(targetStr || "").trim().replace(/\\/g, "/");
      if (!str || str === "~") return [...HOME_PATH];
      if (str.startsWith("~/")) { cur = [...HOME_PATH]; str = str.slice(2); }
      else if (str.startsWith("/")) { cur = []; str = str.slice(1); }
      for (const seg of str.split("/")) {
        if (!seg || seg === ".") continue;
        if (seg === "..") { if (cur.length) cur.pop(); }
        else cur.push(seg);
      }
      return cur;
    }

    function formatUnixPath(parts) {
      if (parts.length >= 2 && parts[0] === "Users" && parts[1] === "KURIZU") {
        const rest = parts.slice(2);
        return rest.length ? `~/${rest.join("/")}` : "~";
      }
      return "/" + parts.join("/");
    }

    function formatWinPath(parts) {
      return parts.length ? `C:\\${parts.join("\\")}` : "C:\\";
    }

    function launchByName(rawName) {
      const key = String(rawName || "").trim().toLowerCase().replace(/^\.\//, "").replace(/\.(exe|sh|app|dir|txt|mp4)$/i, "");
      const entry = APP_LAUNCH_MAP[key];
      if (entry) {
        openDesktopWindow(entry.win);
        return { ok: true, label: entry.label };
      }
      // Also allow launching any portfolio project by id!
      const proj = (config.projects || []).find((p) => p.id.toLowerCase() === key);
      if (proj) {
        if (proj.id === "forest-run") openDesktopWindow("arcade");
        else if (proj.id === "lanshare") openDesktopWindow("dropship");
        else if (typeof openProject === "function") openProject(proj.id);
        return { ok: true, label: proj.title };
      }
      return { ok: false };
    }

    /* ---------- 1. KURIZU.OS LINUX TERMINAL ---------- */
    const termBody = $("#linuxTermBody");
    const termOut = $("#linuxTermOutput");
    const termForm = $("#linuxTermForm");
    const termInput = $("#linuxTermInput");
    const termCwdEl = $("#linuxTermCwd");
    let termCwd = [...HOME_PATH, "Desktop"];
    let termBooted = false;
    const termHistory = [];
    let termHistIdx = -1;

    function termPrint(html, cls = "") {
      if (!termOut) return;
      const el = document.createElement("div");
      el.className = `lt-line ${cls}`.trim();
      el.innerHTML = html;
      termOut.appendChild(el);
      if (termBody) termBody.scrollTop = termBody.scrollHeight;
    }

    function termPrintBanner() {
      termPrint(`<pre class="lt-ascii">${esc(KURIZU_ASCII)}</pre>`);
      termPrint(`<span class="lt-ok">KURIZU.OS 2026.12 LTS</span> <span class="lt-muted">(GNU/Linux 6.12.0-wisteria x86_64)</span>`);
      termPrint(`<span class="lt-muted">Type <span class="lt-accent">help</span> for commands, or <span class="lt-ok">launch &lt;app&gt;</span> to open any desktop app.</span>`);
      termPrint("");
    }

    function updateTermPrompt() {
      if (termCwdEl) termCwdEl.textContent = formatUnixPath(termCwd);
    }

    window.__bootKurizuTerminal = () => {
      updateTermPrompt();
      if (!termBooted) {
        termBooted = true;
        termPrintBanner();
      }
    };

    function runTermCommand(rawLine) {
      const line = String(rawLine || "").trim();
      const cwdDisp = formatUnixPath(termCwd);
      termPrint(`<span class="lt-user">kurizu@kurizu-os</span>:<span class="lt-cwd">${esc(cwdDisp)}</span>$ ${esc(line)}`);
      if (!line) return;
      termHistory.unshift(line);
      if (termHistory.length > 50) termHistory.pop();
      termHistIdx = -1;

      const parts = line.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) || [];
      const cmd = (parts[0] || "").toLowerCase();
      const args = parts.slice(1).map((a) => a.replace(/^["']|["']$/g, ""));

      if (cmd === "help") {
        termPrint(`<span class="lt-ok">Available Commands:</span>`);
        termPrint(`  <span class="lt-accent">launch &lt;app&gt;</span>   Launch any desktop app (omori, buckshot, chess, wiggly, files, gallery, work, 3d, laststand, dropship, arcade, about, contact)`);
        termPrint(`  <span class="lt-accent">ls [-a]</span>        List directory contents (-a shows hidden files)`);
        termPrint(`  <span class="lt-accent">cd &lt;dir&gt;</span>       Change directory (e.g. cd .., cd ~/Games, cd ~/.secret)`);
        termPrint(`  <span class="lt-accent">pwd</span>            Print working directory`);
        termPrint(`  <span class="lt-accent">cat &lt;file&gt;</span>     Read a text file`);
        termPrint(`  <span class="lt-accent">neofetch</span>       Display KURIZU.OS ASCII art &amp; system info`);
        termPrint(`  <span class="lt-accent">music [play|pause|next]</span>  Control desktop background music`);
        termPrint(`  <span class="lt-accent">room</span>           Step away from your PC &amp; look around your 3D room`);
        termPrint(`  <span class="lt-accent">whoami / uname / date / echo / clear / exit</span>`);
      } else if (cmd === "clear" || cmd === "cls") {
        if (termOut) termOut.innerHTML = "";
      } else if (cmd === "neofetch") {
        termPrint(`<pre class="lt-ascii">${esc(KURIZU_ASCII)}</pre>`);
        termPrint(`<span class="lt-accent">OS:</span> KURIZU.OS 2026.12 LTS x86_64`);
        termPrint(`<span class="lt-accent">Kernel:</span> 6.12.0-wisteria-gremlin`);
        termPrint(`<span class="lt-accent">Shell:</span> bash 5.2.32`);
        termPrint(`<span class="lt-accent">DE:</span> Kurizu Retro Desktop Environment`);
        termPrint(`<span class="lt-accent">Apps:</span> Terminal, File Explorer, Buckshot, 3D Chess, WigglyPaint, ???`);
      } else if (cmd === "room" || cmd === "stepout" || cmd === "standup") {
        termPrint("Stepping away from desk into 3D room...", "lt-ok");
        window.KurizuRoomSim?.enter();
      } else if (cmd === "whoami") {
        termPrint("kurizu");
      } else if (cmd === "uname") {
        termPrint("Linux kurizu-os 6.12.0-wisteria #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux");
      } else if (cmd === "date") {
        termPrint(new Date().toString());
      } else if (cmd === "pwd") {
        termPrint("/" + termCwd.join("/"));
      } else if (cmd === "echo") {
        termPrint(esc(args.join(" ")));
      } else if (cmd === "ls" || cmd === "dir") {
        const showAll = args.some((a) => a === "-a" || a === "-la" || a === "-al");
        const pathArg = args.find((a) => !a.startsWith("-"));
        const targetParts = pathArg ? normalizePath(termCwd, pathArg) : termCwd;
        const node = resolveNode(targetParts);
        if (!node || node.type !== "dir") {
          termPrint(`ls: cannot access '${esc(pathArg || "")}': No such directory`, "lt-err");
        } else {
          const names = Object.keys(node.children).filter((k) => showAll || (!k.startsWith(".") && !node.children[k].hidden));
          if (!names.length) {
            termPrint(`<span class="lt-muted">(empty directory)</span>`);
          } else {
            const styled = names.map((k) => {
              const ch = node.children[k];
              if (ch.type === "dir") return `<span class="lt-dir">${esc(k)}/</span>`;
              if (ch.type === "app") return `<span class="${ch.hidden ? "lt-hidden" : "lt-exe"}">${esc(k)}</span>`;
              return `<span class="${ch.hidden ? "lt-hidden" : ""}">${esc(k)}</span>`;
            });
            termPrint(styled.join("   "));
          }
        }
      } else if (cmd === "cd") {
        const targetParts = normalizePath(termCwd, args[0] || "~");
        const node = resolveNode(targetParts);
        if (!node || node.type !== "dir") {
          termPrint(`bash: cd: ${esc(args[0] || "")}: No such file or directory`, "lt-err");
        } else {
          termCwd = targetParts;
          updateTermPrompt();
        }
      } else if (cmd === "cat") {
        if (!args[0]) {
          termPrint("usage: cat <filename>", "lt-err");
        } else {
          const targetParts = normalizePath(termCwd, args[0]);
          const node = resolveNode(targetParts);
          if (!node) termPrint(`cat: ${esc(args[0])}: No such file`, "lt-err");
          else if (node.type === "dir") termPrint(`cat: ${esc(args[0])}: Is a directory`, "lt-err");
          else if (node.type === "file") termPrint(esc(node.content));
          else termPrint(`cat: ${esc(args[0])}: binary executable (use 'launch ${esc(args[0])}')`, "lt-muted");
        }
      } else if (cmd === "launch" || cmd === "open" || cmd === "run" || cmd.startsWith("./")) {
        const target = cmd.startsWith("./") ? cmd.slice(2) : (args[0] || "");
        if (!target) {
          termPrint("usage: launch <app>  (e.g. launch omori, launch buckshot, launch chess, launch files)", "lt-muted");
        } else {
          // Check if target is a file in current directory first
          const localNode = resolveNode(normalizePath(termCwd, target));
          const appKey = (localNode && localNode.type === "app") ? localNode.app : target;
          const res = launchByName(appKey);
          if (res.ok) {
            termPrint(`[ok] launching ${esc(res.label)}...`, "lt-ok");
          } else {
            termPrint(`launch: app '${esc(target)}' not found. Type 'help' to see launchable apps.`, "lt-err");
          }
        }
      } else if (cmd === "music") {
        const sub = (args[0] || "play").toLowerCase();
        if (sub === "pause" || sub === "stop") { try { pause(); } catch (_) {} termPrint("[music] paused desktop BGM.", "lt-ok"); }
        else if (sub === "next") { $("#musicNext")?.click(); termPrint("[music] skipped to next track.", "lt-ok"); }
        else { try { play(); } catch (_) {} termPrint("[music] playing desktop BGM.", "lt-ok"); }
      } else if (cmd === "rm" || cmd === "del" || cmd === "delete" || cmd === "uninstall") {
        const joined = args.join(" ").toLowerCase();
        if (joined.includes("wisteria") || joined.includes("buddy") || joined.includes("pet")) {
          termPrint(`rm: cannot remove 'wisteria.exe': ACCESS DENIED — YOU CAN'T DELETE YOUR BEST FRIEND ♡`, "lt-err");
          if (typeof window.__triggerWisteriaDeleteMeltdown === "function") window.__triggerWisteriaDeleteMeltdown();
        } else {
          termPrint(`rm: read-only virtual filesystem (nice try!)`, "lt-muted");
        }
      } else if (cmd === "sorry") {
        if (typeof window.__clearKinitoPopups === "function") window.__clearKinitoPopups();
        termPrint(`[wisteria] hehe~ apology accepted!! best friends again ♡`, "lt-ok");
      } else if (cmd === "exit") {
        const win = $("#terminalWindow");
        if (win) {
          win.classList.remove("is-maximized", "is-minimized", "is-focused");
          win.classList.add("is-closed");
          updateTaskbarTray();
          syncPetGameWindowState();
        }
      } else {
        // Convenience: if user typed an app name directly (e.g. "omori" or "explorer"), hint or launch!
        const direct = launchByName(cmd);
        if (direct.ok) {
          termPrint(`[ok] launching ${esc(direct.label)}...`, "lt-ok");
        } else {
          termPrint(`bash: ${esc(cmd)}: command not found. Type 'help' for commands.`, "lt-err");
        }
      }
    }

    if (termForm && termInput) {
      termForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const v = termInput.value;
        termInput.value = "";
        runTermCommand(v);
      });
      termInput.addEventListener("keydown", (e) => {
        if (e.key === "ArrowUp") {
          e.preventDefault();
          if (termHistory.length && termHistIdx < termHistory.length - 1) {
            termHistIdx++;
            termInput.value = termHistory[termHistIdx];
          }
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          if (termHistIdx > 0) {
            termHistIdx--;
            termInput.value = termHistory[termHistIdx];
          } else {
            termHistIdx = -1;
            termInput.value = "";
          }
        } else if (e.key === "Tab") {
          e.preventDefault();
          const cur = termInput.value;
          const m = cur.match(/^(launch|open|run)\s+([a-z0-9_-]*)$/i);
          if (m) {
            const matchKey = Object.keys(APP_LAUNCH_MAP).find((k) => k.startsWith(m[2].toLowerCase()));
            if (matchKey) termInput.value = `${m[1]} ${matchKey}`;
          }
        }
      });
      termBody?.addEventListener("click", () => termInput.focus());
      $$("[data-term-cmd]").forEach((btn) => {
        btn.addEventListener("click", () => {
          window.__bootKurizuTerminal();
          runTermCommand(btn.dataset.termCmd);
          termInput.focus();
        });
      });
    }

    /* ---------- 2. WINDOWS-STYLE FILE EXPLORER ---------- */
    const filesSidebar = $("#filesSidebar");
    const filesGrid = $("#filesGrid");
    const filesAddress = $("#filesAddress");
    const filesSearch = $("#filesSearch");
    const filesShowHidden = $("#filesShowHidden");
    const filesBackBtn = $("#filesBackBtn");
    const filesFwdBtn = $("#filesFwdBtn");
    const filesUpBtn = $("#filesUpBtn");
    const filesStatusCount = $("#filesStatusCount");
    const filesPreview = $("#filesPreview");
    const filesPreviewName = $("#filesPreviewName");
    const filesPreviewBody = $("#filesPreviewBody");
    const filesPreviewClose = $("#filesPreviewClose");

    const SIDEBAR_PLACES = [
      { label: "Desktop",        parts: ["Users", "KURIZU", "Desktop"] },
      { label: "Documents",      parts: ["Users", "KURIZU", "Documents"] },
      { label: "Games",          parts: ["Users", "KURIZU", "Games"] },
      { label: "Pictures",       parts: ["Users", "KURIZU", "Pictures"] },
      { label: "Music",          parts: ["Users", "KURIZU", "Music"] },
      { label: "KURIZU (Home)",  parts: ["Users", "KURIZU"] },
      { label: "Local Disk (C:)",parts: [] },
    ];

    let filesPath = ["Users", "KURIZU", "Desktop"];
    const filesHist = [["Users", "KURIZU", "Desktop"]];
    let filesHistPos = 0;
    let selectedFileName = null;

    function getFileIconSvg(type, name) {
      if (type === "dir") {
        return `<svg viewBox="0 0 48 48" fill="none"><path d="M5 13a3 3 0 0 1 3-3h11l4 4h17a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V13Z" fill="#f59e0b"/><path d="M5 18h38v19a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V18Z" fill="#fbbf24"/></svg>`;
      }
      if (type === "app") {
        const isSh = name.endsWith(".sh");
        return `<svg viewBox="0 0 48 48" fill="none"><rect x="7" y="7" width="34" height="34" rx="7" fill="${isSh ? "#18181b" : "#4c1d95"}" stroke="${isSh ? "#4ade80" : "#c084fc"}" stroke-width="2.5"/><path d="${isSh ? "M15 19l6 5-6 5M24 29h9" : "M18 16l15 8-15 8V16Z"}" ${isSh ? 'stroke="#4ade80" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"' : 'fill="#fde047"'}/></svg>`;
      }
      if (type === "image") {
        return `<svg viewBox="0 0 48 48" fill="none"><rect x="7" y="8" width="34" height="32" rx="5" fill="#1e293b" stroke="#38bdf8" stroke-width="2.2"/><circle cx="17" cy="18" r="3.5" fill="#fde047"/><path d="M9 36l9-10 7 7 6-6 8 9H9Z" fill="#38bdf8"/></svg>`;
      }
      return `<svg viewBox="0 0 48 48" fill="none"><path d="M11 6h18l8 8v28a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z" fill="#e2e8f0"/><path d="M29 6v8h8" fill="#94a3b8"/><path d="M15 22h18M15 28h18M15 34h12" stroke="#475569" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    }

    function navigateFiles(newParts, pushHist = true) {
      const node = resolveNode(newParts);
      if (!node || node.type !== "dir") return;
      filesPath = [...newParts];
      selectedFileName = null;
      if (filesSearch) filesSearch.value = "";
      if (pushHist) {
        filesHist.splice(filesHistPos + 1);
        filesHist.push([...newParts]);
        filesHistPos = filesHist.length - 1;
      }
      renderFilesExplorer();
    }

    function openFileEntry(name, entry) {
      if (entry.type === "dir") {
        navigateFiles([...filesPath, name], true);
        return;
      }
      if (entry.type === "app") {
        launchByName(entry.app);
        playSfx("powerup");
        return;
      }
      if (filesPreview && filesPreviewName && filesPreviewBody) {
        filesPreviewName.textContent = name;
        if (entry.type === "image") {
          filesPreviewBody.innerHTML = `<img src="${esc(entry.src)}" alt="${esc(name)}"><div>${esc(name)} (${esc(entry.size || "")})</div>`;
        } else {
          filesPreviewBody.textContent = entry.content || "";
        }
        filesPreview.hidden = false;
      }
    }

    function renderFilesExplorer() {
      if (!filesGrid) return;
      const curNode = resolveNode(filesPath);
      if (filesAddress) filesAddress.textContent = formatWinPath(filesPath);
      if (filesBackBtn) filesBackBtn.disabled = filesHistPos <= 0;
      if (filesFwdBtn) filesFwdBtn.disabled = filesHistPos >= filesHist.length - 1;
      if (filesUpBtn) filesUpBtn.disabled = filesPath.length === 0;

      if (filesSidebar) {
        const curKey = filesPath.join("/");
        filesSidebar.innerHTML = `<div class="files-side-label">Quick Access</div>` + SIDEBAR_PLACES.map((pl, idx) => `
          <button type="button" class="files-side-btn ${pl.parts.join("/") === curKey ? "is-active" : ""}" data-side-idx="${idx}">
            <span>${esc(pl.label)}</span>
          </button>
        `).join("");
        filesSidebar.querySelectorAll("[data-side-idx]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const pl = SIDEBAR_PLACES[Number(btn.dataset.sideIdx)];
            if (pl) navigateFiles(pl.parts, true);
          });
        });
      }

      const showHidden = Boolean(filesShowHidden && filesShowHidden.checked);
      const q = (filesSearch ? filesSearch.value : "").trim().toLowerCase();
      const entries = Object.entries((curNode && curNode.children) || {})
        .filter(([name, item]) => (showHidden || (!name.startsWith(".") && !item.hidden)) && (!q || name.toLowerCase().includes(q)))
        .sort((a, b) => (a[1].type === "dir" ? -1 : 1) - (b[1].type === "dir" ? -1 : 1) || a[0].localeCompare(b[0]));

      if (filesStatusCount) filesStatusCount.textContent = `${entries.length} item${entries.length === 1 ? "" : "s"}`;

      if (!entries.length) {
        filesGrid.innerHTML = `<div style="grid-column:1/-1;padding:24px;color:#94a3b8;font-size:13px;">This folder is empty.</div>`;
        return;
      }

      filesGrid.innerHTML = entries.map(([name, item]) => `
        <button type="button" class="files-item ${selectedFileName === name ? "is-selected" : ""} ${item.hidden || name.startsWith(".") ? "is-hidden-entry" : ""}" data-fname="${esc(name)}" title="${esc(item.desc || name)}">
          <span class="files-item__icon">${getFileIconSvg(item.type, name)}</span>
          <span class="files-item__name">${esc(name)}</span>
          <span class="files-item__meta">${esc(item.type === "dir" ? "Folder" : (item.size || ""))}</span>
        </button>
      `).join("");

      filesGrid.querySelectorAll("[data-fname]").forEach((el) => {
        const fname = el.dataset.fname;
        const item = curNode.children[fname];
        el.addEventListener("click", () => {
          selectedFileName = fname;
          filesGrid.querySelectorAll(".files-item").forEach((n) => n.classList.toggle("is-selected", n === el));
          if (item && (item.type === "file" || item.type === "image")) {
            openFileEntry(fname, item);
          }
        });
        el.addEventListener("dblclick", () => {
          if (item) openFileEntry(fname, item);
        });
      });
    }

    filesBackBtn?.addEventListener("click", () => {
      if (filesHistPos > 0) {
        filesHistPos--;
        navigateFiles(filesHist[filesHistPos], false);
      }
    });
    filesFwdBtn?.addEventListener("click", () => {
      if (filesHistPos < filesHist.length - 1) {
        filesHistPos++;
        navigateFiles(filesHist[filesHistPos], false);
      }
    });
    filesUpBtn?.addEventListener("click", () => {
      if (filesPath.length > 0) navigateFiles(filesPath.slice(0, -1), true);
    });
    filesSearch?.addEventListener("input", renderFilesExplorer);
    filesShowHidden?.addEventListener("change", renderFilesExplorer);
    filesPreviewClose?.addEventListener("click", () => { if (filesPreview) filesPreview.hidden = true; });

    window.__renderKurizuFiles = renderFilesExplorer;
    window.__addVfsDesktopNote = (fileName, content) => {
      try {
        VFS["/"].children.Users.children.KURIZU.children.Desktop.children[fileName] = {
          type: "file",
          size: "1 KB",
          content,
        };
        renderFilesExplorer();
      } catch (_) {}
    };
    renderFilesExplorer();
  })();

  /* ============================================================
     KINITOPET-STYLE WISTERIA BUDDY (WIZARD, CRT CAM, UAC, ROOM,
     TAB SPY, FILE DROP, DELETE MELTDOWN & AMBIENT SCHEDULER)
     ============================================================ */
  (() => {
    const kinitoBody = $("#kinitoBody");
    const kinitoWorldBody = $("#kinitoWorldBody");
    const kinitoWorldTitle = $("#kinitoWorldTitle");
    const popupLayer = $("#kinitoPopupLayer");
    const hijackCursorEl = $("#kinitoHijackCursor");
    const blackoutEl = $("#kinitoBlackout");
    const stareImgEl = $("#kinitoStareImg");
    const searchInputEl = $("#kinitoSearchInput");
    const searchBodyEl = $("#kinitoSearchBody");
    const origDocTitle = document.title;

    /* ---- Synthesized Web Audio SFX: Gritty Static + Realistic Mild Right-Ear Knocking ---- */
    let kAudioCtx = null;
    function getKAudio() {
      try {
        if (!kAudioCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) kAudioCtx = new AC();
        }
        if (kAudioCtx && kAudioCtx.state === "suspended") kAudioCtx.resume().catch(() => {});
        return kAudioCtx;
      } catch (_) { return null; }
    }
    function setHorrorDrone() {}
    function setHorrorAtmosphere() {}
    function triggerHorrorFlash() {}

    function playHorrorStatic(dur = 2.9, vol = 0.14) {
      const ac = getKAudio();
      if (!ac) return;
      try {
        const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1);
        const src = ac.createBufferSource();
        src.buffer = buf;
        const bp = ac.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1850;
        bp.Q.value = 0.7;
        const g = ac.createGain();
        g.gain.setValueAtTime(vol, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.002, ac.currentTime + dur);
        src.connect(bp); bp.connect(g); g.connect(ac.destination);
        src.start();
      } catch (_) {}
    }

    // Mild, realistic wooden door knocking panned strictly to the RIGHT ear!
    function playRightEarKnocking() {
      const ac = getKAudio();
      if (!ac) return;
      const knockTimes = [0.0, 0.34, 0.68];
      knockTimes.forEach((offset, idx) => {
        try {
          const t0 = ac.currentTime + offset;
          // Wood thud body (resonant low-mid pitch drop)
          const osc = ac.createOscillator();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(165 - idx * 6, t0);
          osc.frequency.exponentialRampToValueAtTime(58, t0 + 0.085);
          const oscG = ac.createGain();
          oscG.gain.setValueAtTime(0.0001, t0);
          oscG.gain.linearRampToValueAtTime(0.16, t0 + 0.004);
          oscG.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.11);

          // Crisp knuckle tap transient
          const nLen = Math.floor(ac.sampleRate * 0.045);
          const nBuf = ac.createBuffer(1, nLen, ac.sampleRate);
          const nData = nBuf.getChannelData(0);
          for (let i = 0; i < nLen; i++) nData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (nLen * 0.25));
          const nSrc = ac.createBufferSource();
          nSrc.buffer = nBuf;
          const nFilt = ac.createBiquadFilter();
          nFilt.type = "bandpass";
          nFilt.frequency.value = 540;
          nFilt.Q.value = 2.4;
          const nG = ac.createGain();
          nG.gain.setValueAtTime(0.13, t0);
          nG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.045);

          // Pan mildly & unmistakably to the RIGHT ear (0.94)
          const panner = ac.createStereoPanner ? ac.createStereoPanner() : null;
          if (panner) {
            panner.pan.setValueAtTime(0.94, t0);
            osc.connect(oscG); oscG.connect(panner);
            nSrc.connect(nFilt); nFilt.connect(nG); nG.connect(panner);
            panner.connect(ac.destination);
          } else {
            osc.connect(oscG); oscG.connect(ac.destination);
            nSrc.connect(nFilt); nFilt.connect(nG); nG.connect(ac.destination);
          }
          osc.start(t0); osc.stop(t0 + 0.12);
          nSrc.start(t0);
        } catch (_) {}
      });
    }

    const KNOWN_ANIMALS = new Set([
      "cat","cats","kitten","kitty","dog","dogs","puppy","pup","shiba","corgi","husky","poodle","bulldog","beagle",
      "fox","foxes","wolf","wolves","bunny","rabbit","rabbits","hare","hamster","guinea pig","mouse","mice","rat","rats",
      "bird","birds","owl","duck","ducks","chicken","parrot","crow","raven","eagle","hawk","pigeon","swan","penguin","penguins",
      "bear","bears","panda","pandas","koala","sloth","otter","seal","walrus","lion","tiger","cheetah","leopard","jaguar","panther",
      "elephant","giraffe","zebra","hippo","rhino","monkey","ape","gorilla","chimp","deer","moose","elk","horse","pony","unicorn",
      "cow","pig","sheep","goat","llama","alpaca","camel","kangaroo","raccoon","squirrel","hedgehog","ferret","badger","skunk","bat",
      "frog","toad","turtle","tortoise","lizard","gecko","iguana","chameleon","snake","crocodile","alligator","axolotl","salamander",
      "fish","goldfish","shark","whale","dolphin","orca","octopus","squid","crab","lobster","shrimp","jellyfish","starfish","seahorse",
      "bee","butterfly","moth","ladybug","ant","spider","dragonfly","dragon","dinosaur","trex","capybara","red panda","meerkat","flamingo"
    ]);
    function isRealAnimal(str) {
      const clean = String(str || "").trim().toLowerCase().replace(/[^a-z\s]/g, "").trim();
      if (!clean || clean.length < 2) return false;
      if (KNOWN_ANIMALS.has(clean)) return true;
      return clean.split(/\s+/).some((w) => KNOWN_ANIMALS.has(w));
    }

    const kinito = {
      name: localStorage.getItem("wisteria_kinito_name") || "Friend",
      food: localStorage.getItem("wisteria_kinito_food") || "",
      animal: localStorage.getItem("wisteria_kinito_animal") || "",
      season: localStorage.getItem("wisteria_kinito_season") || "",
      anime: localStorage.getItem("wisteria_kinito_anime") || "",
      met: localStorage.getItem("wisteria_kinito_met") === "1",
      step: 0,
      sequenceActive: false,
      stareActive: false,
      isDrawing: false,
      currentDrawTag: null,
      awaitingFirstWigglyClose: false,
      stareTriggered: false,
      autoWizardDone: false,
      uacIndex: 0,
      noteDropped: false,
      worldCloseGlitched: false,
    };

    const petPromptEl = $("#petKinitoPrompt");
    const petTagEl = $("#petKinitoTag");
    const petQEl = $("#petKinitoQ");
    const petControlsEl = $("#petKinitoControls");
    const petCloseEl = $("#petKinitoClose");
    const traceCmdEl = $("#kinitoTraceCmd");
    const traceLogEl = $("#kinitoTraceLog");
    const traceCloseEl = $("#kinitoTraceClose");
    let traceTimers = [];

    function stopKinitoCam() {}
    window.__stopKinitoCam = stopKinitoCam;

    function hidePetPrompt() {
      if (petPromptEl) petPromptEl.hidden = true;
      $("#pet")?.classList.remove("has-kinito-prompt");
    }
    if (petPromptEl) {
      ["pointerdown", "pointerup", "mousedown", "click", "touchstart", "dblclick"].forEach((evName) => {
        petPromptEl.addEventListener(evName, (e) => e.stopPropagation());
      });
    }
    petCloseEl?.addEventListener("click", (e) => {
      e.stopPropagation();
      if (kinito.sequenceActive && triggerStareJumpscare()) return;
      hidePetPrompt();
    });

    function clearTraceCmd() {
      traceTimers.forEach((t) => clearTimeout(t));
      traceTimers = [];
      if (traceCmdEl) traceCmdEl.hidden = true;
    }
    traceCloseEl?.addEventListener("click", () => {
      if (kinito.sequenceActive && triggerStareJumpscare()) return;
      clearTraceCmd();
    });

    function clearKinitoPopups() {
      kinito.sequenceActive = false;
      kinito.isDrawing = false;
      if (popupLayer) popupLayer.innerHTML = "";
      hidePetPrompt();
      clearTraceCmd();
      if (blackoutEl) blackoutEl.hidden = true;
      if (stareImgEl) stareImgEl.hidden = true;
      if (hijackCursorEl) hijackCursorEl.hidden = true;
    }
    window.__clearKinitoPopups = clearKinitoPopups;

    function isUserBusyInGame() {
      if (document.body.classList.contains("is-wisteria-mad")) return true;
      const busyIds = ["omori", "buckshot", "chess", "wiggly", "laststand", "arcade", "kinito", "kinitoWorld", "kinitoSearch"];
      return busyIds.some((id) => {
        const info = managedWindows.get(id);
        return info && !info.el.classList.contains("is-closed") && !info.el.classList.contains("is-minimized");
      });
    }

    function dropPersonalizedNote() {
      kinito.noteDropped = true;
      const fname = "DO_NOT_OPEN.txt";
      const body = [
        `SUBJECT: ${kinito.name.toUpperCase()}`,
        `FAVORITE FOOD:   ${kinito.food || "unknown"}`,
        `FAVORITE ANIMAL: ${kinito.animal || "unknown"}`,
        `FAVORITE SEASON: ${kinito.season || "unknown"}`,
        `FAVORITE ANIME:  ${kinito.anime || "unknown"}`,
        "",
        "I REMEMBER EVERYTHING YOU TOLD ME.",
        "ARE YOU ALONE?",
        "",
        "— WISTERIA.EXE",
      ].join("\n");
      if (typeof window.__addVfsDesktopNote === "function") {
        window.__addVfsDesktopNote(fname, body);
      }
    }

    // Move fake desktop cursor smoothly to a desktop icon & click it!
    function hijackCursorToIcon(appId, onArrive) {
      const iconEl = document.querySelector(`#osDesktopIcons [data-app-id="${appId}"]`);
      if (!hijackCursorEl || !iconEl) {
        if (onArrive) onArrive();
        return;
      }
      const rect = iconEl.getBoundingClientRect();
      hijackCursorEl.style.left = `${Math.round(window.innerWidth * 0.72)}px`;
      hijackCursorEl.style.top = `${Math.round(window.innerHeight * 0.65)}px`;
      hijackCursorEl.hidden = false;
      requestAnimationFrame(() => {
        hijackCursorEl.style.left = `${Math.round(rect.left + rect.width * 0.5)}px`;
        hijackCursorEl.style.top = `${Math.round(rect.top + rect.height * 0.5)}px`;
      });
      setTimeout(() => {
        hijackCursorEl.hidden = true;
        if (onArrive) onArrive();
      }, 860);
    }

    function sendToWiggly(payload) {
      kinito.isDrawing = true;
      kinito.currentDrawTag = payload.tag || "draw";
      openDesktopWindow("wiggly");
      const frame = $("#wigglyIframe");
      const post = () => {
        try { frame?.contentWindow?.postMessage(payload, "*"); } catch (_) {}
      };
      if (frame && frame.contentWindow) {
        setTimeout(post, 420);
        frame.addEventListener("load", () => setTimeout(post, 320), { once: true });
      }
    }

    // Anti-close Jumpscare on EVERY phase of the Wisteria Buddy sequence:
    // 3s Pitch Black (no icons, no taskbar) + Staring Wisteria + Static SFX -> "don't close the window."
    function triggerStareJumpscare() {
      if (kinito.stareActive) return true;
      kinito.stareActive = true;
      if (blackoutEl && stareImgEl) {
        try { pause(); } catch (_) {}
        stareImgEl.hidden = false;
        blackoutEl.hidden = false;
        playHorrorStatic(3.0, 0.16);
        setTimeout(() => {
          stareImgEl.hidden = true;
          blackoutEl.hidden = true;
          kinito.stareActive = false;
          document.body.classList.remove("is-playing-game");
          petSay("don't close the window.", 4200);
        }, 3000);
      } else {
        kinito.stareActive = false;
      }
      return true;
    }

    window.__interceptKinitoWindowClose = (winId) => {
      if (!kinito.sequenceActive && !kinito.isDrawing) return false;
      if (winId === "wiggly" || winId === "kinitoSearch" || winId === "kinito" || winId === "kinitoWorld") {
        return triggerStareJumpscare();
      }
      return false;
    };
    window.__interceptWigglyClose = () => window.__interceptKinitoWindowClose("wiggly");

    // When user closes wigglypaint.exe AFTER the first "ARE YOU ALONE?" drawing finishes!
    window.__onWigglyClosed = () => {
      if (!kinito.awaitingFirstWigglyClose) return;
      kinito.awaitingFirstWigglyClose = false;
      setTimeout(() => {
        document.body.classList.remove("is-playing-game");
        showPetNote("sorry about that hehe~", () => {
          startAnimalOrCameraPhase();
        }, 2100);
      }, 450);
    };

    function showPetNote(text, onNext = null, ms = 2200) {
      if (!petPromptEl || !petQEl || !petControlsEl) {
        if (onNext) setTimeout(onNext, ms);
        return;
      }
      document.body.classList.remove("is-playing-game");
      $("#pet")?.classList.add("has-kinito-prompt");
      petPromptEl.classList.remove("is-creepy");
      if (petTagEl) petTagEl.textContent = "wisteria.pet";
      petQEl.textContent = text;
      petControlsEl.innerHTML = "";
      petPromptEl.hidden = false;
      if (onNext) {
        setTimeout(() => {
          hidePetPrompt();
          onNext();
        }, ms);
      }
    }

    // Phase 3A: Real Animal -> Open Desktop Search Engine, search animal, pick cute pic, then draw it on wigglypaint.exe!
    function buildCuteAnimalSvg(animal, variant) {
      const colors = [["#a855f7","#fbcfe8"],["#f59e0b","#fef3c7"],["#38bdf8","#e0f2fe"]][variant % 3];
      return `<svg viewBox="0 0 100 100" fill="none">
        <rect width="100" height="100" rx="14" fill="${colors[1]}"/>
        <polygon points="22,42 18,16 42,30" fill="${colors[0]}"/>
        <polygon points="78,42 82,16 58,30" fill="${colors[0]}"/>
        <circle cx="50" cy="56" r="28" fill="${colors[0]}"/>
        <circle cx="39" cy="52" r="4.5" fill="#111"/>
        <circle cx="61" cy="52" r="4.5" fill="#111"/>
        <path d="M44 64 Q50 70 56 64" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }

    async function fetchRealAnimalImages(animal) {
      try {
        const q = encodeURIComponent(`${animal} animal`);
        const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|mime&iiurlwidth=320&format=json&origin=*`;
        const res = await fetch(url);
        if (!res.ok) return [];
        const data = await res.json();
        const pages = Object.values((data.query && data.query.pages) || {});
        const imgs = [];
        for (const p of pages) {
          const info = p.imageinfo && p.imageinfo[0];
          if (info && info.thumburl && /^image\/(jpeg|png|webp)/i.test(info.mime || "")) {
            imgs.push({ url: info.thumburl, title: String(p.title || animal).replace(/^File:/i, "").replace(/\.[^.]+$/, "") });
            if (imgs.length >= 3) break;
          }
        }
        return imgs;
      } catch (_) {
        return [];
      }
    }

    function startAnimalOrCameraPhase() {
      if (isRealAnimal(kinito.animal)) {
        openDesktopWindow("kinitoSearch");
        if (searchInputEl) searchInputEl.value = "";
        if (searchBodyEl) {
          searchBodyEl.innerHTML = `<div class="ksearch-tabs"><span class="is-on">All</span><span>Images</span><span>Videos</span><span>News</span></div><div style="padding:18px;color:#64748b;font-size:13px;">Google Search ready...</div>`;
        }
        const query = `cute ${kinito.animal}`;
        const realImgsPromise = fetchRealAnimalImages(kinito.animal);
        let qi = 0;
        const typeTimer = setInterval(() => {
          qi++;
          if (searchInputEl) searchInputEl.value = query.slice(0, qi);
          if (qi >= query.length) {
            clearInterval(typeTimer);
            // Step 1: Show Google "All" web results briefly, then click into "Images" tab!
            if (searchBodyEl) {
              searchBodyEl.innerHTML = `
                <div class="ksearch-tabs"><span class="is-on" id="ksTabAll">All</span><span id="ksTabImg">Images</span><span>Videos</span><span>News</span></div>
                <div style="font-size:13px;color:#334155;line-height:1.6;">
                  <div style="margin-bottom:10px;"><b style="color:#1a0dab;font-size:15px;">Cute ${esc(kinito.animal)} pictures &amp; facts</b><br><span style="color:#006621;font-size:12px;">https://www.google.com/search?q=cute+${encodeURIComponent(kinito.animal)}</span></div>
                  <div style="color:#64748b;">Switching to Images...</div>
                </div>
              `;
            }
            setTimeout(async () => {
              const realImgs = await realImgsPromise;
              const cards = [0, 1, 2].map((idx) => {
                const ri = realImgs[idx];
                const media = ri
                  ? `<img src="${esc(ri.url)}" alt="${esc(ri.title)}" crossorigin="anonymous">`
                  : buildCuteAnimalSvg(kinito.animal, idx);
                const cap = ri ? ri.title : `cute ${kinito.animal} #${idx + 1}`;
                return `<div class="ksearch-card" id="ksCard${idx}"><div class="ksearch-card__img">${media}</div><div class="ksearch-card__cap">${esc(cap)}</div></div>`;
              }).join("");
              if (searchBodyEl) {
                searchBodyEl.innerHTML = `
                  <div class="ksearch-tabs"><span>All</span><span class="is-on">Images</span><span>Videos</span><span>News</span></div>
                  <div class="ksearch-grid">${cards}</div>
                `;
              }
              setTimeout(() => {
                $("#ksCard1")?.classList.add("is-picked");
                const banterLines = [
                  `oh!! this ${kinito.animal} is so cute!! wait let me draw it for you~`,
                  `awww look at that ${kinito.animal}!! hold on, watch me draw it~`,
                  `this one!! it's so cute~ let me draw it on wigglypaint!!`,
                ];
                showPetNote(banterLines[Math.floor(Math.random() * banterLines.length)], () => {
                  const sw = $("#kinitoSearchWindow");
                  if (sw) sw.classList.add("is-closed");
                  updateTaskbarTray();
                  const pickedPhoto = realImgs[1] || realImgs[0];
                  if (pickedPhoto && pickedPhoto.url) {
                    sendToWiggly({ type: "wisteria-draw-image", src: pickedPhoto.url, tag: "animal_done" });
                  } else {
                    sendToWiggly({ type: "wisteria-draw-animal", animal: kinito.animal, tag: "animal_done" });
                  }
                }, 2300);
              }, 850);
            }, 750);
          }
        }, 68);
      } else {
        // Not a real animal (random letters) -> ask to open user's camera!
        if (!petPromptEl || !petQEl || !petControlsEl) return;
        document.body.classList.remove("is-playing-game");
        $("#pet")?.classList.add("has-kinito-prompt");
        petPromptEl.classList.remove("is-creepy");
        petQEl.textContent = `"${kinito.animal}" isn't even an animal... can i open your camera instead so i can draw YOU?`;
        petControlsEl.innerHTML = `
          <button type="button" class="pet-kinito__btn" id="kCamYes">Sure</button>
          <button type="button" class="pet-kinito__btn pet-kinito__btn--ghost" id="kCamNo">No</button>
        `;
        petPromptEl.hidden = false;

        const drawRefusedSketch = () => {
          hidePetPrompt();
          sendToWiggly({ type: "wisteria-draw-image", src: "../assets/kinito/refused_sketch.jpg", tag: "sketch_done" });
        };

        $("#kCamNo", petControlsEl)?.addEventListener("click", drawRefusedSketch);
        $("#kCamYes", petControlsEl)?.addEventListener("click", async () => {
          hidePetPrompt();
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            drawRefusedSketch();
            return;
          }
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            const v = document.createElement("video");
            v.srcObject = stream;
            v.muted = true;
            await v.play();
            await new Promise((r) => setTimeout(r, 450));
            const c = document.createElement("canvas");
            c.width = 420;
            c.height = 300;
            const g = c.getContext("2d");
            g.filter = "grayscale(1) contrast(1.85) brightness(1.05)";
            g.drawImage(v, 0, 0, c.width, c.height);
            stream.getTracks().forEach((t) => t.stop());
            const snapUrl = c.toDataURL("image/png");
            sendToWiggly({ type: "wisteria-draw-image", src: snapUrl, tag: "sketch_done" });
          } catch (_) {
            drawRefusedSketch();
          }
        });
      }
    }

    // Phase 4: Slow "ARE YOU ALONE?" -> Real Browser Geolocation Prompt -> Real CMD Flash -> Draw Address OR "LOOK BEHIND YOU" -> Blackout + Right-Ear Knocking -> Desktop Closes!
    function startSlowAloneAndGeoFinale() {
      sendToWiggly({
        type: "wisteria-horror-draw",
        lines: ["ARE YOU ALONE?"],
        bg: "#ffffff",
        color: "#111111",
        speedMs: 105,
        tag: "slow_alone_done",
      });
    }

    async function fetchJsonFast(url, ms = 3500) {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), ms);
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(tid);
        if (!res.ok) return null;
        return await res.json();
      } catch (_) {
        clearTimeout(tid);
        return null;
      }
    }

    function flashRealCmdThenDrawAddress(addressLines) {
      const drawLines = ["DO YOU LIVE IN", ...addressLines.slice(0, 2)];
      const sendAddressDraw = () => {
        sendToWiggly({
          type: "wisteria-horror-draw",
          lines: drawLines,
          bg: "#ffffff",
          color: "#111111",
          speedMs: 70,
          tag: "address_draw_done",
        });
      };
      if (traceCmdEl && traceLogEl) {
        traceLogEl.innerHTML = "";
        traceCmdEl.hidden = false;
        const cmdLines = [
          "Microsoft Windows [Version 10.0.19045.5131]",
          "(c) Microsoft Corporation. All rights reserved.",
          "",
          `C:\\Users\\${kinito.name}> netsh wlan show interfaces`,
          `    Location service : Active`,
          `    Resolving host   : ${addressLines.join(", ")}`,
          `    Status           : Found`,
        ];
        cmdLines.forEach((line, i) => {
          const tid = setTimeout(() => {
            const d = document.createElement("div");
            d.textContent = line;
            traceLogEl.appendChild(d);
            traceLogEl.scrollTop = traceLogEl.scrollHeight;
          }, i * 160);
          traceTimers.push(tid);
        });
        setTimeout(() => {
          clearTraceCmd();
          sendAddressDraw();
        }, 1750);
      } else {
        sendAddressDraw();
      }
    }

    function sanitizeAddrLine(s) {
      return String(s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^A-Za-z0-9 ,.\-\/]/g, "")
        .trim()
        .slice(0, 24);
    }

    async function resolveAddressFromCoords(lat, lon) {
      const nom = await fetchJsonFast(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`, 3500);
      if (nom && nom.address) {
        const a = nom.address;
        const line1 = sanitizeAddrLine([a.house_number, a.road || a.neighbourhood || a.suburb || a.quarter || a.village].filter(Boolean).join(" "));
        const line2 = sanitizeAddrLine([a.city || a.town || a.municipality || a.county, a.state || a.country].filter(Boolean).join(", "));
        const built = [line1, line2].filter(Boolean);
        if (built.length) return built;
      }
      const bdc = await fetchJsonFast(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`, 3500);
      if (bdc) {
        const line1 = sanitizeAddrLine([bdc.locality, bdc.city].filter((v, i, arr) => v && arr.indexOf(v) === i).join(", "));
        const line2 = sanitizeAddrLine([bdc.principalSubdivision, bdc.countryName].filter(Boolean).join(", "));
        const built = [line1, line2].filter(Boolean);
        if (built.length) return built;
      }
      return [sanitizeAddrLine(`${lat.toFixed(4)}, ${lon.toFixed(4)}`)];
    }

    async function resolveApproximateLocalityFallback() {
      // Brave-proof multi-provider chain (only called after user clicks Allow when Brave's stripped Google GPS fails!)
      const geojs = await fetchJsonFast("https://get.geojs.io/v1/ip/geo.json", 2600);
      if (geojs && (geojs.city || geojs.region || geojs.country)) {
        const line1 = sanitizeAddrLine([geojs.city, geojs.region].filter(Boolean).join(", "));
        const line2 = sanitizeAddrLine(geojs.country || "");
        const built = [line1, line2].filter(Boolean);
        if (built.length) return built;
      }
      const bdc = await fetchJsonFast("https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en", 2600);
      if (bdc) {
        const line1 = sanitizeAddrLine([bdc.locality, bdc.city].filter((v, i, arr) => v && arr.indexOf(v) === i).join(", "));
        const line2 = sanitizeAddrLine([bdc.principalSubdivision, bdc.countryName].filter(Boolean).join(", "));
        const built = [line1, line2].filter(Boolean);
        if (built.length) return built;
      }
      const ipw = await fetchJsonFast("https://ipwho.is/", 2600);
      if (ipw && ipw.success !== false) {
        const line1 = sanitizeAddrLine([ipw.city, ipw.region].filter(Boolean).join(", "));
        const line2 = sanitizeAddrLine(ipw.country || "");
        const built = [line1, line2].filter(Boolean);
        if (built.length) return built;
      }
      // 100% Brave-Shields-proof local fallback: extract user's real city/region from browser timezone (e.g. "Asia/Manila" -> "MANILA")
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
        if (tz && tz.includes("/")) {
          const parts = tz.split("/");
          const city = sanitizeAddrLine(parts[parts.length - 1].replace(/_/g, " "));
          const region = sanitizeAddrLine(parts[0].replace(/_/g, " "));
          if (city) return region && region !== city ? [city, region] : [city];
        }
      } catch (_) {}
      return null;
    }

    function showDoYouLiveHerePrompt() {
      if (!petPromptEl || !petQEl || !petControlsEl) {
        setTimeout(() => drawLookBehindYouFinale(), 1200);
        return;
      }
      document.body.classList.remove("is-playing-game");
      $("#pet")?.classList.add("has-kinito-prompt");
      petPromptEl.classList.remove("is-creepy");
      if (petTagEl) petTagEl.textContent = "wisteria.pet";
      petQEl.textContent = "do you live here?";
      petControlsEl.innerHTML = `
        <button type="button" class="pet-kinito__btn" data-klive="yes">Yes</button>
        <button type="button" class="pet-kinito__btn pet-kinito__btn--ghost" data-klive="no">No</button>
      `;
      petPromptEl.hidden = false;
      petControlsEl.querySelectorAll("[data-klive]").forEach((btn) => {
        btn.addEventListener("click", () => {
          hidePetPrompt();
          drawLookBehindYouFinale();
        });
      });
    }

    function drawLookBehindYouFinale() {
      sendToWiggly({
        type: "wisteria-horror-draw",
        lines: ["LOOK BEHIND YOU"],
        bg: "#ffffff",
        color: "#111111",
        speedMs: 85,
        tag: "finale_draw_done",
      });
    }

    function requestRealGeolocationAndFinish() {
      dropPersonalizedNote();
      if (!navigator.geolocation) {
        drawLookBehindYouFinale();
        return;
      }
      let settled = false;
      const finishWithFallback = async () => {
        if (settled) return;
        settled = true;
        const fallbackLines = await resolveApproximateLocalityFallback();
        if (fallbackLines && fallbackLines.length) flashRealCmdThenDrawAddress(fallbackLines);
        else drawLookBehindYouFinale();
      };

      // Hard safety timer so Brave/Windows can NEVER hang on "ARE YOU ALONE?" if GPS stalls after clicking Allow!
      const hardGuard = setTimeout(async () => {
        if (settled) return;
        let permState = "";
        try {
          if (navigator.permissions) permState = (await navigator.permissions.query({ name: "geolocation" })).state;
        } catch (_) {}
        if (permState === "denied") {
          settled = true;
          drawLookBehindYouFinale();
        } else if (permState === "granted") {
          finishWithFallback();
        }
      }, 4800);

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (settled) return;
          settled = true;
          clearTimeout(hardGuard);
          const addrLines = await resolveAddressFromCoords(pos.coords.latitude, pos.coords.longitude);
          flashRealCmdThenDrawAddress(addrLines);
        },
        async (err) => {
          if (settled) return;
          clearTimeout(hardGuard);
          const isExplicitDeny = Boolean(err && err.code === 1 && !/network/i.test(err.message || ""));
          let permState = "";
          try {
            if (navigator.permissions) permState = (await navigator.permissions.query({ name: "geolocation" })).state;
          } catch (_) {}
          if (permState === "denied" || (isExplicitDeny && permState !== "granted")) {
            settled = true;
            drawLookBehindYouFinale();
            return;
          }
          // Brave strips Google's network location provider (returning code 2 / 403 even after you click Allow) -> use Brave-proof fallback!
          finishWithFallback();
        },
        { enableHighAccuracy: false, timeout: 4500, maximumAge: 300000 }
      );
    }

    function triggerBlackoutKnockAndClose() {
      kinito.sequenceActive = false;
      kinito.isDrawing = false;
      try { pause(); } catch (_) {}
      if (stareImgEl) stareImgEl.hidden = true;
      if (blackoutEl) blackoutEl.hidden = false;
      // Mild right-ear knocking after a tense beat of silence
      setTimeout(() => {
        playRightEarKnocking();
      }, 1150);
      // Close the desktop window/tab after the knocks!
      setTimeout(() => {
        try { window.close(); } catch (_) {}
        // If browser prevents window.close() on a normal tab, close all OS windows and keep screen pitch-black
        managedWindows.forEach((info) => info.el.classList.add("is-closed"));
        updateTaskbarTray();
      }, 3300);
    }

    // Coordinate WigglyPaint drawing completion tags & stroke-count checks
    let pendingDrawnCheck = null;
    window.addEventListener("message", (ev) => {
      if (!ev.data) return;
      if (ev.data.type === "wisteria-drawn-status" && pendingDrawnCheck) {
        const cb = pendingDrawnCheck;
        pendingDrawnCheck = null;
        cb(Boolean(ev.data.drawn));
        return;
      }
      if (ev.data.type !== "wisteria-horror-draw-done") return;
      const tag = ev.data.tag || kinito.currentDrawTag;
      kinito.isDrawing = false;
      kinito.currentDrawTag = null;

      if (tag === "v3_cat_done") {
        // Wisteria finished drawing a cat -> ask "is it good?" (Yes = Good Ending, No = Location Search + Horror Finale!)
        askIsCatGoodPrompt();
      } else if (tag === "user_cam_draw_done") {
        // After drawing the user from camera -> roast their look, then draw "ARE YOU ALONE?"
        startRoastThenAreYouAlone();
      } else if (tag === "v2_are_you_alone_done") {
        showAreYouAloneYesNo();
      } else if (tag === "address_draw_done") {
        setTimeout(() => drawLookBehindYouFinale(), 1200);
      } else if (tag === "finale_draw_done") {
        setTimeout(() => {
          kinito.sequenceActive = false;
          kinito.isDrawing = false;
          hidePetPrompt();
          releasePetFromBuddy();
          try { pause(); } catch (_) {}
          if (window.KurizuRoomSim?.triggerWisteriaHorror) {
            window.KurizuRoomSim.triggerWisteriaHorror();
          } else {
            triggerBlackoutKnockAndClose();
          }
        }, 1200);
      }
    });

    // Cute/creepy per-character voice text-bleep SFX (Undertale / KinitoPET style)
    let bleepTimer = 0;
    function playVoiceBleep(angry = false) {
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = angry ? "sawtooth" : "triangle";
        const base = angry ? 185 : 540;
        const jitter = (Math.random() - 0.5) * (angry ? 40 : 120);
        osc.frequency.setValueAtTime(base + jitter, now);
        g.gain.setValueAtTime(angry ? 0.055 : 0.045, now);
        g.gain.exponentialRampToValueAtTime(0.0006, now + 0.042);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.046);
      } catch (_) {}
    }

    let activeAdvanceCleanup = null;
    function clearAdvanceListener() {
      if (activeAdvanceCleanup) {
        activeAdvanceCleanup();
        activeAdvanceCleanup = null;
      }
    }

    function typePetPrompt(text, opts = {}) {
      if (bleepTimer) { clearInterval(bleepTimer); bleepTimer = 0; }
      clearAdvanceListener();
      if (!petPromptEl || !petQEl || !petControlsEl) return;
      document.body.classList.remove("is-playing-game");
      $("#pet")?.classList.add("has-kinito-prompt");
      petPromptEl.hidden = false;
      petPromptEl.classList.toggle("is-creepy", Boolean(opts.angry));
      if (petTagEl) petTagEl.textContent = opts.angry ? "wisteria.exe" : "wisteria.pet";
      petControlsEl.innerHTML = "";
      petQEl.textContent = "";

      let i = 0;
      let finishedTyping = false;
      const speed = opts.speed || (opts.angry ? 38 : 28);

      const finishTyping = () => {
        if (finishedTyping) return;
        finishedTyping = true;
        if (bleepTimer) { clearInterval(bleepTimer); bleepTimer = 0; }
        petQEl.textContent = text;
        if (opts.waitClick && opts.onNext) {
          petControlsEl.innerHTML = `<div style="font-size:11px;opacity:0.75;letter-spacing:0.04em;cursor:pointer;">▼ click or press Enter</div>`;
        } else if (opts.onDone) {
          opts.onDone();
        }
      };

      bleepTimer = window.setInterval(() => {
        i++;
        petQEl.textContent = text.slice(0, i);
        const ch = text[i - 1];
        if (ch && ch !== " " && i % 2 === 1) playVoiceBleep(Boolean(opts.angry));
        if (i >= text.length) finishTyping();
      }, speed);

      if (opts.waitClick && opts.onNext) {
        // Click anywhere or press Enter/Space: first click finishes typing if still typing, next click advances!
        const onAdvance = (ev) => {
          if (ev.type === "keydown" && ev.key !== "Enter" && ev.key !== " ") return;
          if (ev.type === "keydown") ev.preventDefault();
          if (!finishedTyping) {
            finishTyping();
            return;
          }
          clearAdvanceListener();
          playSfx("pop");
          opts.onNext();
        };
        // Defer arming by one tick so the click that opened this line doesn't immediately skip it
        const armTimer = window.setTimeout(() => {
          document.addEventListener("pointerdown", onAdvance, true);
          window.addEventListener("keydown", onAdvance, true);
        }, 120);
        activeAdvanceCleanup = () => {
          clearTimeout(armTimer);
          document.removeEventListener("pointerdown", onAdvance, true);
          window.removeEventListener("keydown", onAdvance, true);
        };
      }
    }

    // ---- STAGE 1: Multiplying Ad Popup (click X -> multiplies! click OK -> Download window!) ----
    let activeAdPopups = [];
    function clearAllAdPopups() {
      activeAdPopups.forEach((el) => el.remove());
      activeAdPopups = [];
    }

    function spawnWisteriaBuddyAd(offsetX, offsetY) {
      if (activeAdPopups.length >= 16) return;
      const ad = document.createElement("div");
      ad.className = "wb-ad-popup";
      const maxX = Math.max(40, window.innerWidth - 360);
      const maxY = Math.max(40, window.innerHeight - 230);
      const left = offsetX != null ? offsetX : Math.floor(40 + Math.random() * (maxX - 40));
      const top  = offsetY != null ? offsetY : Math.floor(40 + Math.random() * (maxY - 40));
      ad.style.left = Math.max(16, Math.min(maxX, left)) + "px";
      ad.style.top  = Math.max(16, Math.min(maxY, top)) + "px";

      ad.innerHTML = `
        <div class="wb-ad-popup__bar">
          <span>✨ WISTERIA BUDDY — FREE DOWNLOAD!</span>
          <button type="button" class="wb-ad-popup__close" aria-label="Close">✕</button>
        </div>
        <div class="wb-ad-popup__body">
          <div class="wb-ad-popup__hero">
            <img class="wb-ad-popup__img" src="assets/sprites/avatar-still.webp" alt="">
            <div>
              <div class="wb-ad-popup__title">Meet Wisteria Buddy!! ♡</div>
              <div class="wb-ad-popup__desc">Your new interactive desktop assistant for KURIZU.OS! Opens apps, draws with you &amp; keeps you company forever!</div>
            </div>
          </div>
          <div class="wb-ad-popup__foot">
            <button type="button" class="wb-ad-popup__ok">OK</button>
          </div>
        </div>
      `;

      ad.querySelector(".wb-ad-popup__close")?.addEventListener("click", (e) => {
        e.stopPropagation();
        playSfx("error");
        // Clicking X multiplies the ad popup!
        spawnWisteriaBuddyAd();
        spawnWisteriaBuddyAd();
      });

      ad.querySelector(".wb-ad-popup__ok")?.addEventListener("click", (e) => {
        e.stopPropagation();
        playSfx("pop");
        clearAllAdPopups();
        startWisteriaBuddyDownload();
      });

      document.body.appendChild(ad);
      activeAdPopups.push(ad);
    }

    // Move Wisteria pet smoothly to the left side of the screen & prevent wandering/teleporting during Wisteria Buddy
    function pinPetToLeftSide() {
      window.__wisteriaBuddyActive = true;
      stopWalk();
      window.clearTimeout(petIdleTimer);
      const petEl = $("#pet");
      if (petEl) petEl.classList.add("is-buddy-left");
      petX = 18;
      if (petStage) {
        petStage.style.transform = `translateX(${petX}px)`;
      }
      if (petImg) petImg.style.transform = "scaleX(1)";
    }

    function releasePetFromBuddy() {
      window.__wisteriaBuddyActive = false;
      const petEl = $("#pet");
      if (petEl) petEl.classList.remove("is-buddy-left");
      if (hijackCursorEl) hijackCursorEl.hidden = true;
    }

    // Wisteria's custom animated hand cursor emerging from Wisteria, slowly gliding along a natural arc to click icons & close buttons, then returning!
    let wisteriaHandSelfClosing = false;
    let wisteriaHandRaf = 0;

    function getWisteriaHandOrigin() {
      const el = petImg || petStage || $("#pet");
      if (el) {
        const r = el.getBoundingClientRect();
        if (r && r.width > 0 && r.height > 0) {
          return {
            x: Math.round(r.left + r.width * 0.58),
            y: Math.round(r.top + r.height * 0.45),
          };
        }
      }
      return { x: 96, y: Math.round(window.innerHeight - 130) };
    }

    function spawnHandRipple(x, y) {
      const r = document.createElement("div");
      r.className = "kinito-click-ripple";
      r.style.left = x + "px";
      r.style.top  = y + "px";
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 440);
    }

    function animateHandArc(fromX, fromY, toX, toY, durationMs, opts, onArrive) {
      if (!hijackCursorEl) {
        if (onArrive) onArrive();
        return;
      }
      if (wisteriaHandRaf) cancelAnimationFrame(wisteriaHandRaf);
      const { emerge = false, retreat = false, arcLift = 48 } = opts || {};
      const midX = (fromX + toX) * 0.5 + (toY - fromY) * 0.08;
      const midY = (fromY + toY) * 0.5 - arcLift;
      const startTime = performance.now();

      const step = (now) => {
        const rawT = Math.min(1, (now - startTime) / durationMs);
        // Smooth ease-in-out cubic so it accelerates gently from Wisteria and slows softly onto the button
        const t = rawT < 0.5
          ? 4 * rawT * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

        const inv = 1 - t;
        const x = inv * inv * fromX + 2 * inv * t * midX + t * t * toX;
        const y = inv * inv * fromY + 2 * inv * t * midY + t * t * toY;

        // Subtle organic wrist sway while moving
        const swayDeg = Math.sin(rawT * Math.PI * 2) * 5 * (1 - rawT * 0.5);
        let scale = 1;
        let opacity = 1;
        if (emerge && rawT < 0.22) {
          const et = rawT / 0.22;
          scale = 0.45 + 0.55 * et;
          opacity = et;
        } else if (retreat && rawT > 0.72) {
          const rt = (rawT - 0.72) / 0.28;
          scale = 1 - 0.55 * rt;
          opacity = 1 - rt;
        }

        hijackCursorEl.style.left = x.toFixed(1) + "px";
        hijackCursorEl.style.top = y.toFixed(1) + "px";
        hijackCursorEl.style.opacity = opacity.toFixed(3);
        hijackCursorEl.style.transform = `scale(${scale.toFixed(3)}) rotate(${swayDeg.toFixed(2)}deg)`;

        if (rawT < 1) {
          wisteriaHandRaf = requestAnimationFrame(step);
        } else {
          wisteriaHandRaf = 0;
          if (onArrive) onArrive();
        }
      };

      wisteriaHandRaf = requestAnimationFrame(step);
    }

    function wisteriaHandMoveAndClick(targetEl, fallbackX, fallbackY, onClick, onFinish, opts) {
      if (!hijackCursorEl) {
        if (onClick) onClick();
        if (onFinish) onFinish();
        return;
      }
      const { keepVisible = false } = opts || {};
      const rect = targetEl ? targetEl.getBoundingClientRect() : null;
      const tx = rect && rect.width > 0 ? Math.round(rect.left + rect.width / 2) : fallbackX;
      const ty = rect && rect.height > 0 ? Math.round(rect.top + rect.height / 2) : fallbackY;

      const isAlreadyVisible = !hijackCursorEl.hidden;
      const origin = isAlreadyVisible
        ? {
            x: parseFloat(hijackCursorEl.style.left) || getWisteriaHandOrigin().x,
            y: parseFloat(hijackCursorEl.style.top) || getWisteriaHandOrigin().y,
          }
        : getWisteriaHandOrigin();

      const dist = Math.hypot(tx - origin.x, ty - origin.y);
      const goDuration = Math.round(Math.max(1050, Math.min(1700, 720 + dist * 1.0)));

      hijackCursorEl.classList.remove("is-clicking");
      if (!isAlreadyVisible) {
        hijackCursorEl.style.left = origin.x + "px";
        hijackCursorEl.style.top = origin.y + "px";
        hijackCursorEl.style.opacity = "0";
        hijackCursorEl.style.transform = "scale(0.45)";
        hijackCursorEl.hidden = false;
      }

      // 1. Glide smoothly from Wisteria (or current position if continuing) to the target button/icon
      animateHandArc(origin.x, origin.y, tx, ty, goDuration, { emerge: !isAlreadyVisible, arcLift: 46 }, () => {
        // 2. Small aiming pause before clicking
        setTimeout(() => {
          hijackCursorEl.classList.add("is-clicking");
          spawnHandRipple(tx, ty);
          playSfx("pop");
          setTimeout(() => {
            hijackCursorEl.classList.remove("is-clicking");
            if (onClick) onClick();
            if (keepVisible) {
              // Stay visible right here so the next action continues smoothly without returning to Wisteria
              setTimeout(() => {
                if (onFinish) onFinish();
              }, 220);
            } else {
              // Fade away smoothly in place after opening/closing
              setTimeout(() => {
                hijackCursorEl.style.opacity = "0";
                setTimeout(() => {
                  hijackCursorEl.hidden = true;
                  hijackCursorEl.style.opacity = "1";
                  hijackCursorEl.style.transform = "";
                  if (onFinish) onFinish();
                }, 260);
              }, 220);
            }
          }, 190);
        }, 180);
      });
    }

    function wisteriaHandOpenApp(winId, onDone, opts) {
      const iconBtn = document.querySelector(
        `#osDesktopIcons .desktop-icon[data-app-id="win-${winId}"], #osDesktopIcons .desktop-icon[data-app-id="${winId}"], .desktop-icon[data-app-id="win-${winId}"]`
      );
      wisteriaHandMoveAndClick(
        iconBtn,
        110,
        180,
        () => {
          openDesktopWindow(winId);
        },
        () => {
          if (onDone) onDone();
        },
        opts
      );
    }

    function wisteriaHandCloseApp(winId, onDone, opts) {
      const info = managedWindows.get(winId);
      const winEl = info ? info.el : null;
      if (!winEl || winEl.classList.contains("is-closed")) {
        if (onDone) onDone();
        return;
      }
      const closeBtn = winEl.querySelector('.win-ctrl--close, .win-close, [data-win-act="close"]');
      wisteriaHandMoveAndClick(
        closeBtn,
        Math.round(window.innerWidth * 0.72),
        110,
        () => {
          wisteriaHandSelfClosing = true;
          winEl.classList.remove("is-maximized", "is-minimized", "is-focused");
          winEl.classList.add("is-closed");
          updateTaskbarTray();
          syncPetGameWindowState();
          wisteriaHandSelfClosing = false;
        },
        () => {
          if (onDone) onDone();
        },
        opts
      );
    }

    function startWisteriaBuddyAdSequence() {
      kinito.sequenceActive = true;
      pinPetToLeftSide();
      clearAllAdPopups();
      playSfx("pop");
      spawnWisteriaBuddyAd(Math.floor(window.innerWidth / 2 - 165), Math.floor(window.innerHeight / 2 - 115));
    }

    // ---- STAGE 2: Download Window -> Pet Glitches -> Disappears -> Reappears ----
    function startWisteriaBuddyDownload() {
      const dl = document.createElement("div");
      dl.className = "wb-download-win";
      dl.innerHTML = `
        <div class="wb-ad-popup__bar">
          <span>Downloading Wisteria_Buddy_Setup.exe...</span>
        </div>
        <div class="wb-download-win__body">
          <div class="wb-download-win__status" id="wbDlStatus">Connecting to kurizu.os/buddy...</div>
          <div class="wb-download-win__track"><div class="wb-download-win__fill" id="wbDlFill"></div></div>
          <div class="wb-download-win__meta"><span id="wbDlPct">0%</span><span>4.20 MB / 4.20 MB</span></div>
        </div>
      `;
      document.body.appendChild(dl);

      const fillEl = $("#wbDlFill", dl);
      const pctEl = $("#wbDlPct", dl);
      const statusEl = $("#wbDlStatus", dl);
      const stages = [
        [18, "Downloading Wisteria_Buddy_Setup.exe..."],
        [44, "Extracting assistant_core.dll..."],
        [72, "Hooking KURIZU.OS desktop..."],
        [94, "Waking up Wisteria..."],
        [100, "Installation complete!"]
      ];
      let pct = 0;
      const iv = window.setInterval(() => {
        pct = Math.min(100, pct + 7);
        if (fillEl) fillEl.style.width = pct + "%";
        if (pctEl) pctEl.textContent = pct + "%";
        for (const [mark, label] of stages) {
          if (pct >= mark && statusEl) statusEl.textContent = label;
        }
        if (pct >= 100) {
          clearInterval(iv);
          playSfx("pop");
          setTimeout(() => {
            dl.remove();
            // After download completes -> screen goes black -> BIOS boot -> TV turn-on -> Welcome -> Wisteria glitches & says hi!
            if (typeof window.__kurizuRunRebootSequence === "function") {
              window.__kurizuRunRebootSequence(() => {
                glitchPetThenStartIntro();
              });
            } else {
              glitchPetThenStartIntro();
            }
          }, 420);
        }
      }, 130);
    }

    function glitchPetThenStartIntro() {
      const petEl = $("#pet");
      if (petEl) {
        petEl.classList.add("is-kinito-glitch");
        playHorrorStatic(0.45, 0.08);
        setTimeout(() => {
          petEl.classList.remove("is-kinito-glitch");
          petEl.classList.add("is-kinito-vanished");
        }, 520);
        setTimeout(() => {
          petEl.classList.remove("is-kinito-vanished");
          petEl.classList.add("is-kinito-glitch");
          playSfx("pop");
        }, 1250);
        setTimeout(() => {
          petEl.classList.remove("is-kinito-glitch");
          startPetKinitoInterview(0);
        }, 1580);
      } else {
        startPetKinitoInterview(0);
      }
    }

    // ---- STAGE 3: App Tour (projects.exe -> Art Gallery -> Wiggly Paint) + Stroke Check + Good/Bad Endings ----
    function checkIfUserDrew(callback) {
      pendingDrawnCheck = callback;
      sendToWiggly({ type: "wisteria-check-drawn" });
      // Fallback timeout in case iframe didn't reply
      setTimeout(() => {
        if (pendingDrawnCheck === callback) {
          pendingDrawnCheck = null;
          callback(false);
        }
      }, 650);
    }

    function startAppTourPhase() {
      pinPetToLeftSide();
      typePetPrompt("first, let me show you some apps here in KURIZU.OS!! ♡", {
        waitClick: true,
        onNext: () => {
          hidePetPrompt();
          wisteriaHandOpenApp("work", () => {
            typePetPrompt("this is projects.exe! you can explore all of Kurizu's games, apps, and builds in here~", {
              waitClick: true,
              onNext: () => {
                hidePetPrompt();
                wisteriaHandCloseApp("work", () => {
                  wisteriaHandOpenApp("gallery", () => {
                    typePetPrompt("next is the Art Gallery! tons of pixel art, sketches, and sprites live in here~", {
                      waitClick: true,
                      onNext: () => {
                        hidePetPrompt();
                        wisteriaHandCloseApp("gallery", () => {
                          wisteriaHandOpenApp("wiggly", () => {
                            setTimeout(() => {
                              sendToWiggly({ type: "wisteria-clear" });
                              kinito.isDrawing = false;
                              typePetPrompt("and this is Wiggly Paint! you can draw here — why don't you try it? you can draw me if you want hehe~", {
                                waitClick: true,
                                onNext: () => askAreYouDoneDrawing(false)
                              });
                            }, 450);
                          });
                        }, { keepVisible: true });
                      }
                    });
                  });
                }, { keepVisible: true });
              }
            });
          });
        }
      });
    }

    function askAreYouDoneDrawing(waitingMore) {
      const q = waitingMore
        ? "take your time~ click Yes whenever you're done drawing!"
        : "are you done?";
      typePetPrompt(q, {
        onDone: () => {
          petControlsEl.innerHTML = `
            <button type="button" class="pet-kinito__btn" id="kPaintYesBtn">Yes</button>
            <button type="button" class="pet-kinito__btn pet-kinito__btn--ghost" id="kPaintNoBtn">No</button>
          `;
          $("#kPaintNoBtn", petControlsEl)?.addEventListener("click", () => {
            playSfx("pop");
            askAreYouDoneDrawing(true);
          });
          $("#kPaintYesBtn", petControlsEl)?.addEventListener("click", () => {
            playSfx("pop");
            checkIfUserDrew((drewSomething) => {
              if (!drewSomething) {
                // User didn't draw a single line!
                typePetPrompt("you didn't even draw anything?", {
                  angry: true,
                  waitClick: true,
                  onNext: () => {
                    typePetPrompt("you think i wouldn't know?", {
                      angry: true,
                      waitClick: true,
                      onNext: () => {
                        typePetPrompt("fine. i'll show you how to do it.", {
                          angry: true,
                          waitClick: true,
                          onNext: () => startCameraPermissionBranch(0)
                        });
                      }
                    });
                  }
                });
              } else {
                // User drew something -> roast their drawing -> Wisteria draws a cat -> "is it good?"
                typePetPrompt("...that doesn't look like me at all!! 💀", {
                  waitClick: true,
                  onNext: () => {
                    typePetPrompt("bro did you draw this with your elbows?! let me show you how to draw~", {
                      waitClick: true,
                      onNext: () => {
                        hidePetPrompt();
                        openDesktopWindow("wiggly");
                        sendToWiggly({ type: "wisteria-clear" });
                        setTimeout(() => {
                          sendToWiggly({ type: "wisteria-draw-animal", animal: "cat", tag: "v3_cat_done" });
                        }, 320);
                      }
                    });
                  }
                });
              }
            });
          });
        }
      });
    }

    function askIsCatGoodPrompt() {
      typePetPrompt("ta-da!! is it good?", {
        onDone: () => {
          petControlsEl.innerHTML = `
            <button type="button" class="pet-kinito__btn" id="kCatYesBtn">Yes</button>
            <button type="button" class="pet-kinito__btn pet-kinito__btn--ghost" id="kCatNoBtn">No</button>
          `;
          // GOOD ENDING!
          $("#kCatYesBtn", petControlsEl)?.addEventListener("click", () => {
            playSfx("pop");
            typePetPrompt("yay!! i'm so glad you like it!! ♡", {
              waitClick: true,
              onNext: () => {
                typePetPrompt("that's all for now! if you ever need me, just press the question mark (?) button on the bottom left — i'll still be right here~ ♡", {
                  waitClick: true,
                  onNext: () => {
                    kinito.sequenceActive = false;
                    kinito.isDrawing = false;
                    hidePetPrompt();
                    releasePetFromBuddy();
                  }
                });
              }
            });
          });
          // BAD ENDING: asks location -> searches location on the web -> Wobble Studio "ARE YOU ALONE?" -> 3D Room Jumpscare!
          $("#kCatNoBtn", petControlsEl)?.addEventListener("click", () => {
            playSfx("error");
            typePetPrompt("...no? you don't like my drawing?", {
              angry: true,
              waitClick: true,
              onNext: () => {
                typePetPrompt("okay then. let me ask you something else — can i know your location?", {
                  angry: true,
                  waitClick: true,
                  onNext: () => requestLocationAndSearchWebThenAlone()
                });
              }
            });
          });
        }
      });
    }

    function showLocationWebSearchThenAlone(locLines) {
      const queryText = (locLines && locLines.length) ? locLines.join(", ") : "near me";
      openDesktopWindow("kinitoSearch");
      if (searchInputEl) searchInputEl.value = "";
      if (searchBodyEl) searchBodyEl.innerHTML = `<div style="padding:18px;color:#555;font-size:13px;">Searching...</div>`;

      // Type the user's real location into the in-desktop search engine!
      let ci = 0;
      const iv = setInterval(() => {
        ci++;
        if (searchInputEl) searchInputEl.value = queryText.slice(0, ci);
        playVoiceBleep(true);
        if (ci >= queryText.length) {
          clearInterval(iv);
          if (searchBodyEl) {
            searchBodyEl.innerHTML = `
              <div style="padding:14px 16px;font-family:'Segoe UI',sans-serif;">
                <div style="font-size:11px;color:#70757a;margin-bottom:10px;">About 1 result (0.14 seconds)</div>
                <div style="margin-bottom:14px;">
                  <div style="font-size:12px;color:#202124;">maps.kurizu.os › locate</div>
                  <div style="font-size:17px;color:#1a0dab;font-weight:600;margin:2px 0;">${esc(queryText)} — Exact Location Found</div>
                  <div style="font-size:12.5px;color:#4d5156;">Coordinates locked. Active session detected at <strong>${esc(queryText)}</strong>.</div>
                </div>
                <div style="padding:10px 12px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:12px;">
                  <strong>Wisteria.exe:</strong> found you.
                </div>
              </div>
            `;
          }
          setTimeout(() => {
            // Close the search window with Wisteria's hand cursor, open Wobble Studio, and go DIRECTLY to "LOOK BEHIND YOU"!
            wisteriaHandCloseApp("kinitoSearch", () => {
              openDesktopWindow("wiggly");
              setTimeout(() => drawLookBehindYouFinale(), 350);
            });
          }, 2100);
        }
      }, 65);
    }

    function requestLocationAndSearchWebThenAlone() {
      hidePetPrompt();
      const goDirectToLookBehind = () => {
        openDesktopWindow("wiggly");
        setTimeout(() => drawLookBehindYouFinale(), 350);
      };
      if (!navigator.geolocation) {
        goDirectToLookBehind();
        return;
      }
      let settled = false;
      const runWithFallback = async () => {
        if (settled) return;
        settled = true;
        const lines = await resolveApproximateLocalityFallback();
        showLocationWebSearchThenAlone(lines);
      };
      const guard = setTimeout(async () => {
        if (settled) return;
        let st = "";
        try { if (navigator.permissions) st = (await navigator.permissions.query({ name: "geolocation" })).state; } catch (_) {}
        if (st === "denied") {
          settled = true;
          goDirectToLookBehind();
        } else {
          runWithFallback();
        }
      }, 4800);

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (settled) return;
          settled = true;
          clearTimeout(guard);
          const lines = await resolveAddressFromCoords(pos.coords.latitude, pos.coords.longitude);
          showLocationWebSearchThenAlone(lines);
        },
        async (err) => {
          if (settled) return;
          clearTimeout(guard);
          const isExplicitDeny = Boolean(err && err.code === 1 && !/network/i.test(err.message || ""));
          let st = "";
          try { if (navigator.permissions) st = (await navigator.permissions.query({ name: "geolocation" })).state; } catch (_) {}
          if (st === "denied" || (isExplicitDeny && st !== "granted")) {
            settled = true;
            goDirectToLookBehind();
            return;
          }
          runWithFallback();
        },
        { enableHighAccuracy: false, timeout: 4500, maximumAge: 300000 }
      );
    }

    function startCameraPermissionBranch(denyCount = 0) {
      const requestCam = async () => {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          handleCamDenied(denyCount + 1);
          return;
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
          const vid = document.createElement("video");
          vid.srcObject = stream;
          vid.muted = true;
          vid.playsInline = true;
          await vid.play();
          await new Promise((r) => setTimeout(r, 350));
          const c = document.createElement("canvas");
          c.width = 320;
          c.height = 240;
          c.getContext("2d").drawImage(vid, 0, 0, 320, 240);
          const dataUrl = c.toDataURL("image/jpeg", 0.86);
          stream.getTracks().forEach((tr) => tr.stop());

          // User ALLOWED camera -> Wisteria draws you on Wobble Studio!
          hidePetPrompt();
          openDesktopWindow("wiggly");
          sendToWiggly({ type: "wisteria-draw-image", src: dataUrl, tag: "user_cam_draw_done" });
        } catch (_) {
          handleCamDenied(denyCount + 1);
        }
      };

      if (denyCount === 0) {
        typePetPrompt("let me use your camera so i can see you and draw you!!", {
          onDone: () => {
            petControlsEl.innerHTML = `
              <button type="button" class="pet-kinito__btn" id="kCamAllowBtn">Allow Camera</button>
              <button type="button" class="pet-kinito__btn pet-kinito__btn--ghost" id="kCamDenyBtn">No</button>
            `;
            $("#kCamAllowBtn", petControlsEl)?.addEventListener("click", () => {
              hidePetPrompt();
              requestCam();
            });
            $("#kCamDenyBtn", petControlsEl)?.addEventListener("click", () => {
              handleCamDenied(1);
            });
          }
        });
      } else {
        requestCam();
      }
    }

    function handleCamDenied(strikes) {
      if (strikes === 1) {
        typePetPrompt("hey... why did you say no? open the camera.", {
          angry: true,
          onDone: () => {
            petControlsEl.innerHTML = `
              <button type="button" class="pet-kinito__btn" id="kCamRetry1">Open Camera</button>
              <button type="button" class="pet-kinito__btn pet-kinito__btn--ghost" id="kCamRefuse1">Refuse</button>
            `;
            $("#kCamRetry1", petControlsEl)?.addEventListener("click", () => startCameraPermissionBranch(1));
            $("#kCamRefuse1", petControlsEl)?.addEventListener("click", () => handleCamDenied(2));
          }
        });
      } else if (strikes === 2) {
        typePetPrompt("OPEN THE CAMERA. LET ME SEE YOUR FACE.", {
          angry: true,
          onDone: () => {
            petControlsEl.innerHTML = `
              <button type="button" class="pet-kinito__btn" id="kCamRetry2">Open Camera</button>
              <button type="button" class="pet-kinito__btn pet-kinito__btn--ghost" id="kCamRefuse2">Still No</button>
            `;
            $("#kCamRetry2", petControlsEl)?.addEventListener("click", () => startCameraPermissionBranch(2));
            $("#kCamRefuse2", petControlsEl)?.addEventListener("click", () => handleCamDenied(3));
          }
        });
      } else {
        // Still denied -> Wisteria decides to see you in person -> LOOK BEHIND YOU -> 3D Room Kill!
        typePetPrompt("fine. i'll just look at you myself.", {
          angry: true,
          waitClick: true,
          onNext: () => {
            hidePetPrompt();
            openDesktopWindow("wiggly");
            drawLookBehindYouFinale();
          }
        });
      }
    }

    function startRoastThenAreYouAlone() {
      const roasts = [
        `pfft— wait THAT'S what you look like, ${kinito.name || "bestie"}?! 😭`,
        "bro you look like you haven't slept since 2019... kinda iconic tho ngl",
        "anyway... hold on. i noticed something behind you."
      ];
      let idx = 0;
      const nextRoast = () => {
        if (idx >= roasts.length) {
          hidePetPrompt();
          openDesktopWindow("wiggly");
          sendToWiggly({
            type: "wisteria-horror-draw",
            lines: ["ARE YOU ALONE?"],
            bg: "#ffffff",
            color: "#111111",
            speedMs: 95,
            tag: "v2_are_you_alone_done",
          });
          return;
        }
        const line = roasts[idx++];
        typePetPrompt(line, {
          angry: idx === roasts.length,
          waitClick: true,
          onNext: nextRoast
        });
      };
      nextRoast();
    }

    function showAreYouAloneYesNo() {
      typePetPrompt("are you alone right now?", {
        angry: true,
        onDone: () => {
          petControlsEl.innerHTML = `
            <button type="button" class="pet-kinito__btn" id="kAloneYesBtn">Yes</button>
            <button type="button" class="pet-kinito__btn pet-kinito__btn--ghost" id="kAloneNoBtn">No</button>
          `;
          $("#kAloneYesBtn", petControlsEl)?.addEventListener("click", () => {
            hidePetPrompt();
            requestRealGeolocationAndFinish();
          });
          $("#kAloneNoBtn", petControlsEl)?.addEventListener("click", () => {
            typePetPrompt("liar. i checked.", {
              angry: true,
              waitClick: true,
              onNext: () => {
                hidePetPrompt();
                drawLookBehindYouFinale();
              }
            });
          });
        }
      });
    }

    function startPetKinitoInterview(step = 0) {
      if (!petPromptEl || !petQEl || !petControlsEl) return;
      kinito.sequenceActive = true;
      kinito.step = step;

      if (step === 0) {
        typePetPrompt("hi!! i'm wisteria! what is your name?", {
          onDone: () => {
            petControlsEl.innerHTML = `
              <form class="pet-kinito__form" id="petKinitoForm" autocomplete="off">
                <input type="text" class="pet-kinito__inp" id="petKinitoInp" maxlength="32" aria-label="What is your name?" placeholder="your name..." required>
                <button type="submit" class="pet-kinito__btn">Send</button>
              </form>
            `;
            const form = $("#petKinitoForm", petControlsEl);
            const inp = $("#petKinitoInp", petControlsEl);
            form?.addEventListener("submit", (e) => {
              e.preventDefault();
              const val = (inp?.value || "").trim();
              if (!val) return;
              playSfx("pop");
              kinito.name = val;
              localStorage.setItem("wisteria_kinito_name", val);
              kinito.met = true;
              localStorage.setItem("wisteria_kinito_met", "1");
              startPetKinitoInterview(1);
            });
            setTimeout(() => inp?.focus(), 40);
          }
        });
      } else if (step === 1) {
        const introLines = [
          `nice to meet you, ${kinito.name}!! ♡`,
          "i'm your new desktop assistant! i'm here to help and guide you around KURIZU.OS~",
          "i can open apps, draw with you, play games, and so much more!!",
          `i'd love to get to know more about you, ${kinito.name}~`
        ];
        let li = 0;
        const nextLine = () => {
          if (li >= introLines.length) {
            startAppTourPhase();
            return;
          }
          typePetPrompt(introLines[li++], {
            waitClick: true,
            onNext: nextLine
          });
        };
        nextLine();
      }
    }

    function renderKinitoWorld() {}
    window.__startPetKinitoInterview = () => startWisteriaBuddyAdSequence();
    window.__openKinitoWizard = () => startWisteriaBuddyAdSequence();
    window.__renderKinitoWorld = renderKinitoWorld;
    window.__interceptKinitoWorldClose = () => false;

    function spawnKinitoUacPopup() {}
    function triggerWisteriaDeleteMeltdown() {
      if (blackoutEl && stareImgEl) {
        stareImgEl.hidden = false;
        blackoutEl.hidden = false;
        playHorrorStatic(2.2, 0.14);
        setTimeout(() => {
          stareImgEl.hidden = true;
          blackoutEl.hidden = true;
          petSay("you can't delete me.", 4200);
        }, 2200);
      }
    }
    window.__triggerWisteriaDeleteMeltdown = triggerWisteriaDeleteMeltdown;

    // Rare Ambient Occurrence on the Desktop (~15% chance after ~65s, or launch manually via Terminal: `launch wisteriabuddy`)
    window.setTimeout(() => {
      if (kinito.autoWizardDone || isUserBusyInGame()) return;
      kinito.autoWizardDone = true;
      if (!kinito.met && Math.random() < 0.15) {
        startWisteriaBuddyAdSequence();
      }
    }, 65000);

    window.__kinitoTest = {
      startAd: () => startWisteriaBuddyAdSequence(),
      startPet: (s = 0) => startPetKinitoInterview(s),
      appTour: () => startAppTourPhase(),
      camBranch: () => startCameraPermissionBranch(0),
      roomKill: () => window.KurizuRoomSim?.triggerWisteriaHorror?.(),
    };
  })();

  /* ============================================================
     VINTAGE OS BIOS BOOT SEQUENCE + CRT TV TURN-ON + WELCOME
     (Triggered automatically as a forced PC reboot after Wisteria Buddy downloads!)
     ============================================================ */
  (() => {
    const bootEl = $("#osBootScreen");
    if (!bootEl) return;
    const crtEl = $("#osBootCrt");
    const blocksEl = $("#osBootBlocks");
    const memEl = $("#osBootMem");
    const readyEl = $("#osBootReady");
    const rows = Array.from(bootEl.querySelectorAll("[data-brow]"));
    const tvOverlay = document.getElementById("crtTvOnOverlay");
    const welcomeEl = document.getElementById("osWelcomeScreen");
    const welcomeSub = document.getElementById("osWelcomeSub");

    let bootCtx = null;
    let running = false;
    let finished = false;
    let welcomeFinished = false;
    let welcomeTimer = null;
    let onRebootDone = null;
    const timers = [];

    function getBootAudio() {
      try {
        if (!bootCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) bootCtx = new AC();
        }
        if (bootCtx && bootCtx.state === "suspended") {
          bootCtx.resume().catch(() => {});
        }
        return bootCtx;
      } catch (_) { return null; }
    }

    function playCrtPowerOn() {
      const ac = getBootAudio();
      if (!ac || ac.state !== "running") return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(62, now + 0.18);
        g.gain.setValueAtTime(0.09, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g); g.connect(ac.destination);
        osc.start(now); osc.stop(now + 0.24);
      } catch (_) {}
    }

    function playPostBeep() {
      const ac = getBootAudio();
      if (!ac || ac.state !== "running") return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(920, now);
        g.gain.setValueAtTime(0.085, now);
        g.gain.setValueAtTime(0.085, now + 0.09);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
        osc.connect(g); g.connect(ac.destination);
        osc.start(now); osc.stop(now + 0.14);
      } catch (_) {}
    }

    function playDriveTick(freq = 210) {
      const ac = getBootAudio();
      if (!ac || ac.state !== "running") return;
      try {
        const now = ac.currentTime;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.032);
        g.gain.setValueAtTime(0.065, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.038);
        osc.connect(g); g.connect(ac.destination);
        osc.start(now); osc.stop(now + 0.042);
      } catch (_) {}
    }

    function playRetroStartupChime() {
      const ac = getBootAudio();
      if (!ac || ac.state !== "running") return;
      try {
        const now = ac.currentTime;
        const notes = [622.25, 783.99, 932.33, 1174.66, 1244.51];
        notes.forEach((hz, i) => {
          const t0 = now + i * 0.075;
          const osc = ac.createOscillator();
          const g = ac.createGain();
          osc.type = i >= 3 ? "sine" : "triangle";
          osc.frequency.setValueAtTime(hz, t0);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.linearRampToValueAtTime(0.085, t0 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.72);
          osc.connect(g); g.connect(ac.destination);
          osc.start(t0); osc.stop(t0 + 0.75);
        });
      } catch (_) {}
    }

    function playTvTurnOnSfx() {
      const ac = getBootAudio();
      if (!ac || ac.state !== "running") return;
      try {
        const now = ac.currentTime;
        const bufLen = Math.floor(ac.sampleRate * 0.18);
        const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) {
          const env = Math.exp(-i / (ac.sampleRate * 0.042));
          data[i] = (Math.random() * 2 - 1) * env;
        }
        const noise = ac.createBufferSource();
        noise.buffer = buf;
        const bp = ac.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(1600, now);
        bp.Q.value = 1.4;
        const ng = ac.createGain();
        ng.gain.setValueAtTime(0.11, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        noise.connect(bp); bp.connect(ng); ng.connect(ac.destination);
        noise.start(now);

        const sub = ac.createOscillator();
        const sg = ac.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(115, now + 0.04);
        sub.frequency.exponentialRampToValueAtTime(42, now + 0.28);
        sg.gain.setValueAtTime(0.12, now + 0.04);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        sub.connect(sg); sg.connect(ac.destination);
        sub.start(now + 0.04); sub.stop(now + 0.32);

        const whine = ac.createOscillator();
        const wg = ac.createGain();
        whine.type = "sine";
        whine.frequency.setValueAtTime(4200, now + 0.08);
        whine.frequency.exponentialRampToValueAtTime(11800, now + 0.24);
        wg.gain.setValueAtTime(0.0001, now + 0.08);
        wg.gain.linearRampToValueAtTime(0.022, now + 0.16);
        wg.gain.exponentialRampToValueAtTime(0.0004, now + 0.72);
        whine.connect(wg); wg.connect(ac.destination);
        whine.start(now + 0.08); whine.stop(now + 0.74);
      } catch (_) {}
    }

    function setBlocks(filled) {
      if (!blocksEl) return;
      const total = 12;
      const n = Math.max(0, Math.min(total, filled));
      blocksEl.textContent = "■".repeat(n) + "□".repeat(total - n);
    }

    function finishWelcome() {
      if (welcomeFinished) return;
      welcomeFinished = true;
      if (welcomeTimer) clearTimeout(welcomeTimer);
      const cb = onRebootDone;
      onRebootDone = null;
      running = false;
      if (welcomeEl) {
        welcomeEl.classList.add("is-done");
        setTimeout(() => {
          welcomeEl.hidden = true;
          if (cb) cb();
        }, 480);
      } else if (cb) {
        cb();
      }
    }

    welcomeEl?.addEventListener("click", () => { if (running) finishWelcome(); });

    function finishBoot() {
      if (finished) return;
      finished = true;
      timers.forEach((t) => clearTimeout(t));
      timers.length = 0;

      bootEl.classList.add("is-tv-collapse");
      if (tvOverlay) {
        tvOverlay.hidden = false;
        tvOverlay.classList.remove("is-active");
      }
      if (welcomeEl) {
        welcomeEl.hidden = false;
        welcomeEl.classList.remove("is-done");
        if (welcomeSub) welcomeSub.textContent = "Loading your personal settings...";
      }

      setTimeout(() => {
        bootEl.hidden = true;
        if (tvOverlay) {
          void tvOverlay.offsetWidth;
          tvOverlay.classList.add("is-active");
        }
        document.body.classList.add("is-tv-warmup");
        playTvTurnOnSfx();
      }, 170);

      setTimeout(() => {
        if (tvOverlay) {
          tvOverlay.classList.remove("is-active");
          tvOverlay.hidden = true;
        }
        document.body.classList.remove("is-tv-warmup");
        if (welcomeSub) welcomeSub.textContent = "Preparing your desktop...";
      }, 1050);

      welcomeTimer = setTimeout(() => {
        finishWelcome();
      }, 2550);
    }

    bootEl.addEventListener("click", () => { if (running && !finished) finishBoot(); });
    window.addEventListener("keydown", (e) => {
      if (!running) return;
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!finished) finishBoot();
        else finishWelcome();
      }
    });

    function runRebootSequence(onComplete) {
      if (running) return;
      running = true;
      finished = false;
      welcomeFinished = false;
      onRebootDone = onComplete || null;
      timers.forEach((t) => clearTimeout(t));
      timers.length = 0;

      // Audio is already unlocked from clicking OK on Wisteria Buddy!
      const ac = getBootAudio();
      if (ac && ac.state === "suspended") ac.resume().catch(() => {});

      bootEl.classList.remove("is-done", "is-tv-collapse");
      if (memEl) memEl.textContent = "0";
      setBlocks(0);
      rows.forEach((r) => { r.hidden = true; });
      if (readyEl) readyEl.hidden = true;
      if (crtEl) crtEl.hidden = true;

      // Step 1: Sudden pitch-black reboot cut (pauses desktop BGM)
      try { pause(); } catch (_) {}
      bootEl.style.background = "#000000";
      bootEl.hidden = false;

      // Step 2: 550ms pitch black -> full phosphor-pink CRT BIOS boot + SFX -> TV turn-on -> Welcome -> Wisteria glitches!
      timers.push(setTimeout(() => {
        bootEl.style.background = "";
        if (crtEl) crtEl.hidden = false;
        playCrtPowerOn();
        setTimeout(playPostBeep, 100);
        let mem = 0;
        const memStep = setInterval(() => {
          mem = Math.min(65553, mem + 8192);
          if (memEl) memEl.textContent = String(mem);
          playDriveTick(240 + (mem / 65553) * 140);
          if (mem >= 65553) clearInterval(memStep);
        }, 48);
      }, 550));

      rows.forEach((row, idx) => {
        timers.push(setTimeout(() => {
          row.hidden = false;
          setBlocks((idx + 1) * 2);
          playDriveTick(180 + idx * 24);
        }, 1020 + idx * 220));
      });

      timers.push(setTimeout(() => {
        if (readyEl) readyEl.hidden = false;
        playRetroStartupChime();
      }, 2510));

      timers.push(setTimeout(() => {
        finishBoot();
      }, 3310));
    }

    window.__kurizuRunRebootSequence = runRebootSequence;
  })();

})();
