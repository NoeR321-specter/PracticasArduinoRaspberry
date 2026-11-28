// Cargador dinámico del catálogo basado en `./projects.json`.
// Normaliza rutas relativas seguras para GitHub Pages (./proyectos/...) y genera
// rutas candidatas de respaldo (.hex, .ino.mega.hex, .jpg) automáticamente.

function ensureRelativeUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  if (url.startsWith('./')) return url;
  if (url.startsWith('/')) return `.${url}`;
  return `./${url}`;
}

function enrichProject(raw) {
  const codigoUrl = ensureRelativeUrl(raw.codigoUrl);
  const hexUrl = ensureRelativeUrl(raw.hexUrl);
  const esquemaUrl = ensureRelativeUrl(raw.esquemaUrl);
  const readmeUrl = ensureRelativeUrl(
    raw.readmeUrl || (codigoUrl ? codigoUrl.replace(/[^/]+$/, 'README.md') : null)
  );

  // Generar variantes comunes de nombre para .hex e imágenes sin romper sensibilidad a mayúsculas
  const hexFallbacks = new Set((raw.hexFallbacks || []).map(ensureRelativeUrl));
  if (hexUrl && hexUrl.endsWith('.ino.hex')) {
    hexFallbacks.add(hexUrl.replace(/\.ino\.hex$/, '.hex'));
    hexFallbacks.add(hexUrl.replace(/\.ino\.hex$/, '.ino.mega.hex'));
  }

  const esquemaFallbacks = new Set((raw.esquemaFallbacks || []).map(ensureRelativeUrl));
  if (esquemaUrl && esquemaUrl.endsWith('.png')) {
    esquemaFallbacks.add(esquemaUrl.replace(/\.png$/, '.jpg'));
    esquemaFallbacks.add(esquemaUrl.replace(/\.png$/, '.jpeg'));
    esquemaFallbacks.add(esquemaUrl.replace(/\.png$/, '.webp'));
  }

  return {
    ...raw,
    materia: raw.materia || 'Microcontroladores',
    semestre: raw.semestre || 'Ago–Dic 2026',
    draft: Boolean(raw.draft),
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    recursos: Array.isArray(raw.recursos)
      ? raw.recursos.map((r) => ({ ...r, url: ensureRelativeUrl(r.url) }))
      : [],
    codigoUrl,
    codigoFallbacks: (raw.codigoFallbacks || []).map(ensureRelativeUrl),
    hexUrl,
    hexFallbacks: [...hexFallbacks],
    esquemaUrl,
    esquemaFallbacks: [...esquemaFallbacks],
    readmeUrl
  };
}

export async function loadProjectCatalog() {
  const res = await fetch('./projects.json', { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`No se pudo cargar ./projects.json (HTTP ${res.status})`);
  }
  const data = await res.json();
  return {
    platforms: data.platforms || {},
    projects: (data.projects || []).map(enrichProject)
  };
}
