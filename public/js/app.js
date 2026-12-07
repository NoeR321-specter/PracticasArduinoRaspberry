import {
  loadProjectCatalog,
  getCachedCodeSync,
  fetchAndCacheProjectCode,
  prefetchAllProjectCodes
} from './projects.js';
import { renderPinoutAndBomHtml } from './schematics.js';
import { renderSimpleMarkdown } from './syntax.js';
import { initHardwareScene3D } from './scene3d.js';
import { createSerialInstrument } from './serial-instrument.js';
import { createLiveCodeEditor } from './code-editor.js';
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

// Controles CAD 3D (Vista 3D / Pinout Cenital + lectura de pines)
const btnCam3dEl = document.getElementById('btn-cam-3d');
const btnCamTopdownEl = document.getElementById('btn-cam-topdown');
const hudPinTextEl = document.getElementById('hud-pin-text');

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

// Barra lateral izquierda
const sidebarSearchEl = document.getElementById('sidebar-search');
const sidebarFilters = document.querySelectorAll('[data-filter]');
const sidebarTagFiltersEl = document.getElementById('sidebar-tag-filters');
const projectGroupsEl = document.getElementById('project-groups');
const btnToggleDraftsEl = document.getElementById('btn-toggle-drafts');

// Vista principal del proyecto
const titleEl = document.getElementById('proj-title');
const boardEl = document.getElementById('proj-board');
const courseMetaEl = document.getElementById('proj-course-meta');
const baudMetaEl = document.getElementById('proj-baud-meta');
const draftBadgeEl = document.getElementById('proj-draft-badge');
const descEl = document.getElementById('proj-desc');
const webserialNoticeEl = document.getElementById('webserial-notice');
const codeFilenameLabelEl = document.getElementById('code-filename-label');
const codeLangPillEl = document.getElementById('code-lang-pill');
const codeModifiedPillEl = document.getElementById('code-modified-pill');
const btnResetCodeEl = document.getElementById('btn-reset-code');
const codeEl = document.getElementById('proj-code');
const actionsEl = document.getElementById('proj-actions');
const downloadsEl = document.getElementById('proj-downloads');
const btnShareLinkEl = document.getElementById('btn-share-link');
const progressWrap = document.getElementById('progress-wrap');
const progressBar = document.getElementById('progress-bar');
const btnCopyEl = document.getElementById('btn-copy');
const localHexInput = document.getElementById('local-hex-input');

// Pestañas de documentación (Esquema | Pinout / BOM | Notas | Archivos)
const docTabButtons = document.querySelectorAll('[data-doc-tab]');
const tabBtnEsquemaEl = document.getElementById('tab-btn-esquema');
const tabBtnPinoutEl = document.getElementById('tab-btn-pinout');
const schematicToolbarEl = document.getElementById('schematic-toolbar');
const tabPanelEsquema = document.getElementById('tab-panel-esquema');
const tabPanelPinout = document.getElementById('tab-panel-pinout');
const tabPanelNotas = document.getElementById('tab-panel-notas');
const tabPanelRecursos = document.getElementById('tab-panel-recursos');
const schematicSurfaceEl = document.getElementById('schematic-surface');
const schematicFallbackSheetEl = document.getElementById('schematic-fallback-sheet');
const schematicClickTarget = document.getElementById('schematic-click-target');
const schematicEl = document.getElementById('proj-schematic');
const btnSchematicBgEl = document.getElementById('btn-schematic-bg');
const btnOpenLightboxEl = document.getElementById('btn-open-lightbox');
const projPinoutBodyEl = document.getElementById('proj-pinout-body');
const projNotesBodyEl = document.getElementById('proj-notes-body');
const projResourcesBodyEl = document.getElementById('proj-resources-body');

// Instrumento Terminal Serie + Serial Plotter
const consoleCardEl = document.getElementById('console-card');
const btnToggleConsoleEl = document.getElementById('btn-toggle-console');
const consoleStatusPillEl = document.getElementById('console-status-pill');
const ledSerialLinkEl = document.getElementById('led-serial-link');
const ledSerialTxEl = document.getElementById('led-serial-tx');
const ledSerialRxEl = document.getElementById('led-serial-rx');
const serialTabBtns = document.querySelectorAll('[data-serial-tab]');
const consoleEl = document.getElementById('serial-console');
const plotterWrapEl = document.getElementById('serial-plotter-wrap');
const plotterCanvasEl = document.getElementById('serial-plotter-canvas');
const plotterLegendEl = document.getElementById('serial-plotter-legend');
const btnPausePlotEl = document.getElementById('btn-pause-plot');
const btnClearLogEl = document.getElementById('btn-clear-log');
const serialBaudEl = document.getElementById('serial-baud');
const serialEolEl = document.getElementById('serial-eol');
const serialInputEl = document.getElementById('serial-input');
const btnSerialSendEl = document.getElementById('btn-serial-send');
const btnSerialTimestampEl = document.getElementById('btn-serial-timestamp');
const btnSerialAutoscrollEl = document.getElementById('btn-serial-autoscroll');
const btnSerialHexEl = document.getElementById('btn-serial-hex');
const btnSerialDemoEl = document.getElementById('btn-serial-demo');
const btnSerialCsvEl = document.getElementById('btn-serial-csv');

// Lightbox de esquemas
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

// Modal .docx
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
// ESTADO DE LA ESTACIÓN E INSTANCIAS DE INSTRUMENTOS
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
let activeDocTab = 'esquema';
let hasValidGraphicSchematic = false;
let currentSchematicSrc = '';
let resolvedHexUrl = null;
let selectSeq = 0;
let suppressHashListener = false;

let megaMonitorPort = null;
let megaMonitorReader = null;
let megaMonitorWriter = null;

const ICON_SVG = {
  download:
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
  save:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
  folder:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg>',
  terminal:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" x2="20" y1="19" y2="19"/></svg>'
};

const BG_MODES = ['dim', 'soft', 'dark'];
const BG_LABELS = {
  dim: 'Fondo: Atenuado',
  soft: 'Fondo: Claro',
  dark: 'Fondo: Oscuro'
};
let currentBgModeIndex = 0;

// Estado Lightbox
let lbScale = 1;
let lbPanX = 0;
let lbPanY = 0;
let lbDragging = false;
let lbStartX = 0;
let lbStartY = 0;

// 1. Inicializar Editor de Código en Vivo (CodeMirror 6 + capa síncrona instantánea)
const codeEditor = createLiveCodeEditor(codeEl, {
  onChange({ modified }) {
    codeModifiedPillEl.classList.toggle('hidden', !modified);
    btnResetCodeEl.classList.toggle('hidden', !modified);
  }
});

// 2. Inicializar Instrumento Serie UART + Serial Plotter
const serialInstrument = createSerialInstrument(
  {
    cardEl: consoleCardEl,
    consolePreEl: consoleEl,
    plotterWrapEl,
    plotterCanvasEl,
    plotterLegendEl,
    tabButtons: serialTabBtns,
    ledLinkEl: ledSerialLinkEl,
    ledTxEl: ledSerialTxEl,
    ledRxEl: ledSerialRxEl,
    statusLabelEl: consoleStatusPillEl,
    baudSelectEl: serialBaudEl,
    eolSelectEl: serialEolEl,
    txInputEl: serialInputEl,
    txSendBtnEl: btnSerialSendEl,
    btnTimestampEl: btnSerialTimestampEl,
    btnAutoscrollEl: btnSerialAutoscrollEl,
    btnHexFilterEl: btnSerialHexEl,
    btnExportCsvEl: btnSerialCsvEl,
    btnClearEl: btnClearLogEl,
    btnDemoSignalEl: btnSerialDemoEl,
    btnPausePlotEl
  },
  {
    onRequestExpand: () => expandConsole(),
    onTransmit: async (payloadWithEol) => {
      if (megaMonitorWriter) {
        await megaMonitorWriter.write(new TextEncoder().encode(payloadWithEol));
      } else if (pico?.writer) {
        await pico.writer.write(new TextEncoder().encode(payloadWithEol));
      } else {
        serialInstrument.logSystem(
          '[Aviso UART] Ningún puerto físico abierto. Abre la Terminal Serie USB para transmitir al hardware.'
        );
      }
    }
  }
);

const log = (msg) => {
  serialInstrument.appendRxChunk(msg);
};

const pico = new PicoWController((msg) => {
  expandConsole();
  serialInstrument.appendRxChunk(msg);
});

function setConsoleCollapsed(collapsed) {
  consoleCardEl.classList.toggle('is-collapsed', collapsed);
  btnToggleConsoleEl.setAttribute('aria-expanded', String(!collapsed));
  if (!collapsed) {
    serialInstrument.refreshPlot();
  }
}

function expandConsole() {
  setConsoleCollapsed(false);
}

// ============================================================================
// UTILIDADES DE RED E IMÁGENES SIN ICONO ROTO
// ============================================================================

async function findExistingUrl(primaryUrl, fallbacks = []) {
  const candidates = [primaryUrl, ...fallbacks].filter(Boolean);
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('text/html')) continue;
        return url;
      }
      if (res.status === 405) {
        const resGet = await fetch(url);
        if (resGet.ok) return url;
      }
    } catch {
      // Continuar
    }
  }
  return null;
}

async function fetchFirstText(primaryUrl, fallbacks = []) {
  const candidates = [primaryUrl, ...fallbacks].filter(Boolean);
  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('text/html') && !url.endsWith('.html')) continue;
        return { url, text: await res.text() };
      }
    } catch {
      // Siguiente candidato
    }
  }
  return null;
}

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
// ENRUTAMIENTO HASH (DEEP LINKING)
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

  if (parts.length === 1 && PLATFORMS[parts[0]]) {
    selectPlatform3D(parts[0], false);
    return;
  }
  if (parts.length === 2 && parts[0] === 'plataforma' && PLATFORMS[parts[1]]) {
    selectPlatform3D(parts[1], false);
    return;
  }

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
// CONTROL DE VISTA 3D CAD, PINOUT CENITAL Y RESALTADO DE PINES POR PRÁCTICA
// ============================================================================

function syncCadCameraButtons(topDown) {
  btnCam3dEl?.classList.toggle('active', !topDown);
  btnCamTopdownEl?.classList.toggle('active', topDown);
}

function previewPracticePinsOn3D(platformId, proj, isExplicitHover = false) {
  const pins = proj?.pins3d || [];
  sceneController?.highlightPins(platformId, pins, isExplicitHover);

  if (hudPinTextEl) {
    if (sceneController?.isTopDownMode?.() && !isExplicitHover) {
      hudPinTextEl.textContent = 'HOJA DE DATOS CENITAL: pasa el cursor sobre una práctica para aislar sus pines';
    } else if (pins.length > 0) {
      const readablePins = (proj.pinout || []).map((r) => r.pin).join(' • ') || pins.join(', ');
      hudPinTextEl.textContent = `P${proj.num || ''} PINOUT ACTIVO: ${readablePins}`;
    } else {
      hudPinTextEl.textContent = 'Pasa el cursor sobre una práctica para resaltar pines en 3D';
    }
  }
}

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
      ? `Ocultar prácticas reservadas (${draftCount})`
      : `Mostrar prácticas reservadas (${draftCount})`;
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

  syncCadCameraButtons(false);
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
  syncCadCameraButtons(Boolean(sceneController?.isTopDownMode?.()));

  renderPlatformMenu(platformId, '');
}

function renderPlatformMenu(platformId, query = '') {
  const platform = PLATFORMS[platformId];
  const q = query.trim().toLowerCase();

  const allForPlatform = visibleCatalogProjects().filter((p) => p.platform === platformId);
  const filtered = q
    ? allForPlatform.filter((p) => {
        const pinText = (p.pinout || []).map((r) => `${r.pin} ${r.senal}`).join(' ');
        const hay = `${p.titulo} ${p.descripcion} ${p.tags.join(' ')} ${pinText}`.toLowerCase();
        return hay.includes(q);
      })
    : allForPlatform;

  switchPills.forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.switchPlatform === platformId);
  });

  menuBadge.className = `badge ${platform.badgeClass}`;
  menuBadge.textContent = platform.badgeLabel;
  menuTitle.textContent = platform.menuTitle;
  menuDesc.textContent = platform.description;
  menuCounter.textContent = `${filtered.length} / ${allForPlatform.length}`;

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
        Sin coincidencias para "${query}".
      </div>
    `;
    previewPracticePinsOn3D(platformId, null);
    return;
  }

  // Resaltar por defecto los pines de la práctica activa (o la primera de la lista)
  const defaultPinProj =
    filtered.find((p) => p.id === activeProject?.id) || filtered[0];
  previewPracticePinsOn3D(platformId, defaultPinProj);

  filtered.forEach((proj, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'menu-proj-card';
    card.style.setProperty('--stagger', `${Math.min(idx * 26, 220)}ms`);

    const numStr = String(proj.num || idx + 1).padStart(2, '0');
    const tagsHtml = proj.tags
      .slice(0, 3)
      .map((tag) => `<span class="menu-proj-tag">${tag}</span>`)
      .join('');

    const pinSummaryChips = (proj.pinout || [])
      .slice(0, 3)
      .map((r) => `<span class="menu-pin-chip">${r.pin.split('(')[0].trim()}</span>`)
      .join('');

    card.innerHTML = `
      <div class="menu-proj-meta">
        <span class="menu-proj-index">P-${numStr}</span>
        <div class="menu-proj-tags">${tagsHtml}</div>
      </div>
      <h3>${proj.titulo}</h3>
      <p>${proj.descripcion}</p>
      <div class="menu-proj-foot">
        <div class="menu-pin-pills">${pinSummaryChips}</div>
        <span class="menu-proj-open">Abrir estación →</span>
      </div>
    `;

    card.addEventListener('mouseenter', () => {
      previewPracticePinsOn3D(platformId, proj, true);
    });
    card.addEventListener('focus', () => {
      previewPracticePinsOn3D(platformId, proj, true);
    });
    card.addEventListener('mouseleave', () => {
      previewPracticePinsOn3D(platformId, defaultPinProj, false);
    });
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
  }, 500);

  syncSidebarFilterButtons();
  renderTagFilterChips();
  renderSidebarGroups();
  selectProject(proj, updateHash);
}

// ============================================================================
// BARRA LATERAL CON RESPIRACIÓN TIPOGRÁFICA Y METADATOS EN MONOESPACIADO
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
      const pinsStr = (p.pinout || []).map((r) => `${r.pin} ${r.senal} ${r.componente}`).join(' ');
      const hay = `${p.titulo} ${p.descripcion} ${p.materia} ${p.semestre} ${p.tags.join(' ')} ${pinsStr}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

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

      const mcuShort = p.placa === 'mega' ? 'MEGA 2560' : 'PICO W';
      const firstPins = (p.pinout || [])
        .slice(0, 2)
        .map((r) => r.pin.split('(')[0].trim())
        .join(', ');
      const metaRight = firstPins || p.tags.slice(0, 2).join(', ');
      const draftTag = p.draft
        ? '<span class="draft-pill" style="font-size:0.62rem;padding:0.06rem 0.36rem;">Reservada</span>'
        : '';

      btn.innerHTML = `
        <div class="proj-item-top">
          <span class="proj-item-title">${p.titulo}</span>
          ${draftTag}
        </div>
        <span class="proj-item-sub">
          <span class="dot-mini ${p.placa}"></span>
          <span>${mcuShort}</span>
          <span>•</span>
          <span>${metaRight}</span>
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
// SELECCIÓN DE PRÁCTICA SIN PARPADEO (CACHÉ RAM + TABLA PINOUT/BOM POR DEFECTO)
// ============================================================================

function updateSchematicToolbarVisibility() {
  const showTools = activeDocTab === 'esquema' && hasValidGraphicSchematic;
  schematicToolbarEl.classList.toggle('hidden', !showTools);
}

function switchDocTab(tabName) {
  activeDocTab = tabName;
  docTabButtons.forEach((btn) => {
    const active = btn.dataset.docTab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  tabPanelEsquema.classList.toggle('hidden', tabName !== 'esquema');
  tabPanelPinout.classList.toggle('hidden', tabName !== 'pinout');
  tabPanelNotas.classList.toggle('hidden', tabName !== 'notas');
  tabPanelRecursos.classList.toggle('hidden', tabName !== 'recursos');
  updateSchematicToolbarVisibility();
}

async function selectProject(proj, updateHash = false) {
  const seq = ++selectSeq;
  activeProject = proj;
  currentPlatform = proj.platform;
  body.dataset.platform = proj.platform;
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
  if (baudMetaEl) {
    baudMetaEl.textContent = `${proj.baudRate || 9600} BD`;
  }
  draftBadgeEl.classList.toggle('hidden', !proj.draft);
  descEl.textContent = proj.descripcion;

  const fileBase = (proj.codigoUrl || '').split('/').pop() || 'main.c';
  if (codeFilenameLabelEl) {
    codeFilenameLabelEl.textContent = fileBase;
  }
  codeLangPillEl.textContent = proj.placa === 'pico' ? 'MicroPython' : 'C++ / AVR';
  progressWrap.classList.add('hidden');
  progressBar.style.width = '0%';

  if (proj.baudRate) {
    serialBaudEl.value = String(proj.baudRate);
  }

  // 1. Renderizar de inmediato la Tabla de Pinout + BOM (valor técnico instantáneo sin rutas crudas)
  const pinoutBomMarkup = renderPinoutAndBomHtml(proj, { showSchematicNote: true });
  schematicFallbackSheetEl.innerHTML = pinoutBomMarkup;
  projPinoutBodyEl.innerHTML = renderPinoutAndBomHtml(proj, { showSchematicNote: false });

  // Mientras se comprueba si existe diagrama gráfico (.svg / .png), mostrar Pinout + BOM limpio
  hasValidGraphicSchematic = false;
  currentSchematicSrc = '';
  schematicSurfaceEl.classList.add('hidden');
  schematicFallbackSheetEl.classList.remove('hidden');
  tabBtnEsquemaEl.textContent = 'Interconexión / BOM';
  tabBtnPinoutEl.classList.add('hidden');
  if (activeDocTab === 'pinout') {
    switchDocTab('esquema');
  } else {
    updateSchematicToolbarVisibility();
  }

  preloadFirstValidImage([proj.esquemaUrl, ...(proj.esquemaFallbacks || [])]).then((validImgUrl) => {
    if (seq !== selectSeq) return;
    if (validImgUrl) {
      hasValidGraphicSchematic = true;
      currentSchematicSrc = validImgUrl;
      schematicEl.src = validImgUrl;
      schematicEl.alt = `Diagrama esquemático — ${proj.titulo}`;
      schematicSurfaceEl.classList.remove('hidden');
      schematicFallbackSheetEl.classList.add('hidden');
      tabBtnEsquemaEl.textContent = 'Esquema';
      tabBtnPinoutEl.classList.remove('hidden');
    } else {
      hasValidGraphicSchematic = false;
      currentSchematicSrc = '';
      schematicSurfaceEl.classList.add('hidden');
      schematicFallbackSheetEl.classList.remove('hidden');
      tabBtnEsquemaEl.textContent = 'Interconexión / BOM';
      tabBtnPinoutEl.classList.add('hidden');
    }
    updateSchematicToolbarVisibility();
  });

  // 2. Código fuente desde caché en memoria (cero parpadeo al alternar entre prácticas)
  const lang = proj.placa === 'pico' ? 'python' : 'cpp';
  const cachedCode = getCachedCodeSync(proj.id);

  if (cachedCode) {
    codeEditor.setCode(cachedCode.text, lang, true);
    renderHardwareActions(proj, true);
  } else {
    const codeResult = await fetchAndCacheProjectCode(proj);
    if (seq !== selectSeq) return;

    if (codeResult) {
      codeEditor.setCode(codeResult.text, lang, true);
    } else {
      const c = proj.placa === 'pico' ? '#' : '//';
      codeEditor.setCode(`${c} Código fuente en preparación para esta práctica.\n`, lang, true);
    }
    renderHardwareActions(proj, Boolean(codeResult));
  }

  // 3. Verificar binario .hex si es Arduino Mega
  const validCodeEntry = getCachedCodeSync(proj.id);
  if (proj.hexUrl) {
    resolvedHexUrl = await findExistingUrl(proj.hexUrl, proj.hexFallbacks);
    if (seq !== selectSeq) return;
  }

  // 4. Cargar Notas / Especificaciones Markdown
  const readmeRes = proj.readmeUrl ? await fetchFirstText(proj.readmeUrl, []) : null;
  if (seq !== selectSeq) return;
  const markdownSource = readmeRes ? readmeRes.text : proj.notasMarkdown || '';
  projNotesBodyEl.innerHTML = renderSimpleMarkdown(markdownSource);

  // 5. Renderizar descargas superiores y pestaña Archivos
  renderDownloadsAndResources(proj, validCodeEntry?.url || null, resolvedHexUrl);
}

function downloadLiveEditorBuffer(proj) {
  const filename = (proj.codigoUrl || '').split('/').pop() || (proj.placa === 'pico' ? 'main.py' : 'sketch.ino');
  const blob = new Blob([codeEditor.getCode()], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

function renderDownloadsAndResources(proj, validCodeUrl, validHexUrl) {
  downloadsEl.innerHTML = '';
  const resourceItems = [];
  const fileBase = (proj.codigoUrl || '').split('/').pop() || 'fuente';

  if (validCodeUrl) {
    const btnDlCode = document.createElement('button');
    btnDlCode.type = 'button';
    btnDlCode.className = 'dl-link';
    btnDlCode.title = 'Descargar el código actual del editor (incluye tus modificaciones en vivo)';
    btnDlCode.innerHTML = `${ICON_SVG.download}<span>${fileBase}</span>`;
    btnDlCode.addEventListener('click', () => downloadLiveEditorBuffer(proj));
    downloadsEl.appendChild(btnDlCode);

    resourceItems.push({
      titulo: `Código fuente (${fileBase})`,
      subtitulo: proj.placa === 'pico' ? 'Script MicroPython • RP2040' : 'Fuente C++ / AVR • ATmega2560',
      url: validCodeUrl,
      accion: 'Descargar original',
      download: true
    });
  }

  if (proj.placa === 'mega' && validHexUrl) {
    const aHex = document.createElement('a');
    aHex.className = 'dl-link';
    aHex.href = validHexUrl;
    aHex.setAttribute('download', '');
    aHex.innerHTML = `${ICON_SVG.download}<span>.hex</span>`;
    downloadsEl.appendChild(aHex);

    resourceItems.push({
      titulo: 'Imagen binaria Intel HEX (.hex)',
      subtitulo: 'ATmega2560 • 16 MHz • STK500v2',
      url: validHexUrl,
      accion: 'Descargar .hex',
      download: true
    });
  }

  (proj.recursos || []).forEach((rec) => {
    if (!rec.url) return;
    resourceItems.push({
      titulo: rec.titulo || 'Archivo técnico adicional',
      subtitulo: rec.tipo || 'Entregable de ingeniería',
      url: rec.url,
      accion: rec.externo || /^https?:\/\//i.test(rec.url) ? 'Abrir ↗' : 'Descargar',
      download: !rec.externo && !/^https?:\/\//i.test(rec.url)
    });
  });

  if (resourceItems.length === 0) {
    projResourcesBodyEl.innerHTML = `
      <p class="muted-note">No hay archivos binarios adicionales registrados para esta práctica.</p>
    `;
    return;
  }

  const listHtml = resourceItems
    .map((item) => {
      const attrs = item.download ? 'download' : 'target="_blank" rel="noopener noreferrer"';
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

  projResourcesBodyEl.innerHTML = `<div class="resource-list">${listHtml}</div>`;
}

// ============================================================================
// BOTONERA DE HARDWARE CON LEDS DISCRETOS (SIN PÍLDORAS CHILLONAS)
// ============================================================================

function renderHardwareActions(proj, hasUploadedCode) {
  actionsEl.innerHTML = '';
  webserialNoticeEl.classList.toggle('hidden', supportsWebSerial);

  if (proj.placa === 'pico') {
    const btnRun = document.createElement('button');
    btnRun.type = 'button';
    btnRun.className = 'btn-hw-primary';
    btnRun.disabled = !supportsWebSerial;
    btnRun.innerHTML = `<span class="status-led led-run"></span><span>Ejecutar en RAM (REPL)</span>`;
    btnRun.onclick = () => {
      expandConsole();
      serialInstrument.stopDemo();
      if (!hasUploadedCode && !codeEditor.isModified()) {
        serialInstrument.logSystem('[Aviso] Código fuente vacío.');
        return;
      }
      serialInstrument.setConnectionState('connected', 'RAW REPL • 115200 BD');
      serialInstrument.pulseTx();
      pico.runInRealTime(codeEditor.getCode()).catch((e) => {
        serialInstrument.setConnectionState('error');
        serialInstrument.logSystem(`[Error REPL] ${e.message}`);
      });
    };

    const btnSave = document.createElement('button');
    btnSave.type = 'button';
    btnSave.disabled = !supportsWebSerial;
    btnSave.innerHTML = `${ICON_SVG.save}<span>Subir main.py</span>`;
    btnSave.onclick = () => {
      expandConsole();
      serialInstrument.stopDemo();
      serialInstrument.setConnectionState('connected', 'FLASH FS • 115200 BD');
      serialInstrument.pulseTx();
      pico.saveAsMain(codeEditor.getCode()).catch((e) => {
        serialInstrument.setConnectionState('error');
        serialInstrument.logSystem(`[Error Flash] ${e.message}`);
      });
    };

    const btnStop = document.createElement('button');
    btnStop.type = 'button';
    btnStop.className = 'btn-hw-stop';
    btnStop.disabled = !supportsWebSerial;
    btnStop.innerHTML = `<span class="status-led led-stop"></span><span>Detener</span>`;
    btnStop.onclick = () => {
      serialInstrument.pulseTx();
      pico.stop();
    };

    const btnDisc = document.createElement('button');
    btnDisc.type = 'button';
    btnDisc.className = 'btn-hw-stop';
    btnDisc.disabled = !supportsWebSerial;
    btnDisc.textContent = 'Desconectar USB';
    btnDisc.onclick = async () => {
      await pico.disconnect();
      serialInstrument.setConnectionState('idle');
    };

    actionsEl.append(btnRun, btnSave, btnStop, btnDisc);
  } else {
    const btnFlash = document.createElement('button');
    btnFlash.type = 'button';
    btnFlash.className = 'btn-hw-primary';
    btnFlash.disabled = !supportsWebSerial;
    btnFlash.innerHTML = `<span class="status-led led-run"></span><span>Cargar .hex (STK500v2)</span>`;
    btnFlash.onclick = async () => {
      expandConsole();
      serialInstrument.stopDemo();
      try {
        await closeMegaSerialMonitorIfOpen();
        const hexUrlToUse =
          resolvedHexUrl || (await findExistingUrl(proj.hexUrl, proj.hexFallbacks));

        if (!hexUrlToUse) {
          throw new Error('Binario .hex no localizado; utiliza "Cargar .hex local".');
        }

        progressWrap.classList.remove('hidden');
        progressBar.style.width = '0%';
        serialInstrument.setConnectionState('connected', 'ISP STK500V2 • 115200 BD');
        const hexRes = await fetch(hexUrlToUse);
        if (!hexRes.ok) throw new Error('No se pudo leer la imagen .hex.');
        const hexText = await hexRes.text();

        await flashMega2560(
          hexText,
          (pct) => {
            progressBar.style.width = `${pct}%`;
            serialInstrument.pulseTx();
          },
          log
        );
        serialInstrument.setConnectionState('idle');
      } catch (e) {
        serialInstrument.setConnectionState('error');
        serialInstrument.logSystem(`[Error STK500v2] ${e.message}`);
      }
    };

    const btnLocalHex = document.createElement('button');
    btnLocalHex.type = 'button';
    btnLocalHex.disabled = !supportsWebSerial;
    btnLocalHex.innerHTML = `${ICON_SVG.folder}<span>Cargar .hex local</span>`;
    btnLocalHex.onclick = () => {
      localHexInput.value = '';
      localHexInput.click();
    };

    const btnMonitor = document.createElement('button');
    btnMonitor.type = 'button';
    btnMonitor.id = 'btn-mega-monitor';
    btnMonitor.disabled = !supportsWebSerial;
    btnMonitor.className = megaMonitorPort ? 'btn-hw-stop' : '';
    btnMonitor.innerHTML = megaMonitorPort
      ? `<span class="status-led led-stop"></span><span>Cerrar puerto UART</span>`
      : `${ICON_SVG.terminal}<span>Conectar UART USB</span>`;
    btnMonitor.onclick = () => toggleMegaSerialMonitor();

    actionsEl.append(btnFlash, btnLocalHex, btnMonitor);
  }
}

// ============================================================================
// MONITOR SERIE WEB SERIAL PARA ARDUINO MEGA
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
    // Cierre seguro
  }
  megaMonitorPort = null;
  serialInstrument.setConnectionState('idle');

  const btn = document.getElementById('btn-mega-monitor');
  if (btn) {
    btn.className = '';
    btn.innerHTML = `${ICON_SVG.terminal}<span>Conectar UART USB</span>`;
  }
  serialInstrument.logSystem('[Serie] Enlace UART cerrado.');
}

async function toggleMegaSerialMonitor() {
  if (megaMonitorPort) {
    await closeMegaSerialMonitorIfOpen();
    return;
  }
  if (!supportsWebSerial) return;

  expandConsole();
  serialInstrument.stopDemo();
  try {
    const baudRate = Number(serialBaudEl.value) || 9600;
    megaMonitorPort = await navigator.serial.requestPort();
    await megaMonitorPort.open({ baudRate });
    megaMonitorWriter = megaMonitorPort.writable.getWriter();

    const btn = document.getElementById('btn-mega-monitor');
    if (btn) {
      btn.className = 'btn-hw-stop';
      btn.innerHTML = `<span class="status-led led-stop"></span><span>Cerrar puerto UART</span>`;
    }
    serialInstrument.setConnectionState('connected', `ONLINE • ${baudRate} BD`);
    serialInstrument.logSystem(`[Monitor UART] Enlace abierto a ${baudRate} Bd (8N1).`);

    const decoder = new TextDecoder();
    megaMonitorReader = megaMonitorPort.readable.getReader();
    try {
      while (megaMonitorPort) {
        const { value, done } = await megaMonitorReader.read();
        if (done) break;
        if (value) serialInstrument.appendRxChunk(decoder.decode(value));
      }
    } catch {
      // Lectura interrumpida
    } finally {
      if (megaMonitorReader) {
        megaMonitorReader.releaseLock();
        megaMonitorReader = null;
      }
    }
  } catch (e) {
    megaMonitorPort = null;
    serialInstrument.setConnectionState('error');
    serialInstrument.logSystem(`[Error UART] ${e.message}`);
  }
}

// ============================================================================
// VISOR LIGHTBOX DE ESQUEMAS VECTORIALES / RASTER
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
  if (!hasValidGraphicSchematic || !currentSchematicSrc) return;
  lightboxTitleEl.textContent = activeProject
    ? `ESQUEMA // ${activeProject.titulo}`
    : 'Diagrama esquemático';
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
// ENLACE DE EVENTOS DE INTERFAZ
// ============================================================================

function bindEvents() {
  platformCards.forEach((card) => {
    const pid = card.dataset.selectPlatform;
    card.addEventListener('mouseenter', () => sceneController?.setExternalHover(pid));
    card.addEventListener('mouseleave', () => sceneController?.setExternalHover(null));
    card.addEventListener('click', () => selectPlatform3D(pid, true));
  });

  switchPills.forEach((pill) => {
    pill.addEventListener('click', () => selectPlatform3D(pill.dataset.switchPlatform, true));
  });

  // Controles de cámara CAD: Vista 3D vs Pinout Cenital
  btnCam3dEl?.addEventListener('click', () => {
    sceneController?.setTopDownMode(false);
    syncCadCameraButtons(false);
    if (currentPlatform) {
      const fallbackProj =
        visibleCatalogProjects().find((p) => p.platform === currentPlatform && p.id === activeProject?.id) ||
        visibleCatalogProjects().find((p) => p.platform === currentPlatform);
      previewPracticePinsOn3D(currentPlatform, fallbackProj, false);
    }
  });

  btnCamTopdownEl?.addEventListener('click', () => {
    sceneController?.setTopDownMode(true);
    syncCadCameraButtons(true);
    if (currentPlatform) {
      const fallbackProj =
        visibleCatalogProjects().find((p) => p.platform === currentPlatform && p.id === activeProject?.id) ||
        visibleCatalogProjects().find((p) => p.platform === currentPlatform);
      previewPracticePinsOn3D(currentPlatform, fallbackProj, false);
    }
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

  window.addEventListener('hashchange', () => {
    if (!suppressHashListener) applyRouteFromLocation();
  });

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

  // Restaurar y copiar código del editor en vivo
  btnResetCodeEl?.addEventListener('click', () => {
    codeEditor.resetToOriginal();
  });

  btnCopyEl.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(codeEditor.getCode());
      const span = btnCopyEl.querySelector('span');
      if (span) {
        const prev = span.textContent;
        span.textContent = 'Copiado';
        setTimeout(() => {
          span.textContent = prev;
        }, 1300);
      }
    } catch {
      serialInstrument.logSystem('[Aviso] No se pudo copiar automáticamente al portapapeles.');
    }
  });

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
      serialInstrument.logSystem(`Enlace directo: ${shareUrl}`);
      expandConsole();
    }
  });

  docTabButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchDocTab(btn.dataset.docTab));
  });

  btnSchematicBgEl.addEventListener('click', cycleSchematicBackground);
  lbToggleBgEl.addEventListener('click', cycleSchematicBackground);
  schematicClickTarget.addEventListener('click', openSchematicLightbox);
  btnOpenLightboxEl.addEventListener('click', openSchematicLightbox);
  lbCloseEl.addEventListener('click', closeSchematicLightbox);

  lbZoomInEl.addEventListener('click', () => {
    lbScale = Math.min(6, +(lbScale + 0.25).toFixed(2));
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
      lbScale = Math.max(0.5, Math.min(6, +(lbScale + delta).toFixed(2)));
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

  btnToggleConsoleEl.addEventListener('click', () => {
    const nextCollapsed = !consoleCardEl.classList.contains('is-collapsed');
    setConsoleCollapsed(nextCollapsed);
  });

  localHexInput.addEventListener('change', async () => {
    const file = localHexInput.files?.[0];
    if (!file) return;
    expandConsole();
    serialInstrument.stopDemo();
    try {
      await closeMegaSerialMonitorIfOpen();
      progressWrap.classList.remove('hidden');
      progressBar.style.width = '0%';
      serialInstrument.setConnectionState('connected', 'ISP STK500V2 • LOCAL');
      const hexText = await file.text();
      serialInstrument.logSystem(`[Mega 2560] Imagen local: ${file.name}`);
      await flashMega2560(
        hexText,
        (pct) => {
          progressBar.style.width = `${pct}%`;
          serialInstrument.pulseTx();
        },
        log
      );
      serialInstrument.setConnectionState('idle');
    } catch (e) {
      serialInstrument.setConnectionState('error');
      serialInstrument.logSystem(`[Error STK500v2] ${e.message}`);
    }
  });

  btnOpenReportModalEl.addEventListener('click', openReportModal);
  btnCloseReportModalEl.addEventListener('click', closeReportModal);
  btnCancelReportEl.addEventListener('click', closeReportModal);
  reportModalEl.addEventListener('click', (e) => {
    if (e.target === reportModalEl) closeReportModal();
  });
  reportFormEl.addEventListener('submit', handleGenerateReportSubmit);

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
// GENERACIÓN DE REPORTE .DOCX CON GEMINI 4 HYDROGEN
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
    // Ignorar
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
    // Ignorar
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

  repImgHintEl.textContent = hasValidGraphicSchematic
    ? '✓ Esta práctica cuenta con diagrama esquemático (se incrustará automáticamente). Puedes anexar más capturas.'
    : 'Adjunta aquí tus capturas de simulación (Proteus, EasyEDA, KiCad) o montaje en protoboard.';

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
    setReportStatus('1/3 Procesando diagramas e información eléctrica...', 'info');

    const circuitImages = [];
    if (hasValidGraphicSchematic && currentSchematicSrc) {
      try {
        circuitImages.push(await loadImageForDocx(currentSchematicSrc));
      } catch {
        // Continuar
      }
    }

    const extraFiles = Array.from(repExtraImagesEl.files || []);
    for (const file of extraFiles) {
      circuitImages.push(await loadImageForDocx(file));
    }

    setReportStatus(
      '2/3 Redactando Introducción, Objetivos, BOM y Desarrollo con gemini-4-hydrogen...',
      'info'
    );

    const liveSourceCode = codeEditor.getCode();
    const pinoutContext = (activeProject.pinout || [])
      .map((r) => `- ${r.pin} [${r.senal}]: ${r.componente} (${r.notas})`)
      .join('\n');

    const apiRes = await fetch('/api/generate-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        num: activeProject.num || 1,
        titulo: activeProject.titulo,
        plataformaNombre: activeProject.etiqueta,
        materia: repMateriaEl.value.trim(),
        descripcion: activeProject.descripcion,
        notas: `${activeProject.notasMarkdown || ''}\n\nPinout:\n${pinoutContext}`,
        codigo: liveSourceCode,
        observacionesAlumno: repExtraNotesEl.value.trim(),
        imagenesContexto: circuitImages.slice(0, 2).map((img) => ({
          mimeType: img.mimeType,
          base64: img.base64
        }))
      })
    });

    if (apiRes.status === 404 || apiRes.status === 405) {
      throw new Error(
        'El endpoint /api/generate-report requiere Cloudflare Workers (`npx wrangler dev` o el sitio desplegado) con GEMINI_API_KEY.'
      );
    }

    const apiJson = await apiRes.json().catch(() => null);
    if (!apiRes.ok || !apiJson?.report) {
      throw new Error(
        apiJson?.error || `Error HTTP ${apiRes.status} al consultar el Worker de Gemini.`
      );
    }

    setReportStatus('3/3 Compilando documento institucional Word (.docx)...', 'info');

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
      sourceCode: liveSourceCode,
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

    setReportStatus(`✓ Documento generado: "${filename}".`, 'success');
  } catch (err) {
    setReportStatus(`Error: ${err.message}`, 'error');
  } finally {
    btnSubmitReportEl.disabled = false;
    btnSubmitReportEl.textContent = originalBtnLabel;
  }
}

// ============================================================================
// ARRANQUE DE LA APLICACIÓN Y PRECARGA EN MEMORIA
// ============================================================================

async function bootstrap() {
  try {
    const catalog = await loadProjectCatalog();
    PLATFORMS = catalog.platforms;
    PROYECTOS = catalog.projects;
  } catch (err) {
    console.error(err);
    serialInstrument.logSystem(`[Error al cargar projects.json] ${err.message}`);
  }

  // Precargar en memoria todos los códigos fuente (.ino / .py) para cambio instantáneo sin parpadeo
  prefetchAllProjectCodes(PROYECTOS);

  activeProject = visibleCatalogProjects()[0] || PROYECTOS[0] || null;

  updatePlatformCounts();
  renderTagFilterChips();
  renderSidebarGroups();
  bindEvents();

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

  applyRouteFromLocation();
  if (body.dataset.view !== 'lab' && activeProject) {
    selectProject(activeProject, false);
  }

  if (body.dataset.view === 'lab') {
    sceneController?.setPaused(true);
  }
}

bootstrap();
