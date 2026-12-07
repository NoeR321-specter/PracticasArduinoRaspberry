// Editor de código técnico en vivo (CodeMirror 6 + capa síncrona instantánea sin parpadeo).
// Permite modificar parámetros (retardos, pines, umbrales) directamente en el navegador
// y transferirlos de inmediato a la Raspberry Pi Pico W o descargarlos / documentarlos.

import { highlightCode } from './syntax.js';

export function createLiveCodeEditor(containerEl, callbacks = {}) {
  let originalCode = '';
  let currentCode = '';
  let currentLang = 'cpp';
  let cmView = null;
  let cmHelpers = null;
  let suppressInternalChange = false;

  // --------------------------------------------------------------------------
  // 1. Motor editable síncrono de latencia cero (respaldo inmediato y offline)
  // --------------------------------------------------------------------------
  const fallbackWrap = document.createElement('div');
  fallbackWrap.className = 'live-layered-editor';

  const gutterEl = document.createElement('div');
  gutterEl.className = 'live-editor-gutter';
  gutterEl.setAttribute('aria-hidden', 'true');

  const stageEl = document.createElement('div');
  stageEl.className = 'live-editor-stage';

  const highlightPre = document.createElement('pre');
  highlightPre.className = 'live-editor-highlight';
  highlightPre.setAttribute('aria-hidden', 'true');

  const textareaEl = document.createElement('textarea');
  textareaEl.className = 'live-editor-textarea';
  textareaEl.spellcheck = false;
  textareaEl.autocapitalize = 'off';
  textareaEl.autocomplete = 'off';
  textareaEl.setAttribute('aria-label', 'Editor de código fuente');

  stageEl.append(highlightPre, textareaEl);
  fallbackWrap.append(gutterEl, stageEl);

  containerEl.innerHTML = '';
  containerEl.appendChild(fallbackWrap);

  function renderFallbackHighlight() {
    const normalized = currentCode.replace(/\r\n/g, '\n');
    const lines = normalized.split('\n');
    gutterEl.innerHTML = lines
      .map((_, idx) => `<span>${idx + 1}</span>`)
      .join('');
    // Añadir salto final fantasma para igualar altura exacta cuando termina en \n
    highlightPre.innerHTML = highlightCode(normalized, currentLang) + (normalized.endsWith('\n') ? ' ' : '');
  }

  function notifyChange() {
    callbacks.onChange?.({
      code: currentCode,
      modified: currentCode !== originalCode
    });
  }

  textareaEl.addEventListener('input', () => {
    currentCode = textareaEl.value;
    renderFallbackHighlight();
    notifyChange();
  });

  textareaEl.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = textareaEl.selectionStart;
      const end = textareaEl.selectionEnd;
      const indent = currentLang === 'python' ? '    ' : '  ';
      textareaEl.value =
        textareaEl.value.substring(0, start) + indent + textareaEl.value.substring(end);
      textareaEl.selectionStart = textareaEl.selectionEnd = start + indent.length;
      currentCode = textareaEl.value;
      renderFallbackHighlight();
      notifyChange();
    }
  });

  // --------------------------------------------------------------------------
  // 2. Mejora progresiva a CodeMirror 6 (ESM CDN con dependencias fijadas)
  // --------------------------------------------------------------------------
  async function tryUpgradeToCodeMirror6() {
    try {
      const [stateMod, viewMod, commandsMod, langMod, highlightMod, cppMod, pyMod] =
        await Promise.all([
          import('https://esm.sh/@codemirror/state@6.4.1'),
          import('https://esm.sh/@codemirror/view@6.34.1?deps=@codemirror/state@6.4.1'),
          import('https://esm.sh/@codemirror/commands@6.7.1?deps=@codemirror/state@6.4.1,@codemirror/view@6.34.1'),
          import('https://esm.sh/@codemirror/language@6.10.6?deps=@codemirror/state@6.4.1,@codemirror/view@6.34.1'),
          import('https://esm.sh/@lezer/highlight@1.2.1'),
          import('https://esm.sh/@codemirror/lang-cpp@6.0.2?deps=@codemirror/state@6.4.1,@codemirror/view@6.34.1,@codemirror/language@6.10.6'),
          import('https://esm.sh/@codemirror/lang-python@6.1.6?deps=@codemirror/state@6.4.1,@codemirror/view@6.34.1,@codemirror/language@6.10.6')
        ]);

      const { EditorState, Compartment } = stateMod;
      const { EditorView, lineNumbers, highlightActiveLine, highlightActiveLineGutter, keymap } = viewMod;
      const { defaultKeymap, history, historyKeymap, indentWithTab } = commandsMod;
      const { syntaxHighlighting, HighlightStyle, bracketMatching } = langMod;
      const { tags } = highlightMod;

      const langCompartment = new Compartment();

      const workbenchTheme = EditorView.theme(
        {
          '&': {
            backgroundColor: '#0B0E14',
            color: '#E2E8F0',
            fontSize: '12.8px',
            fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace',
            height: '100%'
          },
          '.cm-scroller': {
            overflow: 'auto',
            lineHeight: '1.65',
            fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Consolas, monospace'
          },
          '.cm-content': {
            padding: '10px 0',
            caretColor: '#2DD4BF'
          },
          '.cm-line': {
            padding: '0 16px 0 10px'
          },
          '.cm-gutters': {
            backgroundColor: '#0E121A',
            color: '#475569',
            border: 'none',
            borderRight: '1px solid #1E2636',
            minWidth: '44px'
          },
          '.cm-activeLineGutter': {
            backgroundColor: '#151B26',
            color: '#94A3B8'
          },
          '.cm-activeLine': {
            backgroundColor: 'rgba(30, 41, 59, 0.35)'
          },
          '&.cm-focused .cm-selectionBackground, ::selection': {
            backgroundColor: 'rgba(45, 212, 191, 0.22) !important'
          },
          '.cm-cursor': {
            borderLeftColor: '#2DD4BF',
            borderLeftWidth: '2px'
          }
        },
        { dark: true }
      );

      const workbenchHighlight = HighlightStyle.define([
        { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword], color: '#C084FC', fontWeight: '500' },
        { tag: [tags.typeName, tags.className, tags.namespace], color: '#5EEAD4' },
        { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#93C5FD' },
        { tag: [tags.string, tags.special(tags.string)], color: '#86EFAC' },
        { tag: [tags.number, tags.bool, tags.null], color: '#FDBA74' },
        { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#64748B', fontStyle: 'italic' },
        { tag: [tags.processingInstruction, tags.macroName, tags.meta], color: '#FDA4AF' }
      ]);

      const getLangExt = (l) => (l === 'python' ? pyMod.python() : cppMod.cpp());

      const updateListener = EditorView.updateListener.of((update) => {
        if (update.docChanged && !suppressInternalChange) {
          currentCode = update.state.doc.toString();
          notifyChange();
        }
      });

      const startState = EditorState.create({
        doc: currentCode,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          bracketMatching(),
          keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
          workbenchTheme,
          syntaxHighlighting(workbenchHighlight),
          langCompartment.of(getLangExt(currentLang)),
          updateListener
        ]
      });

      containerEl.innerHTML = '';
      cmView = new EditorView({
        state: startState,
        parent: containerEl
      });
      cmHelpers = { langCompartment, getLangExt };
    } catch {
      // Si el navegador está sin red o CDN restringido, permanece activo el editor síncrono en capas
    }
  }

  function setCode(nextCode, lang = 'cpp', markAsOriginal = true) {
    const clean = String(nextCode ?? '');
    currentLang = lang;
    currentCode = clean;
    if (markAsOriginal) {
      originalCode = clean;
    }

    if (cmView && cmHelpers) {
      suppressInternalChange = true;
      cmView.dispatch({
        changes: { from: 0, to: cmView.state.doc.length, insert: clean },
        effects: cmHelpers.langCompartment.reconfigure(cmHelpers.getLangExt(lang))
      });
      suppressInternalChange = false;
    } else {
      textareaEl.value = clean;
      renderFallbackHighlight();
    }

    notifyChange();
  }

  function resetToOriginal() {
    setCode(originalCode, currentLang, false);
  }

  tryUpgradeToCodeMirror6();

  return {
    setCode,
    getCode: () => currentCode,
    getOriginalCode: () => originalCode,
    isModified: () => currentCode !== originalCode,
    resetToOriginal
  };
}
