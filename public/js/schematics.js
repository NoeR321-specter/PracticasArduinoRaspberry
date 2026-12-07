// Renderizador técnico de Tabla de Pinout e Interconexión Eléctrica + Lista de Materiales (BOM).
// Sustituye cualquier marcador con rutas internas por documentación eléctrica útil de inmediato.

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderPinoutAndBomHtml(proj, options = {}) {
  const { showSchematicNote = false } = options;
  const pinoutRows = Array.isArray(proj?.pinout) ? proj.pinout : [];
  const bomItems = Array.isArray(proj?.bom) ? proj.bom : [];
  const logicLevel = proj?.placa === 'pico' ? '3.3 V LVTTL (RP2040)' : '5.0 V CMOS (ATmega2560)';

  const tableHtml =
    pinoutRows.length > 0
      ? `
        <div class="pinout-table-wrap">
          <table class="pinout-table">
            <thead>
              <tr>
                <th>Pin MCU</th>
                <th>Señal</th>
                <th>Componente / Destino</th>
                <th>Notas eléctricas</th>
              </tr>
            </thead>
            <tbody>
              ${pinoutRows
                .map(
                  (row) => `
                <tr>
                  <td class="col-pin"><code>${escapeHtml(row.pin)}</code></td>
                  <td class="col-sig"><span class="sig-tag">${escapeHtml(row.senal)}</span></td>
                  <td class="col-comp">${escapeHtml(row.componente)}</td>
                  <td class="col-notes">${escapeHtml(row.notas)}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
      : `<p class="muted-note">Asignación de pines en proceso de documentación.</p>`;

  const bomHtml =
    bomItems.length > 0
      ? `
        <div class="bom-section">
          <div class="Pinout-subhead">
            <span class="subhead-kicker">BOM // LISTA DE MATERIALES REQUERIDOS</span>
            <span class="subhead-meta">${bomItems.length} partidas</span>
          </div>
          <ul class="bom-grid">
            ${bomItems
              .map(
                (item, idx) => `
              <li class="bom-item">
                <span class="bom-index">${String(idx + 1).padStart(2, '0')}</span>
                <span class="bom-desc">${escapeHtml(item)}</span>
              </li>
            `
              )
              .join('')}
          </ul>
        </div>
      `
      : '';

  const vectorBanner = showSchematicNote
    ? `
      <div class="datasheet-status-bar">
        <div class="datasheet-status-left">
          <span class="status-led" data-state="connected"></span>
          <span>HOJA DE INTERCONEXIÓN ELÉCTRICA</span>
        </div>
        <span class="datasheet-logic-level">DOMINIO LÓGICO: ${escapeHtml(logicLevel)} • SOPORTE NATIVO SVG / KICAD</span>
      </div>
    `
    : `
      <div class="datasheet-status-bar">
        <div class="datasheet-status-left">
          <span class="status-led" data-state="connected"></span>
          <span>MATRIZ DE PINOUT Y BOM</span>
        </div>
        <span class="datasheet-logic-level">DOMINIO LÓGICO: ${escapeHtml(logicLevel)}</span>
      </div>
    `;

  return `
    <div class="pinout-bom-sheet">
      ${vectorBanner}
      ${tableHtml}
      ${bomHtml}
    </div>
  `;
}
