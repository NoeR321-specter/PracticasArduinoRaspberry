// Cargador del catálogo técnico (`./projects.json`) con caché en memoria para código fuente
// y prioridad para diagramas vectoriales (.svg) antes de .png / .jpg.

const codeMemoryCache = new Map();
const textFetchInFlight = new Map();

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
  const rawEsquema = ensureRelativeUrl(raw.esquemaUrl);
  const readmeUrl = ensureRelativeUrl(
    raw.readmeUrl || (codigoUrl ? codigoUrl.replace(/[^/]+$/, 'README.md') : null)
  );

  // Priorizar siempre esquemáticos vectoriales SVG (KiCad / EasyEDA) antes de PNG/JPG
  const esquemaCandidates = [];
  if (rawEsquema) {
    const svgVariant = rawEsquema.replace(/\.(png|jpe?g|webp)$/i, '.svg');
    if (svgVariant !== rawEsquema) esquemaCandidates.push(svgVariant);
    esquemaCandidates.push(rawEsquema);
    if (rawEsquema.endsWith('.png')) {
      esquemaCandidates.push(rawEsquema.replace(/\.png$/, '.jpg'));
      esquemaCandidates.push(rawEsquema.replace(/\.png$/, '.webp'));
    }
  }
  for (const fb of raw.esquemaFallbacks || []) {
    const relFb = ensureRelativeUrl(fb);
    if (relFb && !esquemaCandidates.includes(relFb)) esquemaCandidates.push(relFb);
  }

  const hexFallbacks = new Set((raw.hexFallbacks || []).map(ensureRelativeUrl));
  if (hexUrl && hexUrl.endsWith('.ino.hex')) {
    hexFallbacks.add(hexUrl.replace(/\.ino\.hex$/, '.hex'));
    hexFallbacks.add(hexUrl.replace(/\.ino\.hex$/, '.ino.mega.hex'));
  }

  return {
    ...raw,
    materia: raw.materia || 'Microcontroladores',
    semestre: raw.semestre || 'Ago–Dic 2026',
    draft: Boolean(raw.draft),
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    pins3d: Array.isArray(raw.pins3d) ? raw.pins3d : [],
    pinout: Array.isArray(raw.pinout) ? raw.pinout : [],
    bom: Array.isArray(raw.bom) ? raw.bom : [],
    recursos: Array.isArray(raw.recursos)
      ? raw.recursos.map((r) => ({ ...r, url: ensureRelativeUrl(r.url) }))
      : [],
    codigoUrl,
    codigoFallbacks: (raw.codigoFallbacks || []).map(ensureRelativeUrl),
    hexUrl,
    hexFallbacks: [...hexFallbacks],
    esquemaUrl: esquemaCandidates[0] || rawEsquema,
    esquemaFallbacks: esquemaCandidates.slice(1),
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

// Obtiene y almacena en caché el código fuente para eliminar cualquier parpadeo al cambiar de práctica
export function getCachedCodeSync(projId) {
  return codeMemoryCache.get(projId) || null;
}

export async function fetchAndCacheProjectCode(proj) {
  if (!proj) return null;
  if (codeMemoryCache.has(proj.id)) {
    return codeMemoryCache.get(proj.id);
  }
  if (textFetchInFlight.has(proj.id)) {
    return textFetchInFlight.get(proj.id);
  }

  const promise = (async () => {
    const candidates = [proj.codigoUrl, ...(proj.codigoFallbacks || [])].filter(Boolean);
    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('text/html') && !url.endsWith('.html')) continue;
          const entry = { url, text: await res.text() };
          codeMemoryCache.set(proj.id, entry);
          return entry;
        }
      } catch {
        // Intentar siguiente candidato
      }
    }
    return null;
  })();

  textFetchInFlight.set(proj.id, promise);
  try {
    return await promise;
  } finally {
    textFetchInFlight.delete(proj.id);
  }
}

export function prefetchAllProjectCodes(projects) {
  const published = (projects || []).filter((p) => !p.draft);
  // Precarga escalonada no bloqueante en segundo plano
  let idx = 0;
  const next = () => {
    if (idx >= published.length) return;
    const p = published[idx++];
    fetchAndCacheProjectCode(p).finally(() => {
      setTimeout(next, 35);
    });
  };
  setTimeout(next, 120);
}
