// Resaltador de sintaxis ligero (tema Tokyo Night / One Dark) con numeración de líneas
// para C++ / Arduino (.ino) y Python / MicroPython (.py), más renderizador Markdown
// para la pestaña de Notas / README sin dependencias de backend.

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const CPP_KEYWORDS = new Set([
  'void', 'int', 'const', 'byte', 'char', 'float', 'double', 'long', 'unsigned',
  'bool', 'boolean', 'string', 'String', 'if', 'else', 'for', 'while', 'do',
  'switch', 'case', 'break', 'continue', 'return', 'true', 'false', 'struct', 'class'
]);

const CPP_BUILTINS = new Set([
  'setup', 'loop', 'pinMode', 'digitalWrite', 'digitalRead', 'analogRead',
  'analogWrite', 'delay', 'delayMicroseconds', 'map', 'bitRead', 'pulseIn',
  'Serial', 'Wire', 'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP',
  'DDRA', 'PORTA', 'PINA', 'DDRB', 'PORTB', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5',
  'Keypad', 'makeKeymap', 'Servo', 'LiquidCrystal_I2C', 'OneWire', 'DallasTemperature'
]);

const PY_KEYWORDS = new Set([
  'import', 'from', 'as', 'def', 'class', 'return', 'if', 'elif', 'else',
  'while', 'for', 'in', 'not', 'and', 'or', 'True', 'False', 'None',
  'try', 'except', 'finally', 'with', 'pass', 'break', 'continue', 'global'
]);

const PY_BUILTINS = new Set([
  'print', 'range', 'len', 'int', 'float', 'str', 'open', 'Pin', 'ADC',
  'PWM', 'I2C', 'SPI', 'UART', 'WLAN', 'STA_IF', 'sleep', 'sleep_ms', 'time', 'machine', 'network', 'socket'
]);

function highlightLineTokens(line, lang) {
  const isPy = lang === 'python';
  const keywords = isPy ? PY_KEYWORDS : CPP_KEYWORDS;
  const builtins = isPy ? PY_BUILTINS : CPP_BUILTINS;

  // Expresión regular unificada que captura comentarios, directivas, cadenas, números e identificadores
  const tokenRegex = isPy
    ? /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(0x[0-9a-fA-F]+|0b[01]+|\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)\b/g
    : /(\/\/.*$)|^\s*(#\s*\w+(?:\s*<[^>]+>)?)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(0x[0-9a-fA-F]+|0b[01]+|\d+(?:\.\d+)?f?)\b|\b([A-Za-z_]\w*)\b/g;

  let result = '';
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      result += escapeHtml(line.slice(lastIndex, match.index));
    }

    const full = match[0];
    if (isPy) {
      const [, comment, str, num, ident] = match;
      if (comment !== undefined) {
        result += `<span class="tok-comment">${escapeHtml(full)}</span>`;
      } else if (str !== undefined) {
        result += `<span class="tok-string">${escapeHtml(full)}</span>`;
      } else if (num !== undefined) {
        result += `<span class="tok-number">${escapeHtml(full)}</span>`;
      } else if (ident !== undefined) {
        const after = line.slice(match.index + full.length);
        if (keywords.has(ident)) {
          result += `<span class="tok-keyword">${escapeHtml(full)}</span>`;
        } else if (builtins.has(ident)) {
          result += `<span class="tok-builtin">${escapeHtml(full)}</span>`;
        } else if (/^\s*\(/.test(after)) {
          result += `<span class="tok-func">${escapeHtml(full)}</span>`;
        } else {
          result += escapeHtml(full);
        }
      }
    } else {
      const [, comment, preproc, str, num, ident] = match;
      if (comment !== undefined) {
        result += `<span class="tok-comment">${escapeHtml(full)}</span>`;
      } else if (preproc !== undefined) {
        result += `<span class="tok-preproc">${escapeHtml(full)}</span>`;
      } else if (str !== undefined) {
        result += `<span class="tok-string">${escapeHtml(full)}</span>`;
      } else if (num !== undefined) {
        result += `<span class="tok-number">${escapeHtml(full)}</span>`;
      } else if (ident !== undefined) {
        const after = line.slice(match.index + full.length);
        if (keywords.has(ident)) {
          result += `<span class="tok-keyword">${escapeHtml(full)}</span>`;
        } else if (builtins.has(ident)) {
          result += `<span class="tok-builtin">${escapeHtml(full)}</span>`;
        } else if (/^\s*\(/.test(after)) {
          result += `<span class="tok-func">${escapeHtml(full)}</span>`;
        } else {
          result += escapeHtml(full);
        }
      }
    }

    lastIndex = match.index + full.length;
  }

  if (lastIndex < line.length) {
    result += escapeHtml(line.slice(lastIndex));
  }

  return result || ' ';
}

export function highlightCode(codeText, lang = 'cpp') {
  const normalized = String(codeText || '').replace(/\r\n/g, '\n');
  return normalized
    .split('\n')
    .map((line) => highlightLineTokens(line, lang))
    .join('\n');
}

export function renderCodeWithLineNumbers(codeText, lang = 'cpp') {
  const normalized = String(codeText || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  // Evitar última línea vacía extra si termina en salto de línea
  if (lines.length > 1 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  return lines
    .map((line, idx) => {
      const htmlTokens = highlightLineTokens(line, lang);
      return `<div class="code-line"><span class="line-num" aria-hidden="true">${idx + 1}</span><span class="line-content">${htmlTokens}</span></div>`;
    })
    .join('');
}

function formatInlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\.\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

export function renderSimpleMarkdown(mdText) {
  if (!mdText || !mdText.trim()) {
    return '<p class="muted-note">No hay notas registradas para esta práctica todavía.</p>';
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
