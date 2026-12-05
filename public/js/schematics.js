// Marcador técnico limpio para diagramas pendientes de carga.
// Estética sobria de hoja de datos (datasheet) sin iconos rotos ni bordes llamativos.

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function createMissingSchematicSvg(title, expectedPath, badgeType = 'mega') {
  const accent = badgeType === 'pico' ? '#E11D48' : '#14B8A6';

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 320">
      <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#18181C" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="680" height="320" rx="8" fill="#0C0C0F"/>
      <rect x="1" y="1" width="678" height="318" rx="7" fill="url(#grid)" stroke="#27272A" stroke-width="1"/>

      <!-- Icono técnico minimalista de esquemático electrónico -->
      <g transform="translate(316, 78)" stroke="#71717A" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <rect x="4" y="6" width="40" height="30" rx="3" stroke="#52525B"/>
        <line x1="0" y1="14" x2="4" y2="14"/>
        <line x1="0" y1="28" x2="4" y2="28"/>
        <line x1="44" y1="21" x2="48" y2="21"/>
        <circle cx="16" cy="21" r="4" stroke="${accent}"/>
        <path d="M24 21 L28 16 L32 26 L36 21" stroke="${accent}"/>
      </g>

      <text x="340" y="152" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="14.5" fill="#E4E4E7" text-anchor="middle" letter-spacing="-0.2">
        Diagrama esquemático pendiente
      </text>
      <text x="340" y="176" font-family="Inter, system-ui, sans-serif" font-size="12.5" fill="#71717A" text-anchor="middle">
        ${escapeXml(title)}
      </text>

      <rect x="115" y="200" width="450" height="34" rx="6" fill="#121216" stroke="#27272A" stroke-width="1"/>
      <text x="340" y="221" font-family="JetBrains Mono, Consolas, monospace" font-size="11.5" fill="#A1A1AA" text-anchor="middle">
        ${escapeXml(expectedPath)}
      </text>
    </svg>
  `;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}
