import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState
} from 'react';

const CHANNEL_COLORS = ['#2DD4BF', '#38BDF8', '#F59E0B', '#FB7185'];
const MAX_LOG_ENTRIES = 1200;
const MAX_PLOT_SAMPLES = 240;

function formatClockTime(date) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

function stringToHexDump(str) {
  const bytes = new TextEncoder().encode(str);
  const parts = [];
  for (let i = 0; i < bytes.length; i++) {
    parts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return parts.join(' ');
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseNumericSampleFromLine(rawLine) {
  const line = rawLine.trim();
  if (!line || line.startsWith('[') || line.startsWith('>')) return null;

  const labeledRegex = /([A-Za-z_][A-Za-z0-9_]*)\s*[:=]\s*(-?\d+(?:\.\d+)?)/g;
  const labeledMatches = [...line.matchAll(labeledRegex)];
  if (labeledMatches.length > 0) {
    return labeledMatches.slice(0, 4).map((m) => ({
      label: m[1],
      value: Number(m[2])
    }));
  }

  if (/^[-+]?\d+(?:\.\d+)?(?:\s*[,;\t ]\s*[-+]?\d+(?:\.\d+)?)*$/.test(line)) {
    const parts = line.split(/[,;\t ]+/).filter(Boolean);
    return parts.slice(0, 4).map((numStr, idx) => ({
      label: `CH${idx + 1}`,
      value: Number(numStr)
    }));
  }

  const singleMatch = line.match(/([A-Za-zÁÉÍÓÚáéíóú_]+)?\s*[:=]?\s*(-?\d+(?:\.\d+)?)/);
  if (singleMatch && !Number.isNaN(Number(singleMatch[2]))) {
    return [
      {
        label: singleMatch[1] ? singleMatch[1].slice(0, 10) : 'CH1',
        value: Number(singleMatch[2])
      }
    ];
  }

  return null;
}

const SerialInstrument = forwardRef(function SerialInstrument(
  { baudRate, onBaudChange, onTransmit },
  ref
) {
  const [collapsed, setCollapsed] = useState(true);
  const [activeTab, setActiveTab] = useState('monitor'); // 'monitor' | 'plotter'
  const [showTimestamps, setShowTimestamps] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [displayMode, setDisplayMode] = useState('ascii'); // 'ascii' | 'hex'
  const [eolMode, setEolMode] = useState('lf');
  const [txText, setTxText] = useState('');
  const [connState, setConnState] = useState('idle');
  const [statusLabel, setStatusLabel] = useState('STANDBY');
  const [txLit, setTxLit] = useState(false);
  const [rxLit, setRxLit] = useState(false);
  const [demoRunning, setDemoRunning] = useState(false);
  const [plotPaused, setPlotPaused] = useState(false);
  const [legendItems, setLegendItems] = useState([]);
  const [bufferTick, setBufferTick] = useState(0);

  const consolePreRef = useRef(null);
  const plotterCanvasRef = useRef(null);
  const entriesRef = useRef([]);
  const rxLineBufRef = useRef('');
  const txHistoryRef = useRef([]);
  const txHistoryIdxRef = useRef(-1);
  const channelNamesRef = useRef([]);
  const samplesRef = useRef([]);
  const rafPlotRef = useRef(null);
  const demoTimerRef = useRef(null);
  const demoPhaseRef = useRef(0);
  const txPulseRef = useRef(null);
  const rxPulseRef = useRef(null);

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const plotPausedRef = useRef(plotPaused);
  plotPausedRef.current = plotPaused;
  const baudRef = useRef(baudRate);
  baudRef.current = baudRate;

  const pulseTx = useCallback(() => {
    setTxLit(true);
    if (txPulseRef.current) clearTimeout(txPulseRef.current);
    txPulseRef.current = setTimeout(() => setTxLit(false), 140);
  }, []);

  const pulseRx = useCallback(() => {
    setRxLit(true);
    if (rxPulseRef.current) clearTimeout(rxPulseRef.current);
    rxPulseRef.current = setTimeout(() => setRxLit(false), 140);
  }, []);

  const setConnectionState = useCallback((state, customLabel) => {
    setConnState(state);
    if (customLabel) {
      setStatusLabel(customLabel);
    } else if (state === 'connected') {
      setStatusLabel(`ONLINE • ${baudRef.current || 115200} BD`);
    } else if (state === 'error') {
      setStatusLabel('FAULT / ERR');
    } else {
      setStatusLabel('STANDBY');
    }
  }, []);

  const drawPlotter = useCallback(() => {
    rafPlotRef.current = null;
    const canvas = plotterCanvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width || 640));
    const h = Math.max(165, Math.floor(rect.height || 205));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#0B0E14';
    ctx.fillRect(0, 0, w, h);

    const padLeft = 52;
    const padRight = 14;
    const padTop = 14;
    const padBot = 22;
    const plotW = w - padLeft - padRight;
    const plotH = h - padTop - padBot;

    ctx.strokeStyle = '#192130';
    ctx.lineWidth = 1;
    const hDivs = 4;
    const vDivs = 8;

    for (let i = 0; i <= hDivs; i++) {
      const y = Math.round(padTop + (plotH * i) / hDivs) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
    }
    for (let j = 0; j <= vDivs; j++) {
      const x = Math.round(padLeft + (plotW * j) / vDivs) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();
    }

    ctx.strokeStyle = '#242C3D';
    ctx.strokeRect(padLeft + 0.5, padTop + 0.5, plotW, plotH);

    const samples = samplesRef.current;
    const channelNames = channelNamesRef.current;

    if (samples.length === 0 || channelNames.length === 0) {
      ctx.fillStyle = '#64748B';
      ctx.font = '500 12px "JetBrains Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        'Esperando telemetría numérica UART (ej. "ADC:512,PWM:128") o activa "Señal de prueba"',
        padLeft + plotW / 2,
        padTop + plotH / 2 + 4
      );
      setLegendItems([]);
      return;
    }

    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const row of samples) {
      for (const v of row) {
        if (v < minVal) minVal = v;
        if (v > maxVal) maxVal = v;
      }
    }
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
      minVal = 0;
      maxVal = 100;
    }
    if (Math.abs(maxVal - minVal) < 1e-6) {
      minVal -= 1;
      maxVal += 1;
    }
    const span = maxVal - minVal;
    const yMin = minVal - span * 0.08;
    const yMax = maxVal + span * 0.08;

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 10.5px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= hDivs; i++) {
      const val = yMax - ((yMax - yMin) * i) / hDivs;
      const y = padTop + (plotH * i) / hDivs;
      ctx.fillText(val.toFixed(Math.abs(val) >= 100 ? 0 : 1), padLeft - 6, y + 3.5);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.fillText(`-${samples.length} muestras`, padLeft, h - 5);
    ctx.textAlign = 'right';
    ctx.fillText('T = 0 ms', padLeft + plotW, h - 5);

    const nextLegend = [];
    for (let ch = 0; ch < channelNames.length; ch++) {
      const color = CHANNEL_COLORS[ch % CHANNEL_COLORS.length];
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.75;
      ctx.lineJoin = 'round';
      ctx.beginPath();

      let latest = 0;
      for (let i = 0; i < samples.length; i++) {
        const val = samples[i][ch] ?? 0;
        latest = val;
        const x =
          padLeft +
          (samples.length === 1 ? plotW : (i / (MAX_PLOT_SAMPLES - 1)) * plotW) +
          (MAX_PLOT_SAMPLES - samples.length) * (plotW / (MAX_PLOT_SAMPLES - 1));
        const normY = (val - yMin) / (yMax - yMin);
        const y = padTop + plotH - normY * plotH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      nextLegend.push({ name: channelNames[ch], color, value: latest.toFixed(2) });
    }
    setLegendItems(nextLegend);
  }, []);

  const schedulePlotRender = useCallback(() => {
    if (activeTabRef.current !== 'plotter') return;
    if (rafPlotRef.current) return;
    rafPlotRef.current = requestAnimationFrame(drawPlotter);
  }, [drawPlotter]);

  const pushEntry = useCallback((dir, text) => {
    const clean = String(text ?? '');
    if (!clean) return;
    entriesRef.current.push({ date: new Date(), dir, text: clean });
    if (entriesRef.current.length > MAX_LOG_ENTRIES) {
      entriesRef.current.splice(0, entriesRef.current.length - MAX_LOG_ENTRIES);
    }
    setBufferTick((t) => t + 1);
  }, []);

  const ingestPlotLine = useCallback(
    (line) => {
      if (plotPausedRef.current) return;
      const parsed = parseNumericSampleFromLine(line);
      if (!parsed || parsed.length === 0) return;

      if (channelNamesRef.current.length < parsed.length) {
        channelNamesRef.current = parsed.map((p) => p.label);
      } else {
        parsed.forEach((p, idx) => {
          if (p.label && !/^CH\d+$/.test(p.label)) {
            channelNamesRef.current[idx] = p.label;
          }
        });
      }

      const row = channelNamesRef.current.map((_, idx) =>
        idx < parsed.length && Number.isFinite(parsed[idx].value) ? parsed[idx].value : 0
      );
      samplesRef.current.push(row);
      if (samplesRef.current.length > MAX_PLOT_SAMPLES) {
        samplesRef.current.shift();
      }
      schedulePlotRender();
    },
    [schedulePlotRender]
  );

  const appendRxChunk = useCallback(
    (chunkStr) => {
      const str = String(chunkStr ?? '');
      if (!str) return;

      const isSystemMsg = /^\s*\[(Error|Aviso|Serie|Monitor|Mega|Pico)/i.test(str);
      if (isSystemMsg) {
        if (/\bError\b/i.test(str)) {
          setConnectionState('error', 'ERROR UART');
        }
        str
          .split(/\r?\n/)
          .filter((l) => l.trim().length > 0)
          .forEach((line) => pushEntry('SYS', line));
        return;
      }

      pulseRx();
      rxLineBufRef.current += str;
      const parts = rxLineBufRef.current.split(/\r?\n/);
      rxLineBufRef.current = parts.pop() ?? '';

      for (const completeLine of parts) {
        if (completeLine.length > 0) {
          pushEntry('RX', completeLine);
          ingestPlotLine(completeLine);
        }
      }
    },
    [ingestPlotLine, pulseRx, pushEntry, setConnectionState]
  );

  const logSystem = useCallback(
    (msg) => {
      String(msg ?? '')
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
        .forEach((l) => pushEntry('SYS', l));
    },
    [pushEntry]
  );

  const stopDemo = useCallback(() => {
    if (demoTimerRef.current) {
      clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    setDemoRunning(false);
  }, []);

  const toggleDemo = useCallback(() => {
    if (demoTimerRef.current) {
      stopDemo();
      setConnectionState('idle');
      return;
    }

    setCollapsed(false);
    setActiveTab('plotter');
    activeTabRef.current = 'plotter';
    setDemoRunning(true);
    setConnectionState('connected', 'SIMULADOR INTERNO • 50 HZ');

    demoTimerRef.current = setInterval(() => {
      demoPhaseRef.current += 0.11;
      const ph = demoPhaseRef.current;
      const adc = Math.round(512 + Math.sin(ph) * 420 + (Math.random() - 0.5) * 14);
      const pwm = Math.round(((Math.sin(ph * 0.5 + 1.1) + 1) * 0.5) * 255);
      const temp = +(26.5 + Math.cos(ph * 0.3) * 3.8).toFixed(2);
      appendRxChunk(`ADC:${adc},PWM:${pwm},TempC:${temp}\n`);
    }, 65);
  }, [appendRxChunk, setConnectionState, stopDemo]);

  useImperativeHandle(
    ref,
    () => ({
      expand: () => setCollapsed(false),
      appendRxChunk,
      logSystem,
      pulseTx,
      pulseRx,
      setConnectionState,
      stopDemo
    }),
    [appendRxChunk, logSystem, pulseTx, pulseRx, setConnectionState, stopDemo]
  );

  // Limpiar intervalos y animaciones al desmontar
  useEffect(() => {
    const onResize = () => {
      if (activeTabRef.current === 'plotter') schedulePlotRender();
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (demoTimerRef.current) clearInterval(demoTimerRef.current);
      if (rafPlotRef.current) cancelAnimationFrame(rafPlotRef.current);
      if (txPulseRef.current) clearTimeout(txPulseRef.current);
      if (rxPulseRef.current) clearTimeout(rxPulseRef.current);
    };
  }, [schedulePlotRender]);

  // Redibujar plotter cuando se abre o cambia de pestaña
  useEffect(() => {
    if (!collapsed && activeTab === 'plotter') {
      schedulePlotRender();
    }
  }, [collapsed, activeTab, schedulePlotRender]);

  // Auto-scroll de la consola
  useEffect(() => {
    if (autoScroll && consolePreRef.current) {
      consolePreRef.current.scrollTop = consolePreRef.current.scrollHeight;
    }
  }, [bufferTick, autoScroll, showTimestamps, displayMode, activeTab]);

  async function handleSend() {
    if (!txText) return;
    if (txHistoryRef.current[txHistoryRef.current.length - 1] !== txText) {
      txHistoryRef.current.push(txText);
      if (txHistoryRef.current.length > 40) txHistoryRef.current.shift();
    }
    txHistoryIdxRef.current = txHistoryRef.current.length;

    const eol =
      eolMode === 'none' ? '' : eolMode === 'cr' ? '\r' : eolMode === 'crlf' ? '\r\n' : '\n';
    const payload = txText + eol;
    pulseTx();
    pushEntry('TX', txText);
    setTxText('');
    await onTransmit?.(payload, txText);
  }

  function handleTxKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    } else if (e.key === 'ArrowUp') {
      if (txHistoryRef.current.length > 0 && txHistoryIdxRef.current > 0) {
        e.preventDefault();
        txHistoryIdxRef.current -= 1;
        setTxText(txHistoryRef.current[txHistoryIdxRef.current]);
      }
    } else if (e.key === 'ArrowDown') {
      if (txHistoryIdxRef.current < txHistoryRef.current.length - 1) {
        e.preventDefault();
        txHistoryIdxRef.current += 1;
        setTxText(txHistoryRef.current[txHistoryIdxRef.current]);
      } else {
        txHistoryIdxRef.current = txHistoryRef.current.length;
        setTxText('');
      }
    }
  }

  function handleClear() {
    entriesRef.current = [];
    rxLineBufRef.current = '';
    samplesRef.current = [];
    channelNamesRef.current = [];
    setLegendItems([]);
    setBufferTick((t) => t + 1);
    schedulePlotRender();
  }

  function handleExportCsv() {
    if (entriesRef.current.length === 0) {
      logSystem('[Serie] No hay tramas registradas para exportar.');
      return;
    }
    const header = 'timestamp_iso,hora_local,direccion,ascii,hex\n';
    const rows = entriesRef.current
      .map((e) => {
        const cleanAscii = e.text.replace(/\r?\n/g, ' ');
        return [
          escapeCsvCell(e.date.toISOString()),
          escapeCsvCell(formatClockTime(e.date)),
          escapeCsvCell(e.dir),
          escapeCsvCell(cleanAscii),
          escapeCsvCell(stringToHexDump(cleanAscii))
        ].join(',');
      })
      .join('\n');

    const blob = new Blob(['\uFEFF' + header + rows + '\n'], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `serial_log_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  const formattedText =
    entriesRef.current.length === 0
      ? ''
      : entriesRef.current
          .map((entry) => {
            const prefix = [];
            if (showTimestamps) prefix.push(`[${formatClockTime(entry.date)}]`);
            if (entry.dir === 'TX') prefix.push('TX >');
            else if (entry.dir === 'SYS') prefix.push('SYS');

            const body =
              displayMode === 'hex' && entry.dir !== 'SYS'
                ? stringToHexDump(entry.text)
                : entry.text.replace(/\r?\n$/, '');
            return prefix.length > 0 ? `${prefix.join(' ')} ${body}` : body;
          })
          .join('\n') + '\n';

  return (
    <div id="console-card" className={`card console-card ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="card-head console-head" id="console-toggle-bar">
        <div className="console-head-left">
          <button
            id="btn-toggle-console"
            className="console-toggle-btn"
            type="button"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((c) => !c)}
          >
            <svg
              id="console-chevron"
              className="console-chevron"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m18 15-6-6-6 6" />
            </svg>
            <span>Instrumento Serie UART</span>
          </button>

          <div className="serial-leds-cluster" aria-label="Indicadores de estado UART">
            <span className="led-indicator" title="Estado del enlace serie">
              <span id="led-serial-link" className="status-led" data-state={connState} />
              <span id="console-status-pill" className="led-label" data-state={connState}>
                {statusLabel}
              </span>
            </span>
            <span className="led-indicator" title="Actividad de transmisión TX">
              <span
                id="led-serial-tx"
                className={`status-led led-tx ${txLit ? 'is-active' : ''}`}
              />
              <span className="led-label">TX</span>
            </span>
            <span className="led-indicator" title="Actividad de recepción RX">
              <span
                id="led-serial-rx"
                className={`status-led led-rx ${rxLit ? 'is-active' : ''}`}
              />
              <span className="led-label">RX</span>
            </span>
          </div>

          <div className="serial-mode-tabs" role="tablist" aria-label="Modo de visualización serie">
            <button
              className={`serial-tab-btn ${activeTab === 'monitor' ? 'active' : ''}`}
              data-serial-tab="monitor"
              role="tab"
              aria-selected={activeTab === 'monitor'}
              type="button"
              onClick={() => {
                setCollapsed(false);
                setActiveTab('monitor');
              }}
            >
              Monitor UART
            </button>
            <button
              className={`serial-tab-btn ${activeTab === 'plotter' ? 'active' : ''}`}
              data-serial-tab="plotter"
              role="tab"
              aria-selected={activeTab === 'plotter'}
              type="button"
              onClick={() => {
                setCollapsed(false);
                setActiveTab('plotter');
              }}
            >
              Serial Plotter
            </button>
          </div>
        </div>

        <div className="console-controls">
          <select
            id="serial-baud"
            className="instrument-select"
            title="Velocidad de comunicación en baudios"
            value={String(baudRate)}
            onChange={(e) => onBaudChange(Number(e.target.value))}
          >
            <option value="9600">9600 Bd</option>
            <option value="19200">19200 Bd</option>
            <option value="38400">38400 Bd</option>
            <option value="57600">57600 Bd</option>
            <option value="115200">115200 Bd</option>
          </select>

          <button
            id="btn-serial-timestamp"
            className={`btn-tool ${showTimestamps ? 'is-active' : ''}`}
            type="button"
            title="Mostrar marcas de tiempo con milisegundos"
            onClick={() => setShowTimestamps((v) => !v)}
          >
            Timestamp
          </button>

          <button
            id="btn-serial-autoscroll"
            className={`btn-tool ${autoScroll ? 'is-active' : ''}`}
            type="button"
            title="Desplazamiento automático"
            onClick={() => setAutoScroll((v) => !v)}
          >
            Auto-scroll
          </button>

          <button
            id="btn-serial-hex"
            className={`btn-tool ${displayMode === 'hex' ? 'is-active' : ''}`}
            type="button"
            title="Alternar decodificación ASCII o volcado hexadecimal"
            onClick={() => setDisplayMode((m) => (m === 'ascii' ? 'hex' : 'ascii'))}
          >
            {displayMode === 'hex' ? 'HEX' : 'ASCII'}
          </button>

          <button
            id="btn-serial-demo"
            className={`btn-tool ${demoRunning ? 'is-active' : ''}`}
            type="button"
            title="Inyectar señal sintética multicanal para probar el Serial Plotter"
            onClick={toggleDemo}
          >
            {demoRunning ? 'Detener prueba' : 'Señal de prueba'}
          </button>

          <button
            id="btn-serial-csv"
            className="btn-tool"
            type="button"
            title="Exportar captura serie en formato CSV"
            onClick={handleExportCsv}
          >
            Exportar .csv
          </button>

          <button
            id="btn-clear-log"
            className="btn-tool"
            type="button"
            title="Vaciar búfer y gráfica"
            onClick={handleClear}
          >
            Limpiar
          </button>
        </div>
      </div>

      <div id="console-collapsible-body" className="console-body">
        <div id="serial-send-row" className="serial-send-row">
          <span className="tx-prompt">TX &gt;</span>
          <input
            id="serial-input"
            type="text"
            placeholder="Comando UART (ej. 1, 0, ?, V80)... Usa ↑/↓ para historial"
            autoComplete="off"
            value={txText}
            onChange={(e) => setTxText(e.target.value)}
            onKeyDown={handleTxKeyDown}
          />
          <select
            id="serial-eol"
            className="instrument-select"
            title="Carácter de fin de línea al transmitir"
            value={eolMode}
            onChange={(e) => setEolMode(e.target.value)}
          >
            <option value="lf">LF (\n)</option>
            <option value="crlf">CRLF (\r\n)</option>
            <option value="cr">CR (\r)</option>
            <option value="none">Sin EOL</option>
          </select>
          <button
            id="btn-serial-send"
            className="btn-instrument-action"
            type="button"
            onClick={handleSend}
          >
            Transmitir
          </button>
        </div>

        <pre
          id="serial-console"
          ref={consolePreRef}
          className={`console ${activeTab !== 'monitor' ? 'hidden' : ''}`}
        >
          {formattedText}
        </pre>

        <div
          id="serial-plotter-wrap"
          className={`serial-plotter-wrap ${activeTab !== 'plotter' ? 'hidden' : ''}`}
        >
          <div className="plotter-bar">
            <div id="serial-plotter-legend" className="plotter-legend">
              {legendItems.length === 0 ? (
                <span className="plot-legend-empty">SIN SEÑAL EN ENTRADA</span>
              ) : (
                legendItems.map((ch) => (
                  <span className="plot-ch-pill" key={ch.name}>
                    <span className="plot-ch-swatch" style={{ background: ch.color }} />
                    <span>
                      {ch.name}: <strong>{ch.value}</strong>
                    </span>
                  </span>
                ))
              )}
            </div>
            <button
              id="btn-pause-plot"
              className={`btn-tool ${plotPaused ? 'is-active' : ''}`}
              type="button"
              onClick={() => setPlotPaused((p) => !p)}
            >
              {plotPaused ? 'Reanudar' : 'Pausar'}
            </button>
          </div>
          <canvas
            id="serial-plotter-canvas"
            ref={plotterCanvasRef}
            className="serial-plotter-canvas"
          />
        </div>
      </div>
    </div>
  );
});

export default SerialInstrument;
