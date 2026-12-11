import React from 'react';

export default function PinoutBomSheet({ project, showSchematicNote = false }) {
  const pinoutRows = Array.isArray(project?.pinout) ? project.pinout : [];
  const bomItems = Array.isArray(project?.bom) ? project.bom : [];
  const logicLevel =
    project?.placa === 'pico' ? '3.3 V LVTTL (RP2040)' : '5.0 V CMOS (ATmega2560)';

  return (
    <div className="pinout-bom-sheet">
      <div className="datasheet-status-bar">
        <div className="datasheet-status-left">
          <span className="status-led" data-state="connected" />
          <span>
            {showSchematicNote ? 'HOJA DE INTERCONEXIÓN ELÉCTRICA' : 'MATRIZ DE PINOUT Y BOM'}
          </span>
        </div>
        <span className="datasheet-logic-level">
          DOMINIO LÓGICO: {logicLevel}
          {showSchematicNote ? ' • SOPORTE NATIVO SVG / KICAD' : ''}
        </span>
      </div>

      {pinoutRows.length > 0 ? (
        <div className="pinout-table-wrap">
          <table className="pinout-table">
            <thead>
              <tr>
                <th>Pin MCU</th>
                <th>Señal</th>
                <th>Componente / Destino</th>
                <th>Notas eléctricas</th>
              </tr>
            </thead>
            <tbody>
              {pinoutRows.map((row, idx) => (
                <tr key={`${row.pin}-${idx}`}>
                  <td className="col-pin">
                    <code>{row.pin}</code>
                  </td>
                  <td className="col-sig">
                    <span className="sig-tag">{row.senal}</span>
                  </td>
                  <td className="col-comp">{row.componente}</td>
                  <td className="col-notes">{row.notas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted-note">Asignación de pines en proceso de documentación.</p>
      )}

      {bomItems.length > 0 && (
        <div className="bom-section">
          <div className="Pinout-subhead">
            <span className="subhead-kicker">BOM // LISTA DE MATERIALES REQUERIDOS</span>
            <span className="subhead-meta">{bomItems.length} partidas</span>
          </div>
          <ul className="bom-grid">
            {bomItems.map((item, idx) => (
              <li className="bom-item" key={idx}>
                <span className="bom-index">{String(idx + 1).padStart(2, '0')}</span>
                <span className="bom-desc">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
