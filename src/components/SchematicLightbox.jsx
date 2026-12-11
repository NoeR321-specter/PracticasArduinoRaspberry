import React, { useEffect, useRef, useState } from 'react';

export default function SchematicLightbox({ open, title, src, bgMode, onCycleBg, onClose }) {
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (open) {
      setScale(1);
      setPan({ x: 0, y: 0 });
      setDragging(false);
    }
  }, [open, src]);

  useEffect(() => {
    if (!dragging) return undefined;
    const onMove = (e) => {
      setPan({
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y
      });
    };
    const onUp = () => setDragging(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging]);

  if (!open || !src) return null;

  return (
    <div
      id="schematic-lightbox"
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Inspección de diagrama esquemático"
    >
      <div className="lightbox-topbar">
        <span id="lightbox-title" className="lightbox-title">
          {title ? `ESQUEMA // ${title}` : 'Diagrama esquemático'}
        </span>
        <div className="lightbox-controls">
          <button
            id="lb-zoom-out"
            className="secondary btn-small"
            type="button"
            title="Reducir"
            onClick={() => setScale((s) => Math.max(0.5, +(s - 0.25).toFixed(2)))}
          >
            −
          </button>
          <span id="lb-zoom-label" className="lb-zoom-label">
            {Math.round(scale * 100)}%
          </span>
          <button
            id="lb-zoom-in"
            className="secondary btn-small"
            type="button"
            title="Acercar"
            onClick={() => setScale((s) => Math.min(6, +(s + 0.25).toFixed(2)))}
          >
            +
          </button>
          <button
            id="lb-zoom-reset"
            className="secondary btn-small"
            type="button"
            onClick={() => {
              setScale(1);
              setPan({ x: 0, y: 0 });
            }}
          >
            1:1
          </button>
          <button id="lb-toggle-bg" className="secondary btn-small" type="button" onClick={onCycleBg}>
            Fondo
          </button>
          <button id="lb-close" className="secondary btn-small" type="button" onClick={onClose}>
            Cerrar [Esc]
          </button>
        </div>
      </div>

      <div
        id="lightbox-stage"
        className={`lightbox-stage ${dragging ? 'is-dragging' : ''}`}
        data-bg={bgMode}
        onWheel={(e) => {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.18 : -0.18;
          setScale((s) => Math.max(0.5, Math.min(6, +(s + delta).toFixed(2))));
        }}
        onPointerDown={(e) => {
          setDragging(true);
          dragStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
        }}
      >
        <img
          id="lightbox-img"
          src={src}
          alt="Esquema ampliado"
          draggable={false}
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }}
        />
      </div>
    </div>
  );
}
