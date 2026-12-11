// Servicio de catálogo de prácticas en JavaScript puro.
// Importa las prácticas directamente desde `src/data/practices.json`,
// prioriza esquemáticos vectoriales (.svg) antes de .png/.jpg
// y administra caché en memoria RAM para evitar parpadeos al cambiar de práctica.

import rawCatalog from '../data/practices.json';

const codeMemoryCache = new Map();
const textFetchInFlight = new Map();
const imageProbeCache = new Map();
const hexProbeCache = new Map();
const readmeMemoryCache = new Map();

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

const CATALOG = {
  platforms: rawCatalog.platforms || {},
  projects: (rawCatalog.projects || []).map(enrichProject)
};

export function getCatalog() {
  return CATALOG;
}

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

export function prefetchAllProjectCodes(projects = CATALOG.projects) {
  const published = (projects || []).filter((p) => !p.draft);
  let idx = 0;
  const next = () => {
    if (idx >= published.length) return;
    const p = published[idx++];
    fetchAndCacheProjectCode(p).finally(() => {
      setTimeout(next, 30);
    });
  };
  setTimeout(next, 120);
}

export async function findExistingHexUrl(proj) {
  if (!proj?.hexUrl) return null;
  if (hexProbeCache.has(proj.id)) {
    return hexProbeCache.get(proj.id);
  }

  const candidates = [proj.hexUrl, ...(proj.hexFallbacks || [])].filter(Boolean);
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('text/html')) continue;
        hexProbeCache.set(proj.id, url);
        return url;
      }
      if (res.status === 405) {
        const resGet = await fetch(url);
        if (resGet.ok) {
          const ct = resGet.headers.get('content-type') || '';
          if (ct.includes('text/html')) continue;
          hexProbeCache.set(proj.id, url);
          return url;
        }
      }
    } catch {
      // Siguiente candidato
    }
  }
  hexProbeCache.set(proj.id, null);
  return null;
}

export async function fetchProjectReadme(proj) {
  if (!proj?.readmeUrl) return null;
  if (readmeMemoryCache.has(proj.id)) {
    return readmeMemoryCache.get(proj.id);
  }
  try {
    const res = await fetch(proj.readmeUrl);
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('text/html')) {
        const text = await res.text();
        readmeMemoryCache.set(proj.id, text);
        return text;
      }
    }
  } catch {
    // Opcional
  }
  readmeMemoryCache.set(proj.id, null);
  return null;
}

export function preloadFirstValidImage(proj) {
  if (!proj) return Promise.resolve(null);
  if (imageProbeCache.has(proj.id)) {
    return Promise.resolve(imageProbeCache.get(proj.id));
  }

  const candidates = [proj.esquemaUrl, ...(proj.esquemaFallbacks || [])].filter(Boolean);
  return new Promise((resolve) => {
    let idx = 0;

    const tryNext = () => {
      if (idx >= candidates.length) {
        imageProbeCache.set(proj.id, null);
        resolve(null);
        return;
      }
      const url = candidates[idx++];
      const probe = new Image();
      probe.onload = () => {
        if (probe.naturalWidth > 0) {
          imageProbeCache.set(proj.id, url);
          resolve(url);
        } else {
          tryNext();
        }
      };
      probe.onerror = () => tryNext();
      probe.src = url;
    };

    tryNext();
  });
}
