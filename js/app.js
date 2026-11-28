import { sections, models, SHOP_URL, WHATSAPP_URL } from "./catalog.js";
import { GlbViewer } from "./viewer.js";
import { initCursorFire } from "./cursor-fire.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const pad = (value) => String(value).padStart(2, "0");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const PAGE_SIZE = 16;
const sectionById = new Map(sections.map((section) => [section.id, section]));
const modelById = new Map(models.map((model) => [model.id, model]));
const productSections = sections.filter((section) => !section.quote);

const stage = $("#stage");
const canvas = $("#glbCanvas");
const modelGrid = $("#modelGrid");
const filters = $("#filters");
const stageAlert = $("#stageAlert");
const stageAlertText = $("#stageAlertText");
const stageFallback = $("#stageFallback");
const loaderText = $("#loaderText");
const loaderBar = $("#loaderBar");
const toastEl = $("#toast");
const modelsStatus = $("#modelsStatus");
const btnMore = $("#btnMore");
const samples = $("#samples");
const samplesRail = $("#samplesRail");
const samplesLabel = $("#samplesLabel");
const vmenuList = $("#vmenuList");

/* La única cacha modelada en Blender se muestra en 3D; el resto, como tarjeta. */
const GLB_BY_MODEL = { "cacha-204": "assets/models/cachas.glb" };

const glbFor = (model) => (model && (GLB_BY_MODEL[model.id] || model.glb)) || "";

const firstWithModel = models.find((model) => glbFor(model));
let activeId = (firstWithModel || models[0] || {}).id || null;
let activeFilter = "all";
let limit = PAGE_SIZE;
let toastTimer = null;
let lastSectionId = (modelById.get(activeId) || {}).section || null;

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

/* ------------------------------------------------------------------
   Utilidades de UI
   ------------------------------------------------------------------ */
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 3600);
}

function scrollToVitrina() {
  $("#vitrina").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
}

/* ------------------------------------------------------------------
   Visor
   ------------------------------------------------------------------ */
const viewer = new GlbViewer(canvas, {
  scene: true,
  groundFraction: window.matchMedia("(max-width: 780px)").matches ? 0.72 : 0.76,
  fitMargin: 1.15,
  phi: 1.2,
  onStatus(state, progress) {
    stage.dataset.state = state;
    if (state === "loading") {
      stageAlert.hidden = true;
      loaderText.textContent = "Cargando modelo…";
      loaderBar.style.width = `${Math.max(8, Math.round(progress * 100))}%`;
    }
  },
  onError(message) {
    stage.dataset.state = viewer.model ? "ready" : "error";
    stageAlert.hidden = false;
    stageAlertText.textContent = message;
    toast(message);
  },
  onReady(meta) {
    // Las muestras son fotos planas: el giro automático no aporta nada.
    const isPhoto = meta.source === "photo";
    const button = $("#btn360");
    button.disabled = isPhoto;
    button.setAttribute("aria-disabled", String(isPhoto));
    button.title = isPhoto ? "Muestra en foto: sin giro automático" : "Rotación automática 360°";
  },
});

const supported = viewer.init();

if (!supported) {
  stage.dataset.state = "error";
  stageFallback.hidden = false;
  canvas.style.display = "none";
}

/* ------------------------------------------------------------------
   Selección de pieza
   ------------------------------------------------------------------ */
function indexOfModel(id) {
  return models.findIndex((model) => model.id === id);
}

function syncPieceCopy() {
  const model = modelById.get(activeId);
  if (!model) return;
  const section = sectionById.get(model.section) || sections[0];
  stage.dataset.model = model.id;
  stage.setAttribute("aria-label", `${model.name} · ${section.name}`);
}

const SAMPLES_WINDOW = 26;

/** Muestras de la misma colección que la pieza en el visor. */
function renderSamples() {
  if (!samples || !samplesRail) return;

  const model = modelById.get(activeId);
  if (model) lastSectionId = model.section;
  const section = sectionById.get(lastSectionId);
  if (!section) {
    samples.hidden = true;
    return;
  }

  const list = models.filter((item) => item.section === section.id);
  if (list.length < 2) {
    samples.hidden = true;
    return;
  }

  const currentIndex = model ? list.findIndex((item) => item.id === model.id) : -1;
  const start = currentIndex < 0
    ? 0
    : Math.max(0, Math.min(currentIndex - Math.floor(SAMPLES_WINDOW / 2), list.length - SAMPLES_WINDOW));
  const window_ = list.slice(start, start + SAMPLES_WINDOW);

  samples.hidden = false;
  samplesLabel.textContent = `${section.name} · ${list.length} piezas`;
  samplesRail.innerHTML = window_
    .map(
      (item) => `
      <button class="sample" type="button" data-id="${item.id}" aria-current="${item.id === activeId}"
        aria-label="Ver ${escapeHtml(item.name)} en el visor">
        <img src="assets/img/recortes/${item.id}.webp" data-fallback="${item.image}" alt=""
          loading="lazy" decoding="async" />
      </button>`
    )
    .join("");

  const active = samplesRail.querySelector('[aria-current="true"]');
  if (active) {
    samplesRail.scrollLeft = Math.max(
      0,
      active.offsetLeft - samplesRail.clientWidth / 2 + active.clientWidth / 2
    );
  }
}

/* ------------------------------------------------------------------
   Menú de colecciones del visor (lado derecho del expositor)
   ------------------------------------------------------------------ */
const SECTION_SHORT = {
  marcas: "Marcas",
  cachas: "Cachas",
  hebillas: "Hebillas",
  equinas: "Equinas",
};

function renderViewerMenu() {
  if (!vmenuList) return;
  vmenuList.innerHTML = productSections
    .map(
      (section, index) => `
      <li>
        <button class="vmenu__item" type="button" data-section="${section.id}"
          aria-pressed="false" title="${escapeHtml(section.name)}">
          <span class="vmenu__index">${pad(index + 1)}</span>
          <span class="vmenu__label">${escapeHtml(section.name)}</span>
          <span class="vmenu__short">${escapeHtml(SECTION_SHORT[section.id] || section.name)}</span>
        </button>
      </li>`
    )
    .join("");

  vmenuList.addEventListener("click", (event) => {
    const button = event.target.closest(".vmenu__item");
    if (!button) return;
    showSection(button.dataset.section);
  });
}

function syncViewerMenu() {
  if (!vmenuList) return;
  const model = modelById.get(activeId);
  const current = model ? model.section : null;
  $$(".vmenu__item", vmenuList).forEach((item) => {
    item.setAttribute("aria-pressed", String(item.dataset.section === current));
  });
}

/** Cambia la colección que se ve en el visor. */
function showSection(sectionId) {
  if (!sectionById.has(sectionId)) return;
  const model = modelById.get(activeId);
  if (model && model.section === sectionId) {
    syncViewerMenu();
    return;
  }
  const first = models.find((item) => item.section === sectionId);
  if (first) selectModel(first.id);
}

function selectModel(id, { scroll = false } = {}) {
  const model = modelById.get(id);
  if (!model) return;

  activeId = model.id;
  syncPieceCopy();
  renderSamples();
  syncViewerMenu();

  $$(".card").forEach((card) => {
    card.dataset.active = String(card.dataset.id === model.id);
  });

  const section = sectionById.get(model.section);
  if (supported) {
    viewer.setModel({
      url: glbFor(model),
      preset: section ? section.preset : "brand",
      image: `assets/img/recortes/${model.id}.webp`,
      name: model.name,
    });
  }
  if (scroll) scrollToVitrina();
}

function revealExternal() {
  activeId = null;
  delete stage.dataset.model;
  stage.removeAttribute("aria-label");
  $$(".card").forEach((card) => { card.dataset.active = "false"; });
  renderSamples();
  syncViewerMenu();
}

function stepModel(direction) {
  if (!models.length) return;
  const current = activeId ? indexOfModel(activeId) : -1;
  const next = (current + direction + models.length) % models.length;
  selectModel(models[next].id);
}

function loadExternalFile(file) {
  if (!file) return;
  if (!/\.(glb|gltf)$/i.test(file.name)) {
    toast("Formato no compatible. Usa un archivo .glb o .gltf");
    return;
  }
  revealExternal(file.name.replace(/\.(glb|gltf)$/i, ""));
  viewer.loadFromFile(file);
  scrollToVitrina();
}

/* ------------------------------------------------------------------
   Render: colecciones
   ------------------------------------------------------------------ */
function renderCollections() {
  $("#collections").innerHTML = sections
    .map((section, index) => {
      const meta = section.quote
        ? "Cotización por WhatsApp"
        : `${section.total} piezas · Ver colección`;
      const target = section.quote ? "" : ' target="_blank" rel="noopener"';
      return `
      <article class="collection reveal" style="--d:${index * 0.05}s">
        <a class="collection__link" href="${section.href}"${target}>
          <img class="collection__img" src="${section.cover}" alt="${escapeHtml(section.name)}" loading="lazy" />
          <span class="collection__content">
            <span class="collection__index">${pad(index + 1)}</span>
            <span class="collection__name">${escapeHtml(section.name)}</span>
            <span class="collection__en">${escapeHtml(section.en)}</span>
            <span class="collection__meta">${escapeHtml(meta)} →</span>
          </span>
        </a>
      </article>`;
    })
    .join("");
}

/* ------------------------------------------------------------------
   Render: filtros y grid
   ------------------------------------------------------------------ */
function renderFilters() {
  const chips = [
    `<button class="chip" type="button" data-filter="all" aria-pressed="true">Todos <span>${pad(models.length)}</span></button>`,
    ...productSections.map(
      (section) =>
        `<button class="chip" type="button" data-filter="${section.id}" aria-pressed="false">${escapeHtml(section.name)} <span>${pad(section.total)}</span></button>`
    ),
  ];
  filters.innerHTML = chips.join("");
}

function currentList() {
  return activeFilter === "all" ? models : models.filter((model) => model.section === activeFilter);
}

function renderGrid() {
  const list = currentList();
  const visible = list.slice(0, limit);

  modelGrid.innerHTML = visible
    .map((model, index) => {
      const section = sectionById.get(model.section);
      return `
      <article class="card" data-id="${model.id}" data-active="${model.id === activeId}" style="--i:${index % 16}">
        <button class="card__hit" type="button" aria-pressed="${model.id === activeId}"
          aria-label="Ver ${escapeHtml(model.name)} en el visor 3D">
          <span class="card__art">
            <img class="card__photo" src="${model.image}" alt="${escapeHtml(model.name)} — ${escapeHtml(section ? section.name : "")}"
              loading="${index < 4 ? "eager" : "lazy"}" decoding="async" />
            <span class="card__index">${pad(index + 1)}</span>
            <span class="card__flag"><i></i>En vitrina</span>
            <span class="card__hint">Ver en el visor</span>
          </span>
        </button>
        <div class="card__body">
          <div class="card__text">
            <span class="card__name">${escapeHtml(model.name)}</span>
            <span class="card__cat">${escapeHtml(section ? section.name : "")}</span>
          </div>
          <div class="card__meta">
            <span class="card__price">${escapeHtml(model.price || "Cotizar")}</span>
            <a class="card__link" href="${model.url}" target="_blank" rel="noopener"
              aria-label="Abrir ${escapeHtml(model.name)} en la tienda">↗</a>
          </div>
        </div>
      </article>`;
    })
    .join("");

  const shown = Math.min(limit, list.length);
  modelsStatus.textContent = `Mostrando ${shown} de ${list.length}`;
  btnMore.hidden = shown >= list.length;
  $("#modelsCount").textContent = String(models.length);
  observeReveals();
}

function applyFilter(id) {
  activeFilter = id;
  limit = PAGE_SIZE;
  $$(".chip[data-filter]", filters).forEach((chip) => {
    chip.setAttribute("aria-pressed", String(chip.dataset.filter === id));
  });
  renderGrid();
}

/* ------------------------------------------------------------------
   Reveal on scroll
   ------------------------------------------------------------------ */
const revealObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-in");
        revealObserver.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.1, rootMargin: "0px 0px -6% 0px" }
);

function observeReveals() {
  const viewport = window.innerHeight;
  $$(".reveal:not(.is-in)").forEach((element) => {
    const rect = element.getBoundingClientRect();
    // Si ya está a la vista (salto por ancla o carga de imágenes) no se anima.
    if (rect.top < viewport * 0.94 && rect.bottom > 0) {
      element.classList.add("is-in");
      return;
    }
    revealObserver.observe(element);
  });
}

/* ------------------------------------------------------------------
   Eventos
   ------------------------------------------------------------------ */
function bindUI() {
  document.addEventListener("click", (event) => {
    const hit = event.target.closest(".card__hit");
    if (hit) {
      selectModel(hit.closest(".card").dataset.id, { scroll: true });
      return;
    }

    const step = event.target.closest("#btnPrev, #btnNext");
    if (step) {
      stepModel(step.id === "btnNext" ? 1 : -1);
      return;
    }

    const sample = event.target.closest(".sample");
    if (sample) {
      selectModel(sample.dataset.id);
      return;
    }

    const photo = event.target.closest(".gallery__item");
    if (photo) {
      openLightbox(photo.dataset.photo || "", photo.dataset.title || "", "photo");
      return;
    }

    const filter = event.target.closest(".chip[data-filter]");
    if (filter) {
      applyFilter(filter.dataset.filter);
    }
  });

  modelGrid.addEventListener(
    "error",
    (event) => {
      if (event.target.tagName === "IMG") event.target.classList.add("is-broken");
    },
    true
  );

  // Si todavía no hay recorte, la muestra usa la foto original.
  samplesRail.addEventListener(
    "error",
    (event) => {
      const img = event.target;
      if (img.tagName !== "IMG") return;
      const fallback = img.dataset.fallback;
      if (fallback && img.src !== fallback) {
        img.dataset.fallback = "";
        img.src = fallback;
      }
    },
    true
  );

  btnMore.addEventListener("click", () => {
    limit += PAGE_SIZE;
    renderGrid();
  });

  $("#btn360").addEventListener("click", (event) => {
    const button = event.currentTarget;
    if (!supported) return;
    const next = button.getAttribute("aria-pressed") !== "true";
    button.setAttribute("aria-pressed", String(next));
    viewer.setAutoRotate(next);
    stage.classList.add("has-interacted");
  });

  $("#btnReset").addEventListener("click", () => viewer.resetView());

  document.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (!$("#lightbox").hidden) return;
    if (event.key === "ArrowLeft") stepModel(-1);
    if (event.key === "ArrowRight") stepModel(1);
  });

  let dragDepth = 0;
  stage.addEventListener("dragenter", (event) => {
    event.preventDefault();
    dragDepth += 1;
    stage.classList.add("is-dragging");
  });
  stage.addEventListener("dragover", (event) => event.preventDefault());
  stage.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) stage.classList.remove("is-dragging");
  });
  stage.addEventListener("drop", (event) => {
    event.preventDefault();
    dragDepth = 0;
    stage.classList.remove("is-dragging");
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    loadExternalFile(file);
  });
}

/* ------------------------------------------------------------------
   Navegación
   ------------------------------------------------------------------ */
function bindNavigation() {
  const topbar = $("#topbar");
  const nav = $("#nav");
  const navToggle = $("#navToggle");

  const onScroll = () => topbar.classList.toggle("is-scrolled", window.scrollY > 24);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  navToggle.addEventListener("click", () => {
    const open = navToggle.getAttribute("aria-expanded") !== "true";
    navToggle.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  });

  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      navToggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
    }
  });

  // Anclas con desplazamiento fijo para que la barra no tape los títulos.
  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute("href").slice(1);
    if (!id || id === "top") return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    const top = target.getBoundingClientRect().top + window.scrollY - 84;
    window.scrollTo({ top: Math.max(top, 0), behavior: reduceMotion ? "auto" : "smooth" });
    history.replaceState(null, "", `#${id}`);
  });

  const links = $$(".nav__link");
  const targets = links
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        links.forEach((link) =>
          link.classList.toggle("is-active", link.getAttribute("href") === `#${entry.target.id}`)
        );
      }
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  targets.forEach((target) => observer.observe(target));
}

/* ------------------------------------------------------------------
   Video / lightbox
   ------------------------------------------------------------------ */
function youtubeId(url) {
  const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
  return match ? match[1] : "";
}

function vimeoId(url) {
  const match = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return match ? match[1] : "";
}

function openLightbox(src, title, kind = "") {
  const frame = $("#lightboxFrame");
  const lightbox = $("#lightbox");
  frame.classList.remove("lightbox__frame--photo");
  frame.innerHTML = "";

  const isPhoto = kind === "photo" || /\.(jpe?g|png|webp|avif|gif|svg)$/i.test(src || "");

  if (isPhoto) {
    frame.classList.add("lightbox__frame--photo");
    frame.innerHTML = `
      <img class="lightbox__img" src="${src}" alt="${escapeHtml(title || "")}" />
      ${title ? `<p class="lightbox__caption">${escapeHtml(title)}</p>` : ""}`;
  } else if (!src) {
    frame.innerHTML = `
      <div class="lightbox__slot">
        <strong>${escapeHtml(title || "Espacio para video")}</strong>
        <p>Esta pieza está lista para tu material. Añade la URL del video en el atributo
        <code>data-video</code> de la tarjeta (YouTube, Vimeo o un archivo MP4).</p>
      </div>`;
  } else if (youtubeId(src)) {
    frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${youtubeId(src)}?autoplay=1&rel=0"
      title="${escapeHtml(title)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  } else if (vimeoId(src)) {
    frame.innerHTML = `<iframe src="https://player.vimeo.com/video/${vimeoId(src)}?autoplay=1"
      title="${escapeHtml(title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  } else {
    frame.innerHTML = `<video src="${src}" controls autoplay playsinline></video>`;
  }

  lightbox.hidden = false;
  document.body.style.overflow = "hidden";
  $("#lightboxClose").focus();
}

function closeLightbox() {
  $("#lightbox").hidden = true;
  $("#lightboxFrame").innerHTML = "";
  document.body.style.overflow = "";
}

function bindMedia() {
  $$("[data-video]").forEach((card) => {
    if (!/^(ARTICLE|FIGURE|DIV)$/.test(card.tagName)) return;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    const activate = () => openLightbox(card.dataset.video || "", card.dataset.title || "");
    card.addEventListener("click", (event) => {
      if (event.target.closest("a")) return;
      activate();
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        activate();
      }
    });
  });

  $("#lightboxClose").addEventListener("click", closeLightbox);
  $("#lightbox").addEventListener("click", (event) => {
    if (event.target.id === "lightbox") closeLightbox();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("#lightbox").hidden) closeLightbox();
  });
}

/* ------------------------------------------------------------------
   Newsletter
   ------------------------------------------------------------------ */
function bindNewsletter() {
  const form = $("#newsletterForm");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("#newsletterEmail");
    const value = input.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      input.focus();
      toast("Escribe un correo válido para continuar.");
      return;
    }
    form.reset();
    toast("Solicitud registrada. Te escribiremos con el próximo lanzamiento.");
  });
}

/* ------------------------------------------------------------------
   Enlaces externos y deep links
   ------------------------------------------------------------------ */
function bindLinks() {
  if (SHOP_URL) {
    $$(".shop-link").forEach((link) => {
      link.href = SHOP_URL;
      link.target = "_blank";
      link.rel = "noopener";
    });
  }
  if (WHATSAPP_URL) {
    $$(".whatsapp-link").forEach((link) => {
      link.href = WHATSAPP_URL;
      link.target = "_blank";
      link.rel = "noopener";
    });
  }
  $$("[data-collection]").forEach((link) => {
    const section = sectionById.get(link.dataset.collection);
    if (section) {
      link.href = section.href;
      link.target = "_blank";
      link.rel = "noopener";
    }
  });
}

function bindDeepLink() {
  const params = new URLSearchParams(window.location.search);
  const glb = params.get("glb");
  const modelId = params.get("model");
  const sectionId = params.get("section");

  if (glb) {
    revealExternal("Modelo desde URL");
    if (supported) viewer.setModel({ url: glb });
    return;
  }
  if (modelId && modelById.has(modelId)) {
    selectModel(modelId, { scroll: Boolean(params.get("scroll")) });
    return;
  }
  if (sectionId && sectionById.has(sectionId)) {
    applyFilter(sectionId);
  }
  if (activeId) selectModel(activeId);
}

/* ------------------------------------------------------------------
   Arranque
   ------------------------------------------------------------------ */
renderCollections();
renderFilters();
renderGrid();
renderViewerMenu();
syncViewerMenu();
bindUI();
bindNavigation();
bindMedia();
bindNewsletter();
bindLinks();
bindDeepLink();
observeReveals();
initCursorFire();
window.addEventListener("load", observeReveals);
let revealTimer = null;
window.addEventListener(
  "scroll",
  () => {
    clearTimeout(revealTimer);
    revealTimer = window.setTimeout(observeReveals, 220);
  },
  { passive: true }
);

$("#year").textContent = new Date().getFullYear();

if (supported) {
  let stageVisible = true;
  const syncActive = () => viewer.setActive(stageVisible && !document.hidden);

  $("#btn360").setAttribute("aria-pressed", String(viewer.autoRotateEnabled && !viewer.reducedMotion));

  const stageObserver = new IntersectionObserver(
    (entries) => {
      stageVisible = entries[0] ? entries[0].isIntersecting : true;
      syncActive();
    },
    { threshold: 0.05 }
  );
  stageObserver.observe(stage);

  document.addEventListener("visibilitychange", syncActive);
}
