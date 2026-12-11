import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getCatalog,
  getCachedCodeSync,
  fetchAndCacheProjectCode,
  prefetchAllProjectCodes,
  findExistingHexUrl,
  fetchProjectReadme,
  preloadFirstValidImage
} from './services/practicesService.js';
import { PicoWController } from './hardware/pico-repl.js';
import { flashMega2560 } from './hardware/mega-uploader.js';
import HardwareStage3D from './components/HardwareStage3D.jsx';
import Sidebar from './components/Sidebar.jsx';
import CodeEditorPanel from './components/CodeEditorPanel.jsx';
import DocsPanel from './components/DocsPanel.jsx';
import SerialInstrument from './components/SerialInstrument.jsx';
import SchematicLightbox from './components/SchematicLightbox.jsx';
import ReportModal from './components/ReportModal.jsx';

const BG_MODES = ['dim', 'soft', 'dark'];

const supportsWebSerial =
  typeof navigator !== 'undefined' &&
  'serial' in navigator &&
  !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

function getProjectHash(proj) {
  return `#/${proj.platform}/${proj.slug || proj.id}`;
}

export default function App() {
  const { platforms, projects } = useMemo(() => getCatalog(), []);
  const draftCount = useMemo(() => projects.filter((p) => p.draft).length, [projects]);

  const [view, setView] = useState('overview'); // 'overview' | 'platform' | 'lab'
  const [selectedPlatform, setSelectedPlatform] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [activeTag, setActiveTag] = useState(null);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [showDrafts, setShowDrafts] = useState(false);

  const [activeProject, setActiveProject] = useState(
    () => projects.find((p) => !p.draft) || projects[0] || null
  );

  // Estado del código fuente en vivo (CodeMirror 6)
  const [originalCode, setOriginalCode] = useState('');
  const [liveCode, setLiveCode] = useState('');
  const [validCodeUrl, setValidCodeUrl] = useState(null);
  const [validHexUrl, setValidHexUrl] = useState(null);
  const [schematicSrc, setSchematicSrc] = useState('');
  const [notesMarkdown, setNotesMarkdown] = useState('');

  // Estado de UI auxiliar
  const [bgModeIdx, setBgModeIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  // Hardware Web Serial / progreso flash
  const [baudRate, setBaudRate] = useState(115200);
  const [flashPct, setFlashPct] = useState(null);
  const [megaMonitorOpen, setMegaMonitorOpen] = useState(false);

  const serialRef = useRef(null);
  const localHexInputRef = useRef(null);
  const suppressHashRef = useRef(false);
  const megaPortRef = useRef(null);
  const megaReaderRef = useRef(null);
  const megaWriterRef = useRef(null);
  const picoRef = useRef(null);

  if (!picoRef.current) {
    picoRef.current = new PicoWController((msg) => {
      serialRef.current?.expand();
      serialRef.current?.appendRxChunk(msg);
    });
  }

  const visibleProjects = useMemo(
    () => (showDrafts ? projects : projects.filter((p) => !p.draft)),
    [projects, showDrafts]
  );

  const bgMode = BG_MODES[bgModeIdx];

  // Precargar códigos fuente en segundo plano al iniciar la app
  useEffect(() => {
    prefetchAllProjectCodes(projects);
  }, [projects]);

  // Sincronizar atributos de vista y plataforma sobre <body> para CSS y transiciones 3D
  useEffect(() => {
    document.body.dataset.view = view;
    document.body.dataset.platform =
      view === 'lab' ? activeProject?.platform || '' : selectedPlatform || '';
  }, [view, selectedPlatform, activeProject]);

  const pushHash = useCallback((newHash) => {
    if (window.location.hash === newHash) return;
    suppressHashRef.current = true;
    window.location.hash = newHash;
    setTimeout(() => {
      suppressHashRef.current = false;
    }, 0);
  }, []);

  const findProjectByToken = useCallback(
    (platformOrAny, token) => {
      const cleanToken = decodeURIComponent(token || '').toLowerCase();
      if (!cleanToken) return null;
      return (
        projects.find(
          (p) =>
            (!platformOrAny || p.platform === platformOrAny) &&
            (p.slug?.toLowerCase() === cleanToken || p.id.toLowerCase() === cleanToken)
        ) ||
        projects.find(
          (p) => p.slug?.toLowerCase() === cleanToken || p.id.toLowerCase() === cleanToken
        )
      );
    },
    [projects]
  );

  const goOverview = useCallback(
    (updateHash = true) => {
      setView('overview');
      setSelectedPlatform(null);
      if (updateHash) pushHash('#/');
    },
    [pushHash]
  );

  const goPlatform = useCallback(
    (platformId, updateHash = true) => {
      if (!platforms[platformId]) return;
      setSelectedPlatform(platformId);
      setView('platform');
      if (updateHash) pushHash(`#/plataforma/${platformId}`);
    },
    [platforms, pushHash]
  );

  const openProjectInLab = useCallback(
    (projectId, filterPlatform = 'all', updateHash = true) => {
      const proj = projects.find((p) => p.id === projectId) || visibleProjects[0] || projects[0];
      if (!proj) return;
      if (proj.draft) setShowDrafts(true);
      setActiveFilter(filterPlatform || 'all');
      setSelectedPlatform(proj.platform);
      setActiveProject(proj);
      setView('lab');
      if (updateHash) pushHash(getProjectHash(proj));
    },
    [projects, visibleProjects, pushHash]
  );

  // Resolver ruta inicial y cambios en el hash (Deep Linking compatible con Cloudflare Workers / GitHub Pages)
  const applyLocationRoute = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    const queryProj = params.get('proyecto');
    const rawHash = window.location.hash.replace(/^#\/?/, '').trim();

    if (!rawHash && queryProj) {
      const matched = findProjectByToken(null, queryProj);
      if (matched) {
        openProjectInLab(matched.id, matched.platform, false);
        suppressHashRef.current = true;
        window.history.replaceState(null, '', getProjectHash(matched));
        setTimeout(() => {
          suppressHashRef.current = false;
        }, 0);
        return;
      }
    }

    if (!rawHash) {
      goOverview(false);
      return;
    }

    const parts = rawHash.split('/').filter(Boolean);
    if (parts.length === 1 && platforms[parts[0]]) {
      goPlatform(parts[0], false);
      return;
    }
    if (parts.length === 2 && parts[0] === 'plataforma' && platforms[parts[1]]) {
      goPlatform(parts[1], false);
      return;
    }
    if (parts.length >= 2) {
      const matched = findProjectByToken(parts[0], parts[1]);
      if (matched) {
        openProjectInLab(matched.id, matched.platform, false);
        return;
      }
    } else if (parts.length === 1) {
      const matched = findProjectByToken(null, parts[0]);
      if (matched) {
        openProjectInLab(matched.id, matched.platform, false);
        return;
      }
    }

    goOverview(false);
  }, [findProjectByToken, goOverview, goPlatform, openProjectInLab, platforms]);

  useEffect(() => {
    applyLocationRoute();
    const onHashChange = () => {
      if (!suppressHashRef.current) applyLocationRoute();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [applyLocationRoute]);

  // Tecla Escape para cerrar modales / lightbox / menú 3D
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (reportModalOpen) {
        setReportModalOpen(false);
      } else if (lightboxOpen) {
        setLightboxOpen(false);
      } else if (view === 'platform') {
        goOverview(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportModalOpen, lightboxOpen, view, goOverview]);

  // Cargar recursos de la práctica activa (código con caché RAM instantánea, esquema, .hex, notas)
  useEffect(() => {
    if (!activeProject) return undefined;
    let cancelled = false;

    setFlashPct(null);
    if (activeProject.baudRate) {
      setBaudRate(activeProject.baudRate);
    }

    // 1. Código fuente instantáneo desde caché RAM (cero parpadeo)
    const cached = getCachedCodeSync(activeProject.id);
    if (cached) {
      setOriginalCode(cached.text);
      setLiveCode(cached.text);
      setValidCodeUrl(cached.url);
    } else {
      fetchAndCacheProjectCode(activeProject).then((res) => {
        if (cancelled) return;
        if (res) {
          setOriginalCode(res.text);
          setLiveCode(res.text);
          setValidCodeUrl(res.url);
        } else {
          const comment = activeProject.placa === 'pico' ? '#' : '//';
          const fallback = `${comment} Código fuente en preparación para esta práctica.\n`;
          setOriginalCode(fallback);
          setLiveCode(fallback);
          setValidCodeUrl(null);
        }
      });
    }

    // 2. Esquema gráfico (.svg priorizado sobre .png/.jpg) o matriz Pinout/BOM por defecto
    setSchematicSrc('');
    preloadFirstValidImage(activeProject).then((validUrl) => {
      if (!cancelled) setSchematicSrc(validUrl || '');
    });

    // 3. Binario Intel HEX para Arduino Mega
    setValidHexUrl(null);
    if (activeProject.hexUrl) {
      findExistingHexUrl(activeProject).then((hexUrl) => {
        if (!cancelled) setValidHexUrl(hexUrl || null);
      });
    }

    // 4. Notas técnicas (README.md o notasMarkdown de practices.json)
    setNotesMarkdown(activeProject.notasMarkdown || '');
    fetchProjectReadme(activeProject).then((readme) => {
      if (!cancelled && readme) setNotesMarkdown(readme);
    });

    return () => {
      cancelled = true;
    };
  }, [activeProject]);

  // ============================================================================
  // CONTROL WEB SERIAL (ARDUINO MEGA STK500v2 / UART + RASPBERRY PI PICO W REPL)
  // ============================================================================

  const closeMegaSerialMonitorIfOpen = useCallback(async () => {
    if (!megaPortRef.current) return;
    try {
      if (megaReaderRef.current) {
        await megaReaderRef.current.cancel();
        megaReaderRef.current = null;
      }
      if (megaWriterRef.current) {
        megaWriterRef.current.releaseLock();
        megaWriterRef.current = null;
      }
      await megaPortRef.current.close();
    } catch {
      // Cierre limpio
    }
    megaPortRef.current = null;
    setMegaMonitorOpen(false);
    serialRef.current?.setConnectionState('idle');
    serialRef.current?.logSystem('[Serie] Enlace UART cerrado.');
  }, []);

  const toggleMegaSerialMonitor = useCallback(async () => {
    if (megaPortRef.current) {
      await closeMegaSerialMonitorIfOpen();
      return;
    }
    if (!supportsWebSerial) return;

    serialRef.current?.expand();
    serialRef.current?.stopDemo();
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: baudRate || 9600 });
      megaPortRef.current = port;
      megaWriterRef.current = port.writable.getWriter();
      setMegaMonitorOpen(true);

      serialRef.current?.setConnectionState('connected', `ONLINE • ${baudRate} BD`);
      serialRef.current?.logSystem(`[Monitor UART] Enlace abierto a ${baudRate} Bd (8N1).`);

      const decoder = new TextDecoder();
      const reader = port.readable.getReader();
      megaReaderRef.current = reader;
      try {
        while (megaPortRef.current) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) serialRef.current?.appendRxChunk(decoder.decode(value));
        }
      } catch {
        // Lectura interrumpida al cerrar puerto
      } finally {
        if (megaReaderRef.current) {
          megaReaderRef.current.releaseLock();
          megaReaderRef.current = null;
        }
      }
    } catch (err) {
      megaPortRef.current = null;
      setMegaMonitorOpen(false);
      serialRef.current?.setConnectionState('error');
      serialRef.current?.logSystem(`[Error UART] ${err.message}`);
    }
  }, [baudRate, closeMegaSerialMonitorIfOpen]);

  const handleFlashMegaHex = useCallback(async () => {
    if (!activeProject) return;
    serialRef.current?.expand();
    serialRef.current?.stopDemo();
    try {
      await closeMegaSerialMonitorIfOpen();
      const hexUrlToUse = validHexUrl || (await findExistingHexUrl(activeProject));
      if (!hexUrlToUse) {
        throw new Error('Binario .hex no localizado; utiliza "Cargar .hex local".');
      }
      setFlashPct(0);
      serialRef.current?.setConnectionState('connected', 'ISP STK500V2 • 115200 BD');
      const res = await fetch(hexUrlToUse);
      if (!res.ok) throw new Error('No se pudo leer la imagen .hex.');
      const hexText = await res.text();
      await flashMega2560(
        hexText,
        (pct) => {
          setFlashPct(pct);
          serialRef.current?.pulseTx();
        },
        (msg) => serialRef.current?.appendRxChunk(msg)
      );
      serialRef.current?.setConnectionState('idle');
    } catch (err) {
      serialRef.current?.setConnectionState('error');
      serialRef.current?.logSystem(`[Error STK500v2] ${err.message}`);
    }
  }, [activeProject, validHexUrl, closeMegaSerialMonitorIfOpen]);

  const handleLocalHexSelected = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      serialRef.current?.expand();
      serialRef.current?.stopDemo();
      try {
        await closeMegaSerialMonitorIfOpen();
        setFlashPct(0);
        serialRef.current?.setConnectionState('connected', 'ISP STK500V2 • LOCAL');
        const hexText = await file.text();
        serialRef.current?.logSystem(`[Mega 2560] Imagen local: ${file.name}`);
        await flashMega2560(
          hexText,
          (pct) => {
            setFlashPct(pct);
            serialRef.current?.pulseTx();
          },
          (msg) => serialRef.current?.appendRxChunk(msg)
        );
        serialRef.current?.setConnectionState('idle');
      } catch (err) {
        serialRef.current?.setConnectionState('error');
        serialRef.current?.logSystem(`[Error STK500v2] ${err.message}`);
      }
    },
    [closeMegaSerialMonitorIfOpen]
  );

  const handlePicoRun = useCallback(() => {
    serialRef.current?.expand();
    serialRef.current?.stopDemo();
    if (!liveCode.trim()) {
      serialRef.current?.logSystem('[Aviso] Código fuente vacío.');
      return;
    }
    serialRef.current?.setConnectionState('connected', 'RAW REPL • 115200 BD');
    serialRef.current?.pulseTx();
    picoRef.current.runInRealTime(liveCode).catch((err) => {
      serialRef.current?.setConnectionState('error');
      serialRef.current?.logSystem(`[Error REPL] ${err.message}`);
    });
  }, [liveCode]);

  const handlePicoSaveMain = useCallback(() => {
    serialRef.current?.expand();
    serialRef.current?.stopDemo();
    serialRef.current?.setConnectionState('connected', 'FLASH FS • 115200 BD');
    serialRef.current?.pulseTx();
    picoRef.current.saveAsMain(liveCode).catch((err) => {
      serialRef.current?.setConnectionState('error');
      serialRef.current?.logSystem(`[Error Flash] ${err.message}`);
    });
  }, [liveCode]);

  const handlePicoStop = useCallback(() => {
    serialRef.current?.pulseTx();
    picoRef.current.stop();
  }, []);

  const handlePicoDisconnect = useCallback(async () => {
    await picoRef.current.disconnect();
    serialRef.current?.setConnectionState('idle');
  }, []);

  const handleSerialTransmit = useCallback(async (payloadWithEol) => {
    if (megaWriterRef.current) {
      await megaWriterRef.current.write(new TextEncoder().encode(payloadWithEol));
    } else if (picoRef.current?.writer) {
      await picoRef.current.writer.write(new TextEncoder().encode(payloadWithEol));
    } else {
      serialRef.current?.logSystem(
        '[Aviso UART] Ningún puerto físico abierto. Abre la Terminal Serie USB para transmitir al hardware.'
      );
    }
  }, []);

  function handleDownloadLiveCode() {
    if (!activeProject) return;
    const filename =
      (activeProject.codigoUrl || '').split('/').pop() ||
      (activeProject.placa === 'pico' ? 'main.py' : 'sketch.ino');
    const blob = new Blob([liveCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  async function handleShareLink() {
    if (!activeProject) return;
    const hash = getProjectHash(activeProject);
    suppressHashRef.current = true;
    window.history.replaceState(null, '', hash);
    setTimeout(() => {
      suppressHashRef.current = false;
    }, 0);
    const shareUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1500);
    } catch {
      serialRef.current?.logSystem(`Enlace directo: ${shareUrl}`);
      serialRef.current?.expand();
    }
  }

  const fileBase = (activeProject?.codigoUrl || '').split('/').pop() || 'main.c';
  const codeLang = activeProject?.placa === 'pico' ? 'python' : 'cpp';
  const codeLangLabel = activeProject?.placa === 'pico' ? 'MicroPython' : 'C++ / AVR';
  const isCodeModified = liveCode !== originalCode;

  return (
    <>
      {/* ==================== ESCENARIO INTERACTIVO 3D TIPO CAD ==================== */}
      <HardwareStage3D
        view={view}
        platforms={platforms}
        selectedPlatform={selectedPlatform}
        projects={visibleProjects}
        activeProjectId={activeProject?.id}
        onSelectPlatform={(pid) => goPlatform(pid, true)}
        onBackOverview={() => goOverview(true)}
        onSkipToLab={() => {
          const target = activeProject || visibleProjects[0] || projects[0];
          if (target) openProjectInLab(target.id, 'all', true);
        }}
        onOpenProject={(projId, pid) => openProjectInLab(projId, pid, true)}
      />

      {/* ==================== BANCO DE INGENIERÍA / LABORATORIO ==================== */}
      <div id="lab-workspace" className="lab-workspace" aria-hidden={view !== 'lab'}>
        <header className="lab-header">
          <div className="lab-header-left">
            <div className="header-breadcrumb">
              <span className="crumb-inst">IT APIZACO</span>
              <span className="crumb-sep">/</span>
              <h1>Laboratorio de Sistemas Embebidos</h1>
            </div>
            <p>
              Documentación eléctrica, edición en vivo, transferencia Web Serial e instrumentación
              UART
            </p>
          </div>
          <div className="lab-header-nav">
            <button
              id="btn-return-menu"
              className="secondary btn-nav"
              type="button"
              onClick={() =>
                goPlatform(selectedPlatform || activeProject?.platform || 'arduino', true)
              }
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect width="7" height="7" x="3" y="3" rx="1" />
                <rect width="7" height="7" x="14" y="3" rx="1" />
                <rect width="7" height="7" x="14" y="14" rx="1" />
                <rect width="7" height="7" x="3" y="14" rx="1" />
              </svg>
              <span>Visor de pines 3D</span>
            </button>
            <button
              id="btn-return-3d"
              className="btn-nav btn-3d-home"
              type="button"
              onClick={() => goOverview(true)}
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                <path d="m3.3 7 8.7 5 8.7-5" />
                <path d="M12 22V12" />
              </svg>
              <span>Arquitecturas</span>
            </button>
          </div>
        </header>

        <main className="layout">
          <Sidebar
            projects={projects}
            activeProjectId={activeProject?.id}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            activeTag={activeTag}
            onTagChange={setActiveTag}
            searchQuery={sidebarQuery}
            onSearchChange={setSidebarQuery}
            showDrafts={showDrafts}
            onToggleDrafts={() => setShowDrafts((v) => !v)}
            draftCount={draftCount}
            onSelectProject={(proj) => {
              setActiveProject(proj);
              setSelectedPlatform(proj.platform);
              pushHash(getProjectHash(proj));
            }}
          />

          <section className="content" id="project-view">
            {activeProject && (
              <>
                <div className="header-row">
                  <div className="proj-heading-group">
                    <div className="proj-badges-row">
                      <span id="proj-board" className={`badge ${activeProject.placa}`}>
                        {activeProject.etiqueta}
                      </span>
                      <span id="proj-course-meta" className="meta-pill">
                        {activeProject.materia} • {activeProject.semestre}
                      </span>
                      <span id="proj-baud-meta" className="meta-pill">
                        {activeProject.baudRate || 9600} BD
                      </span>
                      {activeProject.draft && (
                        <span id="proj-draft-badge" className="draft-pill">
                          Reservada
                        </span>
                      )}
                    </div>
                    <h2 id="proj-title">{activeProject.titulo}</h2>
                  </div>

                  <div className="downloads-wrap">
                    <button
                      id="btn-open-report-modal"
                      className="btn-report-export"
                      type="button"
                      title="Exportar reporte institucional en formato Word (.docx)"
                      onClick={() => setReportModalOpen(true)}
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" x2="8" y1="13" y2="13" />
                        <line x1="16" x2="8" y1="17" y2="17" />
                        <line x1="10" x2="8" y1="9" y2="9" />
                      </svg>
                      <span>Reporte .docx</span>
                    </button>

                    <button
                      id="btn-share-link"
                      className="secondary btn-share"
                      type="button"
                      title="Copiar enlace permanente de esta práctica"
                      onClick={handleShareLink}
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                      </svg>
                      <span>{shareCopied ? 'Copiado' : 'Enlace'}</span>
                    </button>

                    <div className="downloads" id="proj-downloads">
                      {validCodeUrl && (
                        <button
                          type="button"
                          className="dl-link"
                          title="Descargar el código actual del editor (incluye tus modificaciones en vivo)"
                          onClick={handleDownloadLiveCode}
                        >
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" x2="12" y1="15" y2="3" />
                          </svg>
                          <span>{fileBase}</span>
                        </button>
                      )}
                      {activeProject.placa === 'mega' && validHexUrl && (
                        <a className="dl-link" href={validHexUrl} download>
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 10 12 15 17 10" />
                            <line x1="12" x2="12" y1="15" y2="3" />
                          </svg>
                          <span>.hex</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <p id="proj-desc">{activeProject.descripcion}</p>

                {!supportsWebSerial && (
                  <div id="webserial-notice" className="warning-banner" role="status">
                    <span className="status-led" data-state="warn" />
                    <span>
                      <strong>Modo consulta:</strong> este navegador no expone la API Web Serial.
                      Para programar placas físicas por USB abre la estación en Chrome, Edge u Opera
                      de escritorio.
                    </span>
                  </div>
                )}

                <div className="actions" id="proj-actions">
                  {activeProject.placa === 'pico' ? (
                    <>
                      <button
                        type="button"
                        className="btn-hw-primary"
                        disabled={!supportsWebSerial}
                        onClick={handlePicoRun}
                      >
                        <span className="status-led led-run" />
                        <span>Ejecutar en RAM (REPL)</span>
                      </button>
                      <button
                        type="button"
                        disabled={!supportsWebSerial}
                        onClick={handlePicoSaveMain}
                      >
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                          <polyline points="17 21 17 13 7 13 7 21" />
                          <polyline points="7 3 7 8 15 8" />
                        </svg>
                        <span>Subir main.py</span>
                      </button>
                      <button
                        type="button"
                        className="btn-hw-stop"
                        disabled={!supportsWebSerial}
                        onClick={handlePicoStop}
                      >
                        <span className="status-led led-stop" />
                        <span>Detener</span>
                      </button>
                      <button
                        type="button"
                        className="btn-hw-stop"
                        disabled={!supportsWebSerial}
                        onClick={handlePicoDisconnect}
                      >
                        Desconectar USB
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn-hw-primary"
                        disabled={!supportsWebSerial}
                        onClick={handleFlashMegaHex}
                      >
                        <span className="status-led led-run" />
                        <span>Cargar .hex (STK500v2)</span>
                      </button>
                      <button
                        type="button"
                        disabled={!supportsWebSerial}
                        onClick={() => {
                          if (localHexInputRef.current) {
                            localHexInputRef.current.value = '';
                            localHexInputRef.current.click();
                          }
                        }}
                      >
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
                        </svg>
                        <span>Cargar .hex local</span>
                      </button>
                      <button
                        type="button"
                        id="btn-mega-monitor"
                        className={megaMonitorOpen ? 'btn-hw-stop' : ''}
                        disabled={!supportsWebSerial}
                        onClick={toggleMegaSerialMonitor}
                      >
                        {megaMonitorOpen ? (
                          <>
                            <span className="status-led led-stop" />
                            <span>Cerrar puerto UART</span>
                          </>
                        ) : (
                          <>
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <polyline points="4 17 10 11 4 5" />
                              <line x1="12" x2="20" y1="19" y2="19" />
                            </svg>
                            <span>Conectar UART USB</span>
                          </>
                        )}
                      </button>
                    </>
                  )}
                </div>

                <input
                  id="local-hex-input"
                  ref={localHexInputRef}
                  type="file"
                  accept=".hex"
                  className="hidden"
                  onChange={handleLocalHexSelected}
                />

                {flashPct !== null && (
                  <div id="progress-wrap" className="progress-wrap">
                    <div
                      id="progress-bar"
                      className="progress-bar"
                      style={{ width: `${flashPct}%` }}
                    />
                  </div>
                )}

                <div className="grid-2">
                  <CodeEditorPanel
                    filename={fileBase}
                    lang={codeLang}
                    langLabel={codeLangLabel}
                    code={liveCode}
                    modified={isCodeModified}
                    onChange={setLiveCode}
                    onReset={() => setLiveCode(originalCode)}
                    onCopyFailed={() =>
                      serialRef.current?.logSystem(
                        '[Aviso] No se pudo copiar automáticamente al portapapeles.'
                      )
                    }
                  />

                  <DocsPanel
                    project={activeProject}
                    schematicSrc={schematicSrc}
                    bgMode={bgMode}
                    onCycleBg={() => setBgModeIdx((i) => (i + 1) % BG_MODES.length)}
                    onOpenLightbox={() => setLightboxOpen(true)}
                    notesMarkdown={notesMarkdown}
                    codeUrl={validCodeUrl}
                    hexUrl={validHexUrl}
                  />
                </div>

                <SerialInstrument
                  ref={serialRef}
                  baudRate={baudRate}
                  onBaudChange={setBaudRate}
                  onTransmit={handleSerialTransmit}
                />
              </>
            )}
          </section>
        </main>
      </div>

      {/* ==================== INSPECTOR LIGHTBOX DE ESQUEMAS ==================== */}
      <SchematicLightbox
        open={lightboxOpen}
        title={activeProject?.titulo}
        src={schematicSrc}
        bgMode={bgMode}
        onCycleBg={() => setBgModeIdx((i) => (i + 1) % BG_MODES.length)}
        onClose={() => setLightboxOpen(false)}
      />

      {/* ==================== MODAL REPORTE INSTITUCIONAL .DOCX ==================== */}
      <ReportModal
        open={reportModalOpen}
        project={activeProject}
        sourceCode={liveCode}
        schematicSrc={schematicSrc}
        onClose={() => setReportModalOpen(false)}
      />
    </>
  );
}
