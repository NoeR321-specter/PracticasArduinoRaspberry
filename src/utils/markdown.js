// Renderizador ligero de Markdown técnico (JavaScript puro) para la pestaña de Notas.

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+|\.\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );
}

export function renderSimpleMarkdown(mdText) {
  if (!mdText || !mdText.trim()) {
    return '<p class="muted-note">No hay notas técnicas registradas para esta práctica todavía.</p>';
  }

  const lines = mdText.replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let inList = false;

  const closeList = () => {
    if (inList) {
      html += '</ul>';
      inList = false;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      closeList();
      continue;
    }

    if (line.startsWith('### ')) {
      closeList();
      html += `<h4>${formatInlineMarkdown(line.slice(4))}</h4>`;
    } else if (line.startsWith('## ')) {
      closeList();
      html += `<h3>${formatInlineMarkdown(line.slice(3))}</h3>`;
    } else if (line.startsWith('# ')) {
      closeList();
      html += `<h3>${formatInlineMarkdown(line.slice(2))}</h3>`;
    } else if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      if (!inList) {
        html += '<ul class="md-list">';
        inList = true;
      }
      const content = line.replace(/^([-*]|\d+\.)\s+/, '');
      html += `<li>${formatInlineMarkdown(content)}</li>`;
    } else {
      closeList();
      html += `<p>${formatInlineMarkdown(line)}</p>`;
    }
  }

  closeList();
  return html;
}
