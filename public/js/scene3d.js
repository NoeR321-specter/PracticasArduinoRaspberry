// Escena 3D interactiva para selección de plataformas (Arduino Mega 2560 & Raspberry Pi Pico W).
// Usa Three.js WebGL con modelos procedurales detallados y cuenta con un motor 3D Canvas de respaldo
// en caso de que el navegador se abra sin conexión a Internet.

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// ============================================================================
// TEXTURAS PROCEDURALES DE PCB (SILKSCREEN + PISTAS DE COBRE)
// ============================================================================

function createArduinoPCBTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 540;
  const ctx = c.getContext('2d');

  // Máscara antisoldante azul/turquesa característica de Arduino Mega
  const grad = ctx.createLinearGradient(0, 0, 1024, 540);
  grad.addColorStop(0, '#007b8a');
  grad.addColorStop(0.5, '#0891b2');
  grad.addColorStop(1, '#036980');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 540);

  // Pistas de cobre sutiles bajo la máscara
  ctx.strokeStyle = 'rgba(56, 224, 255, 0.16)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const y = 90 + i * 14;
    ctx.beginPath();
    ctx.moveTo(180, y);
    ctx.lineTo(390 + (i % 4) * 25, y);
    ctx.lineTo(440 + (i % 4) * 25, y + ((i % 2 === 0) ? 18 : -18));
    ctx.lineTo(890, y + ((i % 2 === 0) ? 18 : -18));
    ctx.stroke();
  }

  // Vías metalizadas
  ctx.fillStyle = '#eab308';
  for (let x = 230; x <= 860; x += 52) {
    for (let y = 110; y <= 430; y += 64) {
      ctx.beginPath();
      ctx.arc(x + ((y % 3) * 7), y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Contorno serigrafiado blanco
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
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
    ctx.fillStyle = '#071324';
    ctx.beginPath();
    ctx.arc(hx, hy, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Serigrafía principal ARDUINO MEGA 2560
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('ARDUINO', 605, 195);
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.fillText('MEGA', 605, 240);
  ctx.font = 'bold 24px monospace';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('2560 R3', 742, 240);

  // Símbolo infinito Arduino
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(632, 305, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(672, 305, 20, 0, Math.PI * 2);
  ctx.stroke();

  // Etiquetas de bancos de pines
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('PWM (13..2)', 260, 74);
  ctx.fillText('COMMUNICATION (TX/RX)', 540, 74);
  ctx.fillText('POWER', 285, 476);
  ctx.fillText('ANALOG IN (A0..A15)', 540, 476);

  ctx.save();
  ctx.translate(908, 370);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('DIGITAL 22 - 53', 0, 0);
  ctx.restore();

  return c;
}

function createRaspberryPCBTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 440;
  const ctx = c.getContext('2d');

  // Verde esmeralda profundo estilo Raspberry Pi Pico W
  const grad = ctx.createLinearGradient(0, 0, 1024, 440);
  grad.addColorStop(0, '#0f6c3f');
  grad.addColorStop(0.55, '#15803d');
  grad.addColorStop(1, '#0c5431');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 440);

  // Pistas de cobre
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.16)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 20; i++) {
    const x = 95 + i * 44;
    ctx.beginPath();
    ctx.moveTo(x, 45);
    ctx.lineTo(x, 130);
    ctx.lineTo(480, 205);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, 395);
    ctx.lineTo(x, 310);
    ctx.lineTo(480, 235);
    ctx.stroke();
  }

  // Zona de antena PCB 2.4 GHz a la derecha
  ctx.fillStyle = '#093822';
  ctx.fillRect(855, 120, 145, 200);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 5;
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

  // 40 Pads almenados dorados (20 arriba + 20 abajo)
  for (let i = 0; i < 20; i++) {
    const px = 78 + i * 44;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(px - 12, 0, 24, 28);
    ctx.fillRect(px - 12, 412, 24, 28);

    ctx.fillStyle = '#071324';
    ctx.beginPath();
    ctx.arc(px, 20, 6, 0, Math.PI * 2);
    ctx.arc(px, 420, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`GP${i}`, px - 14, 48);
  }

  // Serigrafía Raspberry Pi Pico W
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('Raspberry Pi', 245, 132);
  ctx.fillStyle = '#fda4af';
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillText('Pico W', 245, 168);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('2022 • RP2040 + CYW43439', 245, 345);
  ctx.fillText('BOOTSEL', 195, 290);
  ctx.fillText('LED', 135, 118);

  // Agujeros de montaje Pico
  const holes = [
    [42, 82],
    [42, 358],
    [982, 82],
    [982, 358]
  ];
  for (const [hx, hy] of holes) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(hx, hy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#071324';
    ctx.beginPath();
    ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function createChipLabelTexture(line1, line2, accent = '#38bdf8') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#27272a';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 236);

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(38, 38, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d4d4d8';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(line1, 128, 122);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '20px monospace';
  ctx.fillText(line2, 128, 158);
  return c;
}

function createGlowRingTexture(colorHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256;
  const cy = 256;

  // Sombra de iluminación suave de estudio sobre la mesa (sin círculos punteados sci-fi)
  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 240);
  grad.addColorStop(0, `${colorHex}26`);
  grad.addColorStop(0.45, `${colorHex}10`);
  grad.addColorStop(0.8, `${colorHex}04`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Anillo técnico perimetral ultrafino de 1px
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 195, 0, Math.PI * 2);
  ctx.stroke();

  return c;
}

function createFloatingBadgeTexture(title, subtitle, borderHex, bgTint) {
  const c = document.createElement('canvas');
  c.width = 540;
  c.height = 136;
  const ctx = c.getContext('2d');

  // Placa técnica sobria tipo hoja de especificaciones (bordes rectos de radio corto)
  const r = 14;
  ctx.fillStyle = bgTint;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(14, 14, 512, 108, r);
  ctx.fill();
  ctx.stroke();

  // Barra vertical lateral de acento de hardware
  ctx.fillStyle = borderHex;
  ctx.beginPath();
  ctx.roundRect(28, 34, 5, 68, 2.5);
  ctx.fill();

  // Subtítulo técnico superior en monoespaciado
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 17px Consolas, monospace';
  ctx.fillText(subtitle.toUpperCase(), 50, 54);

  // Nombre de la placa
  ctx.fillStyle = '#F4F4F5';
  ctx.font = '600 30px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, 50, 94);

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
    color: 0x065f73,
    roughness: 0.45,
    metalness: 0.15
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: pcbTex,
    roughness: 0.34,
    metalness: 0.12
  });

  // Placa base (4.2 x 0.13 x 2.22)
  const pcbGeo = new THREE.BoxGeometry(4.2, 0.13, 2.22);
  const pcbMesh = new THREE.Mesh(pcbGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
  root.add(pcbMesh);

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    metalness: 0.88,
    roughness: 0.2
  });
  const darkPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.55,
    metalness: 0.1
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.85,
    roughness: 0.25
  });

  // Conector USB-B metálico (izquierda superior)
  const usbShell = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.44, 0.5), metalMat);
  usbShell.position.set(-1.92, 0.28, -0.45);
  root.add(usbShell);

  const usbInner = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.28, 0.34),
    new THREE.MeshBasicMaterial({ color: 0x090d16 })
  );
  usbInner.position.set(-2.2, 0.28, -0.45);
  root.add(usbInner);

  // Jack de alimentación DC (izquierda inferior)
  const dcBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.38), darkPlasticMat);
  dcBase.position.set(-1.9, 0.26, 0.58);
  root.add(dcBase);

  const dcCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 20), darkPlasticMat);
  dcCyl.rotation.z = Math.PI / 2;
  dcCyl.position.set(-2.15, 0.26, 0.58);
  root.add(dcCyl);

  // Microcontrolador central ATmega2560 (TQFP-100)
  const chipTex = new THREE.CanvasTexture(createChipLabelTexture('ATMEGA', '2560-16AU', '#38bdf8'));
  chipTex.colorSpace = THREE.SRGBColorSpace;
  const chipMats = [
    darkPlasticMat,
    darkPlasticMat,
    new THREE.MeshStandardMaterial({ map: chipTex, roughness: 0.4 }),
    darkPlasticMat,
    darkPlasticMat,
    darkPlasticMat
  ];
  const mcu = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.76), chipMats);
  mcu.position.set(-0.1, 0.11, 0.02);
  root.add(mcu);

  // Pines plateados alrededor del ATmega2560
  const pinStripH = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.04, 0.66), metalMat);
  pinStripH.position.set(-0.1, 0.08, 0.02);
  root.add(pinStripH);
  const pinStripV = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.04, 0.88), metalMat);
  pinStripV.position.set(-0.1, 0.08, 0.02);
  root.add(pinStripV);

  // Chip secundario ATmega16U2 cerca del USB
  const usbMcu = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), darkPlasticMat);
  usbMcu.position.set(-1.25, 0.1, -0.42);
  root.add(usbMcu);

  // Cristal oscilador 16 MHz metálico
  const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.18), metalMat);
  crystal.position.set(-0.95, 0.11, 0.05);
  root.add(crystal);

  // Dos capacitores electrolíticos
  for (const cz of [0.35, 0.62]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 16), metalMat);
    cap.position.set(-1.28, 0.19, cz);
    root.add(cap);
  }

  // Headers hembra superiores, inferiores y doble hilera derecha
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

  // Botón táctil RESET (esquina superior izquierda)
  const rstBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), metalMat);
  rstBase.position.set(-1.82, 0.1, -0.88);
  root.add(rstBase);
  const rstBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.09, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
  );
  rstBtn.position.set(-1.82, 0.16, -0.88);
  root.add(rstBtn);

  // LEDs SMD (ON verde + L Pin 13 ámbar parpadeante)
  const onLedMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 2.2
  });
  const onLed = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.06), onLedMat);
  onLed.position.set(0.95, 0.09, 0.38);
  root.add(onLed);

  const blinkLedMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.6
  });
  const blinkLed = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.065), blinkLedMat);
  blinkLed.position.set(-0.72, 0.09, -0.72);
  root.add(blinkLed);

  // Halo holográfico inferior
  const ringTex = new THREE.CanvasTexture(createGlowRingTexture('#22d3ee'));
  const ringMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.95;

  return { root, halo, ringMat, blinkLedMat };
}

function buildRaspberryPicoModel(THREE) {
  const root = new THREE.Group();
  root.userData.platform = 'raspberry';

  const pcbTex = new THREE.CanvasTexture(createRaspberryPCBTexture());
  pcbTex.colorSpace = THREE.SRGBColorSpace;
  pcbTex.anisotropy = 4;

  const sideMat = new THREE.MeshStandardMaterial({
    color: 0x0d5c34,
    roughness: 0.45,
    metalness: 0.12
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: pcbTex,
    roughness: 0.34,
    metalness: 0.12
  });

  // Placa Pico W escalada proporcionalmente para lucir junto al Mega (3.85 x 0.11 x 1.66)
  const pcbMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.85, 0.11, 1.66),
    [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
  );
  root.add(pcbMesh);

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.9,
    roughness: 0.2
  });
  const darkChipMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.48,
    metalness: 0.12
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.86,
    roughness: 0.24
  });

  // Conector Micro-USB metálico (sobresale ligeramente a la izquierda)
  const microUsb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.19, 0.48), metalMat);
  microUsb.position.set(-1.82, 0.14, 0);
  root.add(microUsb);

  const microSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.09, 0.34),
    new THREE.MeshBasicMaterial({ color: 0x090d16 })
  );
  microSlot.position.set(-2.02, 0.14, 0);
  root.add(microSlot);

  // Microcontrolador RP2040 Dual-Core en el centro
  const rpTex = new THREE.CanvasTexture(createChipLabelTexture('RP2040', 'ARM M0+', '#fb7185'));
  rpTex.colorSpace = THREE.SRGBColorSpace;
  const rpMats = [
    darkChipMat,
    darkChipMat,
    new THREE.MeshStandardMaterial({ map: rpTex, roughness: 0.38 }),
    darkChipMat,
    darkChipMat,
    darkChipMat
  ];
  const rpChip = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.62), rpMats);
  rpChip.position.set(-0.08, 0.1, 0);
  root.add(rpChip);

  // Blindaje metálico RF CYW43439 Wi-Fi + Bluetooth (característico de Pico W)
  const wifiShield = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.88), metalMat);
  wifiShield.position.set(0.95, 0.14, 0);
  root.add(wifiShield);

  // Memoria Flash QSPI + regulador SMPS
  const flashChip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.24), darkChipMat);
  flashChip.position.set(-0.78, 0.09, 0.26);
  root.add(flashChip);

  const inductor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.24), darkChipMat);
  inductor.position.set(-1.15, 0.12, -0.34);
  root.add(inductor);

  // Botón blanco BOOTSEL
  const bootFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.22), metalMat);
  bootFrame.position.set(-1.12, 0.09, 0.28);
  root.add(bootFrame);

  const bootCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 })
  );
  bootCap.position.set(-1.12, 0.14, 0.28);
  root.add(bootCap);

  // Hileras de pines dorados en los bordes superior e inferior
  const pinRowGeo = new THREE.BoxGeometry(3.25, 0.14, 0.09);
  const pinBlockMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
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

  // LED inalámbrico WL_GPIO0 verde brillante
  const picoLedMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 2.8
  });
  const picoLed = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.065), picoLedMat);
  picoLed.position.set(-1.42, 0.085, -0.44);
  root.add(picoLed);

  // Halo holográfico carmesí característico Raspberry
  const ringTex = new THREE.CanvasTexture(createGlowRingTexture('#fb7185'));
  const ringMat = new THREE.MeshBasicMaterial({
    map: ringTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 5.0), ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.95;

  return { root, halo, ringMat, blinkLedMat: picoLedMat };
}

// ============================================================================
// MOTOR DE RESPALDO 3D EN CANVAS 2D (100% OFFLINE SIN CDN)
// ============================================================================

function createCanvas3DFallback(canvas, callbacks) {
  const ctx = canvas.getContext('2d');
  let mode = 'overview';
  let selectedPlatform = null;
  let hoveredPlatform = null;
  let running = true;
  let rafId = null;

  let userYaw = 0;
  let userPitch = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  const state = {
    arduino: { x: -2.4, y: 0, z: 0, scale: 1, alpha: 1, rotY: 0.35, rotX: 0.45 },
    raspberry: { x: 2.4, y: 0, z: 0, scale: 1, alpha: 1, rotY: -0.35, rotX: 0.45 }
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
    // Rotación Y
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    // Rotación X
    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    const y2 = y * cx - z1 * sx;
    const z2 = y * sx + z1 * cx;
    return { x: x1, y: y2, z: z2 };
  }

  const hitRegions = { arduino: null, raspberry: null };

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

    const bob = Math.sin(time * 2 + (key === 'arduino' ? 0 : 2.2)) * 0.08;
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

    // Halo inferior
    const haloCenter = projectPoint(cfg.x, -0.85, cfg.z, cx, cy, fov);
    const haloGrad = ctx.createRadialGradient(
      haloCenter.x,
      haloCenter.y,
      8,
      haloCenter.x,
      haloCenter.y,
      150 * cfg.scale
    );
    const glowColor = key === 'arduino' ? '34, 211, 238' : '251, 113, 133';
    const isHot = hoveredPlatform === key || selectedPlatform === key;
    haloGrad.addColorStop(0, `rgba(${glowColor}, ${isHot ? 0.42 : 0.24})`);
    haloGrad.addColorStop(1, `rgba(${glowColor}, 0)`);
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.ellipse(haloCenter.x, haloCenter.y, 155 * cfg.scale, 58 * cfg.scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Caras laterales extruidas para volumen 3D
    ctx.fillStyle = key === 'arduino' ? '#065f73' : '#0b4f2c';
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

    // Cara superior PCB
    ctx.fillStyle = key === 'arduino' ? '#0891b2' : '#15803d';
    ctx.strokeStyle = isHot
      ? key === 'arduino'
        ? '#67e8f9'
        : '#fda4af'
      : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = isHot ? 2.5 : 1.4;
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    ctx.lineTo(corners[1].x, corners[1].y);
    ctx.lineTo(corners[2].x, corners[2].y);
    ctx.lineTo(corners[3].x, corners[3].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chip central 3D
    const chipSize = 0.36 * cfg.scale;
    const chipPts = [
      [-chipSize, hh + 0.08, -chipSize],
      [chipSize, hh + 0.08, -chipSize],
      [chipSize, hh + 0.08, chipSize],
      [-chipSize, hh + 0.08, chipSize]
    ].map(([lx, ly, lz]) => {
      const r = rotate3D(lx, ly, lz, cfg.rotX, cfg.rotY);
      return projectPoint(cfg.x + r.x, cfg.y + bob + r.y, cfg.z + r.z, cx, cy, fov);
    });
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.moveTo(chipPts[0].x, chipPts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(chipPts[i].x, chipPts[i].y);
    ctx.closePath();
    ctx.fill();

    // Etiqueta sobre la placa
    const centerTop = projectPoint(cfg.x, cfg.y + bob + 0.2, cfg.z, cx, cy, fov);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(13 * cfg.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(key === 'arduino' ? 'ARDUINO MEGA 2560' : 'RASPBERRY PI PICO W', centerTop.x, centerTop.y);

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

    // Actualizar transformaciones suaves
    if (mode === 'overview') {
      state.arduino.x = lerp(state.arduino.x, -2.2, 0.08);
      state.arduino.z = lerp(state.arduino.z, hoveredPlatform === 'arduino' ? 0.55 : 0, 0.08);
      state.arduino.scale = lerp(state.arduino.scale, hoveredPlatform === 'arduino' ? 1.08 : 1, 0.08);
      state.arduino.alpha = lerp(state.arduino.alpha, 1, 0.1);
      state.arduino.rotY = lerp(state.arduino.rotY, 0.35 + Math.sin(t * 0.8) * 0.08, 0.08);
      state.arduino.rotX = lerp(state.arduino.rotX, 0.48, 0.08);

      state.raspberry.x = lerp(state.raspberry.x, 2.2, 0.08);
      state.raspberry.z = lerp(state.raspberry.z, hoveredPlatform === 'raspberry' ? 0.55 : 0, 0.08);
      state.raspberry.scale = lerp(state.raspberry.scale, hoveredPlatform === 'raspberry' ? 1.08 : 1, 0.08);
      state.raspberry.alpha = lerp(state.raspberry.alpha, 1, 0.1);
      state.raspberry.rotY = lerp(state.raspberry.rotY, -0.35 + Math.cos(t * 0.8) * 0.08, 0.08);
      state.raspberry.rotX = lerp(state.raspberry.rotX, 0.48, 0.08);
    } else if (mode === 'platform') {
      const sel = selectedPlatform;
      const other = sel === 'arduino' ? 'raspberry' : 'arduino';
      state[sel].x = lerp(state[sel].x, 0, 0.08);
      state[sel].z = lerp(state[sel].z, 1.55, 0.08);
      state[sel].scale = lerp(state[sel].scale, 1.25, 0.08);
      state[sel].alpha = lerp(state[sel].alpha, 1, 0.1);
      state[sel].rotY = lerp(state[sel].rotY, (sel === 'arduino' ? 0.42 : -0.42) + userYaw, 0.12);
      state[sel].rotX = lerp(state[sel].rotX, 0.52 + userPitch, 0.12);

      state[other].x = lerp(state[other].x, other === 'arduino' ? -5.5 : 5.5, 0.08);
      state[other].z = lerp(state[other].z, -2.5, 0.08);
      state[other].scale = lerp(state[other].scale, 0.6, 0.08);
      state[other].alpha = lerp(state[other].alpha, 0, 0.12);
    }

    drawBoard3D('arduino', state.arduino, t, w, h);
    drawBoard3D('raspberry', state.raspberry, t, w, h);

    rafId = requestAnimationFrame(render);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (mode === 'platform') {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });

  window.addEventListener('pointerup', () => {
    dragging = false;
  });

  canvas.addEventListener('pointermove', (e) => {
    if (mode === 'platform' && dragging) {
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
  });

  canvas.addEventListener('click', () => {
    if (mode === 'overview' && hoveredPlatform) {
      callbacks.onSelect?.(hoveredPlatform);
    }
  });

  rafId = requestAnimationFrame(render);

  return {
    setOverview() {
      mode = 'overview';
      selectedPlatform = null;
      userYaw = 0;
      userPitch = 0;
      canvas.style.cursor = 'default';
    },
    selectPlatform(platform) {
      mode = 'platform';
      selectedPlatform = platform;
      userYaw = 0;
      userPitch = 0;
      canvas.style.cursor = 'grab';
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
    }
  };
}

// ============================================================================
// INICIALIZADOR PRINCIPAL WEBGL (THREE.JS) + TRANSICIONES CINEMATOGRÁFICAS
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
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x09090b, 0.045);

  const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 80);
  camera.position.set(0, 3.3, 8.55);

  // Iluminación de estudio de diseño industrial (neutra y equilibrada)
  const hemiLight = new THREE.HemisphereLight(0xf4f4f5, 0x09090b, 1.2);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.05);
  keyLight.position.set(4.0, 8.0, 6.2);
  scene.add(keyLight);

  const rimBackLight = new THREE.DirectionalLight(0xd4d4d8, 0.75);
  rimBackLight.position.set(-2.0, 4.5, -5.5);
  scene.add(rimBackLight);

  const arduinoSpot = new THREE.PointLight(0x14b8a6, 2.1, 10);
  arduinoSpot.position.set(-3.2, 2.2, 2.0);
  scene.add(arduinoSpot);

  const picoSpot = new THREE.PointLight(0xe11d48, 2.1, 10);
  picoSpot.position.set(3.2, 2.2, 2.0);
  scene.add(picoSpot);

  // Retícula arquitectónica sobria en grafito oscuro
  const gridHelper = new THREE.GridHelper(34, 44, 0x242429, 0x141417);
  gridHelper.position.y = -0.98;
  gridHelper.material.transparent = true;
  gridHelper.material.opacity = 0.48;
  scene.add(gridHelper);

  // Partículas sutiles de profundidad de campo (sin tinte neón)
  const particleCount = lowPowerMode ? 16 : 55;
  const pPositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * 18;
    pPositions[i * 3 + 1] = Math.random() * 5 - 0.6;
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 12;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0xa1a1aa,
    size: 0.032,
    transparent: true,
    opacity: lowPowerMode ? 0.12 : 0.22
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  // Construir placas 3D
  const arduino = buildArduinoMegaModel(THREE);
  const raspberry = buildRaspberryPicoModel(THREE);

  arduino.root.position.set(-2.08, -0.05, 0);
  arduino.halo.position.set(-2.08, -0.96, 0);
  scene.add(arduino.root);
  scene.add(arduino.halo);

  raspberry.root.position.set(2.15, -0.05, 0);
  raspberry.halo.position.set(2.15, -0.96, 0);
  scene.add(raspberry.root);
  scene.add(raspberry.halo);

  // Placas técnicas flotantes de identificación
  const ardLabelTex = new THREE.CanvasTexture(
    createFloatingBadgeTexture('Arduino Mega 2560', '01 // ATmega2560 • 8-bit AVR', '#14b8a6', 'rgba(16, 16, 20, 0.92)')
  );
  ardLabelTex.colorSpace = THREE.SRGBColorSpace;
  const ardLabelMat = new THREE.SpriteMaterial({ map: ardLabelTex, transparent: true, opacity: 0.92 });
  const ardLabel = new THREE.Sprite(ardLabelMat);
  ardLabel.scale.set(2.25, 0.57, 1);
  ardLabel.position.set(-2.38, 0.86, 0);
  ardLabel.userData.platform = 'arduino';
  scene.add(ardLabel);

  const raspLabelTex = new THREE.CanvasTexture(
    createFloatingBadgeTexture('Raspberry Pi Pico W', '02 // RP2040 • ARM Cortex-M0+', '#e11d48', 'rgba(16, 16, 20, 0.92)')
  );
  raspLabelTex.colorSpace = THREE.SRGBColorSpace;
  const raspLabelMat = new THREE.SpriteMaterial({ map: raspLabelTex, transparent: true, opacity: 0.92 });
  const raspLabel = new THREE.Sprite(raspLabelMat);
  raspLabel.scale.set(2.25, 0.57, 1);
  raspLabel.position.set(2.38, 0.86, 0);
  raspLabel.userData.platform = 'raspberry';
  scene.add(raspLabel);

  // Estado de cámara e interacción
  let mode = 'overview'; // 'overview' | 'platform'
  let selectedPlatform = null;
  let hoveredPlatform = null;
  let externalHover = null;
  let running = true;
  let rafId = null;

  const camCurrentPos = new THREE.Vector3(0, 3.35, 8.1);
  const camTargetPos = new THREE.Vector3(0, 3.35, 8.1);
  const camCurrentLook = new THREE.Vector3(0, 0.05, 0);
  const camTargetLook = new THREE.Vector3(0, 0.05, 0);

  let currentOffsetRatioX = 0;
  let currentOffsetRatioY = 0;

  const pointerNDC = new THREE.Vector2(99, 99);
  const pointerNorm = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();

  // Inspección 360° al arrastrar cuando una plataforma está seleccionada
  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let userYaw = 0;
  let userPitch = 0;

  function updateViewOffset() {
    const w = window.innerWidth;
    const h = window.innerHeight;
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

  canvas.addEventListener('pointerdown', (e) => {
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    if (mode === 'platform') {
      canvas.style.cursor = 'grabbing';
    }
  });

  window.addEventListener('pointerup', () => {
    isDragging = false;
    if (mode === 'platform') {
      canvas.style.cursor = 'grab';
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    pointerNorm.set(pointerNDC.x, pointerNDC.y);

    if (isDragging && mode === 'platform') {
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
  });

  canvas.addEventListener('click', () => {
    if (dragMoved) return;
    if (mode === 'overview' && hoveredPlatform) {
      callbacks.onSelect?.(hoveredPlatform);
    }
  });

  function updateSceneTargets() {
    const aspect = Math.max(0.6, window.innerWidth / Math.max(1, window.innerHeight));
    const aspectZoom = Math.max(1, 1.66 / aspect);

    if (mode === 'overview') {
      const baseZ = (window.innerWidth <= 768 ? 10.2 : 8.75) * aspectZoom;
      camTargetPos.set(pointerNorm.x * 0.25, 3.38 + pointerNorm.y * 0.14, baseZ);
      camTargetLook.set(0.04, -0.08, 0);
    } else if (mode === 'platform') {
      const isArduino = selectedPlatform === 'arduino';
      const targetX = isArduino ? -2.08 : 2.15;
      const focusZ = 4.45 * Math.max(1, 1.32 / aspect);
      camTargetPos.set(targetX + (isArduino ? 0.2 : -0.2), 2.38, focusZ);
      camTargetLook.set(targetX, 0.14, 0);
    }
  }

  let lastFrameTime = 0;
  function animate(now) {
    if (!running) return;
    rafId = requestAnimationFrame(animate);

    // En móvil limitamos a ~30 FPS para ahorrar batería sin perder fluidez
    if (lowPowerMode && now - lastFrameTime < 32) return;
    lastFrameTime = now;
    const t = now * 0.001;

    updateSceneTargets();

    // Desplazamiento óptico suave para centrar la placa en el espacio libre junto al menú
    const isMobile = window.innerWidth <= 920;
    const targetOffsetX = mode === 'platform' && !isMobile ? 0.23 : 0;
    const targetOffsetY = mode === 'platform' && isMobile ? 0.19 : 0;
    currentOffsetRatioX = lerp(currentOffsetRatioX, targetOffsetX, 0.075);
    currentOffsetRatioY = lerp(currentOffsetRatioY, targetOffsetY, 0.075);
    updateViewOffset();

    // Cámara suave
    camCurrentPos.lerp(camTargetPos, 0.07);
    camCurrentLook.lerp(camTargetLook, 0.08);
    camera.position.copy(camCurrentPos);
    camera.lookAt(camCurrentLook);

    // Parpadeo realista de LEDs integrados en las placas 3D
    const blinkState = Math.sin(t * Math.PI * 2) > 0 ? 3.0 : 0.25;
    arduino.blinkLedMat.emissiveIntensity = blinkState;
    raspberry.blinkLedMat.emissiveIntensity = 1.6 + Math.sin(t * 4.2) * 1.3;

    const activeHover = externalHover || hoveredPlatform;

    // Animación de Arduino Mega 2560
    const ardSelected = mode === 'platform' && selectedPlatform === 'arduino';
    const ardHidden = mode === 'platform' && selectedPlatform === 'raspberry';
    const ardHover = mode === 'overview' && activeHover === 'arduino';

    const ardTargetX = ardHidden ? -5.8 : -2.08;
    const ardTargetY =
      (ardSelected ? 0.28 : ardHover ? 0.14 : -0.05) + Math.sin(t * 1.9) * 0.045;
    const ardTargetZ = ardHidden ? -3.2 : ardHover ? 0.38 : 0;
    const ardScale = ardHidden ? 0.55 : ardSelected ? 1.08 : ardHover ? 1.06 : 1.0;

    arduino.root.position.x = lerp(arduino.root.position.x, ardTargetX, 0.08);
    arduino.root.position.y = lerp(arduino.root.position.y, ardTargetY, 0.08);
    arduino.root.position.z = lerp(arduino.root.position.z, ardTargetZ, 0.08);
    const sA = lerp(arduino.root.scale.x, ardScale, 0.08);
    arduino.root.scale.setScalar(sA);

    const ardRotX = ardSelected ? 0.34 + userPitch : ardHover ? 0.36 : 0.26;
    const ardRotY = ardSelected
      ? 0.36 + userYaw + Math.sin(t * 0.6) * 0.05
      : 0.32 + Math.sin(t * 0.8) * 0.07 + (ardHover ? 0.08 : 0);
    const ardRotZ = ardSelected ? -0.04 : -0.07;

    arduino.root.rotation.x = lerp(arduino.root.rotation.x, ardRotX, 0.09);
    arduino.root.rotation.y = lerp(arduino.root.rotation.y, ardRotY, 0.09);
    arduino.root.rotation.z = lerp(arduino.root.rotation.z, ardRotZ, 0.09);

    arduino.halo.position.x = arduino.root.position.x;
    arduino.halo.position.z = arduino.root.position.z;
    arduino.halo.rotation.z = t * 0.22;
    arduino.ringMat.opacity = lerp(
      arduino.ringMat.opacity,
      ardHidden ? 0.0 : ardSelected || ardHover ? 0.95 : 0.62,
      0.08
    );

    // Animación de Raspberry Pi Pico W
    const raspSelected = mode === 'platform' && selectedPlatform === 'raspberry';
    const raspHidden = mode === 'platform' && selectedPlatform === 'arduino';
    const raspHover = mode === 'overview' && activeHover === 'raspberry';

    const raspTargetX = raspHidden ? 5.8 : 2.15;
    const raspTargetY =
      (raspSelected ? 0.28 : raspHover ? 0.14 : -0.05) + Math.sin(t * 1.9 + 2.1) * 0.045;
    const raspTargetZ = raspHidden ? -3.2 : raspHover ? 0.38 : 0;
    const raspScale = raspHidden ? 0.55 : raspSelected ? 1.12 : raspHover ? 1.06 : 1.0;

    raspberry.root.position.x = lerp(raspberry.root.position.x, raspTargetX, 0.08);
    raspberry.root.position.y = lerp(raspberry.root.position.y, raspTargetY, 0.08);
    raspberry.root.position.z = lerp(raspberry.root.position.z, raspTargetZ, 0.08);
    const sR = lerp(raspberry.root.scale.x, raspScale, 0.08);
    raspberry.root.scale.setScalar(sR);

    const raspRotX = raspSelected ? 0.34 + userPitch : raspHover ? 0.36 : 0.26;
    const raspRotY = raspSelected
      ? -0.34 + userYaw + Math.cos(t * 0.6) * 0.05
      : -0.32 + Math.cos(t * 0.8) * 0.07 - (raspHover ? 0.08 : 0);
    const raspRotZ = raspSelected ? 0.04 : 0.07;

    raspberry.root.rotation.x = lerp(raspberry.root.rotation.x, raspRotX, 0.09);
    raspberry.root.rotation.y = lerp(raspberry.root.rotation.y, raspRotY, 0.09);
    raspberry.root.rotation.z = lerp(raspberry.root.rotation.z, raspRotZ, 0.09);

    raspberry.halo.position.x = raspberry.root.position.x;
    raspberry.halo.position.z = raspberry.root.position.z;
    raspberry.halo.rotation.z = -t * 0.22;
    raspberry.ringMat.opacity = lerp(
      raspberry.ringMat.opacity,
      raspHidden ? 0.0 : raspSelected || raspHover ? 0.95 : 0.62,
      0.08
    );

    // Intensidad dinámica de luces según selección
    arduinoSpot.intensity = lerp(
      arduinoSpot.intensity,
      ardSelected ? 5.2 : ardHover ? 4.4 : ardHidden ? 0.6 : 3.0,
      0.08
    );
    picoSpot.intensity = lerp(
      picoSpot.intensity,
      raspSelected ? 5.2 : raspHover ? 4.4 : raspHidden ? 0.6 : 3.0,
      0.08
    );

    particles.rotation.y = t * 0.03;

    // Animar etiquetas 3D flotantes con separación limpia sobre los pines superiores
    const showSprites = mode === 'overview' && window.innerWidth > 640;
    ardLabel.position.set(arduino.root.position.x, arduino.root.position.y + 1.18, arduino.root.position.z - 0.1);
    raspLabel.position.set(raspberry.root.position.x, raspberry.root.position.y + 1.18, raspberry.root.position.z - 0.1);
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
      userYaw = 0;
      userPitch = 0;
      canvas.style.cursor = 'default';
    },
    selectPlatform(platform) {
      mode = 'platform';
      selectedPlatform = platform;
      userYaw = 0;
      userPitch = 0;
      canvas.style.cursor = 'grab';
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
    }
  };
}
