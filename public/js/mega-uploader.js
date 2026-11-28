const MESSAGE_START = 0x1b;
const TOKEN = 0x0e;
const CMD_SIGN_ON = 0x01;
const CMD_LOAD_ADDRESS = 0x06;
const CMD_ENTER_PROGMODE_ISP = 0x10;
const CMD_LEAVE_PROGMODE_ISP = 0x11;
const CMD_PROGRAM_FLASH_ISP = 0x13;
const STATUS_CMD_OK = 0x00;
const PAGE_SIZE = 256; // Tamaño de página de flash del ATmega2560

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function parseIntelHex(hexText) {
  let baseAddr = 0;
  let maxAddr = 0;
  const mem = new Map();

  for (const rawLine of hexText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith(":")) continue;

    const count = parseInt(line.slice(1, 3), 16);
    const addr = parseInt(line.slice(3, 7), 16);
    const type = parseInt(line.slice(7, 9), 16);

    if (type === 0x00) {
      for (let i = 0; i < count; i++) {
        const byte = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16);
        const fullAddr = baseAddr + addr + i;
        mem.set(fullAddr, byte);
        if (fullAddr + 1 > maxAddr) maxAddr = fullAddr + 1;
      }
    } else if (type === 0x02) {
      baseAddr = parseInt(line.slice(9, 13), 16) << 4;
    } else if (type === 0x04) {
      baseAddr = parseInt(line.slice(9, 13), 16) << 16;
    } else if (type === 0x01) {
      break;
    }
  }

  const totalSize = Math.ceil(maxAddr / PAGE_SIZE) * PAGE_SIZE;
  const binary = new Uint8Array(totalSize).fill(0xff);
  for (const [address, value] of mem.entries()) {
    binary[address] = value;
  }
  return binary;
}

class SerialByteStream {
  constructor(port) {
    this.reader = port.readable.getReader();
    this.buf = [];
    this.waiter = null;
    this.closed = false;
    this._pump();
  }

  async _pump() {
    try {
      while (true) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) {
          for (let i = 0; i < value.length; i++) this.buf.push(value[i]);
          if (this.waiter) { const w = this.waiter; this.waiter = null; w(); }
        }
      }
    } catch (_) {
      // Cancelado al cerrar
    } finally {
      this.closed = true;
      if (this.waiter) { const w = this.waiter; this.waiter = null; w(); }
      this.reader.releaseLock();
    }
  }

  clear() { this.buf.length = 0; }

  async readByte(timeoutMs = 1500) {
    const deadline = Date.now() + timeoutMs;
    while (this.buf.length === 0) {
      if (this.closed) throw new Error("Puerto serie cerrado inesperadamente.");
      const rem = deadline - Date.now();
      if (rem <= 0) throw new Error("Tiempo agotado esperando respuesta del bootloader.");
      await new Promise((res) => {
        const t = setTimeout(() => { this.waiter = null; res(); }, rem);
        this.waiter = () => { clearTimeout(t); res(); };
      });
    }
    return this.buf.shift();
  }

  async close() {
    try { await this.reader.cancel(); } catch (_) {}
  }
}

export async function flashMega2560(hexText, onProgress, onLog) {
  if (!("serial" in navigator)) {
    throw new Error("Tu navegador no soporta Web Serial API. Usa Chrome, Edge u Opera.");
  }

  const binary = parseIntelHex(hexText);
  const totalPages = binary.length / PAGE_SIZE;
  onLog(`[Mega 2560] HEX decodificado: ${binary.length} bytes (${totalPages} páginas).\n`);

  const port = await navigator.serial.requestPort();
  await port.open({ baudRate: 115200 });

  const writer = port.writable.getWriter();
  const stream = new SerialByteStream(port);
  let seq = 0;

  async function sendCommand(body, timeoutMs = 1500) {
    seq = (seq + 1) & 0xff;
    const len = body.length;
    const pkt = new Uint8Array(6 + len);
    pkt[0] = MESSAGE_START;
    pkt[1] = seq;
    pkt[2] = (len >> 8) & 0xff;
    pkt[3] = len & 0xff;
    pkt[4] = TOKEN;
    pkt.set(body, 5);

    let xor = 0;
    for (let i = 0; i < 5 + len; i++) xor ^= pkt[i];
    pkt[5 + len] = xor;

    await writer.write(pkt);

    // Esperar cabecera de respuesta
    let b;
    do { b = await stream.readByte(timeoutMs); } while (b !== MESSAGE_START);

    const rSeq = await stream.readByte(timeoutMs);
    const sHi = await stream.readByte(timeoutMs);
    const sLo = await stream.readByte(timeoutMs);
    const rTok = await stream.readByte(timeoutMs);
    if (rTok !== TOKEN) throw new Error("Token STK500v2 inválido.");

    const rSize = (sHi << 8) | sLo;
    const resp = new Uint8Array(rSize);
    let rXor = MESSAGE_START ^ rSeq ^ sHi ^ sLo ^ rTok;
    for (let i = 0; i < rSize; i++) {
      resp[i] = await stream.readByte(timeoutMs);
      rXor ^= resp[i];
    }
    const checksum = await stream.readByte(timeoutMs);
    if (checksum !== rXor) throw new Error("Checksum STK500v2 incorrecto.");
    if (resp[1] !== STATUS_CMD_OK) throw new Error(`Error del bootloader: 0x${resp[1].toString(16)}`);

    return resp;
  }

  try {
    // Auto-reset DTR/RTS para entrar al bootloader
    onLog("[Mega 2560] Reiniciando placa para entrar en modo bootloader...\n");
    await port.setSignals({ dataTerminalReady: false, requestToSend: false });
    await delay(100);
    await port.setSignals({ dataTerminalReady: true, requestToSend: true });
    await delay(300);
    stream.clear();

    // Sincronizar con reintentos
    let synced = false;
    for (let i = 0; i < 5; i++) {
      try {
        await sendCommand([CMD_SIGN_ON], 400);
        synced = true;
        break;
      } catch (_) {
        stream.clear();
        await delay(150);
      }
    }
    if (!synced) throw new Error("No respondió el bootloader STK500v2. Verifica que sea un Mega 2560 y que no esté ocupado el puerto.");
    onLog("[Mega 2560] Bootloader sincronizado.\n");

    // Entrar en modo programación ISP
    await sendCommand([
      CMD_ENTER_PROGMODE_ISP,
      0xc8, 0x64, 0x19, 0x20, 0x00, 0x53, 0x03, 0xac, 0x53, 0x00, 0x00
    ]);

    // Grabar flash página por página (256 bytes)
    onLog("[Mega 2560] Grabando memoria flash...\n");
    for (let page = 0; page < totalPages; page++) {
      const byteAddr = page * PAGE_SIZE;
      const pageData = binary.subarray(byteAddr, byteAddr + PAGE_SIZE);

      // Dirección en palabras (16 bits) + bit 31 activo para flash > 64K palabras
      const wordAddr = ((byteAddr >>> 1) | 0x80000000) >>> 0;
      await sendCommand([
        CMD_LOAD_ADDRESS,
        (wordAddr >>> 24) & 0xff,
        (wordAddr >>> 16) & 0xff,
        (wordAddr >>> 8) & 0xff,
        wordAddr & 0xff
      ]);

      const payload = new Uint8Array(10 + PAGE_SIZE);
      payload.set([
        CMD_PROGRAM_FLASH_ISP,
        (PAGE_SIZE >> 8) & 0xff,
        PAGE_SIZE & 0xff,
        0xc1, 0x0a, 0x40, 0x4c, 0x20, 0x00, 0x00
      ], 0);
      payload.set(pageData, 10);

      await sendCommand(payload, 3000);
      onProgress(Math.round(((page + 1) / totalPages) * 100));
    }

    // Salir y arrancar el programa nuevo
    await sendCommand([CMD_LEAVE_PROGMODE_ISP, 0x01, 0x01]);
    onLog("[Mega 2560] ¡Carga completada con éxito!\n");
  } finally {
    await stream.close();
    writer.releaseLock();
    await port.close();
  }
}