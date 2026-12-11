import React, { useMemo } from 'react';

export default function Sidebar({
  projects,
  activeProjectId,
  activeFilter,
  onFilterChange,
  activeTag,
  onTagChange,
  searchQuery,
  onSearchChange,
  showDrafts,
  onToggleDrafts,
  draftCount,
  onSelectProject
}) {
  const visiblePool = useMemo(
    () => (showDrafts ? projects : projects.filter((p) => !p.draft)),
    [projects, showDrafts]
  );

  const topTags = useMemo(() => {
    const base = visiblePool.filter((p) =>
      activeFilter === 'all' ? true : p.platform === activeFilter
    );
    const counts = new Map();
    base.forEach((p) => {
      p.tags.forEach((t) => {
        if (t === 'Pendiente') return;
        counts.set(t, (counts.get(t) || 0) + 1);
      });
    });
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [visiblePool, activeFilter]);

  const effectiveTag = activeTag && topTags.includes(activeTag) ? activeTag : null;

  const groupedProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = visiblePool.filter((p) => {
      if (activeFilter !== 'all' && p.platform !== activeFilter) return false;
      if (effectiveTag && !p.tags.includes(effectiveTag)) return false;
      if (q) {
        const pinsStr = (p.pinout || [])
          .map((r) => `${r.pin} ${r.senal} ${r.componente}`)
          .join(' ');
        const hay =
          `${p.titulo} ${p.descripcion} ${p.materia} ${p.semestre} ${p.tags.join(' ')} ${pinsStr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const groupsMap = new Map();
    filtered.forEach((p) => {
      const key = `${p.materia} • ${p.semestre}`;
      if (!groupsMap.has(key)) groupsMap.set(key, []);
      groupsMap.get(key).push(p);
    });
    return [...groupsMap.entries()];
  }, [visiblePool, activeFilter, effectiveTag, searchQuery]);

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <div className="search-field">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            id="sidebar-search"
            className="sidebar-search"
            type="search"
            placeholder="Buscar práctica, pin o protocolo..."
            autoComplete="off"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div
          className="sidebar-filters"
          id="sidebar-filters"
          role="tablist"
          aria-label="Filtrar por arquitectura"
        >
          {[
            { id: 'all', label: 'Todas' },
            { id: 'arduino', label: 'Mega 2560' },
            { id: 'raspberry', label: 'Pico W' }
          ].map((tab) => (
            <button
              key={tab.id}
              className={`filter-chip ${activeFilter === tab.id ? 'active' : ''}`}
              data-filter={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          className="tag-filter-bar"
          id="sidebar-tag-filters"
          aria-label="Filtrar por protocolo o periférico"
        >
          {topTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`tag-chip ${effectiveTag === tag ? 'active' : ''}`}
              onClick={() => onTagChange(effectiveTag === tag ? null : tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      <div id="project-groups" className="project-groups">
        {groupedProjects.length === 0 ? (
          <div className="spec-chip" style={{ padding: '0.85rem', textAlign: 'center' }}>
            Sin coincidencias con los filtros actuales.
          </div>
        ) : (
          groupedProjects.map(([groupTitle, items], groupIdx) => (
            <details className="course-accordion" open key={groupTitle}>
              <summary>
                <span>{groupTitle}</span>
                <span className="course-count">{items.length}</span>
              </summary>
              <ul className="course-list" id={groupIdx === 0 ? 'project-list' : undefined}>
                {items.map((p) => {
                  const mcuShort = p.placa === 'mega' ? 'MEGA 2560' : 'PICO W';
                  const firstPins = (p.pinout || [])
                    .slice(0, 2)
                    .map((r) => r.pin.split('(')[0].trim())
                    .join(', ');
                  const metaRight = firstPins || p.tags.slice(0, 2).join(', ');

                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        data-id={p.id}
                        className={p.id === activeProjectId ? 'active' : ''}
                        onClick={() => onSelectProject(p)}
                      >
                        <div className="proj-item-top">
                          <span className="proj-item-title">{p.titulo}</span>
                          {p.draft && (
                            <span
                              className="draft-pill"
                              style={{ fontSize: '0.62rem', padding: '0.06rem 0.36rem' }}
                            >
                              Reservada
                            </span>
                          )}
                        </div>
                        <span className="proj-item-sub">
                          <span className={`dot-mini ${p.placa}`} />
                          <span>{mcuShort}</span>
                          <span>•</span>
                          <span>{metaRight}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </details>
          ))
        )}
      </div>

      {draftCount > 0 && (
        <div className="sidebar-footer">
          <button
            id="btn-toggle-drafts"
            className="btn-draft-toggle"
            type="button"
            onClick={onToggleDrafts}
          >
            {showDrafts
              ? `Ocultar prácticas reservadas (${draftCount})`
              : `Mostrar prácticas reservadas (${draftCount})`}
          </button>
        </div>
      )}
    </aside>
  );
}
