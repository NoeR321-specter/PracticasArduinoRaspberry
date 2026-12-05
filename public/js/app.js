import { loadProjectCatalog } from './projects.js';
import { createMissingSchematicSvg } from './schematics.js';
import { renderCodeWithLineNumbers, renderSimpleMarkdown } from './syntax.js';
import { initHardwareScene3D } from './scene3d.js';
import { PicoWController } from './pico-repl.js';
import { flashMega2560 } from './mega-uploader.js';
import { buildInstitutionalReportDocx, loadImageForDocx } from './docx-report.js';

// ============================================================================
// REFERENCIAS AL DOM
// ============================================================================

const body = document.body;
const canvas3d = document.getElementById('webgl-canvas');
const homeStage = document.getElementById('home-3d-stage');
const platformMenu = document.getElementById('platform-menu');
const boardInspectHud = document.getElementById('board-inspect-hud');
const labWorkspace = document.getElementById('lab-workspace');

// Tarjetas inferiores y selectores de plataforma
const countArduino = document.getElementById('count-arduino');
const countRaspberry = document.getElementById('count-raspberry');
const platformCards = document.querySelectorAll('[data-select-platform]');
const switchPills = document.querySelectorAll('[data-switch-platform]');

// Menú desplegable 3D
const menuBadge = document.getElementById('menu-platform-badge');
const menuTitle = document.getElementById('menu-platform-title');
const menuDesc = document.getElementById('menu-platform-desc');
const menuSpecs = document.getElementById('menu-platform-specs');
const menuSearch = document.getElementById('menu-search');
const menuCounter = document.getElementById('menu-project-counter');
const menuProjectList = document.getElementById('menu-project-list');

// Navegación superior
const btnSkipToLab = document.getElementById('btn-skip-to-lab');
const btnBackOverview = document.getElementById('btn-back-overview');
const btnMenuBack = document.getElementById('btn-menu-back');
const btnReturnMenu = document.getElementById('btn-return-menu');
const btnReturn3d = document.getElementById('btn-return-3d');

// Barra lateral escalable (buscador, plataforma, tags, acordeones, borradores)
const sidebarSearchEl = document.getElementById('sidebar-search');
const sidebarFilters = document.querySelectorAll('[data-filter]');
const sidebarTagFiltersEl = document.getElementById('sidebar-tag-filters');
const projectGroupsEl = document.getElementById('project-groups');
const btnToggleDraftsEl = document.getElementById('btn-toggle-drafts');

// Vista principal del proyecto
const titleEl = document.getElementById('proj-title');
const boardEl = document.getElementById('proj-board');
const courseMetaEl = document.getElementById('proj-course-meta');
const draftBadgeEl = document.getElementById('proj-draft-badge');
const descEl = document.getElementById('proj-desc');
const webserialNoticeEl = document.getElementById('webserial-notice');
const codeFilenameLabelEl = document.getElementById('code-filename-label');
const codeLangPillEl = document.getElementById('code-lang-pill');
const codeEl = document.getElementById('proj-code');
const actionsEl = document.getElementById('proj-actions');
const downloadsEl = document.getElementById('proj-downloads');
const btnShareLinkEl = document.getElementById('btn-share-link');
const progressWrap = document.getElementById('progress-wrap');
const progressBar = document.getElementById('progress-bar');
const btnCopyEl = document.getElementById('btn-copy');
const localHexInput = document.getElementById('local-hex-input');

// Pestañas de documentación (Esquema | Notas / BOM | Recursos)
const docTabButtons = document.querySelectorAll('[data-doc-tab]');
const schematicToolbarEl = document.getElementById('schematic-toolbar');
const tabPanelEsquema = document.getElementById('tab-panel-esquema');
const tabPanelNotas = document.getElementById('tab-panel-notas');
const tabPanelRecursos = document.getElementById('tab-panel-recursos');
const schematicSurfaceEl = document.getElementById('schematic-surface');
const schematicClickTarget = document.getElementById('schematic-click-target');
const schematicEl = document.getElementById('proj-schematic');
const btnSchematicBgEl = document.getElementById('btn-schematic-bg');
const btnOpenLightboxEl = document.getElementById('btn-open-lightbox');
const projNotesBodyEl = document.getElementById('proj-notes-body');
const projResourcesBodyEl = document.getElementById('proj-resources-body');

// Consola colapsable y Monitor Serie
const consoleCardEl = document.getElementById('console-card');
const btnToggleConsoleEl = document.getElementById('btn-toggle-console');
const consoleStatusPillEl = document.getElementById('console-status-pill');
const consoleEl = document.getElementById('serial-console');
const btnClearLogEl = document.getElementById('btn-clear-log');
const serialBaudEl = document.getElementById('serial-baud');
const serialSendRowEl = document.getElementById('serial-send-row');
const serialInputEl = document.getElementById('serial-input');
const btnSerialSendEl = document.getElementById('btn-serial-send');

// Lightbox de esquemas con zoom y arrastre
const lightboxEl = document.getElementById('schematic-lightbox');
const lightboxTitleEl = document.getElementById('lightbox-title');
const lightboxStageEl = document.getElementById('lightbox-stage');
const lightboxImgEl = document.getElementById('lightbox-img');
const lbZoomOutEl = document.getElementById('lb-zoom-out');
const lbZoomInEl = document.getElementById('lb-zoom-in');
const lbZoomResetEl = document.getElementById('lb-zoom-reset');
const lbZoomLabelEl = document.getElementById('lb-zoom-label');
const lbToggleBgEl = document.getElementById('lb-toggle-bg');
const lbCloseEl = document.getElementById('lb-close');

// Modal de generación de reporte .docx con Gemini 4 Hydrogen
const btnOpenReportModalEl = document.getElementById('btn-open-report-modal');
const reportModalEl = document.getElementById('report-modal');
const btnCloseReportModalEl = document.getElementById('btn-close-report-modal');
const btnCancelReportEl = document.getElementById('btn-cancel-report');
const reportFormEl = document.getElementById('report-form');
const repAlumnoEl = document.getElementById('rep-alumno');
const repControlEl = document.getElementById('rep-control');
const repDocenteEl = document.getElementById('rep-docente');
const repMateriaEl = document.getElementById('rep-materia');
const repDeptoEl = document.getElementById('rep-depto');
const repCarreraEl = document.getElementById('rep-carrera');
const repFechaEl = document.getElementById('rep-fecha');
const repExtraImagesEl = document.getElementById('rep-extra-images');
const repImgHintEl = document.getElementById('rep-img-hint');
const repExtraNotesEl = document.getElementById('rep-extra-notes');
const repIncludeConclusionEl = document.getElementById('rep-include-conclusion');
const repStatusBoxEl = document.getElementById('rep-status-box');
const btnSubmitReportEl = document.getElementById('btn-submit-report');

// ============================================================================
// ESTADO DE LA APLICACIÓN Y DETECCIÓN WEB SERIAL
// ============================================================================

const supportsWebSerial =
  typeof navigator !== 'undefined' &&
  'serial' in navigator &&
  !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

let PLATFORMS = {};
let PROYECTOS = [];

let sceneController = null;
let currentPlatform = null;
let activeFilter = 'all';
let activeTagFilter = null;
let sidebarQuery = '';
let showDraftProjects = false;

let activeProject = null;
let currentCode = '';
let currentSchematicSrc = '';
let resolvedHexUrl = null;
let selectSeq = 0;
let suppressHashListener = false;

const ICON_SVG = {
  download:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
  play:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>',
  save:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
  stop:
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect width="16" height="16" x="4" y="4" rx="2"/></svg>',
  bolt:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
  folder:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg>',
  terminal:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/></svg>'
};

const BG_MODES = ['soft', 'dim', 'dark'];
const BG_LABELS = {
  soft: 'Fondo: Suave',
  dim: 'Fondo: Atenuado',
  dark: 'Fondo: Oscuro'
};
let currentBgModeIndex = 0;

// Estado del Lightbox
let lbScale = 1;
let lbPanX = 0;
let lbPanY = 0;
let lbDragging = false;
let lbStartX = 0;
let lbStartY = 0;

// Controlador Pico W (Raw REPL) y Monitor Serie Mega
const log = (msg) => {
  consoleEl.textContent += msg;
  consoleEl.scrollTop = consoleEl.scrollHeight;
};
const pico = new PicoWController((msg) => {
  expandConsole();
  log(msg);
});

let megaMonitorPort = null;
let megaMonitorReader = null;
let megaMonitorWriter = null;

// ============================================================================
// UTILIDADES DE RED, IMÁGENES SIN PARPADEO Y CONSOLA COLAPSABLE
// ============================================================================

function setConsoleCollapsed(collapsed) {
  consoleCardEl.classList.toggle('is-collapsed', collapsed);
  btnToggleConsoleEl.setAttribute('aria-expanded', String(!collapsed));
  if (!megaMonitorPort) {
    consoleStatusPillEl.textContent = collapsed ? 'Inactivo' : 'Abierto';
  }
}

function expandConsole() {
  setConsoleCollapsed(false);
}

async function findExistingUrl(primaryUrl, fallbacks = []) {
  const candidates = [primaryUrl, ...fallbacks].filter(Boolean);
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
      if (res.ok) return url;
      if (res.status === 405) {
        const resGet = await fetch(url, { cache: 'no-cache' });
        if (resGet.ok) return url;
      }
    } catch {
      // Continuar con el siguiente candidato
    }
  }
  return null;
}

async function fetchFirstText(primaryUrl, fallbacks = []) {
  const candidates = [primaryUrl, ...fallbacks].filter(Boolean);
  for (const url of candidates) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        // Evitar confundir una página 404 HTML devuelta por algún servidor con código fuente
        if (contentType.includes('text/html') && !url.endsWith('.html')) continue;
        return { url, text: await res.text() };
      }
    } catch {
      // Probar siguiente ruta
    }
  }
  return null;
}

// Precarga en memoria para evitar que aparezca jamás un icono de imagen rota en el DOM
function preloadFirstValidImage(candidates) {
  return new Promise((resolve) => {
    const list = candidates.filter(Boolean);
    let idx = 0;

    const tryNext = () => {
      if (idx >= list.length) {
        resolve(null);
        return;
      }
      const url = list[idx++];
      const probe = new Image();
      probe.onload = () => {
        if (probe.naturalWidth > 0) resolve(url);
        else tryNext();
      };
      probe.onerror = () => tryNext();
      probe.src = url;
    };

    tryNext();
  });
}

function visibleCatalogProjects() {
  return showDraftProjects ? PROYECTOS : PROYECTOS.filter((p) => !p.draft);
}

// ============================================================================
// ENRUTAMIENTO HASH (DEEP LINKING PARA GITHUB PAGES SIN 404)
// ============================================================================

function getProjectHash(proj) {
  return `#/${proj.platform}/${proj.slug || proj.id}`;
}

function setUrlHashSilently(newHash) {
  if (window.location.hash === newHash) return;
  suppressHashListener = true;
  window.history.replaceState(null, '', newHash);
  setTimeout(() => {
    suppressHashListener = false;
  }, 0);
}

function pushUrlHash(newHash) {
  if (window.location.hash === newHash) return;
  suppressHashListener = true;
  window.location.hash = newHash;
  setTimeout(() => {
    suppressHashListener = false;
  }, 0);
}

function findProjectByRouteToken(platformOrAny, token) {
  const cleanToken = decodeURIComponent(token || '').toLowerCase();
  if (!cleanToken) return null;

  return (
    PROYECTOS.find(
      (p) =>
        (!platformOrAny || p.platform === platformOrAny) &&
        (p.slug?.toLowerCase() === cleanToken || p.id.toLowerCase() === cleanToken)
    ) ||
    PROYECTOS.find(
      (p) => p.slug?.toLowerCase() === cleanToken || p.id.toLowerCase() === cleanToken
    )
  );
}

function applyRouteFromLocation() {
  // 1. Soportar también query ?proyecto=arduino-p3 si alguien comparte con query string
  const params = new URLSearchParams(window.location.search);
  const queryProj = params.get('proyecto');
  const rawHash = window.location.hash.replace(/^#\/?/, '').trim();

  if (!rawHash && queryProj) {
    const matched = findProjectByRouteToken(null, queryProj);
    if (matched) {
      if (matched.draft) showDraftProjects = true;
      openProjectInLab(matched.id, matched.platform, false);
      setUrlHashSilently(getProjectHash(matched));
      return;
    }
  }

  if (!rawHash) {
    showOverview3D(false);
    return;
  }

  const parts = rawHash.split('/').filter(Boolean);

  // Rutas tipo #/plataforma/arduino o #/arduino
  if (parts.length === 1 && PLATFORMS[parts[0]]) {
    selectPlatform3D(parts[0], false);
    return;
  }
  if (parts.length === 2 && parts[0] === 'plataforma' && PLATFORMS[parts[1]]) {
    selectPlatform3D(parts[1], false);
    return;
  }

  // Rutas directas a proyecto: #/arduino/practica-3 o #/raspberry/parpadeo-telemetria
  if (parts.length >= 2) {
    const matched = findProjectByRouteToken(parts[0], parts[1]);
    if (matched) {
      if (matched.draft) showDraftProjects = true;
      openProjectInLab(matched.id, matched.platform, false);
      return;
    }
  } else if (parts.length === 1) {
    const matched = findProjectByRouteToken(null, parts[0]);
    if (matched) {
      if (matched.draft) showDraftProjects = true;
      openProjectInLab(matched.id, matched.platform, false);
      return;
    }
  }

  showOverview3D(false);
}

// ============================================================================
// TRANSICIONES ENTRE ESCENA 3D, MENÚ DESPLEGABLE Y LABORATORIO
// ============================================================================

function updatePlatformCounts() {
  const pub = visibleCatalogProjects();
  const ardTotal = pub.filter((p) => p.platform === 'arduino').length;
  const raspTotal = pub.filter((p) => p.platform === 'raspberry').length;
  countArduino.textContent = `${ardTotal} ${ardTotal === 1 ? 'práctica' : 'prácticas'}`;
  countRaspberry.textContent = `${raspTotal} ${raspTotal === 1 ? 'práctica' : 'prácticas'}`;

  const draftCount = PROYECTOS.filter((p) => p.draft).length;
  if (draftCount > 0) {
    btnToggleDraftsEl.classList.remove('hidden');
    btnToggleDraftsEl.textContent = showDraftProjects
      ? `Ocultar borradores en preparación (${draftCount})`
      : `Mostrar en preparación (${draftCount})`;
  } else {
    btnToggleDraftsEl.classList.add('hidden');
  }
}

function showOverview3D(updateHash = true) {
  currentPlatform = null;
  body.dataset.view = 'overview';
  body.dataset.platform = '';
  homeStage.setAttribute('aria-hidden', 'false');
  platformMenu.setAttribute('aria-hidden', 'true');
  boardInspectHud.setAttribute('aria-hidden', 'true');
  labWorkspace.setAttribute('aria-hidden', 'true');

  if (updateHash) {
    pushUrlHash('#/');
  }

  sceneController?.setPaused(false);
  sceneController?.setOverview();
}

function selectPlatform3D(platformId, updateHash = true) {
  const platform = PLATFORMS[platformId];
  if (!platform) return;

  currentPlatform = platformId;
  body.dataset.view = 'platform';
  body.dataset.platform = platformId;

  homeStage.setAttribute('aria-hidden', 'false');
  platformMenu.setAttribute('aria-hidden', 'false');
  boardInspectHud.setAttribute('aria-hidden', 'false');
  labWorkspace.setAttribute('aria-hidden', 'true');

  if (updateHash) {
    pushUrlHash(`#/plataforma/${platformId}`);
  }

  menuSearch.value = '';
  sceneController?.setPaused(false);
  sceneController?.selectPlatform(platformId);

  renderPlatformMenu(platformId, '');
}

function renderPlatformMenu(platformId, query = '') {
  const platform = PLATFORMS[platformId];
  const q = query.trim().toLowerCase();

  const allForPlatform = visibleCatalogProjects().filter((p) => p.platform === platformId);
  const filtered = q
    ? allForPlatform.filter(
        (p) =>
          p.titulo.toLowerCase().includes(q) ||
          p.descripcion.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      )
    : allForPlatform;

  switchPills.forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.switchPlatform === platformId);
  });

  menuBadge.className = `badge ${platform.badgeClass}`;
  menuBadge.textContent = platform.badgeLabel;
  menuTitle.textContent = platform.menuTitle;
  menuDesc.textContent = platform.description;
  menuCounter.textContent = `${filtered.length} de ${allForPlatform.length}`;

  menuSearch.parentElement.classList.toggle('hidden', allForPlatform.length <= 3);

  menuSpecs.innerHTML = '';
  (platform.specs || []).forEach((spec) => {
    const chip = document.createElement('span');
    chip.className = 'spec-chip';
    chip.textContent = spec;
    menuSpecs.appendChild(chip);
  });

  menuProjectList.innerHTML = '';
  if (filtered.length === 0) {
    menuProjectList.innerHTML = `
      <div class="spec-chip" style="padding: 0.9rem; text-align: center;">
        No se encontraron prácticas para "${query}".
      </div>
    `;
    return;
  }

  filtered.forEach((proj, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'menu-proj-card';
    card.style.setProperty('--stagger', `${Math.min(idx * 32, 280)}ms`);

    const numStr = String(proj.num || idx + 1).padStart(2, '0');
    const tagsHtml = proj.tags
      .map((tag) => `<span class="menu-proj-tag">${tag}</span>`)
      .join('');

    card.innerHTML = `
      <div class="menu-proj-meta">
        <span class="menu-proj-index">#${numStr}</span>
        <div class="menu-proj-tags">${tagsHtml}</div>
      </div>
      <h3>${proj.titulo}</h3>
      <p>${proj.descripcion}</p>
      <span class="menu-proj-open">Abrir práctica en el laboratorio →</span>
    `;

    card.addEventListener('click', () => {
      openProjectInLab(proj.id, platformId, true);
    });

    menuProjectList.appendChild(card);
  });
}

function openProjectInLab(projectId, filterPlatform = 'all', updateHash = true) {
  const pool = visibleCatalogProjects();
  const proj =
    PROYECTOS.find((p) => p.id === projectId) || pool[0] || PROYECTOS[0];
  if (!proj) return;

  activeFilter = filterPlatform || 'all';
  currentPlatform = proj.platform;

  body.dataset.view = 'lab';
  body.dataset.platform = proj.platform;
  homeStage.setAttribute('aria-hidden', 'true');
  labWorkspace.setAttribute('aria-hidden', 'false');

  setTimeout(() => {
    if (body.dataset.view === 'lab') {
      sceneController?.setPaused(true);
    }
  }, 600);

  syncSidebarFilterButtons();
  renderTagFilterChips();
  renderSidebarGroups();
  selectProject(proj, updateHash);
}

// ============================================================================
// BARRA LATERAL CON BUSCADOR, ETIQUETAS Y ACORDEONES POR MATERIA/SEMESTRE
// ============================================================================

function syncSidebarFilterButtons() {
  sidebarFilters.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === activeFilter);
  });
}

function renderTagFilterChips() {
  const basePool = visibleCatalogProjects().filter((p) =>
    activeFilter === 'all' ? true : p.platform === activeFilter
  );

  const tagCounts = new Map();
  basePool.forEach((p) => {
    p.tags.forEach((t) => {
      if (t === 'Pendiente') return;
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    });
  });

  // Ordenar etiquetas más frecuentes para acceso rápido
  const topTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([t]) => t);

  if (activeTagFilter && !topTags.includes(activeTagFilter)) {
    activeTagFilter = null;
  }

  sidebarTagFiltersEl.innerHTML = '';
  topTags.forEach((tag) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `tag-chip ${activeTagFilter === tag ? 'active' : ''}`;
    chip.textContent = tag;
    chip.addEventListener('click', () => {
      activeTagFilter = activeTagFilter === tag ? null : tag;
      renderTagFilterChips();
      renderSidebarGroups();
    });
    sidebarTagFiltersEl.appendChild(chip);
  });
}

function renderSidebarGroups() {
  const q = sidebarQuery.trim().toLowerCase();

  const filtered = visibleCatalogProjects().filter((p) => {
    if (activeFilter !== 'all' && p.platform !== activeFilter) return false;
    if (activeTagFilter && !p.tags.includes(activeTagFilter)) return false;
    if (q) {
      const hay = `${p.titulo} ${p.descripcion} ${p.materia} ${p.semestre} ${p.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Agrupar por Semestre + Materia en acordeones colapsables
  const groupsMap = new Map();
  filtered.forEach((p) => {
    const groupKey = `${p.materia} • ${p.semestre}`;
    if (!groupsMap.has(groupKey)) groupsMap.set(groupKey, []);
    groupsMap.get(groupKey).push(p);
  });

  projectGroupsEl.innerHTML = '';

  if (groupsMap.size === 0) {
    projectGroupsEl.innerHTML = `
      <div class="spec-chip" style="padding: 0.85rem; text-align: center;">
        Sin coincidencias con los filtros actuales.
      </div>
    `;
    return;
  }

  let isFirstGroup = true;
  for (const [groupTitle, items] of groupsMap.entries()) {
    const details = document.createElement('details');
    details.className = 'course-accordion';
    details.open = true;

    const summary = document.createElement('summary');
    summary.innerHTML = `
      <span>${groupTitle}</span>
      <span class="course-count">${items.length}</span>
    `;
    details.appendChild(summary);

    const ul = document.createElement('ul');
    ul.className = 'course-list';
    if (isFirstGroup) {
      ul.id = 'project-list';
      isFirstGroup = false;
    }

    items.forEach((p) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.id = p.id;
      btn.className = p.id === activeProject?.id ? 'active' : '';

      const boardShort = p.placa === 'mega' ? 'Arduino Mega' : 'Pico W';
      const draftTag = p.draft ? '<span class="draft-pill" style="font-size:0.65rem;padding:0.08rem 0.4rem;">Borrador</span>' : '';

      btn.innerHTML = `
        <div class="proj-item-top">
          <span class="proj-item-title">${p.titulo}</span>
          ${draftTag}
        </div>
        <span class="proj-item-sub">
          <span class="dot-mini ${p.placa}"></span>
          <span>${boardShort}</span>
          <span>•</span>
          <span>${p.tags.slice(0, 2).join(', ')}</span>
        </span>
      `;
      btn.addEventListener('click', () => selectProject(p, true));
      li.appendChild(btn);
      ul.appendChild(li);
    });

    details.appendChild(ul);
    projectGroupsEl.appendChild(details);
  }
}

// ============================================================================
// DETALLE DE PROYECTO, PESTAÑAS DE DOCUMENTACIÓN Y ACCIONES USB
// ============================================================================

function switchDocTab(tabName) {
  docTabButtons.forEach((btn) => {
    const active = btn.dataset.docTab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  tabPanelEsquema.classList.toggle('hidden', tabName !== 'esquema');
  tabPanelNotas.classList.toggle('hidden', tabName !== 'notas');
  tabPanelRecursos.classList.toggle('hidden', tabName !== 'recursos');
  schematicToolbarEl.classList.toggle('hidden', tabName !== 'esquema');
}

async function selectProject(proj, updateHash = false) {
  const seq = ++selectSeq;
  activeProject = proj;
  currentPlatform = proj.platform;
  resolvedHexUrl = null;

  if (updateHash && body.dataset.view === 'lab') {
    pushUrlHash(getProjectHash(proj));
  }

  document.querySelectorAll('.course-list button').forEach((b) => {
    b.classList.toggle('active', b.dataset.id === proj.id);
  });

  titleEl.textContent = proj.titulo;
  boardEl.textContent = proj.etiqueta;
  boardEl.className = `badge ${proj.placa}`;
  courseMetaEl.textContent = `${proj.materia} • ${proj.semestre}`;
  draftBadgeEl.classList.toggle('hidden', !proj.draft);
  descEl.textContent = proj.descripcion;

  const fileBase = (proj.codigoUrl || '').split('/').pop() || 'main';
  if (codeFilenameLabelEl) {
    codeFilenameLabelEl.textContent = fileBase;
  }
  codeLangPillEl.textContent = proj.placa === 'pico' ? 'MicroPython' : 'C++ / AVR';
  progressWrap.classList.add('hidden');
  progressBar.style.width = '0%';

  if (proj.baudRate) {
    serialBaudEl.value = String(proj.baudRate);
  }

  // 1. Esquema precargado sin icono de imagen rota jamás
  const placeholderSvg = createMissingSchematicSvg(proj.titulo, proj.esquemaUrl, proj.placa);
  schematicEl.onerror = () => {
    schematicEl.onerror = null;
    currentSchematicSrc = placeholderSvg;
    schematicEl.src = placeholderSvg;
  };

  // Mostrar marcador limpio mientras se verifica la imagen real
  schematicSurfaceEl.dataset.isPlaceholder = 'true';
  currentSchematicSrc = placeholderSvg;
  schematicEl.src = placeholderSvg;
  schematicEl.alt = `Esquema de ${proj.titulo}`;

  preloadFirstValidImage([proj.esquemaUrl, ...(proj.esquemaFallbacks || [])]).then((validImgUrl) => {
    if (seq !== selectSeq) return;
    if (validImgUrl) {
      currentSchematicSrc = validImgUrl;
      schematicEl.src = validImgUrl;
      // Si es imagen real subida, usar el fondo elegido; si es SVG pendiente oscuro, se ve nítido igual
      schematicSurfaceEl.dataset.isPlaceholder = 'false';
    } else {
      schematicSurfaceEl.dataset.isPlaceholder = 'true';
    }
  });

  // 2. Cargar código fuente y aplicar resaltado Tokyo Night + numeración de líneas
  const lang = proj.placa === 'pico' ? 'python' : 'cpp';
  codeEl.innerHTML = renderCodeWithLineNumbers(
    proj.placa === 'pico' ? '# Cargando código fuente...' : '// Cargando código fuente...',
    lang
  );

  const codeResult = await fetchFirstText(proj.codigoUrl, proj.codigoFallbacks);
  if (seq !== selectSeq) return;

  if (codeResult) {
    currentCode = codeResult.text;
  } else {
    const c = proj.placa === 'pico' ? '#' : '//';
    currentCode =
      `${c} Archivo fuente pendiente de subir.\n` +
      `${c} Ruta esperada: ${proj.codigoUrl}\n`;
  }
  codeEl.innerHTML = renderCodeWithLineNumbers(currentCode, lang);

  // 3. Verificar binario .hex si aplica
  if (proj.hexUrl) {
    resolvedHexUrl = await findExistingUrl(proj.hexUrl, proj.hexFallbacks);
    if (seq !== selectSeq) return;
  }

  // 4. Cargar Notas / README.md (si existe README.md en la carpeta lo prioriza, si no usa notasMarkdown del JSON)
  const readmeRes = proj.readmeUrl ? await fetchFirstText(proj.readmeUrl, []) : null;
  if (seq !== selectSeq) return;
  const markdownSource = readmeRes ? readmeRes.text : proj.notasMarkdown || '';
  projNotesBodyEl.innerHTML = renderSimpleMarkdown(markdownSource);

  // 5. Renderizar enlaces de descarga superiores + pestaña de Recursos
  renderDownloadsAndResources(proj, codeResult?.url || null, resolvedHexUrl);

  // 6. Renderizar botonera de hardware con semántica de color y protección Web Serial
  renderHardwareActions(proj, Boolean(codeResult));
}

function renderDownloadsAndResources(proj, validCodeUrl, validHexUrl) {
  downloadsEl.innerHTML = '';
  const resourceItems = [];

  if (validCodeUrl) {
    const aCode = document.createElement('a');
    aCode.className = 'dl-link';
    aCode.href = validCodeUrl;
    aCode.setAttribute('download', '');
    aCode.innerHTML = `${ICON_SVG.download}<span>Código</span>`;
    downloadsEl.appendChild(aCode);

    resourceItems.push({
      titulo: 'Código fuente de la práctica',
      subtitulo: validCodeUrl,
      url: validCodeUrl,
      accion: 'Descargar',
      download: true
    });
  } else {
    const spanMissing = document.createElement('span');
    spanMissing.className = 'dl-link is-missing';
    spanMissing.title = `Ruta esperada: ${proj.codigoUrl}`;
    spanMissing.textContent = 'Código pendiente';
    downloadsEl.appendChild(spanMissing);
  }

  if (proj.placa === 'mega') {
    if (validHexUrl) {
      const aHex = document.createElement('a');
      aHex.className = 'dl-link';
      aHex.href = validHexUrl;
      aHex.setAttribute('download', '');
      aHex.innerHTML = `${ICON_SVG.download}<span>.hex</span>`;
      downloadsEl.appendChild(aHex);

      resourceItems.push({
        titulo: 'Binario compilado ATmega2560 (.hex)',
        subtitulo: validHexUrl,
        url: validHexUrl,
        accion: 'Descargar .hex',
        download: true
      });
    } else {
      const spanMissingHex = document.createElement('span');
      spanMissingHex.className = 'dl-link is-missing';
      spanMissingHex.title = `Ruta esperada: ${proj.hexUrl}`;
      spanMissingHex.textContent = 'Falta .hex';
      downloadsEl.appendChild(spanMissingHex);
    }
  }

  // Recursos extra definidos en projects.json (PDF, ZIP, Wokwi, Tinkercad, etc.)
  (proj.recursos || []).forEach((rec) => {
    if (!rec.url) return;
    resourceItems.push({
      titulo: rec.titulo || 'Recurso adicional',
      subtitulo: rec.tipo || rec.url,
      url: rec.url,
      accion: rec.externo || /^https?:\/\//i.test(rec.url) ? 'Abrir enlace ↗' : 'Descargar',
      download: !rec.externo && !/^https?:\/\//i.test(rec.url)
    });
  });

  if (resourceItems.length === 0) {
    projResourcesBodyEl.innerHTML = `
      <p class="muted-note">No hay entregables descargables disponibles aún para esta práctica.</p>
    `;
    return;
  }

  const listHtml = resourceItems
    .map((item) => {
      const attrs = item.download
        ? 'download'
        : 'target="_blank" rel="noopener noreferrer"';
      return `
        <div class="resource-item">
          <div class="resource-info">
            <strong>${item.titulo}</strong>
            <span>${item.subtitulo}</span>
          </div>
          <a class="dl-link btn-small" href="${item.url}" ${attrs}>${item.accion}</a>
        </div>
      `;
    })
    .join('');

  projResourcesBodyEl.innerHTML = `
    <div class="resource-list">${listHtml}</div>
    <p class="muted-note">
      Puedes enlazar reportes PDF, archivos .zip o simulaciones de Wokwi / Tinkercad agregándolos al arreglo <code>"recursos"</code> en <code>./projects.json</code>.
    </p>
  `;
}

function renderHardwareActions(proj, hasUploadedCode) {
  actionsEl.innerHTML = '';
  webserialNoticeEl.classList.toggle('hidden', supportsWebSerial);

  if (proj.placa === 'pico') {
    serialSendRowEl.classList.add('hidden');

    const btnRun = document.createElement('button');
    btnRun.type = 'button';
    btnRun.className = 'btn-positive';
    btnRun.disabled = !supportsWebSerial;
    btnRun.innerHTML = `${ICON_SVG.play}<span>Ejecutar en RAM</span>`;
    btnRun.onclick = () => {
      expandConsole();
      if (!hasUploadedCode) {
        log(`\n[Aviso] Primero sube el archivo ${proj.codigoUrl} al repositorio.\n`);
        return;
      }
      pico.runInRealTime(currentCode).catch((e) => log(`\n[Error] ${e.message}\n`));
    };

    const btnSave = document.createElement('button');
    btnSave.type = 'button';
    btnSave.disabled = !supportsWebSerial;
    btnSave.innerHTML = `${ICON_SVG.save}<span>Grabar main.py</span>`;
    btnSave.onclick = () => {
      expandConsole();
      if (!hasUploadedCode) {
        log(`\n[Aviso] Primero sube el archivo ${proj.codigoUrl} al repositorio.\n`);
        return;
      }
      pico.saveAsMain(currentCode).catch((e) => log(`\n[Error] ${e.message}\n`));
    };

    const btnStop = document.createElement('button');
    btnStop.type = 'button';
    btnStop.className = 'btn-danger';
    btnStop.disabled = !supportsWebSerial;
    btnStop.innerHTML = `${ICON_SVG.stop}<span>Detener</span>`;
    btnStop.onclick = () => pico.stop();

    const btnDisc = document.createElement('button');
    btnDisc.type = 'button';
    btnDisc.className = 'btn-danger-outline';
    btnDisc.disabled = !supportsWebSerial;
    btnDisc.textContent = 'Desconectar';
    btnDisc.onclick = () => pico.disconnect();

    actionsEl.append(btnRun, btnSave, btnStop, btnDisc);
  } else {
    const btnFlash = document.createElement('button');
    btnFlash.type = 'button';
    btnFlash.className = 'btn-positive';
    btnFlash.disabled = !supportsWebSerial;
    btnFlash.innerHTML = `${ICON_SVG.bolt}<span>Transferir .hex a Mega 2560</span>`;
    btnFlash.onclick = async () => {
      expandConsole();
      try {
        await closeMegaSerialMonitorIfOpen();
        const hexUrlToUse =
          resolvedHexUrl || (await findExistingUrl(proj.hexUrl, proj.hexFallbacks));

        if (!hexUrlToUse) {
          throw new Error(
            `Aún no se encuentra "${proj.hexUrl}". Súbelo o usa "Archivo .hex local".`
          );
        }

        progressWrap.classList.remove('hidden');
        progressBar.style.width = '0%';
        const hexRes = await fetch(hexUrlToUse, { cache: 'no-cache' });
        if (!hexRes.ok) throw new Error('No se pudo descargar el archivo .hex.');
        const hexText = await hexRes.text();

        await flashMega2560(hexText, (pct) => (progressBar.style.width = `${pct}%`), log);
      } catch (e) {
        log(`\n[Error] ${e.message}\n`);
      }
    };

    const btnLocalHex = document.createElement('button');
    btnLocalHex.type = 'button';
    btnLocalHex.disabled = !supportsWebSerial;
    btnLocalHex.innerHTML = `${ICON_SVG.folder}<span>Archivo .hex local</span>`;
    btnLocalHex.onclick = () => {
      localHexInput.value = '';
      localHexInput.click();
    };

    const btnMonitor = document.createElement('button');
    btnMonitor.type = 'button';
    btnMonitor.id = 'btn-mega-monitor';
    btnMonitor.disabled = !supportsWebSerial;
    btnMonitor.className = megaMonitorPort ? 'btn-danger' : '';
    btnMonitor.innerHTML = megaMonitorPort
      ? '<span>Cerrar puerto serie</span>'
      : `${ICON_SVG.terminal}<span>Terminal serie</span>`;
    btnMonitor.onclick = () => toggleMegaSerialMonitor();

    actionsEl.append(btnFlash, btnLocalHex, btnMonitor);
    serialSendRowEl.classList.toggle('hidden', !megaMonitorPort);
  }
}

// ============================================================================
// MONITOR SERIE PARA ARDUINO MEGA
// ============================================================================

async function closeMegaSerialMonitorIfOpen() {
  if (!megaMonitorPort) return;
  try {
    if (megaMonitorReader) {
      await megaMonitorReader.cancel();
      megaMonitorReader = null;
    }
    if (megaMonitorWriter) {
      megaMonitorWriter.releaseLock();
      megaMonitorWriter = null;
    }
    await megaMonitorPort.close();
  } catch {
    // Cierre limpio
  }
  megaMonitorPort = null;
  serialSendRowEl.classList.add('hidden');
  consoleStatusPillEl.classList.remove('is-live');
  consoleStatusPillEl.textContent = consoleCardEl.classList.contains('is-collapsed')
    ? 'Inactivo'
    : 'Abierto';

  const btn = document.getElementById('btn-mega-monitor');
  if (btn) {
    btn.className = '';
    btn.innerHTML = `${ICON_SVG.terminal}<span>Terminal serie</span>`;
  }
  log('[Serie] Puerto desconectado.\n');
}

async function toggleMegaSerialMonitor() {
  if (megaMonitorPort) {
    await closeMegaSerialMonitorIfOpen();
    return;
  }
  if (!supportsWebSerial) return;

  expandConsole();
  try {
    const baudRate = Number(serialBaudEl.value) || 9600;
    megaMonitorPort = await navigator.serial.requestPort();
    await megaMonitorPort.open({ baudRate });
    megaMonitorWriter = megaMonitorPort.writable.getWriter();

    const btn = document.getElementById('btn-mega-monitor');
    if (btn) {
      btn.className = 'btn-danger';
      btn.innerHTML = '<span>Cerrar puerto serie</span>';
    }
    consoleStatusPillEl.classList.add('is-live');
    consoleStatusPillEl.textContent = `Conectado (${baudRate} bps)`;
    serialSendRowEl.classList.remove('hidden');
    log(`\n[Monitor Serie] Conectado a ${baudRate} bps.\n`);

    const decoder = new TextDecoder();
    megaMonitorReader = megaMonitorPort.readable.getReader();
    try {
      while (megaMonitorPort) {
        const { value, done } = await megaMonitorReader.read();
        if (done) break;
        if (value) log(decoder.decode(value));
      }
    } catch {
      // Cancelado por usuario
    } finally {
      if (megaMonitorReader) {
        megaMonitorReader.releaseLock();
        megaMonitorReader = null;
      }
    }
  } catch (e) {
    megaMonitorPort = null;
    log(`\n[Aviso Monitor Serie] ${e.message}\n`);
  }
}

async function sendMegaSerialCommand() {
  if (!megaMonitorWriter) return;
  const text = serialInputEl.value;
  if (!text) return;
  await megaMonitorWriter.write(new TextEncoder().encode(text));
  log(`> ${text}\n`);
  serialInputEl.value = '';
}

// ============================================================================
// VISOR LIGHTBOX DE ESQUEMAS CON ZOOM Y ARRASTRE
// ============================================================================

function updateLightboxTransform() {
  lightboxImgEl.style.transform = `translate(${lbPanX}px, ${lbPanY}px) scale(${lbScale})`;
  lbZoomLabelEl.textContent = `${Math.round(lbScale * 100)}%`;
}

function resetLightboxZoom() {
  lbScale = 1;
  lbPanX = 0;
  lbPanY = 0;
  updateLightboxTransform();
}

function openSchematicLightbox() {
  if (!currentSchematicSrc) return;
  lightboxTitleEl.textContent = activeProject
    ? `Esquema — ${activeProject.titulo}`
    : 'Esquema de conexiones';
  lightboxImgEl.onerror = () => {
    lightboxImgEl.onerror = null;
    lightboxImgEl.src = createMissingSchematicSvg(
      activeProject?.titulo || 'Proyecto',
      activeProject?.esquemaUrl || '',
      activeProject?.placa || 'mega'
    );
  };
  lightboxImgEl.src = currentSchematicSrc;
  lightboxStageEl.dataset.bg = BG_MODES[currentBgModeIndex];
  resetLightboxZoom();
  lightboxEl.classList.remove('hidden');
}

function closeSchematicLightbox() {
  lightboxEl.classList.add('hidden');
  lbDragging = false;
  lightboxStageEl.classList.remove('is-dragging');
}

function cycleSchematicBackground() {
  currentBgModeIndex = (currentBgModeIndex + 1) % BG_MODES.length;
  const mode = BG_MODES[currentBgModeIndex];
  schematicSurfaceEl.dataset.bg = mode;
  lightboxStageEl.dataset.bg = mode;
  btnSchematicBgEl.textContent = BG_LABELS[mode];
}

// ============================================================================
// ENLACE DE EVENTOS E INICIALIZACIÓN
// ============================================================================

function bindEvents() {
  // Sincronización con escena 3D
  platformCards.forEach((card) => {
    const pid = card.dataset.selectPlatform;
    card.addEventListener('mouseenter', () => sceneController?.setExternalHover(pid));
    card.addEventListener('mouseleave', () => sceneController?.setExternalHover(null));
    card.addEventListener('click', () => selectPlatform3D(pid, true));
  });

  switchPills.forEach((pill) => {
    pill.addEventListener('click', () => selectPlatform3D(pill.dataset.switchPlatform, true));
  });

  menuSearch.addEventListener('input', () => {
    if (currentPlatform) renderPlatformMenu(currentPlatform, menuSearch.value);
  });

  btnBackOverview.addEventListener('click', () => showOverview3D(true));
  btnMenuBack.addEventListener('click', () => showOverview3D(true));

  btnSkipToLab.addEventListener('click', () => {
    const target = activeProject || visibleCatalogProjects()[0] || PROYECTOS[0];
    if (target) openProjectInLab(target.id, 'all', true);
  });

  btnReturn3d.addEventListener('click', () => showOverview3D(true));
  btnReturnMenu.addEventListener('click', () => {
    selectPlatform3D(currentPlatform || activeProject?.platform || 'arduino', true);
  });

  // Navegación del navegador con Hash (Atrás / Adelante)
  window.addEventListener('hashchange', () => {
    if (!suppressHashListener) applyRouteFromLocation();
  });

  // Barra lateral: buscador, filtros de plataforma y borradores
  sidebarSearchEl.addEventListener('input', () => {
    sidebarQuery = sidebarSearchEl.value;
    renderSidebarGroups();
  });

  sidebarFilters.forEach((chip) => {
    chip.addEventListener('click', () => {
      activeFilter = chip.dataset.filter;
      syncSidebarFilterButtons();
      renderTagFilterChips();
      renderSidebarGroups();
    });
  });

  btnToggleDraftsEl.addEventListener('click', () => {
    showDraftProjects = !showDraftProjects;
    updatePlatformCounts();
    renderTagFilterChips();
    renderSidebarGroups();
  });

  // Botón Compartir / Copiar enlace directo
  btnShareLinkEl.addEventListener('click', async () => {
    if (!activeProject) return;
    const hash = getProjectHash(activeProject);
    setUrlHashSilently(hash);
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      const span = btnShareLinkEl.querySelector('span');
      if (span) {
        const prev = span.textContent;
        span.textContent = 'Copiado';
        setTimeout(() => {
          span.textContent = prev;
        }, 1500);
      }
    } catch {
      log(`\nEnlace directo: ${shareUrl}\n`);
      expandConsole();
    }
  });

  // Copiar código limpio (sin números de línea)
  btnCopyEl.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      const span = btnCopyEl.querySelector('span');
      if (span) {
        const prev = span.textContent;
        span.textContent = 'Copiado';
        setTimeout(() => {
          span.textContent = prev;
        }, 1300);
      }
    } catch {
      log('\n[Aviso] No se pudo copiar automáticamente al portapapeles.\n');
    }
  });

  // Pestañas de documentación
  docTabButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchDocTab(btn.dataset.docTab));
  });

  // Controles de fondo y Lightbox del esquema
  btnSchematicBgEl.addEventListener('click', cycleSchematicBackground);
  lbToggleBgEl.addEventListener('click', cycleSchematicBackground);
  schematicClickTarget.addEventListener('click', openSchematicLightbox);
  btnOpenLightboxEl.addEventListener('click', openSchematicLightbox);
  lbCloseEl.addEventListener('click', closeSchematicLightbox);

  lbZoomInEl.addEventListener('click', () => {
    lbScale = Math.min(5, +(lbScale + 0.25).toFixed(2));
    updateLightboxTransform();
  });

  lbZoomOutEl.addEventListener('click', () => {
    lbScale = Math.max(0.5, +(lbScale - 0.25).toFixed(2));
    updateLightboxTransform();
  });

  lbZoomResetEl.addEventListener('click', resetLightboxZoom);

  lightboxStageEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.18 : -0.18;
      lbScale = Math.max(0.5, Math.min(5, +(lbScale + delta).toFixed(2)));
      updateLightboxTransform();
    },
    { passive: false }
  );

  lightboxStageEl.addEventListener('pointerdown', (e) => {
    if (e.target === lightboxStageEl || e.target === lightboxImgEl) {
      lbDragging = true;
      lbStartX = e.clientX - lbPanX;
      lbStartY = e.clientY - lbPanY;
      lightboxStageEl.classList.add('is-dragging');
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!lbDragging) return;
    lbPanX = e.clientX - lbStartX;
    lbPanY = e.clientY - lbStartY;
    updateLightboxTransform();
  });

  window.addEventListener('pointerup', () => {
    if (lbDragging) {
      lbDragging = false;
      lightboxStageEl.classList.remove('is-dragging');
    }
  });

  // Consola colapsable
  btnToggleConsoleEl.addEventListener('click', () => {
    const nextCollapsed = !consoleCardEl.classList.contains('is-collapsed');
    setConsoleCollapsed(nextCollapsed);
  });

  btnClearLogEl.addEventListener('click', (e) => {
    e.stopPropagation();
    consoleEl.textContent = '';
  });

  // Carga de .hex local desde PC
  localHexInput.addEventListener('change', async () => {
    const file = localHexInput.files?.[0];
    if (!file) return;
    expandConsole();
    try {
      await closeMegaSerialMonitorIfOpen();
      progressWrap.classList.remove('hidden');
      progressBar.style.width = '0%';
      const hexText = await file.text();
      log(`\n[Mega 2560] Archivo local seleccionado: ${file.name}\n`);
      await flashMega2560(hexText, (pct) => (progressBar.style.width = `${pct}%`), log);
    } catch (e) {
      log(`\n[Error] ${e.message}\n`);
    }
  });

  btnSerialSendEl.addEventListener('click', sendMegaSerialCommand);
  serialInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendMegaSerialCommand();
  });

  // Modal de generación de reporte .docx con Gemini 4 Hydrogen
  btnOpenReportModalEl.addEventListener('click', openReportModal);
  btnCloseReportModalEl.addEventListener('click', closeReportModal);
  btnCancelReportEl.addEventListener('click', closeReportModal);
  reportModalEl.addEventListener('click', (e) => {
    if (e.target === reportModalEl) closeReportModal();
  });
  reportFormEl.addEventListener('submit', handleGenerateReportSubmit);

  // Tecla Escape cierra primero modales o vuelve atrás en menú 3D
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!reportModalEl.classList.contains('hidden')) {
        closeReportModal();
      } else if (!lightboxEl.classList.contains('hidden')) {
        closeSchematicLightbox();
      } else if (body.dataset.view === 'platform') {
        showOverview3D(true);
      }
    }
  });
}

// ============================================================================
// GENERACIÓN DE REPORTE .DOCX CON GEMINI 4 HYDROGEN (CLOUDFLARE WORKER)
// ============================================================================

const COVER_STORAGE_KEY = 'lab_tecnm_cover_prefs_v1';

function formatDefaultPlaceDate() {
  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];
  const d = new Date();
  return `Apizaco Tlaxcala a ${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
}

function loadSavedCoverPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(COVER_STORAGE_KEY) || '{}');
    if (saved.alumno) repAlumnoEl.value = saved.alumno;
    if (saved.control) repControlEl.value = saved.control;
    if (saved.docente) repDocenteEl.value = saved.docente;
    if (saved.depto) repDeptoEl.value = saved.depto;
    if (saved.carrera) repCarreraEl.value = saved.carrera;
  } catch {
    // Ignorar preferencias previas inválidas
  }
}

function saveCoverPrefs() {
  try {
    localStorage.setItem(
      COVER_STORAGE_KEY,
      JSON.stringify({
        alumno: repAlumnoEl.value.trim(),
        control: repControlEl.value.trim(),
        docente: repDocenteEl.value.trim(),
        depto: repDeptoEl.value.trim(),
        carrera: repCarreraEl.value.trim()
      })
    );
  } catch {
    // Ignorar si localStorage está bloqueado
  }
}

function setReportStatus(msg, type = 'info') {
  repStatusBoxEl.className = 'rep-status-box';
  if (type === 'error') repStatusBoxEl.classList.add('is-error');
  if (type === 'success') repStatusBoxEl.classList.add('is-success');
  repStatusBoxEl.textContent = msg;
  repStatusBoxEl.classList.remove('hidden');
}

function openReportModal() {
  if (!activeProject) return;
  loadSavedCoverPrefs();

  repMateriaEl.value = (activeProject.materia || 'MICROCONTROLADORES').toUpperCase();
  if (!repFechaEl.value) {
    repFechaEl.value = formatDefaultPlaceDate();
  }
  repExtraImagesEl.value = '';
  repStatusBoxEl.classList.add('hidden');

  const hasBuiltinImg =
    currentSchematicSrc && !currentSchematicSrc.startsWith('data:image/svg+xml');
  repImgHintEl.textContent = hasBuiltinImg
    ? '✓ Esta práctica ya cuenta con diagrama cargado (se incrustará automáticamente). Puedes anexar más capturas si deseas.'
    : 'Esta práctica aún no tiene imagen en el repositorio; puedes adjuntar aquí tus capturas de Proteus o protoboard.';

  reportModalEl.classList.remove('hidden');
}

function closeReportModal() {
  reportModalEl.classList.add('hidden');
}

async function handleGenerateReportSubmit(e) {
  e.preventDefault();
  if (!activeProject) return;

  saveCoverPrefs();
  btnSubmitReportEl.disabled = true;
  const originalBtnLabel = btnSubmitReportEl.textContent;
  btnSubmitReportEl.textContent = 'Generando con Gemini 4 Hydrogen...';

  try {
    setReportStatus('1/3 Preparando diagramas e imágenes de la práctica...', 'info');

    // Reunir esquema de la práctica (si existe imagen real) + capturas adjuntadas por el alumno
    const circuitImages = [];
    if (currentSchematicSrc && !currentSchematicSrc.startsWith('data:image/svg+xml')) {
      try {
        circuitImages.push(await loadImageForDocx(currentSchematicSrc));
      } catch {
        // Continuar aunque falle lectura del esquema remoto
      }
    }

    const extraFiles = Array.from(repExtraImagesEl.files || []);
    for (const file of extraFiles) {
      circuitImages.push(await loadImageForDocx(file));
    }

    setReportStatus(
      '2/3 Redactando Introducción, Objetivos, Materiales y Desarrollo con gemini-4-hydrogen...',
      'info'
    );

    const apiRes = await fetch('/api/generate-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        num: activeProject.num || 1,
        titulo: activeProject.titulo,
        plataformaNombre: activeProject.etiqueta,
        materia: repMateriaEl.value.trim(),
        descripcion: activeProject.descripcion,
        notas: activeProject.notasMarkdown || '',
        codigo: currentCode,
        observacionesAlumno: repExtraNotesEl.value.trim(),
        imagenesContexto: circuitImages.slice(0, 2).map((img) => ({
          mimeType: img.mimeType,
          base64: img.base64
        }))
      })
    });

    if (apiRes.status === 404 || apiRes.status === 405) {
      throw new Error(
        'El endpoint /api/generate-report no está activo en este servidor local estático. Despliega en Cloudflare Workers (o ejecuta `npx wrangler dev`) con tu variable privada GEMINI_API_KEY.'
      );
    }

    const apiJson = await apiRes.json().catch(() => null);
    if (!apiRes.ok || !apiJson?.report) {
      throw new Error(
        apiJson?.error || `Error HTTP ${apiRes.status} al consultar el Worker de Gemini.`
      );
    }

    setReportStatus('3/3 Maquetando documento oficial Word (.docx) con logos TecNM / IT Apizaco...', 'info');

    const cleanShortTitle = activeProject.titulo.replace(/^Práctica\s*\d+\s*:\s*/i, '').trim();
    const docxBlob = await buildInstitutionalReportDocx({
      cover: {
        institucion1: 'Tecnológico Nacional de México',
        institucion2: 'Instituto tecnológico de Apizaco',
        departamento: repDeptoEl.value.trim(),
        carrera: repCarreraEl.value.trim(),
        materia: repMateriaEl.value.trim(),
        tituloPractica: `PRACTICA ${activeProject.num || 1}, ${cleanShortTitle}`,
        alumno: repAlumnoEl.value.trim(),
        control: repControlEl.value.trim(),
        docente: repDocenteEl.value.trim(),
        lugarFecha: repFechaEl.value.trim()
      },
      reportData: apiJson.report,
      sourceCode: currentCode,
      circuitImages,
      includeConclusion: repIncludeConclusionEl.checked
    });

    const slugSafe = (activeProject.slug || activeProject.id || 'practica').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `Reporte_${slugSafe}.docx`;
    const downloadUrl = URL.createObjectURL(docxBlob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);

    setReportStatus(`✓ ¡Listo! Se descargó "${filename}" con el formato institucional.`, 'success');
  } catch (err) {
    setReportStatus(`Error: ${err.message}`, 'error');
  } finally {
    btnSubmitReportEl.disabled = false;
    btnSubmitReportEl.textContent = originalBtnLabel;
  }
}

async function bootstrap() {
  try {
    const catalog = await loadProjectCatalog();
    PLATFORMS = catalog.platforms;
    PROYECTOS = catalog.projects;
  } catch (err) {
    console.error(err);
    log(`[Error al cargar projects.json] ${err.message}\n`);
  }

  activeProject = visibleCatalogProjects()[0] || PROYECTOS[0] || null;

  updatePlatformCounts();
  renderTagFilterChips();
  renderSidebarGroups();
  bindEvents();

  // Resolver ruta inicial (si viene un enlace compartido #/arduino/practica-3 abre directo el proyecto)
  applyRouteFromLocation();
  if (body.dataset.view !== 'lab' && activeProject) {
    selectProject(activeProject, false);
  }

  sceneController = await initHardwareScene3D(canvas3d, {
    onHover(platformId) {
      platformCards.forEach((card) => {
        card.classList.toggle('is-hovered', card.dataset.selectPlatform === platformId);
      });
    },
    onSelect(platformId) {
      selectPlatform3D(platformId, true);
    }
  });

  // Si entró directamente al laboratorio por enlace compartido, pausar WebGL de inmediato
  if (body.dataset.view === 'lab') {
    sceneController?.setPaused(true);
  }
}

bootstrap();
