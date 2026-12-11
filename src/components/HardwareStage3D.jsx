import React, { useEffect, useMemo, useRef, useState } from 'react';
import { initHardwareScene3D } from '../engine/scene3d.js';

export default function HardwareStage3D({
  view,
  platforms,
  selectedPlatform,
  projects,
  activeProjectId,
  onSelectPlatform,
  onBackOverview,
  onSkipToLab,
  onOpenProject
}) {
  const canvasRef = useRef(null);
  const controllerRef = useRef(null);
  const onSelectPlatformRef = useRef(onSelectPlatform);
  onSelectPlatformRef.current = onSelectPlatform;

  const [hoveredPlatform, setHoveredPlatform] = useState(null);
  const [topDownMode, setTopDownMode] = useState(false);
  const [menuQuery, setMenuQuery] = useState('');
  const [hudPinText, setHudPinText] = useState(
    'Pasa el cursor sobre una práctica para resaltar pines en 3D'
  );

  // Inicializar escena WebGL / Three.js con limpieza estricta en unmount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let cancelled = false;
    let instance = null;

    initHardwareScene3D(canvas, {
      onHover(platformId) {
        if (!cancelled) setHoveredPlatform(platformId);
      },
      onSelect(platformId) {
        if (!cancelled) onSelectPlatformRef.current?.(platformId);
      }
    }).then((ctrl) => {
      if (cancelled) {
        ctrl?.dispose?.();
        return;
      }
      instance = ctrl;
      controllerRef.current = ctrl;

      // Aplicar estado actual tras la carga asíncrona del motor 3D
      if (view === 'lab') {
        ctrl.setPaused(true);
      } else if (view === 'platform' && selectedPlatform) {
        ctrl.setPaused(false);
        ctrl.selectPlatform(selectedPlatform);
      } else {
        ctrl.setPaused(false);
        ctrl.setOverview();
      }
    });

    return () => {
      cancelled = true;
      controllerRef.current = null;
      instance?.dispose?.();
    };
  }, []);

  // Sincronizar vista (overview / platform / lab) con el controlador 3D
  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;

    if (view === 'overview') {
      setTopDownMode(false);
      ctrl.setPaused(false);
      ctrl.setOverview();
    } else if (view === 'platform' && selectedPlatform) {
      setMenuQuery('');
      ctrl.setPaused(false);
      ctrl.selectPlatform(selectedPlatform);
      ctrl.setTopDownMode(topDownMode);
    } else if (view === 'lab') {
      const timer = setTimeout(() => {
        controllerRef.current?.setPaused(true);
      }, 480);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [view, selectedPlatform]);

  const arduinoCount = useMemo(
    () => projects.filter((p) => p.platform === 'arduino').length,
    [projects]
  );
  const raspberryCount = useMemo(
    () => projects.filter((p) => p.platform === 'raspberry').length,
    [projects]
  );

  const platformMeta = selectedPlatform ? platforms[selectedPlatform] : null;

  const platformProjects = useMemo(
    () => projects.filter((p) => p.platform === selectedPlatform),
    [projects, selectedPlatform]
  );

  const filteredPlatformProjects = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return platformProjects;
    return platformProjects.filter((p) => {
      const pinText = (p.pinout || []).map((r) => `${r.pin} ${r.senal}`).join(' ');
      const hay = `${p.titulo} ${p.descripcion} ${p.tags.join(' ')} ${pinText}`.toLowerCase();
      return hay.includes(q);
    });
  }, [platformProjects, menuQuery]);

  const defaultPinProject = useMemo(
    () =>
      filteredPlatformProjects.find((p) => p.id === activeProjectId) ||
      filteredPlatformProjects[0] ||
      null,
    [filteredPlatformProjects, activeProjectId]
  );

  function applyPinPreview(proj, isExplicitHover, nextTopDown = topDownMode) {
    const pins = proj?.pins3d || [];
    controllerRef.current?.highlightPins(selectedPlatform, pins, isExplicitHover);

    if (nextTopDown && !isExplicitHover) {
      setHudPinText(
        'HOJA DE DATOS CENITAL: pasa el cursor sobre una práctica para aislar sus pines'
      );
    } else if (pins.length > 0 && proj) {
      const readablePins =
        (proj.pinout || []).map((r) => r.pin).join(' • ') || pins.join(', ');
      setHudPinText(`P${proj.num || ''} PINOUT ACTIVO: ${readablePins}`);
    } else {
      setHudPinText('Pasa el cursor sobre una práctica para resaltar pines en 3D');
    }
  }

  // Resaltar pines por defecto al entrar a una plataforma o cambiar de filtro
  useEffect(() => {
    if (view !== 'platform' || !selectedPlatform) return;
    applyPinPreview(defaultPinProject, false, topDownMode);
  }, [view, selectedPlatform, defaultPinProject, topDownMode]);

  function handleCameraMode(enableTopDown) {
    setTopDownMode(enableTopDown);
    controllerRef.current?.setTopDownMode(enableTopDown);
    applyPinPreview(defaultPinProject, false, enableTopDown);
  }

  return (
    <section
      id="home-3d-stage"
      className="stage-3d"
      aria-label="Selección e inspección CAD de arquitecturas"
      aria-hidden={view === 'lab'}
    >
      <canvas id="webgl-canvas" ref={canvasRef} />

      {/* Cabecera unificada superior */}
      <div className="stage-topbar">
        <div className="brand-mark">
          <span className="brand-code">IT APIZACO</span>
          <span className="brand-divider">/</span>
          <span className="brand-name">Laboratorio de Sistemas Embebidos</span>
        </div>
        <button id="btn-skip-to-lab" className="btn-ghost" type="button" onClick={onSkipToLab}>
          <span>Índice de prácticas</span>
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
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Encabezado editorial sobrio */}
      <div id="hero-copy" className="hero-copy">
        <span className="eyebrow">INGENIERÍA MECATRÓNICA • MICROCONTROLADORES</span>
        <h1>Arquitecturas de Hardware</h1>
        <p>
          Inspecciona el modelo 3D, consulta hojas de interconexión eléctrica, edita parámetros en
          vivo y transfiere binarios o scripts directamente por Web Serial.
        </p>
      </div>

      {/* HUD de cámara CAD y lectura activa de pines */}
      <div
        id="board-inspect-hud"
        className="board-inspect-hud"
        aria-hidden={view !== 'platform'}
      >
        <button id="btn-back-overview" className="btn-hud" type="button" onClick={onBackOverview}>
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
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span>Vista general</span>
        </button>

        <div className="cad-view-toggle" role="group" aria-label="Modo de cámara CAD">
          <button
            id="btn-cam-3d"
            className={`cam-mode-btn ${!topDownMode ? 'active' : ''}`}
            type="button"
            onClick={() => handleCameraMode(false)}
          >
            <span>Vista 3D</span>
          </button>
          <button
            id="btn-cam-topdown"
            className={`cam-mode-btn ${topDownMode ? 'active' : ''}`}
            type="button"
            onClick={() => handleCameraMode(true)}
          >
            <span>Pinout Cenital</span>
          </button>
        </div>

        <div id="hud-pin-readout" className="inspect-hint">
          <span className="status-led" data-state="connected" />
          <span id="hud-pin-text">{hudPinText}</span>
        </div>
      </div>

      {/* Tarjetas inferiores de selección de arquitectura */}
      <div id="platform-dock" className="platform-dock">
        <button
          className={`platform-card card-arduino ${hoveredPlatform === 'arduino' ? 'is-hovered' : ''}`}
          data-select-platform="arduino"
          type="button"
          onMouseEnter={() => controllerRef.current?.setExternalHover('arduino')}
          onMouseLeave={() => controllerRef.current?.setExternalHover(null)}
          onClick={() => onSelectPlatform('arduino')}
        >
          <div className="platform-card-top">
            <span className="platform-index">01</span>
            <span className="platform-tag">ATMEGA2560 • 16 MHZ • 5.0 V • STK500V2</span>
          </div>
          <div className="platform-card-main">
            <div>
              <h2>Arduino Mega 2560</h2>
              <p>
                54 líneas GPIO, 16 canales SAR ADC de 10 bits, 4 puertos UART hardware y carga
                directa de binarios HEX.
              </p>
            </div>
          </div>
          <div className="platform-card-cta">
            <span id="count-arduino" className="mono-count">
              {arduinoCount} {arduinoCount === 1 ? 'práctica' : 'prácticas'}
            </span>
            <span className="cta-arrow">
              <span>Explorar arquitectura</span>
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
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </span>
          </div>
        </button>

        <button
          className={`platform-card card-raspberry ${hoveredPlatform === 'raspberry' ? 'is-hovered' : ''}`}
          data-select-platform="raspberry"
          type="button"
          onMouseEnter={() => controllerRef.current?.setExternalHover('raspberry')}
          onMouseLeave={() => controllerRef.current?.setExternalHover(null)}
          onClick={() => onSelectPlatform('raspberry')}
        >
          <div className="platform-card-top">
            <span className="platform-index">02</span>
            <span className="platform-tag">RP2040 • 133 MHZ • 3.3 V • MICROPYTHON</span>
          </div>
          <div className="platform-card-main">
            <div>
              <h2>Raspberry Pi Pico W</h2>
              <p>
                Doble núcleo ARM Cortex-M0+, radio 2.4 GHz CYW43439 (Wi-Fi / BLE) y ejecución en
                tiempo real vía Raw REPL.
              </p>
            </div>
          </div>
          <div className="platform-card-cta">
            <span id="count-raspberry" className="mono-count">
              {raspberryCount} {raspberryCount === 1 ? 'práctica' : 'prácticas'}
            </span>
            <span className="cta-arrow">
              <span>Explorar arquitectura</span>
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
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </span>
          </div>
        </button>
      </div>

      {/* Panel lateral desplegable de prácticas */}
      <aside id="platform-menu" className="platform-menu" aria-hidden={view !== 'platform'}>
        <div className="platform-menu-inner">
          <div className="menu-nav-row">
            <button id="btn-menu-back" className="btn-menu-back" type="button" onClick={onBackOverview}>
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
                <path d="m15 18-6-6 6-6" />
              </svg>
              <span>Volver</span>
            </button>
            <div className="platform-switcher" role="tablist" aria-label="Cambiar plataforma">
              <button
                className={`switch-pill ${selectedPlatform === 'arduino' ? 'active' : ''}`}
                data-switch-platform="arduino"
                type="button"
                onClick={() => onSelectPlatform('arduino')}
              >
                Arduino Mega
              </button>
              <button
                className={`switch-pill ${selectedPlatform === 'raspberry' ? 'active' : ''}`}
                data-switch-platform="raspberry"
                type="button"
                onClick={() => onSelectPlatform('raspberry')}
              >
                Pico W
              </button>
            </div>
          </div>

          {platformMeta && (
            <div className="menu-platform-header">
              <span id="menu-platform-badge" className={`badge ${platformMeta.badgeClass}`}>
                {platformMeta.badgeLabel}
              </span>
              <h2 id="menu-platform-title">{platformMeta.menuTitle}</h2>
              <p id="menu-platform-desc">{platformMeta.description}</p>
              <div id="menu-platform-specs" className="spec-chips">
                {(platformMeta.specs || []).map((spec) => (
                  <span className="spec-chip" key={spec}>
                    {spec}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="menu-search-wrap">
            <div className="search-field">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                id="menu-search"
                className="menu-search-input"
                type="search"
                placeholder="Filtrar por número, pin (GP15, D13) o protocolo..."
                autoComplete="off"
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="menu-divider">
            <span>ÍNDICE DE PRÁCTICAS // HOVER RESALTA PINES 3D</span>
            <span id="menu-project-counter">
              {filteredPlatformProjects.length} / {platformProjects.length}
            </span>
          </div>

          <div id="menu-project-list" className="menu-project-list">
            {filteredPlatformProjects.length === 0 ? (
              <div className="spec-chip" style={{ padding: '0.9rem', textAlign: 'center' }}>
                Sin coincidencias para &ldquo;{menuQuery}&rdquo;.
              </div>
            ) : (
              filteredPlatformProjects.map((proj, idx) => {
                const numStr = String(proj.num || idx + 1).padStart(2, '0');
                return (
                  <button
                    key={proj.id}
                    type="button"
                    className="menu-proj-card"
                    style={{ '--stagger': `${Math.min(idx * 26, 220)}ms` }}
                    onMouseEnter={() => applyPinPreview(proj, true)}
                    onFocus={() => applyPinPreview(proj, true)}
                    onMouseLeave={() => applyPinPreview(defaultPinProject, false)}
                    onClick={() => onOpenProject(proj.id, selectedPlatform)}
                  >
                    <div className="menu-proj-meta">
                      <span className="menu-proj-index">P-{numStr}</span>
                      <div className="menu-proj-tags">
                        {proj.tags.slice(0, 3).map((tag) => (
                          <span className="menu-proj-tag" key={tag}>
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                    <h3>{proj.titulo}</h3>
                    <p>{proj.descripcion}</p>
                    <div className="menu-proj-foot">
                      <div className="menu-pin-pills">
                        {(proj.pinout || []).slice(0, 3).map((r, rIdx) => (
                          <span className="menu-pin-chip" key={rIdx}>
                            {r.pin.split('(')[0].trim()}
                          </span>
                        ))}
                      </div>
                      <span className="menu-proj-open">Abrir estación →</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </aside>
    </section>
  );
}
