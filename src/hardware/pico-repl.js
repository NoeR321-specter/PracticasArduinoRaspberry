const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export class PicoWController {
  constructor(onOutput) {
    this.port = null;
    this.reader = null;
    this.writer = null;
    this.onOutput = onOutput;
    this.encoder = new TextEncoder();
    this.decoder = new TextDecoder();
  }

  async connect() {
    if (!("serial" in navigator)) {
      throw new Error("Tu navegador no soporta Web Serial API. Usa Chrome, Edge u Opera.");
    }
    if (this.port && this.port.readable) return;

    // Filtro opcional para el VID oficial de Raspberry Pi (0x2E8A)
    this.port = await navigator.serial.requestPort({
      filters: [{ usbVendorId: 0x2e8a }]
    });
    await this.port.open({ baudRate: 115200 });
    this.writer = this.port.writable.getWriter();
    this._startReading();
    this.onOutput("[Pico W] Conectada correctamente.\n");
  }

  async _startReading() {
    this.reader = this.port.readable.getReader();
    try {
      while (true) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) {
          // Limpia caracteres de control de Raw REPL (0x04) para lectura limpia
          const text = this.decoder.decode(value).replace(/\x04/g, "");
          this.onOutput(text);
        }
      }
    } catch (_) {
      // Cierre normal
    } finally {
      this.reader.releaseLock();
      this.reader = null;
    }
  }

  async _writeRaw(text) {
    const data = this.encoder.encode(text);
    const CHUNK = 128;
    for (let i = 0; i < data.length; i += CHUNK) {
      await this.writer.write(data.slice(i, i + CHUNK));
      await delay(15);
    }
  }

  async _enterRawRepl() {
    await this._writeRaw("\x03\x03"); // Ctrl+C x2: detiene ejecución previa
    await delay(150);
    await this._writeRaw("\x01");     // Ctrl+A: entra en Raw REPL
    await delay(150);
  }

  async runInRealTime(pythonCode) {
    await this.connect();
    this.onOutput("\n[Pico W] Ejecutando código en RAM (tiempo real)...\n");
    await this._enterRawRepl();
    await this._writeRaw(pythonCode);
    await this._writeRaw("\x04");     // Ctrl+D: ejecuta al instante
  }

  async saveAsMain(pythonCode) {
    await this.connect();
    this.onOutput("\n[Pico W] Guardando en memoria flash (main.py)...\n");
    await this._enterRawRepl();

    const b64 = utf8ToBase64(pythonCode);
    const parts = b64.match(/.{1,120}/g) || [];
    let script = "import binascii\nf = open('main.py', 'wb')\n";
    for (const p of parts) {
      script += `f.write(binascii.a2b_base64('${p}'))\n`;
    }
    script += "f.close()\nprint('\\n[Pico W] main.py guardado con éxito.')\n";

    await this._writeRaw(script);
    await this._writeRaw("\x04");     // Ejecuta la escritura
    await delay(400);
    await this._writeRaw("\x02");     // Ctrl+B: sale de Raw REPL
    await delay(100);
    await this._writeRaw("\x04");     // Soft reboot para arrancar main.py
  }

  async stop() {
    if (!this.writer) return;
    await this._writeRaw("\x03\x03");
    await delay(100);
    await this._writeRaw("\x02");
    this.onOutput("\n[Pico W] Ejecución detenida.\n");
  }

  async disconnect() {
    try {
      if (this.reader) await this.reader.cancel();
      if (this.writer) { this.writer.releaseLock(); this.writer = null; }
      if (this.port) { await this.port.close(); this.port = null; }
      this.onOutput("\n[Pico W] Desconectada.\n");
    } catch (err) {
      this.onOutput(`\n[Error al desconectar] ${err.message}\n`);
    }
  }
}