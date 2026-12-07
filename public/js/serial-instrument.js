// Instrumento técnico de Terminal Serie UART + Serial Plotter en tiempo real (<canvas>).
// Soporta envío TX con selector de fin de línea (EOL), marcas de tiempo, auto-scroll,
// vista ASCII / HEX, exportación de bitácora a CSV, indicadores LED discretos (LINK / TX / RX / ERR)
// y graficador multicanal estilo osciloscopio / Saleae Logic.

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
  const hexParts = [];
  for (let i = 0; i < bytes.length; i++) {
    hexParts.push(bytes[i].toString(16).toUpperCase().padStart(2, '0'));
  }
  return hexParts.join(' ');
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

// Extrae lecturas numéricas de líneas tipo "512", "ADC:512,PWM:128" o "24.5, 50.0"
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

  // Formato separado por comas, espacios o tabuladores (solo si toda la línea son números/separadores)
  if (/^[-+]?\d+(?:\.\d+)?(?:\s*[,;\t ]\s*[-+]?\d+(?:\.\d+)?)*$/.test(line)) {
    const parts = line.split(/[,;\t ]+/).filter(Boolean);
    return parts.slice(0, 4).map((numStr, idx) => ({
      label: `CH${idx + 1}`,
      value: Number(numStr)
    }));
  }

  // Último recurso: extraer primer flotante si la línea parece telemetría ("Temp = 25.4 C")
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

export function createSerialInstrument(elements, handlers = {}) {
  const {
    cardEl,
    consolePreEl,
    plotterWrapEl,
    plotterCanvasEl,
    plotterLegendEl,
    tabButtons,
    ledLinkEl,
    ledTxEl,
    ledRxEl,
    statusLabelEl,
    baudSelectEl,
    eolSelectEl,
    txInputEl,
    txSendBtnEl,
    btnTimestampEl,
    btnAutoscrollEl,
    btnHexFilterEl,
    btnExportCsvEl,
    btnClearEl,
    btnDemoSignalEl,
    btnPausePlotEl
  } = elements;

  let activeTab = 'monitor'; // 'monitor' | 'plotter'
  let showTimestamps = true;
  let autoScroll = true;
  let displayMode = 'ascii'; // 'ascii' | 'hex'
  let plotPaused = false;

  const entries = []; // { date, dir: 'RX'|'TX'|'SYS', text }
  let rxLineBuffer = '';
  const txHistory = [];
  let txHistoryIndex = -1;

  // Series del Serial Plotter
  let channelNames = [];
  const samples = []; // Array de arrays numéricos [v0, v1, ...]
  let rafPlotId = null;
  let demoTimerId = null;
  let demoPhase = 0;

  let txPulseTimeout = null;
  let rxPulseTimeout = null;

  function pulseLed(ledEl, activeClass, refTimeoutSetter) {
    if (!ledEl) return;
    ledEl.classList.add(activeClass);
    refTimeoutSetter(
      setTimeout(() => {
        ledEl.classList.remove(activeClass);
      }, 140)
    );
  }

  function pulseTx() {
    if (txPulseTimeout) clearTimeout(txPulseTimeout);
    pulseLed(ledTxEl, 'is-active', (id) => {
      txPulseTimeout = id;
    });
  }

  function pulseRx() {
    if (rxPulseTimeout) clearTimeout(rxPulseTimeout);
    pulseLed(ledRxEl, 'is-active', (id) => {
      rxPulseTimeout = id;
    });
  }

  function setConnectionState(state, customLabel) {
    // state: 'idle' | 'connected' | 'error'
    if (ledLinkEl) {
      ledLinkEl.dataset.state = state;
    }
    if (statusLabelEl) {
      statusLabelEl.dataset.state = state;
      if (customLabel) {
        statusLabelEl.textContent = customLabel;
      } else if (state === 'connected') {
        statusLabelEl.textContent = `ONLINE • ${baudSelectEl?.value || 115200} BD`;
      } else if (state === 'error') {
        statusLabelEl.textContent = 'FAULT / ERR';
      } else {
        statusLabelEl.textContent = 'STANDBY';
      }
    }
  }

  function formatEntryLine(entry) {
    const prefixParts = [];
    if (showTimestamps) {
      prefixParts.push(`[${formatClockTime(entry.date)}]`);
    }
    if (entry.dir === 'TX') {
      prefixParts.push('TX >');
    } else if (entry.dir === 'SYS') {
      prefixParts.push('SYS');
    }

    const bodyText =
      displayMode === 'hex' && entry.dir !== 'SYS'
        ? stringToHexDump(entry.text)
        : entry.text.replace(/\r?\n$/, '');

    return prefixParts.length > 0 ? `${prefixParts.join(' ')} ${bodyText}` : bodyText;
  }

  function renderConsoleBuffer() {
    if (!consolePreEl) return;
    if (entries.length === 0) {
      consolePreEl.textContent = '';
      return;
    }
    consolePreEl.textContent = entries.map(formatEntryLine).join('\n') + '\n';
    if (autoScroll) {
      consolePreEl.scrollTop = consolePreEl.scrollHeight;
    }
  }

  function pushEntry(dir, text) {
    const clean = String(text ?? '');
    if (!clean) return;

    entries.push({
      date: new Date(),
      dir,
      text: clean
    });
    if (entries.length > MAX_LOG_ENTRIES) {
      entries.splice(0, entries.length - MAX_LOG_ENTRIES);
    }
    renderConsoleBuffer();
  }

  function ingestPlotLine(line) {
    if (plotPaused) return;
    const parsed = parseNumericSampleFromLine(line);
    if (!parsed || parsed.length === 0) return;

    if (channelNames.length < parsed.length) {
      channelNames = parsed.map((p) => p.label);
    } else {
      parsed.forEach((p, idx) => {
        if (p.label && !/^CH\d+$/.test(p.label)) {
          channelNames[idx] = p.label;
        }
      });
    }

    const row = channelNames.map((_, idx) =>
      idx < parsed.length && Number.isFinite(parsed[idx].value) ? parsed[idx].value : 0
    );
    samples.push(row);
    if (samples.length > MAX_PLOT_SAMPLES) {
      samples.shift();
    }
    schedulePlotRender();
  }

  function appendRxChunk(chunkStr) {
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
    rxLineBuffer += str;
    const parts = rxLineBuffer.split(/\r?\n/);
    rxLineBuffer = parts.pop() ?? '';

    for (const completeLine of parts) {
      if (completeLine.length > 0) {
        pushEntry('RX', completeLine);
        ingestPlotLine(completeLine);
      }
    }
  }

  function logSystem(msg) {
    const lines = String(msg ?? '')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    for (const l of lines) {
      pushEntry('SYS', l);
    }
  }

  function getSelectedEolSuffix() {
    const mode = eolSelectEl?.value || 'lf';
    if (mode === 'none') return '';
    if (mode === 'cr') return '\r';
    if (mode === 'crlf') return '\r\n';
    return '\n';
  }

  async function handleTransmit() {
    if (!txInputEl) return;
    const rawCmd = txInputEl.value;
    if (!rawCmd) return;

    if (txHistory[txHistory.length - 1] !== rawCmd) {
      txHistory.push(rawCmd);
      if (txHistory.length > 40) txHistory.shift();
    }
    txHistoryIndex = txHistory.length;

    const payload = rawCmd + getSelectedEolSuffix();
    pulseTx();
    pushEntry('TX', rawCmd);
    txInputEl.value = '';

    if (handlers.onTransmit) {
      await handlers.onTransmit(payload, rawCmd);
    }
  }

  function exportCsv() {
    if (entries.length === 0) {
      logSystem('[Serie] No hay tramas registradas para exportar.');
      return;
    }
    const header = 'timestamp_iso,hora_local,direccion,ascii,hex\n';
    const rows = entries
      .map((e) => {
        const cleanAscii = e.text.replace(/\r?\n/g, ' ');
        const hex = stringToHexDump(cleanAscii);
        return [
          escapeCsvCell(e.date.toISOString()),
          escapeCsvCell(formatClockTime(e.date)),
          escapeCsvCell(e.dir),
          escapeCsvCell(cleanAscii),
          escapeCsvCell(hex)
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

  function clearAll() {
    entries.length = 0;
    rxLineBuffer = '';
    samples.length = 0;
    channelNames = [];
    renderConsoleBuffer();
    schedulePlotRender();
  }

  function drawPlotter() {
    rafPlotId = null;
    if (!plotterCanvasEl) return;

    const rect = plotterCanvasEl.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width || 640));
    const h = Math.max(165, Math.floor(rect.height || 195));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (plotterCanvasEl.width !== w * dpr || plotterCanvasEl.height !== h * dpr) {
      plotterCanvasEl.width = w * dpr;
      plotterCanvasEl.height = h * dpr;
    }

    const ctx = plotterCanvasEl.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fondo estilo analizador lógico / osciloscopio digital
    ctx.fillStyle = '#0B0E14';
    ctx.fillRect(0, 0, w, h);

    const padLeft = 52;
    const padRight = 14;
    const padTop = 14;
    const padBot = 22;
    const plotW = w - padLeft - padRight;
    const plotH = h - padTop - padBot;

    // Retícula técnica (graticule)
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

    if (samples.length === 0 || channelNames.length === 0) {
      ctx.fillStyle = '#64748B';
      ctx.font = '500 12px "JetBrains Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        'Esperando telemetría numérica UART (ej. "ADC:512,PWM:128") o activa "Señal de prueba"',
        padLeft + plotW / 2,
        padTop + plotH / 2 + 4
      );
      if (plotterLegendEl) {
        plotterLegendEl.innerHTML = '<span class="plot-legend-empty">SIN SEÑAL EN ENTRADA</span>';
      }
      return;
    }

    // Calcular escala vertical automática con margen de 8%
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

    // Etiquetas de eje Y en monoespaciado
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 10.5px "JetBrains Mono", Consolas, monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= hDivs; i++) {
      const val = yMax - ((yMax - yMin) * i) / hDivs;
      const y = padTop + (plotH * i) / hDivs;
      ctx.fillText(val.toFixed(Math.abs(val) >= 100 ? 0 : 1), padLeft - 6, y + 3.5);
    }

    // Etiquetas de tiempo relativo abajo
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.fillText(`-${samples.length} muestras`, padLeft, h - 5);
    ctx.textAlign = 'right';
    ctx.fillText('T = 0 ms', padLeft + plotW, h - 5);

    // Trazar cada canal
    const chCount = channelNames.length;
    const legendHtml = [];

    for (let ch = 0; ch < chCount; ch++) {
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

      legendHtml.push(`
        <span class="plot-ch-pill">
          <span class="plot-ch-swatch" style="background:${color}"></span>
          <span>${channelNames[ch]}: <strong>${latest.toFixed(2)}</strong></span>
        </span>
      `);
    }

    if (plotterLegendEl) {
      plotterLegendEl.innerHTML = legendHtml.join('');
    }
  }

  function schedulePlotRender() {
    if (activeTab !== 'plotter') return;
    if (rafPlotId) return;
    rafPlotId = requestAnimationFrame(drawPlotter);
  }

  function switchTab(tab) {
    activeTab = tab === 'plotter' ? 'plotter' : 'monitor';
    tabButtons?.forEach((btn) => {
      const isAct = btn.dataset.serialTab === activeTab;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    if (consolePreEl) consolePreEl.classList.toggle('hidden', activeTab !== 'monitor');
    if (plotterWrapEl) plotterWrapEl.classList.toggle('hidden', activeTab !== 'plotter');
    if (activeTab === 'plotter') {
      schedulePlotRender();
    }
  }

  function toggleDemoTelemetry(forceStop = false) {
    if (demoTimerId || forceStop) {
      if (demoTimerId) {
        clearInterval(demoTimerId);
        demoTimerId = null;
      }
      btnDemoSignalEl?.classList.remove('is-active');
      if (btnDemoSignalEl) btnDemoSignalEl.textContent = 'Señal de prueba';
      if (!forceStop) {
        setConnectionState('idle');
      }
      return;
    }

    // Expandir consola y abrir pestaña Serial Plotter para demostrar instrumentación en tiempo real
    handlers.onRequestExpand?.();
    switchTab('plotter');
    setConnectionState('connected', 'SIMULADOR INTERNO • 50 HZ');
    btnDemoSignalEl?.classList.add('is-active');
    if (btnDemoSignalEl) btnDemoSignalEl.textContent = 'Detener prueba';

    demoTimerId = setInterval(() => {
      demoPhase += 0.11;
      const adc = Math.round(512 + Math.sin(demoPhase) * 420 + (Math.random() - 0.5) * 14);
      const pwm = Math.round(((Math.sin(demoPhase * 0.5 + 1.1) + 1) * 0.5) * 255);
      const temp = +(26.5 + Math.cos(demoPhase * 0.3) * 3.8).toFixed(2);
      appendRxChunk(`ADC:${adc},PWM:${pwm},TempC:${temp}\n`);
    }, 65);
  }

  // Enlazar eventos de controles del instrumento
  tabButtons?.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onRequestExpand?.();
      switchTab(btn.dataset.serialTab);
    });
  });

  btnTimestampEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    showTimestamps = !showTimestamps;
    btnTimestampEl.classList.toggle('is-active', showTimestamps);
    renderConsoleBuffer();
  });

  btnAutoscrollEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    autoScroll = !autoScroll;
    btnAutoscrollEl.classList.toggle('is-active', autoScroll);
  });

  btnHexFilterEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    displayMode = displayMode === 'ascii' ? 'hex' : 'ascii';
    btnHexFilterEl.classList.toggle('is-active', displayMode === 'hex');
    btnHexFilterEl.textContent = displayMode === 'hex' ? 'HEX' : 'ASCII';
    renderConsoleBuffer();
  });

  btnExportCsvEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    exportCsv();
  });

  btnClearEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    clearAll();
  });

  btnDemoSignalEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDemoTelemetry(false);
  });

  btnPausePlotEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    plotPaused = !plotPaused;
    btnPausePlotEl.classList.toggle('is-active', plotPaused);
    btnPausePlotEl.textContent = plotPaused ? 'Reanudar' : 'Pausar';
  });

  txSendBtnEl?.addEventListener('click', () => {
    handleTransmit();
  });

  txInputEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleTransmit();
    } else if (e.key === 'ArrowUp') {
      if (txHistory.length > 0 && txHistoryIndex > 0) {
        e.preventDefault();
        txHistoryIndex--;
        txInputEl.value = txHistory[txHistoryIndex];
      }
    } else if (e.key === 'ArrowDown') {
      if (txHistoryIndex < txHistory.length - 1) {
        e.preventDefault();
        txHistoryIndex++;
        txInputEl.value = txHistory[txHistoryIndex];
      } else {
        txHistoryIndex = txHistory.length;
        txInputEl.value = '';
      }
    }
  });

  window.addEventListener('resize', () => {
    if (activeTab === 'plotter' && !cardEl?.classList.contains('is-collapsed')) {
      schedulePlotRender();
    }
  });

  setConnectionState('idle');

  return {
    appendRxChunk,
    logSystem,
    pulseTx,
    pulseRx,
    setConnectionState,
    switchTab,
    stopDemo: () => toggleDemoTelemetry(true),
    clearAll,
    refreshPlot: schedulePlotRender
  };
}
