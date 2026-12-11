import React, { useEffect, useRef, useState } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { syntaxHighlighting, HighlightStyle, bracketMatching } from '@codemirror/language';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { tags } from '@lezer/highlight';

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

function getLanguageExtension(lang) {
  return lang === 'python' ? python() : cpp();
}

export default function CodeEditorPanel({
  filename,
  lang,
  langLabel,
  code,
  modified,
  onChange,
  onReset,
  onCopyFailed
}) {
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  const langCompRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const suppressRef = useRef(false);
  const [copied, setCopied] = useState(false);

  onChangeRef.current = onChange;

  // Montar instancia única de CodeMirror 6 empaquetado localmente con Vite
  useEffect(() => {
    if (!hostRef.current) return undefined;

    const langCompartment = new Compartment();
    langCompRef.current = langCompartment;

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged && !suppressRef.current) {
        onChangeRef.current?.(update.state.doc.toString());
      }
    });

    const state = EditorState.create({
      doc: code || '',
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightActiveLine(),
        history(),
        bracketMatching(),
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        workbenchTheme,
        syntaxHighlighting(workbenchHighlight),
        langCompartment.of(getLanguageExtension(lang)),
        updateListener
      ]
    });

    const view = new EditorView({
      state,
      parent: hostRef.current
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
      langCompRef.current = null;
    };
  }, []);

  // Sincronizar cambios externos de código (cambio de práctica o restaurar) sin desmontar el editor
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    const targetDoc = String(code ?? '');
    if (currentDoc !== targetDoc) {
      suppressRef.current = true;
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: targetDoc }
      });
      suppressRef.current = false;
    }
  }, [code]);

  // Reconfigurar resaltador de sintaxis dinámicamente al alternar C++ / MicroPython
  useEffect(() => {
    const view = viewRef.current;
    const comp = langCompRef.current;
    if (!view || !comp) return;
    view.dispatch({
      effects: comp.reconfigure(getLanguageExtension(lang))
    });
  }, [lang]);

  async function handleCopy() {
    try {
      const liveText = viewRef.current ? viewRef.current.state.doc.toString() : code;
      await navigator.clipboard.writeText(liveText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1300);
    } catch {
      onCopyFailed?.();
    }
  }

  return (
    <div className="card code-card">
      <div className="card-head">
        <div className="card-title-group">
          <svg
            className="muted-icon"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="16 18 22 12 16 6" />
            <polyline points="8 6 2 12 8 18" />
          </svg>
          <h3 id="code-filename-label">{filename || 'main.c'}</h3>
          <span id="code-lang-pill" className="lang-pill">
            {langLabel}
          </span>
          {modified && (
            <span id="code-modified-pill" className="modified-pill">
              EDITADO
            </span>
          )}
        </div>
        <div className="code-head-actions">
          {modified && (
            <button
              id="btn-reset-code"
              className="secondary btn-tiny"
              type="button"
              title="Restaurar código original del repositorio"
              onClick={onReset}
            >
              Restaurar
            </button>
          )}
          <button id="btn-copy" className="secondary btn-tiny" type="button" onClick={handleCopy}>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
              <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
            </svg>
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>
      </div>

      <div className="code-editor-scroll">
        <div
          id="proj-code"
          ref={hostRef}
          className="code-viewer"
          role="region"
          aria-label="Editor de código en vivo CodeMirror 6"
        />
      </div>
    </div>
  );
}
