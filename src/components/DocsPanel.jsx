import React, { useEffect, useMemo, useState } from 'react';
import PinoutBomSheet from './PinoutBomSheet.jsx';
import { renderSimpleMarkdown } from '../utils/markdown.js';

const BG_LABELS = {
  dim: 'Fondo: Atenuado',
  soft: 'Fondo: Claro',
  dark: 'Fondo: Oscuro'
};

export default function DocsPanel({
  project,
  schematicSrc,
  bgMode,
  onCycleBg,
  onOpenLightbox,
  notesMarkdown,
  codeUrl,
  hexUrl
}) {
  const [activeTab, setActiveTab] = useState('esquema');
  const hasGraphic = Boolean(schematicSrc);

  useEffect(() => {
    if (!hasGraphic && activeTab === 'pinout') {
      setActiveTab('esquema');
    }
  }, [hasGraphic, activeTab]);

  const notesHtml = useMemo(() => renderSimpleMarkdown(notesMarkdown), [notesMarkdown]);

  const resourceItems = useMemo(() => {
    if (!project) return [];
    const items = [];
    const fileBase = (project.codigoUrl || '').split('/').pop() || 'fuente';

    if (codeUrl) {
      items.push({
        titulo: `Código fuente (${fileBase})`,
        subtitulo:
          project.placa === 'pico' ? 'Script MicroPython • RP2040' : 'Fuente C++ / AVR • ATmega2560',
        url: codeUrl,
        accion: 'Descargar original',
        download: true
      });
    }

    if (project.placa === 'mega' && hexUrl) {
      items.push({
        titulo: 'Imagen binaria Intel HEX (.hex)',
        subtitulo: 'ATmega2560 • 16 MHz • STK500v2',
        url: hexUrl,
        accion: 'Descargar .hex',
        download: true
      });
    }

    for (const rec of project.recursos || []) {
      if (!rec.url) continue;
      const isExt = rec.externo || /^https?:\/\//i.test(rec.url);
      items.push({
        titulo: rec.titulo || 'Archivo técnico adicional',
        subtitulo: rec.tipo || 'Entregable de ingeniería',
        url: rec.url,
        accion: isExt ? 'Abrir ↗' : 'Descargar',
        download: !isExt
      });
    }

    return items;
  }, [project, codeUrl, hexUrl]);

  const showSchematicTools = activeTab === 'esquema' && hasGraphic;

  return (
    <div className="card docs-card">
      <div className="card-head tabs-head">
        <div className="doc-tabs" role="tablist" aria-label="Documentación técnica">
          <button
            id="tab-btn-esquema"
            className={`doc-tab ${activeTab === 'esquema' ? 'active' : ''}`}
            role="tab"
            aria-selected={activeTab === 'esquema'}
            type="button"
            onClick={() => setActiveTab('esquema')}
          >
            {hasGraphic ? 'Esquema' : 'Interconexión / BOM'}
          </button>

          {hasGraphic && (
            <button
              id="tab-btn-pinout"
              className={`doc-tab ${activeTab === 'pinout' ? 'active' : ''}`}
              role="tab"
              aria-selected={activeTab === 'pinout'}
              type="button"
              onClick={() => setActiveTab('pinout')}
            >
              Pinout / BOM
            </button>
          )}

          <button
            className={`doc-tab ${activeTab === 'notas' ? 'active' : ''}`}
            role="tab"
            aria-selected={activeTab === 'notas'}
            type="button"
            onClick={() => setActiveTab('notas')}
          >
            Notas
          </button>

          <button
            className={`doc-tab ${activeTab === 'recursos' ? 'active' : ''}`}
            role="tab"
            aria-selected={activeTab === 'recursos'}
            type="button"
            onClick={() => setActiveTab('recursos')}
          >
            Archivos
          </button>
        </div>

        {showSchematicTools && (
          <div id="schematic-toolbar" className="schematic-toolbar">
            <button
              id="btn-schematic-bg"
              className="secondary btn-tiny"
              type="button"
              title="Alternar contraste de superficie del diagrama"
              onClick={onCycleBg}
            >
              {BG_LABELS[bgMode] || 'Fondo: Atenuado'}
            </button>
            <button
              id="btn-open-lightbox"
              className="secondary btn-tiny"
              type="button"
              title="Inspeccionar diagrama a pantalla completa"
              onClick={onOpenLightbox}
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
                <polyline points="15 3 21 3 21 9" />
                <polyline points="9 21 3 21 3 15" />
                <line x1="21" x2="14" y1="3" y2="10" />
                <line x1="3" x2="10" y1="21" y2="14" />
              </svg>
              <span>Zoom</span>
            </button>
          </div>
        )}
      </div>

      {/* Pestaña 1: Esquema (.svg / .png) o Matriz Pinout/BOM por defecto */}
      {activeTab === 'esquema' && (
        <div id="tab-panel-esquema" className="doc-panel active">
          {hasGraphic ? (
            <div id="schematic-surface" className="schematic-box" data-bg={bgMode}>
              <div
                className="schematic-frame"
                id="schematic-click-target"
                title="Haz clic para abrir el inspector con zoom"
                onClick={onOpenLightbox}
              >
                <img
                  id="proj-schematic"
                  src={schematicSrc}
                  alt={`Diagrama esquemático — ${project?.titulo || ''}`}
                />
              </div>
              <span className="schematic-zoom-hint">
                Clic sobre el esquemático para inspección con zoom y paneo
              </span>
            </div>
          ) : (
            <div id="schematic-fallback-sheet" className="pinout-panel-scroll">
              <PinoutBomSheet project={project} showSchematicNote />
            </div>
          )}
        </div>
      )}

      {/* Pestaña 2: Tabla dedicada de Pinout / BOM */}
      {activeTab === 'pinout' && hasGraphic && (
        <div id="tab-panel-pinout" className="doc-panel active">
          <div id="proj-pinout-body" className="pinout-panel-scroll">
            <PinoutBomSheet project={project} showSchematicNote={false} />
          </div>
        </div>
      )}

      {/* Pestaña 3: Notas técnicas */}
      {activeTab === 'notas' && (
        <div id="tab-panel-notas" className="doc-panel active">
          <div
            id="proj-notes-body"
            className="markdown-body"
            dangerouslySetInnerHTML={{ __html: notesHtml }}
          />
        </div>
      )}

      {/* Pestaña 4: Archivos */}
      {activeTab === 'recursos' && (
        <div id="tab-panel-recursos" className="doc-panel active">
          <div id="proj-resources-body" className="resources-body">
            {resourceItems.length === 0 ? (
              <p className="muted-note">
                No hay archivos binarios adicionales registrados para esta práctica.
              </p>
            ) : (
              <div className="resource-list">
                {resourceItems.map((item, idx) => (
                  <div className="resource-item" key={idx}>
                    <div className="resource-info">
                      <strong>{item.titulo}</strong>
                      <span>{item.subtitulo}</span>
                    </div>
                    <a
                      className="dl-link btn-small"
                      href={item.url}
                      download={item.download ? '' : undefined}
                      target={item.download ? undefined : '_blank'}
                      rel={item.download ? undefined : 'noopener noreferrer'}
                    >
                      {item.accion}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
