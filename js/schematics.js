// Generador de marcador visual limpio cuando aún no se ha subido la imagen (.png / .jpg)
// de una práctica. Incluye manejo seguro de caracteres para evitar iconos rotos.

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createMissingSchematicSvg(title, expectedPath, badgeType = 'mega') {
  const accent = badgeType === 'pico' ? '#F472B6' : '#22D3EE';
  const border = badgeType === 'pico' ? '#DB2777' : '#0891B2';

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 320">
      <rect width="680" height="320" rx="12" fill="#0B1120"/>
      <rect x="16" y="16" width="648" height="288" rx="10" fill="#111827" stroke="${border}" stroke-width="1.8" stroke-dasharray="8 6"/>
      <circle cx="340" cy="108" r="28" fill="rgba(34, 211, 238, 0.08)" stroke="${accent}" stroke-width="1.8"/>
      <path d="M327 115 L335 103 L344 112 L352 100 L359 115 Z" fill="none" stroke="${accent}" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="334" cy="98" r="2.8" fill="${accent}"/>
      <text x="340" y="166" font-family="system-ui, sans-serif" font-weight="700" font-size="16" fill="#E2E8F0" text-anchor="middle">
        Esquema pendiente de subir
      </text>
      <text x="340" y="192" font-family="system-ui, sans-serif" font-size="13" fill="#94A3B8" text-anchor="middle">
        ${escapeXml(title)}
      </text>
      <rect x="105" y="214" width="470" height="36" rx="8" fill="#0B1120" stroke="#1E293B" stroke-width="1.5"/>
      <text x="340" y="237" font-family="monospace" font-size="12.5" fill="${accent}" text-anchor="middle">
        ${escapeXml(expectedPath)}
      </text>
    </svg>
  `;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}
