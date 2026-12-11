import React, { useEffect, useRef, useState } from 'react';
import { buildInstitutionalReportDocx, loadImageForDocx } from '../utils/docx-report.js';

const COVER_STORAGE_KEY = 'lab_tecnm_cover_prefs_v1';

function formatDefaultPlaceDate() {
  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];
  const d = new Date();
  return `Apizaco Tlaxcala a ${d.getDate()} de ${meses[d.getMonth()]} de ${d.getFullYear()}`;
}

function readSavedPrefs() {
  try {
    return JSON.parse(localStorage.getItem(COVER_STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export default function ReportModal({ open, project, sourceCode, schematicSrc, onClose }) {
  const [alumno, setAlumno] = useState('Noe Rugerio Montiel');
  const [control, setControl] = useState('23370255');
  const [docente, setDocente] = useState('Dr. Haydee Patricia Martínez Hernández');
  const [materia, setMateria] = useState('MICROCONTROLADORES');
  const [depto, setDepto] = useState('Departamento de Metal Mecánica');
  const [carrera, setCarrera] = useState('INGENIERÍA EN MECATRONICA');
  const [fecha, setFecha] = useState(formatDefaultPlaceDate);
  const [extraNotes, setExtraNotes] = useState('');
  const [includeConclusion, setIncludeConclusion] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'info'|'error'|'success', text }
  const extraFilesRef = useRef(null);

  useEffect(() => {
    if (!open || !project) return;
    const saved = readSavedPrefs();
    if (saved.alumno) setAlumno(saved.alumno);
    if (saved.control) setControl(saved.control);
    if (saved.docente) setDocente(saved.docente);
    if (saved.depto) setDepto(saved.depto);
    if (saved.carrera) setCarrera(saved.carrera);

    setMateria((project.materia || 'MICROCONTROLADORES').toUpperCase());
    setFecha((prev) => prev || formatDefaultPlaceDate());
    setStatus(null);
    if (extraFilesRef.current) extraFilesRef.current.value = '';
  }, [open, project]);

  if (!open || !project) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      localStorage.setItem(
        COVER_STORAGE_KEY,
        JSON.stringify({
          alumno: alumno.trim(),
          control: control.trim(),
          docente: docente.trim(),
          depto: depto.trim(),
          carrera: carrera.trim()
        })
      );
    } catch {
      // Ignorar si localStorage no está disponible
    }

    setBusy(true);
    try {
      setStatus({ type: 'info', text: '1/3 Procesando diagramas e información eléctrica...' });

      const circuitImages = [];
      if (schematicSrc) {
        try {
          circuitImages.push(await loadImageForDocx(schematicSrc));
        } catch {
          // Continuar sin imagen remota
        }
      }

      const extraFiles = Array.from(extraFilesRef.current?.files || []);
      for (const file of extraFiles) {
        circuitImages.push(await loadImageForDocx(file));
      }

      setStatus({
        type: 'info',
        text: '2/3 Redactando Introducción, Objetivos, BOM y Desarrollo con gemini-4-hydrogen...'
      });

      const pinoutContext = (project.pinout || [])
        .map((r) => `- ${r.pin} [${r.senal}]: ${r.componente} (${r.notas})`)
        .join('\n');

      const apiRes = await fetch('/api/generate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          num: project.num || 1,
          titulo: project.titulo,
          plataformaNombre: project.etiqueta,
          materia: materia.trim(),
          descripcion: project.descripcion,
          notas: `${project.notasMarkdown || ''}\n\nPinout:\n${pinoutContext}`,
          codigo: sourceCode,
          observacionesAlumno: extraNotes.trim(),
          imagenesContexto: circuitImages.slice(0, 2).map((img) => ({
            mimeType: img.mimeType,
            base64: img.base64
          }))
        })
      });

      if (apiRes.status === 404 || apiRes.status === 405) {
        throw new Error(
          'El endpoint /api/generate-report requiere Cloudflare Workers (`npm run cf:dev` o el sitio desplegado) con GEMINI_API_KEY.'
        );
      }

      const apiJson = await apiRes.json().catch(() => null);
      if (!apiRes.ok || !apiJson?.report) {
        throw new Error(
          apiJson?.error || `Error HTTP ${apiRes.status} al consultar el Worker de Gemini.`
        );
      }

      setStatus({
        type: 'info',
        text: '3/3 Compilando documento institucional Word (.docx)...'
      });

      const cleanShortTitle = project.titulo.replace(/^Práctica\s*\d+\s*:\s*/i, '').trim();
      const docxBlob = await buildInstitutionalReportDocx({
        cover: {
          institucion1: 'Tecnológico Nacional de México',
          institucion2: 'Instituto tecnológico de Apizaco',
          departamento: depto.trim(),
          carrera: carrera.trim(),
          materia: materia.trim(),
          tituloPractica: `PRACTICA ${project.num || 1}, ${cleanShortTitle}`,
          alumno: alumno.trim(),
          control: control.trim(),
          docente: docente.trim(),
          lugarFecha: fecha.trim()
        },
        reportData: apiJson.report,
        sourceCode,
        circuitImages,
        includeConclusion
      });

      const slugSafe = (project.slug || project.id || 'practica').replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `Reporte_${slugSafe}.docx`;
      const downloadUrl = URL.createObjectURL(docxBlob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);

      setStatus({ type: 'success', text: `✓ Documento generado: "${filename}".` });
    } catch (err) {
      setStatus({ type: 'error', text: `Error: ${err.message}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      id="report-modal"
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-dialog">
        <div className="modal-head">
          <div>
            <span className="modal-kicker">FORMATO INSTITUCIONAL • TECNM / IT APIZACO</span>
            <h3 id="report-modal-title">Exportar Reporte de Práctica (.docx)</h3>
          </div>
          <button
            id="btn-close-report-modal"
            className="secondary btn-icon-close"
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <form id="report-form" className="modal-body" onSubmit={handleSubmit}>
          <div className="form-grid-2">
            <label className="form-field">
              <span>Alumno</span>
              <input
                id="rep-alumno"
                type="text"
                value={alumno}
                onChange={(e) => setAlumno(e.target.value)}
                required
              />
            </label>
            <label className="form-field">
              <span>No. de Control</span>
              <input
                id="rep-control"
                type="text"
                value={control}
                onChange={(e) => setControl(e.target.value)}
                required
              />
            </label>
            <label className="form-field">
              <span>Docente</span>
              <input
                id="rep-docente"
                type="text"
                value={docente}
                onChange={(e) => setDocente(e.target.value)}
                required
              />
            </label>
            <label className="form-field">
              <span>Materia</span>
              <input
                id="rep-materia"
                type="text"
                value={materia}
                onChange={(e) => setMateria(e.target.value)}
                required
              />
            </label>
            <label className="form-field">
              <span>Departamento</span>
              <input
                id="rep-depto"
                type="text"
                value={depto}
                onChange={(e) => setDepto(e.target.value)}
                required
              />
            </label>
            <label className="form-field">
              <span>Carrera</span>
              <input
                id="rep-carrera"
                type="text"
                value={carrera}
                onChange={(e) => setCarrera(e.target.value)}
                required
              />
            </label>
          </div>

          <label className="form-field">
            <span>Lugar y fecha en portada</span>
            <input
              id="rep-fecha"
              type="text"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
            />
          </label>

          <label className="form-field">
            <span>Capturas de simulación o circuito (Proteus, EasyEDA, KiCad o montaje físico)</span>
            <input
              id="rep-extra-images"
              ref={extraFilesRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              multiple
            />
            <small id="rep-img-hint" className="field-hint">
              {schematicSrc
                ? '✓ Esta práctica cuenta con diagrama esquemático (se incrustará automáticamente). Puedes anexar más capturas.'
                : 'Adjunta aquí tus capturas de simulación (Proteus, EasyEDA, KiCad) o montaje en protoboard.'}
            </small>
          </label>

          <label className="form-field">
            <span>Observaciones técnicas adicionales (opcional)</span>
            <textarea
              id="rep-extra-notes"
              rows={2}
              placeholder="Ej. Simulación validada en Proteus con niveles lógicos y medición de corriente..."
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
            />
          </label>

          <label className="checkbox-row">
            <input
              id="rep-include-conclusion"
              type="checkbox"
              checked={includeConclusion}
              onChange={(e) => setIncludeConclusion(e.target.checked)}
            />
            <span>
              Incluir apartado de <strong>Conclusión</strong> al cierre del documento
            </span>
          </label>

          {status && (
            <div
              id="rep-status-box"
              className={`rep-status-box ${status.type === 'error' ? 'is-error' : ''} ${status.type === 'success' ? 'is-success' : ''}`}
              role="status"
            >
              {status.text}
            </div>
          )}

          <div className="modal-foot">
            <button id="btn-cancel-report" className="secondary" type="button" onClick={onClose}>
              Cancelar
            </button>
            <button
              id="btn-submit-report"
              className="btn-primary-solid"
              type="submit"
              disabled={busy}
            >
              {busy ? 'Generando con Gemini 4 Hydrogen...' : 'Generar documento .docx'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
