// Escenario 3D CAD interactivo para selección e inspección técnica de hardware
// (Arduino Mega 2560 & Raspberry Pi Pico W).
// Incluye plano milimétrico tipo CAD, iluminación de contorno (rim light),
// resaltado interactivo de pines por práctica y vista cenital ortográfica (Pinout Top-Down).

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// ============================================================================
// MAPA DE COORDENADAS LOCALES DE PINES Y BUSES EN LOS MODELOS 3D
// ============================================================================

const BOARD_PIN_MAP = {
  arduino: {
    D13: { pos: [-0.95, 0.33, -0.96], size: [0.13, 0.08, 0.16], label: 'D13 (PB7)', bus: 'GPIO / PWM', color: '#2DD4BF', lift: 0.48 },
    D10: { pos: [-0.48, 0.33, -0.96], size: [0.12, 0.08, 0.16], label: 'D10 (PB4)', bus: 'PWM', color: '#2DD4BF', lift: 0.68 },
    D9: { pos: [-0.31, 0.33, -0.96], size: [0.12, 0.08, 0.16], label: 'D9 (PH6)', bus: 'PWM / OC2B', color: '#2DD4BF', lift: 0.48 },
    D8: { pos: [-0.14, 0.33, -0.96], size: [0.12, 0.08, 0.16], label: 'D8 (PH5)', bus: 'GPIO', color: '#2DD4BF', lift: 0.68 },
    D5_D6: { pos: [0.44, 0.33, -0.96], size: [0.28, 0.08, 0.16], label: 'D5–D6', bus: 'PWM OC3A/4A', color: '#38BDF8', lift: 0.50 },
    TX0_RX0: { pos: [0.89, 0.33, -0.96], size: [0.25, 0.08, 0.16], label: 'D0 / D1', bus: 'UART0 RX/TX', color: '#38BDF8', lift: 0.52 },
    I2C_20_21: { pos: [1.49, 0.33, -0.96], size: [0.26, 0.08, 0.16], label: 'D20 / D21', bus: 'I2C SDA/SCL', color: '#A78BFA', lift: 0.52 },
    D22_D29: { pos: [1.88, 0.33, -0.46], size: [0.26, 0.08, 0.68], label: 'D22–D29', bus: 'PORTA [0:7]', color: '#2DD4BF', lift: 0.54 },
    '5V': { pos: [-0.72, 0.33, 0.96], size: [0.14, 0.08, 0.16], label: '5.0V VCC', bus: 'POWER', color: '#F59E0B', lift: 0.46 },
    GND: { pos: [-0.46, 0.33, 0.96], size: [0.22, 0.08, 0.16], label: 'GND (0V)', bus: '0V REF', color: '#94A3B8', lift: 0.64 },
    A0: { pos: [0.14, 0.33, 0.96], size: [0.14, 0.08, 0.16], label: 'A0 (PF0)', bus: 'ADC0 10-BIT', color: '#34D399', lift: 0.48 },
    A2: { pos: [0.38, 0.33, 0.96], size: [0.14, 0.08, 0.16], label: 'A2 (PF2)', bus: 'ADC2 10-BIT', color: '#34D399', lift: 0.48 }
  },
  raspberry: {
    GP0_GP7: { pos: [-0.85, 0.09, 0.74], size: [1.66, 0.08, 0.15], label: 'GP0–GP7', bus: 'SIO BUS [0:7]', color: '#FB7185', lift: 0.46 },
    GP8_GP9: { pos: [0.16, 0.09, 0.74], size: [0.36, 0.08, 0.15], label: 'GP8–GP9', bus: 'I2C0 / MUX', color: '#38BDF8', lift: 0.64 },
    GP13: { pos: [1.10, 0.09, 0.74], size: [0.15, 0.08, 0.15], label: 'GP13', bus: 'PWM6B', color: '#FB7185', lift: 0.68 },
    GP14: { pos: [1.44, 0.09, 0.74], size: [0.15, 0.08, 0.15], label: 'GP14', bus: 'SIO / PWM7A', color: '#FB7185', lift: 0.46 },
    GP15: { pos: [1.61, 0.09, 0.74], size: [0.15, 0.08, 0.15], label: 'GP15', bus: 'SIO / PWM7B', color: '#2DD4BF', lift: 0.66 },
    '3V3': { pos: [-0.94, 0.09, -0.74], size: [0.16, 0.08, 0.15], label: '3V3 OUT', bus: '3.3V REG', color: '#F59E0B', lift: 0.48 },
    GND: { pos: [1.27, 0.09, 0.74], size: [0.15, 0.08, 0.15], label: 'GND (0V)', bus: '0V REF', color: '#94A3B8', lift: 0.48 },
    CYW43_BLE: { pos: [0.95, 0.24, 0.0], size: [0.78, 0.06, 0.88], label: 'CYW43439', bus: 'BLE 5.2 / WIFI', color: '#38BDF8', lift: 0.52 }
  }
};

const TOPDOWN_BUS_CALLOUTS = {
  arduino: [
    { pos: [-0.85, 0.28, -1.36], label: 'PWM / TIMERS', sub: 'D2..D13 • OC0..OC4', color: '#2DD4BF' },
    { pos: [0.95, 0.28, -1.36], label: 'UART0..3 + I2C', sub: 'D14..19 • SDA20 SCL21', color: '#38BDF8' },
    { pos: [1.55, 0.34, 0.0], label: 'PORTA..PORTL', sub: 'D22..D53 • SPI 50..53', color: '#A78BFA' },
    { pos: [-0.88, 0.28, 1.36], label: 'POWER RAIL', sub: '3.3V • 5.0V • GND • VIN', color: '#F59E0B' },
    { pos: [0.92, 0.28, 1.36], label: 'SAR ADC (10-BIT)', sub: 'A0..A15 • 0–5.0V', color: '#34D399' }
  ],
  raspberry: [
    { pos: [-0.88, 0.22, 1.15], label: 'GPIO / SPI0 / I2C0', sub: 'GP0..GP9 (Pines 1..12)', color: '#FB7185' },
    { pos: [0.96, 0.22, 1.15], label: 'PWM / UART / SIO', sub: 'GP10..GP15 + GND', color: '#2DD4BF' },
    { pos: [-1.18, 0.22, -1.15], label: 'POWER & 3V3', sub: 'VBUS • VSYS • 3V3 OUT', color: '#F59E0B' },
    { pos: [0.02, 0.22, -1.15], label: 'SAR ADC 12-BIT', sub: 'GP26..GP28 (ADC0..2)', color: '#34D399' },
    { pos: [1.18, 0.22, -1.15], label: 'SPI0 / I2C1', sub: 'GP16..GP22 (Pines 21..29)', color: '#38BDF8' },
    { pos: [0.96, 0.32, 0.0], label: 'RF 2.4 GHZ', sub: 'CYW43439 Wi-Fi + BLE', color: '#A78BFA' }
  ]
};

// ============================================================================
// TEXTURAS PROCEDURALES DE PCB Y PLANO MILIMÉTRICO CAD
// ============================================================================

function createCadDraftingGridTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Superficie pizarra-grafito mate del banco de trabajo (#0B0E14)
  ctx.fillStyle = '#0B0E14';
  ctx.fillRect(0, 0, 512, 512);

  // Subdivisión milimétrica tenue (cada 32 px -> 16 divisiones por bloque)
  ctx.strokeStyle = 'rgba(36, 44, 61, 0.42)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i + 0.5);
    ctx.lineTo(512, i + 0.5);
    ctx.stroke();
  }

  // Retícula principal centimétrica nítida (cada 128 px)
  ctx.strokeStyle = 'rgba(56, 70, 97, 0.68)';
  ctx.lineWidth = 1.25;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i + 0.5);
    ctx.lineTo(512, i + 0.5);
    ctx.stroke();
  }

  // Cruces fiduciales tipo CAD en intersecciones principales
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.2;
  for (let x = 128; x < 512; x += 128) {
    for (let y = 128; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x, y + 5);
      ctx.stroke();
    }
  }

  return c;
}

function createArduinoPCBTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 540;
  const ctx = c.getContext('2d');

  // Máscara antisoldante azul/teal característica de Arduino Mega
  const grad = ctx.createLinearGradient(0, 0, 1024, 540);
  grad.addColorStop(0, '#006d7a');
  grad.addColorStop(0.5, '#07829c');
  grad.addColorStop(1, '#045d72');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 540);

  // Pistas de cobre ruteadas a 45° bajo la máscara
  ctx.strokeStyle = 'rgba(56, 224, 255, 0.16)';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 26; i++) {
    const y = 90 + i * 14;
    ctx.beginPath();
    ctx.moveTo(180, y);
    ctx.lineTo(390 + (i % 4) * 25, y);
    ctx.lineTo(440 + (i % 4) * 25, y + (i % 2 === 0 ? 18 : -18));
    ctx.lineTo(890, y + (i % 2 === 0 ? 18 : -18));
    ctx.stroke();
  }

  // Vías metalizadas ENIG
  ctx.fillStyle = '#eab308';
  for (let x = 230; x <= 860; x += 52) {
    for (let y = 110; y <= 430; y += 64) {
      ctx.beginPath();
      ctx.arc(x + (y % 3) * 7, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Contorno serigrafiado blanco de precisión
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(22, 18, 980, 504);

  // Perforaciones de montaje con anillo dorado
  const holes = [
    [56, 52],
    [56, 488],
    [955, 52],
    [915, 488]
  ];
  for (const [hx, hy] of holes) {
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(hx, hy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0B0E14';
    ctx.beginPath();
    ctx.arc(hx, hy, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Serigrafía principal ARDUINO MEGA 2560
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillText('ARDUINO', 600, 195);
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('MEGA', 600, 238);
  ctx.font = 'bold 22px Consolas, monospace';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('2560 R3', 734, 238);

  // Símbolo infinito
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(630, 302, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(668, 302, 18, 0, Math.PI * 2);
  ctx.stroke();

  // Serigrafía detallada de pines para lectura clara en vista cenital
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = 'bold 13px Consolas, monospace';
  ctx.fillText('AREF GND 13  12  11  10   9   8', 228, 76);
  ctx.fillText('7   6   5   4   3   2  TX0 RX0  TX3..RX1 SDA SCL', 515, 76);
  ctx.fillText('IOREF RST 3V3 5V GND GND VIN', 225, 474);
  ctx.fillText('A0  A1  A2  A3  A4  A5  A6  A7   A8..A15', 525, 474);

  ctx.save();
  ctx.translate(906, 402);
  ctx.rotate(-Math.PI / 2);
  ctx.font = 'bold 14px Consolas, monospace';
  ctx.fillText('PORTA (D22..D29)  •  D30..D53', 0, 0);
  ctx.restore();

  return c;
}

function createRaspberryPCBTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 440;
  const ctx = c.getContext('2d');

  // Verde antisoldante característico de Raspberry Pi Pico W
  const grad = ctx.createLinearGradient(0, 0, 1024, 440);
  grad.addColorStop(0, '#0d6338');
  grad.addColorStop(0.55, '#137544');
  grad.addColorStop(1, '#0a4f2d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 440);

  // Pistas de cobre hacia el RP2040
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.16)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 20; i++) {
    const x = 88 + i * 44;
    ctx.beginPath();
    ctx.moveTo(x, 45);
    ctx.lineTo(x, 126);
    ctx.lineTo(480, 205);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, 395);
    ctx.lineTo(x, 314);
    ctx.lineTo(480, 235);
    ctx.stroke();
  }

  // Cavidad resonante de antena PCB 2.4 GHz (derecha)
  ctx.fillStyle = '#08351f';
  ctx.fillRect(855, 120, 145, 200);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(868, 285);
  ctx.lineTo(868, 155);
  ctx.lineTo(905, 155);
  ctx.lineTo(905, 265);
  ctx.lineTo(942, 265);
  ctx.lineTo(942, 155);
  ctx.lineTo(978, 155);
  ctx.lineTo(978, 250);
  ctx.stroke();

  // Serigrafía real de los 40 pines de la Raspberry Pi Pico W (USB a la izquierda)
  const topEdgeLabels = [
    'VBUS', 'VSYS', 'GND', '3V3E', '3V3', 'VREF', 'GP28', 'GND', 'GP27', 'GP26',
    'RUN', 'GP22', 'GND', 'GP21', 'GP20', 'GP19', 'GP18', 'GND', 'GP17', 'GP16'
  ];
  const botEdgeLabels = [
    'GP0', 'GP1', 'GND', 'GP2', 'GP3', 'GP4', 'GP5', 'GND', 'GP6', 'GP7',
    'GP8', 'GP9', 'GND', 'GP10', 'GP11', 'GP12', 'GP13', 'GND', 'GP14', 'GP15'
  ];

  for (let i = 0; i < 20; i++) {
    const px = 86 + i * 44;
    ctx.fillStyle = '#eab308';
    ctx.fillRect(px - 12, 0, 24, 26);
    ctx.fillRect(px - 12, 414, 24, 26);

    ctx.fillStyle = '#0B0E14';
    ctx.beginPath();
    ctx.arc(px, 18, 5.5, 0, Math.PI * 2);
    ctx.arc(px, 422, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 10.5px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(topEdgeLabels[i], px, 44);
    ctx.fillText(botEdgeLabels[i], px, 404);
  }
  ctx.textAlign = 'left';

  // Serigrafía central
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Raspberry Pi', 248, 134);
  ctx.fillStyle = '#fda4af';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('Pico W', 248, 168);
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = 'bold 14px Consolas, monospace';
  ctx.fillText('RP2040 • 3.3V • CYW43439', 248, 344);
  ctx.fillText('BOOTSEL', 196, 290);
  ctx.fillText('LED', 135, 118);

  const holes = [
    [42, 82],
    [42, 358],
    [982, 82],
    [982, 358]
  ];
  for (const [hx, hy] of holes) {
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(hx, hy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0B0E14';
    ctx.beginPath();
    ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function createChipLabelTexture(line1, line2, accent = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141821';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#242C3D';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(38, 38, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 28px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(line1, 128, 122);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '20px Consolas, monospace';
  ctx.fillText(line2, 128, 158);
  return c;
}

function createContactShadowTexture(accentHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256;
  const cy = 256;

  // Sombra de contacto física sobre el plano CAD + retícula de cota discreta
  const shadowGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 235);
  shadowGrad.addColorStop(0, 'rgba(3, 6, 12, 0.72)');
  shadowGrad.addColorStop(0.55, 'rgba(5, 8, 15, 0.32)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Esquinas de encuadre técnico tipo visor CAD (sin aros neón)
  ctx.strokeStyle = `${accentHex}55`;
  ctx.lineWidth = 2;
  const pad = 68;
  const len = 22;
  const corners = [
    [pad, pad + len, pad, pad, pad + len, pad],
    [512 - pad - len, pad, 512 - pad, pad, 512 - pad, pad + len],
    [pad, 512 - pad - len, pad, 512 - pad, pad + len, 512 - pad],
    [512 - pad - len, 512 - pad, 512 - pad, 512 - pad, 512 - pad, 512 - pad - len]
  ];
  for (const [x1, y1, x2, y2, x3, y3] of corners) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  }

  return c;
}

function createFloatingBadgeTexture(title, subtitle, borderHex) {
  const c = document.createElement('canvas');
  c.width = 560;
  c.height = 132;
  const ctx = c.getContext('2d');

  // Etiqueta CAD de geometría precisa (radio corto 8px en escala 2x -> ~4px reales)
  ctx.fillStyle = 'rgba(17, 22, 31, 0.94)';
  ctx.strokeStyle = '#242C3D';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(12, 12, 536, 108, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = borderHex;
  ctx.fillRect(24, 30, 5, 72);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 16px "JetBrains Mono", Consolas, monospace';
  ctx.fillText(subtitle.toUpperCase(), 46, 53);

  ctx.fillStyle = '#F1F5F9';
  ctx.font = '600 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, 46, 92);

  return c;
}

function createPinCalloutTexture(pinText, busText, accentHex = '#2DD4BF') {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 104;
  const ctx = c.getContext('2d');

  ctx.fillStyle = 'rgba(11, 14, 20, 0.95)';
  ctx.strokeStyle = '#2E3A52';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(8, 8, 344, 88, 8);
  ctx.fill();
  ctx.stroke();

  // Indicador lateral técnico
  ctx.fillStyle = accentHex;
  ctx.fillRect(18, 22, 5, 60);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 24px "JetBrains Mono", Consolas, monospace';
  ctx.fillText(pinText, 36, 48);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 16px "JetBrains Mono", Consolas, monospace';
  ctx.fillText(busText, 36, 76);

  return c;
}

// ============================================================================
// CONSTRUCCIÓN DE MODELOS 3D EN THREE.JS
// ============================================================================

function buildArduinoMegaModel(THREE) {
  const root = new THREE.Group();
  root.userData.platform = 'arduino';

  const pcbTex = new THREE.CanvasTexture(createArduinoPCBTexture());
  pcbTex.colorSpace = THREE.SRGBColorSpace;
  pcbTex.anisotropy = 4;

  const sideMat = new THREE.MeshStandardMaterial({
    color: 0x055a6b,
    roughness: 0.42,
    metalness: 0.16
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: pcbTex,
    roughness: 0.32,
    metalness: 0.14
  });

  const pcbMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.13, 2.22),
    [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
  );
  root.add(pcbMesh);

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.18
  });
  const darkPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x11161f,
    roughness: 0.52,
    metalness: 0.1
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.9,
    roughness: 0.2
  });

  // Conector USB-B metálico
  const usbShell = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.5), metalMat);
  usbShell.position.set(-1.92, 0.28, -0.45);
  root.add(usbShell);

  const usbInner = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.28, 0.34),
    new THREE.MeshBasicMaterial({ color: 0x090d16 })
  );
  usbInner.position.set(-2.2, 0.28, -0.45);
  root.add(usbInner);

  // Jack DC
  const dcBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.38), darkPlasticMat);
  dcBase.position.set(-1.9, 0.26, 0.58);
  root.add(dcBase);

  const dcCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 20), darkPlasticMat);
  dcCyl.rotation.z = Math.PI / 2;
  dcCyl.position.set(-2.15, 0.26, 0.58);
  root.add(dcCyl);

  // Microcontrolador central ATmega2560
  const chipTex = new THREE.CanvasTexture(createChipLabelTexture('ATMEGA', '2560-16AU', '#2dd4bf'));
  chipTex.colorSpace = THREE.SRGBColorSpace;
  const mcu = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.1, 0.76),
    [
      darkPlasticMat,
      darkPlasticMat,
      new THREE.MeshStandardMaterial({ map: chipTex, roughness: 0.38 }),
      darkPlasticMat,
      darkPlasticMat,
      darkPlasticMat
    ]
  );
  mcu.position.set(-0.1, 0.11, 0.02);
  root.add(mcu);

  const pinStripH = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 0.66), metalMat);
  pinStripH.position.set(-0.1, 0.08, 0.02);
  root.add(pinStripH);
  const pinStripV = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.04, 0.88), metalMat);
  pinStripV.position.set(-0.1, 0.08, 0.02);
  root.add(pinStripV);

  const usbMcu = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), darkPlasticMat);
  usbMcu.position.set(-1.25, 0.1, -0.42);
  root.add(usbMcu);

  const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.18), metalMat);
  crystal.position.set(-0.95, 0.11, 0.05);
  root.add(crystal);

  for (const cz of [0.35, 0.62]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 16), metalMat);
    cap.position.set(-1.28, 0.19, cz);
    root.add(cap);
  }

  // Headers hembra
  const topHeader1 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.26, 0.14), darkPlasticMat);
  topHeader1.position.set(-0.6, 0.19, -0.96);
  root.add(topHeader1);

  const topHeader2 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.26, 0.14), darkPlasticMat);
  topHeader2.position.set(0.92, 0.19, -0.96);
  root.add(topHeader2);

  const botHeader1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 0.14), darkPlasticMat);
  botHeader1.position.set(-0.7, 0.19, 0.96);
  root.add(botHeader1);

  const botHeader2 = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.26, 0.14), darkPlasticMat);
  botHeader2.position.set(0.82, 0.19, 0.96);
  root.add(botHeader2);

  const rightDualHeader = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 1.72), darkPlasticMat);
  rightDualHeader.position.set(1.88, 0.19, 0);
  root.add(rightDualHeader);

  // Pines ICSP dorados
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), goldMat);
      pin.position.set(0.52 + c * 0.09, 0.16, -0.05 + r * 0.09);
      root.add(pin);
    }
  }

  // Botón RESET
  const rstBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), metalMat);
  rstBase.position.set(-1.82, 0.1, -0.88);
  root.add(rstBase);
  const rstBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.09, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
  );
  rstBtn.position.set(-1.82, 0.16, -0.88);
  root.add(rstBtn);

  // LEDs SMD
  const onLedMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 2.0
  });
  const onLed = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.06), onLedMat);
  onLed.position.set(0.95, 0.09, 0.38);
  root.add(onLed);

  const blinkLedMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.4
  });
  const blinkLed = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.065), blinkLedMat);
  blinkLed.position.set(-0.72, 0.09, -0.72);
  root.add(blinkLed);

  // Capas CAD: resaltado dinámico de pines y etiquetas de buses cenitales
  const pinHighlightGroup = new THREE.Group();
  const busCalloutGroup = new THREE.Group();
  busCalloutGroup.visible = false;
  root.add(pinHighlightGroup);
  root.add(busCalloutGroup);

  // Sombra de contacto y esquineros CAD sobre la mesa
  const ringTex = new THREE.CanvasTexture(createContactShadowTexture('#2DD4BF'));
  const ringMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 3.6), ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.94;

  return { root, halo, ringMat, blinkLedMat, pinHighlightGroup, busCalloutGroup };
}

function buildRaspberryPicoModel(THREE) {
  const root = new THREE.Group();
  root.userData.platform = 'raspberry';

  const pcbTex = new THREE.CanvasTexture(createRaspberryPCBTexture());
  pcbTex.colorSpace = THREE.SRGBColorSpace;
  pcbTex.anisotropy = 4;

  const sideMat = new THREE.MeshStandardMaterial({
    color: 0x0b522e,
    roughness: 0.42,
    metalness: 0.14
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: pcbTex,
    roughness: 0.32,
    metalness: 0.14
  });

  const pcbMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.85, 0.11, 1.66),
    [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
  );
  root.add(pcbMesh);

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.17
  });
  const darkChipMat = new THREE.MeshStandardMaterial({
    color: 0x141821,
    roughness: 0.46,
    metalness: 0.12
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.9,
    roughness: 0.2
  });

  // Conector Micro-USB metálico
  const microUsb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.19, 0.48), metalMat);
  microUsb.position.set(-1.82, 0.14, 0);
  root.add(microUsb);

  const microSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.09, 0.34),
    new THREE.MeshBasicMaterial({ color: 0x090d16 })
  );
  microSlot.position.set(-2.02, 0.14, 0);
  root.add(microSlot);

  // Microcontrolador RP2040
  const rpTex = new THREE.CanvasTexture(createChipLabelTexture('RP2040', 'ARM M0+', '#fb7185'));
  rpTex.colorSpace = THREE.SRGBColorSpace;
  const rpChip = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.09, 0.62),
    [
      darkChipMat,
      darkChipMat,
      new THREE.MeshStandardMaterial({ map: rpTex, roughness: 0.36 }),
      darkChipMat,
      darkChipMat,
      darkChipMat
    ]
  );
  rpChip.position.set(-0.08, 0.1, 0);
  root.add(rpChip);

  // Blindaje RF CYW43439
  const wifiShield = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.88), metalMat);
  wifiShield.position.set(0.95, 0.14, 0);
  root.add(wifiShield);

  const flashChip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.24), darkChipMat);
  flashChip.position.set(-0.78, 0.09, 0.26);
  root.add(flashChip);

  const inductor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.24), darkChipMat);
  inductor.position.set(-1.15, 0.12, -0.34);
  root.add(inductor);

  // Botón BOOTSEL
  const bootFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.22), metalMat);
  bootFrame.position.set(-1.12, 0.09, 0.28);
  root.add(bootFrame);

  const bootCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 })
  );
  bootCap.position.set(-1.12, 0.14, 0.28);
  root.add(bootCap);

  // Hileras de 40 pines dorados ENIG
  const pinRowGeo = new THREE.BoxGeometry(3.25, 0.14, 0.09);
  const pinBlockMat = new THREE.MeshStandardMaterial({ color: 0x171d28, roughness: 0.58 });
  const headerTop = new THREE.Mesh(pinRowGeo, pinBlockMat);
  headerTop.position.set(-0.02, -0.1, -0.74);
  root.add(headerTop);

  const headerBot = new THREE.Mesh(pinRowGeo, pinBlockMat);
  headerBot.position.set(-0.02, -0.1, 0.74);
  root.add(headerBot);

  for (let i = 0; i < 20; i++) {
    const x = -1.62 + i * 0.17;
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.32, 6), goldMat);
    p1.position.set(x, -0.08, -0.74);
    root.add(p1);

    const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.32, 6), goldMat);
    p2.position.set(x, -0.08, 0.74);
    root.add(p2);
  }

  // LED WL_GPIO0
  const picoLedMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 2.6
  });
  const picoLed = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.065), picoLedMat);
  picoLed.position.set(-1.42, 0.085, -0.44);
  root.add(picoLed);

  const pinHighlightGroup = new THREE.Group();
  const busCalloutGroup = new THREE.Group();
  busCalloutGroup.visible = false;
  root.add(pinHighlightGroup);
  root.add(busCalloutGroup);

  const ringTex = new THREE.CanvasTexture(createContactShadowTexture('#FB7185'));
  const ringMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.2), ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.94;

  return { root, halo, ringMat, blinkLedMat: picoLedMat, pinHighlightGroup, busCalloutGroup };
}

function populateTopDownBusCallouts(THREE, boardObj, platformKey) {
  const defs = TOPDOWN_BUS_CALLOUTS[platformKey] || [];
  for (const item of defs) {
    const tex = new THREE.CanvasTexture(createPinCalloutTexture(item.label, item.sub, item.color));
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.92, 0.265, 1);
    sprite.position.set(item.pos[0], item.pos[1], item.pos[2]);
    sprite.renderOrder = 15;
    boardObj.busCalloutGroup.add(sprite);
  }
}

function rebuildPinHighlightsOnBoard(THREE, boardObj, platformKey, pinKeys = [], topDown = false) {
  const group = boardObj.pinHighlightGroup;
  while (group.children.length > 0) {
    const child = group.children.pop();
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (child.material.map) child.material.map.dispose();
      child.material.dispose();
    }
  }

  const map = BOARD_PIN_MAP[platformKey] || {};
  const validSpecs = pinKeys
    .map((key) => (map[key] ? { key, ...map[key] } : null))
    .filter(Boolean)
    .sort((a, b) => a.pos[0] - b.pos[0]);

  if (validSpecs.length === 0) return;

  // Distribución automática en abanico CAD para evitar solapamientos entre pines vecinos
  // y mantener las etiquetas dentro del área libre (sin recortarse tras el panel lateral derecho)
  const labelPositions = validSpecs.map((spec, idx) => {
    const clampedBaseX = clamp(spec.pos[0], -1.45, 1.15);
    const tierHeights = topDown ? [0.22, 0.28, 0.34] : [0.44, 0.76, 1.06];
    const liftY = tierHeights[idx % tierHeights.length];
    const zPush = topDown
      ? (spec.pos[2] === 0 ? -0.45 : Math.sign(spec.pos[2]) * (0.34 + (idx % 2) * 0.22))
      : (spec.pos[2] === 0 ? 0 : Math.sign(spec.pos[2]) * 0.14);

    return {
      x: clampedBaseX,
      y: spec.pos[1] + liftY,
      z: spec.pos[2] + zPush
    };
  });

  // Separación horizontal mínima cuando dos etiquetas comparten fila similar
  const minDx = 0.78;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < labelPositions.length; i++) {
      const prev = labelPositions[i - 1];
      const cur = labelPositions[i];
      if (Math.abs(cur.z - prev.z) < 0.45 && cur.x - prev.x < minDx) {
        const mid = (cur.x + prev.x) * 0.5;
        prev.x = clamp(mid - minDx * 0.5, -1.55, 1.18);
        cur.x = clamp(prev.x + minDx, -1.55, 1.24);
      }
    }
  }

  validSpecs.forEach((spec, idx) => {
    const accentColor = new THREE.Color(spec.color);
    const lblPos = labelPositions[idx];

    // Prisma luminoso de precisión sobre el pad / header activo
    const padGeo = new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2]);
    const padMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.85
    });
    const padMesh = new THREE.Mesh(padGeo, padMat);
    padMesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    padMesh.userData.isPulsePad = true;
    group.add(padMesh);

    const edges = new THREE.EdgesGeometry(padGeo);
    const wire = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 })
    );
    wire.position.copy(padMesh.position);
    group.add(wire);

    // Línea guía tipo cota CAD con codo limpio
    const pinStart = new THREE.Vector3(spec.pos[0], spec.pos[1] + 0.04, spec.pos[2]);
    const elbow = new THREE.Vector3(spec.pos[0], spec.pos[1] + 0.22, spec.pos[2]);
    const endPos = new THREE.Vector3(lblPos.x, lblPos.y, lblPos.z);

    const stalkGeo = new THREE.BufferGeometry().setFromPoints([pinStart, elbow, endPos]);
    const stalkMat = new THREE.LineBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.9
    });
    group.add(new THREE.Line(stalkGeo, stalkMat));

    const calloutTex = new THREE.CanvasTexture(
      createPinCalloutTexture(spec.label, spec.bus, spec.color)
    );
    calloutTex.colorSpace = THREE.SRGBColorSpace;
    const spriteMat = new THREE.SpriteMaterial({
      map: calloutTex,
      transparent: true,
      depthTest: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(0.84, 0.245, 1);
    sprite.position.copy(endPos);
    sprite.position.y += 0.1;
    sprite.renderOrder = 22;
    group.add(sprite);
  });
}

// ============================================================================
// MOTOR DE RESPALDO 3D EN CANVAS 2D (SIN CDN / OFFLINE)
// ============================================================================

function createCanvas3DFallback(canvas, callbacks) {
  const ctx = canvas.getContext('2d');
  let mode = 'overview';
  let selectedPlatform = null;
  let hoveredPlatform = null;
  let topDownMode = false;
  let highlightedPins = [];
  let running = true;
  let rafId = null;

  let userYaw = 0;
  let userPitch = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const state = {
    arduino: { x: -2.2, y: 0, z: 0, scale: 1, alpha: 1, rotY: 0.35, rotX: 0.45 },
    raspberry: { x: 2.2, y: 0, z: 0, scale: 1, alpha: 1, rotY: -0.35, rotX: 0.45 }
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function projectPoint(px, py, pz, cx, cy, fov) {
    const dist = 6.5 - pz;
    const s = fov / Math.max(1.2, dist);
    return { x: cx + px * s, y: cy - py * s, s };
  }

  function rotate3D(x, y, z, rx, ry) {
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    const y2 = y * cx - z1 * sx;
    const z2 = y * sx + z1 * cx;
    return { x: x1, y: y2, z: z2 };
  }

  const hitRegions = { arduino: null, raspberry: null };

  function drawCadGrid2D(w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(36, 44, 61, 0.5)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBoard3D(key, cfg, time, w, h) {
    if (cfg.alpha < 0.03) {
      hitRegions[key] = null;
      return;
    }

    const isMobile = w <= 920;
    const centerShiftX = mode === 'platform' && !isMobile ? -w * 0.23 : 0;
    const centerShiftY = mode === 'platform' && isMobile ? -h * 0.2 : 0;
    const cx = w * 0.5 + centerShiftX;
    const cy = h * 0.52 + centerShiftY;
    const fov = Math.min(w, h) * 0.58;

    const bob = topDownMode ? 0 : Math.sin(time * 2 + (key === 'arduino' ? 0 : 2.2)) * 0.06;
    const hw = (key === 'arduino' ? 1.95 : 1.8) * cfg.scale;
    const hd = (key === 'arduino' ? 1.05 : 0.8) * cfg.scale;
    const hh = 0.09 * cfg.scale;

    const corners = [
      [-hw, hh, -hd],
      [hw, hh, -hd],
      [hw, hh, hd],
      [-hw, hh, hd],
      [-hw, -hh, -hd],
      [hw, -hh, -hd],
      [hw, -hh, hd],
      [-hw, -hh, hd]
    ].map(([lx, ly, lz]) => {
      const r = rotate3D(lx, ly, lz, cfg.rotX, cfg.rotY);
      return projectPoint(cfg.x + r.x, cfg.y + bob + r.y, cfg.z + r.z, cx, cy, fov);
    });

    ctx.save();
    ctx.globalAlpha = cfg.alpha;

    ctx.fillStyle = key === 'arduino' ? '#055a6b' : '#0b4f2c';
    const sideFaces = [
      [3, 2, 6, 7],
      [2, 1, 5, 6],
      [0, 3, 7, 4]
    ];
    for (const f of sideFaces) {
      ctx.beginPath();
      ctx.moveTo(corners[f[0]].x, corners[f[0]].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(corners[f[i]].x, corners[f[i]].y);
      ctx.closePath();
      ctx.fill();
    }

    const isHot = hoveredPlatform === key || selectedPlatform === key;
    ctx.fillStyle = key === 'arduino' ? '#07829c' : '#137544';
    ctx.strokeStyle = isHot ? (key === 'arduino' ? '#2DD4BF' : '#FB7185') : '#242C3D';
    ctx.lineWidth = isHot ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    ctx.lineTo(corners[1].x, corners[1].y);
    ctx.lineTo(corners[2].x, corners[2].y);
    ctx.lineTo(corners[3].x, corners[3].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const centerTop = projectPoint(cfg.x, cfg.y + bob + 0.2, cfg.z, cx, cy, fov);
    ctx.fillStyle = '#F1F5F9';
    ctx.font = `600 ${Math.round(12 * cfg.scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(key === 'arduino' ? 'ARDUINO MEGA 2560' : 'RASPBERRY PI PICO W', centerTop.x, centerTop.y);

    // Resaltar pines activos si es la plataforma seleccionada
    if (mode === 'platform' && selectedPlatform === key && highlightedPins.length > 0) {
      const map = BOARD_PIN_MAP[key] || {};
      for (const pKey of highlightedPins) {
        const spec = map[pKey];
        if (!spec) continue;
        const r = rotate3D(spec.pos[0] * cfg.scale * 0.9, hh + 0.08, spec.pos[2] * cfg.scale * 0.9, cfg.rotX, cfg.rotY);
        const pt = projectPoint(cfg.x + r.x, cfg.y + bob + r.y, cfg.z + r.z, cx, cy, fov);
        ctx.fillStyle = spec.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0B0E14';
        ctx.fillRect(pt.x - 42, pt.y - 26, 84, 18);
        ctx.strokeStyle = spec.color;
        ctx.strokeRect(pt.x - 42, pt.y - 26, 84, 18);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '600 10px monospace';
        ctx.fillText(spec.label, pt.x, pt.y - 13);
      }
    }

    ctx.restore();

    const xs = corners.map((p) => p.x);
    const ys = corners.map((p) => p.y);
    hitRegions[key] = {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys)
    };
  }

  function render(now) {
    if (!running) return;
    const t = now * 0.001;
    const w = window.innerWidth;
    const h = window.innerHeight;

    ctx.clearRect(0, 0, w, h);
    drawCadGrid2D(w, h);

    if (mode === 'overview') {
      state.arduino.x = lerp(state.arduino.x, -2.2, 0.08);
      state.arduino.z = lerp(state.arduino.z, hoveredPlatform === 'arduino' ? 0.5 : 0, 0.08);
      state.arduino.scale = lerp(state.arduino.scale, hoveredPlatform === 'arduino' ? 1.06 : 1, 0.08);
      state.arduino.alpha = lerp(state.arduino.alpha, 1, 0.1);
      state.arduino.rotY = lerp(state.arduino.rotY, 0.35 + Math.sin(t * 0.8) * 0.06, 0.08);
      state.arduino.rotX = lerp(state.arduino.rotX, 0.46, 0.08);

      state.raspberry.x = lerp(state.raspberry.x, 2.2, 0.08);
      state.raspberry.z = lerp(state.raspberry.z, hoveredPlatform === 'raspberry' ? 0.5 : 0, 0.08);
      state.raspberry.scale = lerp(state.raspberry.scale, hoveredPlatform === 'raspberry' ? 1.06 : 1, 0.08);
      state.raspberry.alpha = lerp(state.raspberry.alpha, 1, 0.1);
      state.raspberry.rotY = lerp(state.raspberry.rotY, -0.35 + Math.cos(t * 0.8) * 0.06, 0.08);
      state.raspberry.rotX = lerp(state.raspberry.rotX, 0.46, 0.08);
    } else if (mode === 'platform' && selectedPlatform) {
      const sel = selectedPlatform;
      const other = sel === 'arduino' ? 'raspberry' : 'arduino';
      state[sel].x = lerp(state[sel].x, 0, 0.08);
      state[sel].z = lerp(state[sel].z, 1.55, 0.08);
      state[sel].scale = lerp(state[sel].scale, 1.25, 0.08);
      state[sel].alpha = lerp(state[sel].alpha, 1, 0.1);
      state[sel].rotY = lerp(state[sel].rotY, topDownMode ? 0 : (sel === 'arduino' ? 0.38 : -0.38) + userYaw, 0.12);
      state[sel].rotX = lerp(state[sel].rotX, topDownMode ? 1.48 : 0.5 + userPitch, 0.12);

      state[other].x = lerp(state[other].x, other === 'arduino' ? -5.5 : 5.5, 0.08);
      state[other].z = lerp(state[other].z, -2.5, 0.08);
      state[other].scale = lerp(state[other].scale, 0.6, 0.08);
      state[other].alpha = lerp(state[other].alpha, 0, 0.12);
    }

    drawBoard3D('arduino', state.arduino, t, w, h);
    drawBoard3D('raspberry', state.raspberry, t, w, h);

    rafId = requestAnimationFrame(render);
  }

  const handlePointerDown2D = (e) => {
    if (mode === 'platform' && !topDownMode) {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    }
  };
  const handlePointerUp2D = () => {
    dragging = false;
  };
  const handlePointerMove2D = (e) => {
    if (mode === 'platform' && dragging && !topDownMode) {
      userYaw += (e.clientX - lastX) * 0.008;
      userPitch = clamp(userPitch + (e.clientY - lastY) * 0.006, -0.45, 0.45);
      lastX = e.clientX;
      lastY = e.clientY;
      return;
    }

    if (mode === 'overview') {
      let found = null;
      for (const key of ['arduino', 'raspberry']) {
        const box = hitRegions[key];
        if (box && e.clientX >= box.minX && e.clientX <= box.maxX && e.clientY >= box.minY && e.clientY <= box.maxY) {
          found = key;
        }
      }
      if (found !== hoveredPlatform) {
        hoveredPlatform = found;
        canvas.style.cursor = found ? 'pointer' : 'default';
        callbacks.onHover?.(found);
      }
    }
  };
  const handleClick2D = () => {
    if (mode === 'overview' && hoveredPlatform) {
      callbacks.onSelect?.(hoveredPlatform);
    }
  };

  canvas.addEventListener('pointerdown', handlePointerDown2D);
  window.addEventListener('pointerup', handlePointerUp2D);
  canvas.addEventListener('pointermove', handlePointerMove2D);
  canvas.addEventListener('click', handleClick2D);

  rafId = requestAnimationFrame(render);

  return {
    setOverview() {
      mode = 'overview';
      selectedPlatform = null;
      topDownMode = false;
      highlightedPins = [];
      userYaw = 0;
      userPitch = 0;
      canvas.style.cursor = 'default';
    },
    selectPlatform(platform) {
      mode = 'platform';
      selectedPlatform = platform;
      userYaw = 0;
      userPitch = 0;
      canvas.style.cursor = topDownMode ? 'default' : 'grab';
    },
    setTopDownMode(enabled) {
      topDownMode = Boolean(enabled);
      userYaw = 0;
      userPitch = 0;
      canvas.style.cursor = topDownMode ? 'default' : 'grab';
    },
    isTopDownMode() {
      return topDownMode;
    },
    highlightPins(_platform, pinKeys = []) {
      highlightedPins = Array.isArray(pinKeys) ? pinKeys : [];
    },
    setExternalHover(platform) {
      hoveredPlatform = platform;
    },
    setPaused(paused) {
      if (paused && running) {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
      } else if (!paused && !running) {
        running = true;
        rafId = requestAnimationFrame(render);
      }
    },
    dispose() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerup', handlePointerUp2D);
      canvas.removeEventListener('pointerdown', handlePointerDown2D);
      canvas.removeEventListener('pointermove', handlePointerMove2D);
      canvas.removeEventListener('click', handleClick2D);
    }
  };
}

// ============================================================================
// INICIALIZADOR PRINCIPAL WEBGL (THREE.JS) — ESCENARIO TIPO CAD
// ============================================================================

export async function initHardwareScene3D(canvas, callbacks = {}) {
  let THREE;
  try {
    THREE = await import('three');
  } catch {
    return createCanvas3DFallback(canvas, callbacks);
  }

  const isMobileViewport = window.innerWidth <= 768;
  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const lowPowerMode = isMobileViewport || prefersReducedMotion;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !lowPowerMode,
      alpha: true,
      powerPreference: lowPowerMode ? 'low-power' : 'high-performance'
    });
  } catch {
    return createCanvas3DFallback(canvas, callbacks);
  }

  renderer.setPixelRatio(lowPowerMode ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0b0e14, 0.042);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 90);
  camera.position.set(0, 3.35, 8.4);

  // Iluminación técnica de banco CAD con luz de contorno (Rim Light) para destacar pads dorados y serigrafía
  const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x0b0e14, 1.25);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.15);
  keyLight.position.set(3.8, 8.4, 5.8);
  scene.add(keyLight);

  // Rim light trasera fría para perfilar blindajes metálicos y bordes de PCB
  const rimCoolLight = new THREE.DirectionalLight(0x93c5fd, 1.45);
  rimCoolLight.position.set(-4.6, 3.6, -5.4);
  scene.add(rimCoolLight);

  // Rim light cálida lateral para resaltar los pads almenados dorados ENIG
  const rimGoldLight = new THREE.DirectionalLight(0xfde68a, 1.05);
  rimGoldLight.position.set(4.8, 3.2, -4.6);
  scene.add(rimGoldLight);

  const arduinoSpot = new THREE.PointLight(0x14b8a6, 1.8, 10);
  arduinoSpot.position.set(-3.0, 2.4, 2.0);
  scene.add(arduinoSpot);

  const picoSpot = new THREE.PointLight(0xf43f5e, 1.8, 10);
  picoSpot.position.set(3.0, 2.4, 2.0);
  scene.add(picoSpot);

  // Plano inferior sutil con cuadrícula milimétrica tipo mesa de trabajo CAD
  const cadGridTex = new THREE.CanvasTexture(createCadDraftingGridTexture());
  cadGridTex.colorSpace = THREE.SRGBColorSpace;
  cadGridTex.wrapS = THREE.RepeatWrapping;
  cadGridTex.wrapT = THREE.RepeatWrapping;
  cadGridTex.repeat.set(12, 9);
  cadGridTex.anisotropy = 4;

  const cadPlaneMat = new THREE.MeshStandardMaterial({
    map: cadGridTex,
    roughness: 0.92,
    metalness: 0.04
  });
  const cadPlane = new THREE.Mesh(new THREE.PlaneGeometry(36, 27), cadPlaneMat);
  cadPlane.rotation.x = -Math.PI / 2;
  cadPlane.position.y = -0.96;
  scene.add(cadPlane);

  // Construir modelos de placas
  const arduino = buildArduinoMegaModel(THREE);
  const raspberry = buildRaspberryPicoModel(THREE);

  populateTopDownBusCallouts(THREE, arduino, 'arduino');
  populateTopDownBusCallouts(THREE, raspberry, 'raspberry');

  arduino.root.position.set(-2.12, -0.04, 0);
  arduino.halo.position.set(-2.12, -0.945, 0);
  scene.add(arduino.root);
  scene.add(arduino.halo);

  raspberry.root.position.set(2.15, -0.04, 0);
  raspberry.halo.position.set(2.15, -0.945, 0);
  scene.add(raspberry.root);
  scene.add(raspberry.halo);

  const boardsByPlatform = { arduino, raspberry };

  // Etiquetas técnicas de plataforma en vista general
  const ardLabelTex = new THREE.CanvasTexture(
    createFloatingBadgeTexture('Arduino Mega 2560', '01 // ATMEGA2560 • 5.0V • STK500V2', '#2DD4BF')
  );
  ardLabelTex.colorSpace = THREE.SRGBColorSpace;
  const ardLabelMat = new THREE.SpriteMaterial({ map: ardLabelTex, transparent: true, opacity: 0.94 });
  const ardLabel = new THREE.Sprite(ardLabelMat);
  ardLabel.scale.set(2.26, 0.53, 1);
  ardLabel.position.set(-2.12, 1.05, 0);
  ardLabel.userData.platform = 'arduino';
  scene.add(ardLabel);

  const raspLabelTex = new THREE.CanvasTexture(
    createFloatingBadgeTexture('Raspberry Pi Pico W', '02 // RP2040 • 3.3V • CYW43439', '#FB7185')
  );
  raspLabelTex.colorSpace = THREE.SRGBColorSpace;
  const raspLabelMat = new THREE.SpriteMaterial({ map: raspLabelTex, transparent: true, opacity: 0.94 });
  const raspLabel = new THREE.Sprite(raspLabelMat);
  raspLabel.scale.set(2.26, 0.53, 1);
  raspLabel.position.set(2.15, 1.05, 0);
  raspLabel.userData.platform = 'raspberry';
  scene.add(raspLabel);

  // Estado interactivo
  let mode = 'overview';
  let selectedPlatform = null;
  let hoveredPlatform = null;
  let externalHover = null;
  let topDownMode = false;
  let activePinPlatform = null;
  let activePinKeys = [];
  let explicitPinHover = false;
  let running = true;
  let rafId = null;

  const camCurrentPos = new THREE.Vector3(0, 3.35, 8.3);
  const camTargetPos = new THREE.Vector3(0, 3.35, 8.3);
  const camCurrentLook = new THREE.Vector3(0, 0.02, 0);
  const camTargetLook = new THREE.Vector3(0, 0.02, 0);
  let currentFov = 36;

  let currentOffsetRatioX = 0;
  let currentOffsetRatioY = 0;

  const pointerNDC = new THREE.Vector2(99, 99);
  const pointerNorm = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();

  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let userYaw = 0;
  let userPitch = 0;

  function applyCurrentPinHighlights() {
    for (const key of ['arduino', 'raspberry']) {
      const showBusSheet = mode === 'platform' && selectedPlatform === key && topDownMode && !explicitPinHover;
      const showPracticePins =
        key === activePinPlatform &&
        mode === 'platform' &&
        (!topDownMode || explicitPinHover);

      rebuildPinHighlightsOnBoard(
        THREE,
        boardsByPlatform[key],
        key,
        showPracticePins ? activePinKeys : [],
        topDownMode
      );
      boardsByPlatform[key].busCalloutGroup.visible = showBusSheet;
    }
  }

  function updateViewOffset() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.fov = currentFov;
    if (Math.abs(currentOffsetRatioX) > 0.002 || Math.abs(currentOffsetRatioY) > 0.002) {
      camera.setViewOffset(
        w,
        h,
        currentOffsetRatioX * w,
        currentOffsetRatioY * h,
        w,
        h
      );
    } else {
      camera.clearViewOffset();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  }

  function handleResize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    updateViewOffset();
  }
  window.addEventListener('resize', handleResize);

  function resolvePlatformFromObject(obj) {
    let cur = obj;
    while (cur) {
      if (cur.userData && cur.userData.platform) return cur.userData.platform;
      cur = cur.parent;
    }
    return null;
  }

  const handlePointerDown = (e) => {
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    if (mode === 'platform' && !topDownMode) {
      canvas.style.cursor = 'grabbing';
    }
  };

  const handlePointerUp = () => {
    isDragging = false;
    if (mode === 'platform') {
      canvas.style.cursor = topDownMode ? 'default' : 'grab';
    }
  };

  const handlePointerMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointerNorm.set(pointerNDC.x, pointerNDC.y);

    if (isDragging && mode === 'platform' && !topDownMode) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 3) dragMoved = true;
      userYaw += dx * 0.0085;
      userPitch = clamp(userPitch + dy * 0.0065, -0.55, 0.55);
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      return;
    }

    if (mode === 'overview') {
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects([arduino.root, raspberry.root, ardLabel, raspLabel], true);
      const hitPlatform = hits.length > 0 ? resolvePlatformFromObject(hits[0].object) : null;

      if (hitPlatform !== hoveredPlatform) {
        hoveredPlatform = hitPlatform;
        canvas.style.cursor = hitPlatform ? 'pointer' : 'default';
        callbacks.onHover?.(hitPlatform);
      }
    }
  };

  const handleClick = () => {
    if (dragMoved) return;
    if (mode === 'overview' && hoveredPlatform) {
      callbacks.onSelect?.(hoveredPlatform);
    }
  };

  canvas.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('click', handleClick);

  function updateSceneTargets() {
    const aspect = Math.max(0.6, window.innerWidth / Math.max(1, window.innerHeight));
    const aspectZoom = Math.max(1, 1.66 / aspect);

    if (mode === 'overview') {
      const baseZ = (window.innerWidth <= 768 ? 10.2 : 8.75) * aspectZoom;
      camTargetPos.set(pointerNorm.x * 0.22, 3.32 + pointerNorm.y * 0.12, baseZ);
      camTargetLook.set(0.02, -0.08, 0);
    } else if (mode === 'platform') {
      const isArduino = selectedPlatform === 'arduino';
      const targetX = isArduino ? -2.12 : 2.15;

      if (topDownMode) {
        // Cámara cenital cuasi-ortográfica centrada exactamente en el área libre junto al panel
        const topHeight = (isArduino ? 13.0 : 11.8) * Math.max(1, 1.45 / aspect);
        camTargetPos.set(targetX, topHeight, 0.01);
        camTargetLook.set(targetX, 0.12, 0);
      } else {
        const focusZ = 4.55 * Math.max(1, 1.32 / aspect);
        camTargetPos.set(targetX + (isArduino ? 0.18 : -0.18), 2.45, focusZ);
        camTargetLook.set(targetX, 0.16, 0);
      }
    }
  }

  let lastFrameTime = 0;
  function animate(now) {
    if (!running) return;
    rafId = requestAnimationFrame(animate);

    if (lowPowerMode && now - lastFrameTime < 32) return;
    lastFrameTime = now;
    const t = now * 0.001;

    updateSceneTargets();

    const targetFov = mode === 'platform' && topDownMode ? 24 : 36;
    currentFov = lerp(currentFov, targetFov, 0.08);

    const isMobile = window.innerWidth <= 980;
    const drawerRatio = Math.min(510, window.innerWidth * 0.47) / Math.max(1, window.innerWidth);
    const targetOffsetX = mode === 'platform' && !isMobile ? drawerRatio * 0.47 : 0;
    const targetOffsetY = mode === 'platform' && isMobile ? 0.19 : 0;
    currentOffsetRatioX = lerp(currentOffsetRatioX, targetOffsetX, 0.08);
    currentOffsetRatioY = lerp(currentOffsetRatioY, targetOffsetY, 0.08);
    updateViewOffset();

    camCurrentPos.lerp(camTargetPos, 0.08);
    camCurrentLook.lerp(camTargetLook, 0.09);
    camera.position.copy(camCurrentPos);
    camera.lookAt(camCurrentLook);

    // Parpadeo discreto de LEDs de estado en PCB
    const blinkState = Math.sin(t * Math.PI * 2) > 0 ? 2.6 : 0.3;
    arduino.blinkLedMat.emissiveIntensity = blinkState;
    raspberry.blinkLedMat.emissiveIntensity = 1.5 + Math.sin(t * 4.0) * 1.1;

    // Pulso sutil en pines resaltados por práctica
    const pulseOpacity = 0.65 + Math.sin(t * 5.2) * 0.24;
    for (const b of [arduino, raspberry]) {
      for (const ch of b.pinHighlightGroup.children) {
        if (ch.userData.isPulsePad && ch.material) {
          ch.material.opacity = pulseOpacity;
        }
      }
    }

    const activeHover = externalHover || hoveredPlatform;

    // Transformaciones de Arduino Mega 2560
    const ardSelected = mode === 'platform' && selectedPlatform === 'arduino';
    const ardHidden = mode === 'platform' && selectedPlatform === 'raspberry';
    const ardHover = mode === 'overview' && activeHover === 'arduino';
    const ardBob = ardSelected && topDownMode ? 0 : Math.sin(t * 1.8) * 0.035;

    const ardTargetX = ardHidden ? -6.0 : -2.12;
    const ardTargetY = (ardSelected ? 0.22 : ardHover ? 0.12 : -0.04) + ardBob;
    const ardTargetZ = ardHidden ? -3.2 : ardHover ? 0.34 : 0;
    const ardScale = ardHidden ? 0.55 : ardSelected ? 1.08 : ardHover ? 1.05 : 1.0;

    arduino.root.position.x = lerp(arduino.root.position.x, ardTargetX, 0.085);
    arduino.root.position.y = lerp(arduino.root.position.y, ardTargetY, 0.085);
    arduino.root.position.z = lerp(arduino.root.position.z, ardTargetZ, 0.085);
    arduino.root.scale.setScalar(lerp(arduino.root.scale.x, ardScale, 0.085));

    const ardRotX = ardSelected
      ? topDownMode ? 0 : 0.34 + userPitch
      : ardHover ? 0.35 : 0.26;
    const ardRotY = ardSelected
      ? topDownMode ? 0 : 0.34 + userYaw + Math.sin(t * 0.55) * 0.035
      : 0.3 + Math.sin(t * 0.75) * 0.055 + (ardHover ? 0.07 : 0);
    const ardRotZ = ardSelected ? (topDownMode ? 0 : -0.03) : -0.06;

    arduino.root.rotation.x = lerp(arduino.root.rotation.x, ardRotX, 0.095);
    arduino.root.rotation.y = lerp(arduino.root.rotation.y, ardRotY, 0.095);
    arduino.root.rotation.z = lerp(arduino.root.rotation.z, ardRotZ, 0.095);

    arduino.halo.position.x = arduino.root.position.x;
    arduino.halo.position.z = arduino.root.position.z;
    arduino.ringMat.opacity = lerp(
      arduino.ringMat.opacity,
      ardHidden ? 0.0 : ardSelected || ardHover ? 0.94 : 0.68,
      0.08
    );

    // Transformaciones de Raspberry Pi Pico W
    const raspSelected = mode === 'platform' && selectedPlatform === 'raspberry';
    const raspHidden = mode === 'platform' && selectedPlatform === 'arduino';
    const raspHover = mode === 'overview' && activeHover === 'raspberry';
    const raspBob = raspSelected && topDownMode ? 0 : Math.sin(t * 1.8 + 2.1) * 0.035;

    const raspTargetX = raspHidden ? 6.0 : 2.15;
    const raspTargetY = (raspSelected ? 0.22 : raspHover ? 0.12 : -0.04) + raspBob;
    const raspTargetZ = raspHidden ? -3.2 : raspHover ? 0.34 : 0;
    const raspScale = raspHidden ? 0.55 : raspSelected ? 1.14 : raspHover ? 1.05 : 1.0;

    raspberry.root.position.x = lerp(raspberry.root.position.x, raspTargetX, 0.085);
    raspberry.root.position.y = lerp(raspberry.root.position.y, raspTargetY, 0.085);
    raspberry.root.position.z = lerp(raspberry.root.position.z, raspTargetZ, 0.085);
    raspberry.root.scale.setScalar(lerp(raspberry.root.scale.x, raspScale, 0.085));

    const raspRotX = raspSelected
      ? topDownMode ? 0 : 0.34 + userPitch
      : raspHover ? 0.35 : 0.26;
    const raspRotY = raspSelected
      ? topDownMode ? 0 : -0.34 + userYaw + Math.cos(t * 0.55) * 0.035
      : -0.3 + Math.cos(t * 0.75) * 0.055 - (raspHover ? 0.07 : 0);
    const raspRotZ = raspSelected ? (topDownMode ? 0 : 0.03) : 0.06;

    raspberry.root.rotation.x = lerp(raspberry.root.rotation.x, raspRotX, 0.095);
    raspberry.root.rotation.y = lerp(raspberry.root.rotation.y, raspRotY, 0.095);
    raspberry.root.rotation.z = lerp(raspberry.root.rotation.z, raspRotZ, 0.095);

    raspberry.halo.position.x = raspberry.root.position.x;
    raspberry.halo.position.z = raspberry.root.position.z;
    raspberry.ringMat.opacity = lerp(
      raspberry.ringMat.opacity,
      raspHidden ? 0.0 : raspSelected || raspHover ? 0.94 : 0.68,
      0.08
    );

    arduinoSpot.intensity = lerp(
      arduinoSpot.intensity,
      ardSelected ? 4.2 : ardHover ? 3.5 : ardHidden ? 0.4 : 2.2,
      0.08
    );
    picoSpot.intensity = lerp(
      picoSpot.intensity,
      raspSelected ? 4.2 : raspHover ? 3.5 : raspHidden ? 0.4 : 2.2,
      0.08
    );

    const showSprites = mode === 'overview' && window.innerWidth > 640;
    ardLabel.position.set(arduino.root.position.x, arduino.root.position.y + 1.16, arduino.root.position.z - 0.08);
    raspLabel.position.set(raspberry.root.position.x, raspberry.root.position.y + 1.16, raspberry.root.position.z - 0.08);
    ardLabelMat.opacity = lerp(ardLabelMat.opacity, showSprites ? (ardHover ? 1.0 : 0.9) : 0.0, 0.12);
    raspLabelMat.opacity = lerp(raspLabelMat.opacity, showSprites ? (raspHover ? 1.0 : 0.9) : 0.0, 0.12);
    ardLabel.visible = ardLabelMat.opacity > 0.02;
    raspLabel.visible = raspLabelMat.opacity > 0.02;

    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(animate);

  return {
    setOverview() {
      mode = 'overview';
      selectedPlatform = null;
      topDownMode = false;
      activePinPlatform = null;
      activePinKeys = [];
      userYaw = 0;
      userPitch = 0;
      canvas.style.cursor = 'default';
      applyCurrentPinHighlights();
    },
    selectPlatform(platform) {
      mode = 'platform';
      selectedPlatform = platform;
      userYaw = 0;
      userPitch = 0;
      canvas.style.cursor = topDownMode ? 'default' : 'grab';
      applyCurrentPinHighlights();
    },
    setTopDownMode(enabled) {
      topDownMode = Boolean(enabled);
      userYaw = 0;
      userPitch = 0;
      if (mode === 'platform') {
        canvas.style.cursor = topDownMode ? 'default' : 'grab';
      }
      applyCurrentPinHighlights();
    },
    isTopDownMode() {
      return topDownMode;
    },
    highlightPins(platform, pinKeys = [], isExplicit = false) {
      activePinPlatform = platform || selectedPlatform;
      activePinKeys = Array.isArray(pinKeys) ? pinKeys : [];
      explicitPinHover = Boolean(isExplicit) && activePinKeys.length > 0;
      applyCurrentPinHighlights();
    },
    setExternalHover(platform) {
      externalHover = platform;
    },
    setPaused(paused) {
      if (paused && running) {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
      } else if (!paused && !running) {
        running = true;
        rafId = requestAnimationFrame(animate);
      }
    },
    dispose() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('click', handleClick);
      renderer.dispose();
    }
  };
}
