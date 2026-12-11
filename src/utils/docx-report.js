// Generador nativo de reportes institucionales en formato Word (.docx / ECMA-376 OOXML).
// Reproduce fielmente la estructura y diseño oficial del TecNM / Instituto Tecnológico de Apizaco:
// - Encabezado en todas las páginas con logos oficiales (TecNM izquierda + IT Apizaco derecha)
// - Marca de agua del águila/engrane TecNM detrás del texto únicamente en la Portada (Página 1)
// - Portada centrada -> Introducción justificada -> Objetivos y Materiales con viñetas ->
//   Desarrollo + Código fuente -> Simulación / Circuito con diagramas incrustados.

const EMU_PER_INCH = 914400;

function inchToEmu(inches) {
  return Math.round(inches * EMU_PER_INCH);
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Eliminar caracteres de control inválidos en XML 1.0
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

// ============================================================================
// EMPAQUETADOR PKZIP ESTÁNDAR (CRC-32 + DEFLATE-RAW / STORE) PARA .DOCX
// ============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function deflateRawIfSupported(bytes) {
  if (typeof CompressionStream === 'undefined') {
    return { method: 0, data: bytes };
  }
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    if (compressed.length < bytes.length) {
      return { method: 8, data: compressed };
    }
  } catch {
    // Usar método STORE (0) sin compresión si falla
  }
  return { method: 0, data: bytes };
}

async function createDocxZipBlob(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const rawBytes =
      entry.data instanceof Uint8Array
        ? entry.data
        : encoder.encode(String(entry.data));

    const crc = crc32(rawBytes);
    const shouldCompress = /\.(xml|rels)$/i.test(entry.name);
    const { method, data: packedBytes } = shouldCompress
      ? await deflateRawIfSupported(rawBytes)
      : { method: 0, data: rawBytes };

    // Cabecera local de archivo (30 bytes + nombre)
    const localHdr = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHdr.buffer);
    lv.setUint32(0, 0x04034b50, true); // Firma Local File Header
    lv.setUint16(4, 20, true);         // Versión requerida 2.0
    lv.setUint16(6, 0x0800, true);     // Bit 11: nombres en UTF-8
    lv.setUint16(8, method, true);     // 0 = STORE, 8 = DEFLATE
    lv.setUint16(10, 0, true);         // Hora MS-DOS
    lv.setUint16(12, 0x597b, true);    // Fecha válida MS-DOS
    lv.setUint32(14, crc, true);
    lv.setUint32(18, packedBytes.length, true);
    lv.setUint32(22, rawBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHdr.set(nameBytes, 30);

    localParts.push(localHdr, packedBytes);

    // Registro del Directorio Central (46 bytes + nombre)
    const centralHdr = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHdr.buffer);
    cv.setUint32(0, 0x02014b50, true); // Firma Central Directory
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);     // UTF-8
    cv.setUint16(10, method, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x597b, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, packedBytes.length, true);
    cv.setUint32(24, rawBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHdr.set(nameBytes, 46);

    centralParts.push(centralHdr);
    offset += localHdr.length + packedBytes.length;
  }

  const centralSize = centralParts.reduce((acc, b) => acc + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);   // Firma End of Central Directory
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
}

// ============================================================================
// UTILIDADES DE IMAGEN (CARGA, CONVERSIÓN A PNG Y CÁLCULO DE DIMENSIONES)
// ============================================================================

export async function loadImageForDocx(srcOrBlob) {
  const blob =
    srcOrBlob instanceof Blob
      ? srcOrBlob
      : await fetch(srcOrBlob, { cache: 'no-cache' }).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.blob();
        });

  const bitmapUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo decodificar la imagen'));
      el.src = bitmapUrl;
    });

    const width = img.naturalWidth || 640;
    const height = img.naturalHeight || 360;

    // Convertir a PNG limpio mediante Canvas para garantizar compatibilidad universal en Word
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const pngBlob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    const bytes = new Uint8Array(await pngBlob.arrayBuffer());

    // También generamos miniatura JPEG ligera para contexto multimodal de Gemini
    const maxThumb = 768;
    const scale = Math.min(1, maxThumb / Math.max(width, height));
    const tCanvas = document.createElement('canvas');
    tCanvas.width = Math.max(1, Math.round(width * scale));
    tCanvas.height = Math.max(1, Math.round(height * scale));
    const tCtx = tCanvas.getContext('2d');
    tCtx.fillStyle = '#FFFFFF';
    tCtx.fillRect(0, 0, tCanvas.width, tCanvas.height);
    tCtx.drawImage(img, 0, 0, tCanvas.width, tCanvas.height);
    const dataUrl = tCanvas.toDataURL('image/jpeg', 0.8);
    const base64 = dataUrl.split(',')[1] || '';

    return { bytes, width, height, base64, mimeType: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

async function fetchRawBytesOrNull(url) {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

// ============================================================================
// GENERADORES DE NODOS OOXML (WORDPROCESSINGML)
// ============================================================================

function makeRunXml(text, { bold = false, italic = false, sizePt = 11.5, font = 'Aptos', preserveSpace = false } = {}) {
  const halfPts = Math.round(sizePt * 2);
  const spaceAttr = preserveSpace ? ' xml:space="preserve"' : '';
  return `<w:r>
    <w:rPr>
      <w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>
      ${bold ? '<w:b/><w:bCs/>' : ''}
      ${italic ? '<w:i/><w:iCs/>' : ''}
      <w:color w:val="000000"/>
      <w:sz w:val="${halfPts}"/>
      <w:szCs w:val="${halfPts}"/>
      <w:lang w:val="es-MX"/>
    </w:rPr>
    <w:t${spaceAttr}>${escapeXml(text)}</w:t>
  </w:r>`;
}

function makeParagraphXml(runsXml, { align = 'left', beforeTwips = 0, afterTwips = 160, lineTwips = 276, bullet = false } = {}) {
  const numPr = bullet
    ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>'
    : '';
  return `<w:p>
    <w:pPr>
      ${numPr}
      <w:spacing w:before="${beforeTwips}" w:after="${afterTwips}" w:line="${lineTwips}" w:lineRule="auto"/>
      <w:jc w:val="${align}"/>
    </w:pPr>
    ${runsXml}
  </w:p>`;
}

function makePageBreakXml() {
  return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
}

function makeAnchoredDrawingXml({ docPrId, name, rId, posXIn, posYIn, widthIn, heightIn, behindDoc = false, zOrder = 251658240 }) {
  const cx = inchToEmu(widthIn);
  const cy = inchToEmu(heightIn);
  const posX = inchToEmu(posXIn);
  const posY = inchToEmu(posYIn);

  return `<w:drawing>
    <wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${zOrder}" behindDoc="${behindDoc ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1">
      <wp:simplePos x="0" y="0"/>
      <wp:positionH relativeFrom="page"><wp:posOffset>${posX}</wp:posOffset></wp:positionH>
      <wp:positionV relativeFrom="page"><wp:posOffset>${posY}</wp:posOffset></wp:positionV>
      <wp:extent cx="${cx}" cy="${cy}"/>
      <wp:effectExtent l="0" t="0" r="0" b="0"/>
      <wp:wrapNone/>
      <wp:docPr id="${docPrId}" name="${escapeXml(name)}"/>
      <wp:cNvGraphicFramePr>
        <a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/>
      </wp:cNvGraphicFramePr>
      <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
          <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
            <pic:nvPicPr>
              <pic:cNvPr id="${docPrId}" name="${escapeXml(name)}"/>
              <pic:cNvPicPr/>
            </pic:nvPicPr>
            <pic:blipFill>
              <a:blip r:embed="${rId}"/>
              <a:stretch><a:fillRect/></a:stretch>
            </pic:blipFill>
            <pic:spPr>
              <a:xfrm>
                <a:off x="0" y="0"/>
                <a:ext cx="${cx}" cy="${cy}"/>
              </a:xfrm>
              <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
            </pic:spPr>
          </pic:pic>
        </a:graphicData>
      </a:graphic>
    </wp:anchor>
  </w:drawing>`;
}

function makeInlineImageParagraphXml({ docPrId, name, rId, widthIn, heightIn }) {
  const cx = inchToEmu(widthIn);
  const cy = inchToEmu(heightIn);

  return `<w:p>
    <w:pPr>
      <w:spacing w:before="120" w:after="180"/>
      <w:jc w:val="center"/>
    </w:pPr>
    <w:r>
      <w:drawing>
        <wp:inline distT="0" distB="0" distL="0" distR="0">
          <wp:extent cx="${cx}" cy="${cy}"/>
          <wp:effectExtent l="0" t="0" r="0" b="0"/>
          <wp:docPr id="${docPrId}" name="${escapeXml(name)}"/>
          <wp:cNvGraphicFramePr>
            <a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/>
          </wp:cNvGraphicFramePr>
          <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
            <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
              <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:nvPicPr>
                  <pic:cNvPr id="${docPrId}" name="${escapeXml(name)}"/>
                  <pic:cNvPicPr/>
                </pic:nvPicPr>
                <pic:blipFill>
                  <a:blip r:embed="${rId}"/>
                  <a:stretch><a:fillRect/></a:stretch>
                </pic:blipFill>
                <pic:spPr>
                  <a:xfrm>
                    <a:off x="0" y="0"/>
                    <a:ext cx="${cx}" cy="${cy}"/>
                  </a:xfrm>
                  <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                </pic:spPr>
              </pic:pic>
            </a:graphicData>
          </a:graphic>
        </wp:inline>
      </w:drawing>
    </w:r>
  </w:p>`;
}

function buildHeaderXml({ includeWatermark, hasTecNM, hasITA, hasWatermark }) {
  const drawings = [];
  if (hasTecNM) {
    drawings.push(
      makeAnchoredDrawingXml({
        docPrId: includeWatermark ? 101 : 201,
        name: 'Logo TecNM',
        rId: 'rIdLogoTecNM',
        posXIn: 0.2,
        posYIn: 0.14,
        widthIn: 1.78,
        heightIn: 0.78,
        behindDoc: false,
        zOrder: 251660288
      })
    );
  }
  if (hasITA) {
    drawings.push(
      makeAnchoredDrawingXml({
        docPrId: includeWatermark ? 102 : 202,
        name: 'Logo IT Apizaco',
        rId: 'rIdLogoITA',
        posXIn: 6.62,
        posYIn: 0.1,
        widthIn: 1.68,
        heightIn: 0.87,
        behindDoc: false,
        zOrder: 251661312
      })
    );
  }
  if (includeWatermark && hasWatermark) {
    drawings.push(
      makeAnchoredDrawingXml({
        docPrId: 103,
        name: 'Marca de Agua TecNM',
        rId: 'rIdWatermark',
        posXIn: 0.0,
        posYIn: 2.05,
        widthIn: 4.25,
        heightIn: 6.17,
        behindDoc: true,
        zOrder: 1000
      })
    );
  }

  const runs = drawings.map((d) => `<w:r>${d}</w:r>`).join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
       xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
       xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
  <w:p>
    <w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>
    ${runs}
  </w:p>
</w:hdr>`;
}

// ============================================================================
// CONSTRUCTOR COMPLETO DEL REPORTE .DOCX
// ============================================================================

export async function buildInstitutionalReportDocx({
  cover,
  reportData,
  sourceCode,
  circuitImages = [],
  includeConclusion = false
}) {
  // Cargar logos oficiales de la plantilla desde ./assets/plantilla/
  const [logoTecNMBytes, logoITABytes, watermarkBytes] = await Promise.all([
    fetchRawBytesOrNull('./assets/plantilla/logo-tecnm.png'),
    fetchRawBytesOrNull('./assets/plantilla/logo-ita.png'),
    fetchRawBytesOrNull('./assets/plantilla/watermark-tecnm.png')
  ]);

  const hasTecNM = Boolean(logoTecNMBytes);
  const hasITA = Boolean(logoITABytes);
  const hasWatermark = Boolean(watermarkBytes);

  const bodyParts = [];

  // -------------------- PÁGINA 1: PORTADA INSTITUCIONAL --------------------
  bodyParts.push(
    makeParagraphXml(makeRunXml(cover.institucion1 || 'Tecnológico Nacional de México', { bold: true, sizePt: 14 }), {
      align: 'center',
      beforeTwips: 260,
      afterTwips: 140
    }),
    makeParagraphXml(makeRunXml(cover.institucion2 || 'Instituto tecnológico de Apizaco', { bold: true, sizePt: 14 }), {
      align: 'center',
      beforeTwips: 0,
      afterTwips: 920
    }),
    makeParagraphXml(makeRunXml(cover.departamento || 'Departamento de Metal Mecánica', { bold: true, sizePt: 13.5 }), {
      align: 'center',
      beforeTwips: 0,
      afterTwips: 140
    }),
    makeParagraphXml(makeRunXml(cover.carrera || 'INGENIERÍA EN MECATRONICA', { bold: true, sizePt: 13.5 }), {
      align: 'center',
      beforeTwips: 0,
      afterTwips: 1020
    }),
    makeParagraphXml(makeRunXml((cover.materia || 'MICROCONTROLADORES').toUpperCase(), { bold: true, sizePt: 14 }), {
      align: 'center',
      beforeTwips: 0,
      afterTwips: 160
    }),
    makeParagraphXml(
      makeRunXml(reportData.tituloPracticaPortada || cover.tituloPractica || 'PRACTICA 1', { bold: true, sizePt: 13.5 }),
      {
        align: 'center',
        beforeTwips: 0,
        afterTwips: 1080
      }
    ),
    makeParagraphXml(makeRunXml(`Alumno: ${cover.alumno || ''}`, { sizePt: 13 }), {
      align: 'center',
      beforeTwips: 0,
      afterTwips: 150
    }),
    makeParagraphXml(makeRunXml(`No. De Control: ${cover.control || ''}`, { sizePt: 13 }), {
      align: 'center',
      beforeTwips: 0,
      afterTwips: 150
    }),
    makeParagraphXml(makeRunXml(`Docente: ${cover.docente || ''}`, { sizePt: 13 }), {
      align: 'center',
      beforeTwips: 0,
      afterTwips: 1460
    }),
    makeParagraphXml(makeRunXml(cover.lugarFecha || '', { sizePt: 13 }), {
      align: 'center',
      beforeTwips: 0,
      afterTwips: 0
    }),
    makePageBreakXml()
  );

  // -------------------- PÁGINA 2: INTRODUCCIÓN --------------------
  bodyParts.push(
    makeParagraphXml(makeRunXml('Introducción', { bold: true, sizePt: 12 }), {
      align: 'left',
      beforeTwips: 60,
      afterTwips: 200
    })
  );

  const introParagraphs = Array.isArray(reportData.introduccion)
    ? reportData.introduccion
    : [String(reportData.introduccion || '')];

  for (const pText of introParagraphs) {
    if (!pText || !pText.trim()) continue;
    bodyParts.push(
      makeParagraphXml(makeRunXml(pText.trim(), { sizePt: 11.5 }), {
        align: 'both',
        beforeTwips: 0,
        afterTwips: 220,
        lineTwips: 276
      })
    );
  }
  bodyParts.push(makePageBreakXml());

  // -------------------- PÁGINA 3: OBJETIVOS Y MATERIALES --------------------
  bodyParts.push(
    makeParagraphXml(makeRunXml('Objetivos', { bold: true, sizePt: 12 }), {
      align: 'left',
      beforeTwips: 60,
      afterTwips: 180
    }),
    makeParagraphXml(
      makeRunXml(`Objetivo General: ${reportData.objetivoGeneral || ''}`, { sizePt: 11.5 }),
      {
        align: 'both',
        beforeTwips: 0,
        afterTwips: 200,
        lineTwips: 276
      }
    ),
    makeParagraphXml(makeRunXml('Objetivos Específicos:', { sizePt: 11.5 }), {
      align: 'left',
      beforeTwips: 0,
      afterTwips: 140
    })
  );

  for (const obj of reportData.objetivosEspecificos || []) {
    const accion = (obj.accion || '').replace(/:\s*$/, '').trim();
    const detalle = (obj.detalle || '').trim();
    const fullBullet = accion ? `${accion}: ${detalle}` : detalle;
    bodyParts.push(
      makeParagraphXml(makeRunXml(fullBullet, { sizePt: 11.5 }), {
        align: 'both',
        beforeTwips: 0,
        afterTwips: 150,
        lineTwips: 276,
        bullet: true
      })
    );
  }

  bodyParts.push(
    makeParagraphXml(makeRunXml('Materiales', { bold: true, sizePt: 12 }), {
      align: 'left',
      beforeTwips: 260,
      afterTwips: 160
    })
  );

  for (const mat of reportData.materiales || []) {
    if (!mat || !mat.trim()) continue;
    bodyParts.push(
      makeParagraphXml(makeRunXml(mat.trim(), { sizePt: 11.5 }), {
        align: 'left',
        beforeTwips: 0,
        afterTwips: 90,
        lineTwips: 260,
        bullet: true
      })
    );
  }
  bodyParts.push(makePageBreakXml());

  // -------------------- PÁGINA 4: DESARROLLO Y CÓDIGO FUENTE --------------------
  bodyParts.push(
    makeParagraphXml(makeRunXml('Desarrollo', { bold: true, sizePt: 12 }), {
      align: 'left',
      beforeTwips: 60,
      afterTwips: 180
    }),
    makeParagraphXml(makeRunXml(reportData.desarrolloIntro || '', { sizePt: 11.5 }), {
      align: 'both',
      beforeTwips: 0,
      afterTwips: 240,
      lineTwips: 276
    })
  );

  const codeLines = String(sourceCode || '')
    .replace(/\r\n/g, '\n')
    .split('\n');

  for (const rawLine of codeLines) {
    // Conservar sangría exacta como en el ejemplo del PDF
    const lineExpanded = rawLine.replace(/\t/g, '    ');
    bodyParts.push(
      makeParagraphXml(
        makeRunXml(lineExpanded || ' ', { sizePt: 11, font: 'Aptos', preserveSpace: true }),
        {
          align: 'left',
          beforeTwips: 0,
          afterTwips: 70,
          lineTwips: 240
        }
      )
    );
  }
  bodyParts.push(makePageBreakXml());

  // -------------------- PÁGINA 5: SIMULACIÓN / CIRCUITO --------------------
  bodyParts.push(
    makeParagraphXml(
      makeRunXml(reportData.explicacionSimulacion || '', { sizePt: 11.5, font: 'Aptos' }),
      {
        align: 'both',
        beforeTwips: 60,
        afterTwips: 200,
        lineTwips: 276
      }
    )
  );

  // Incrustar diagramas / capturas centradas ajustando su escala proporcionalmente
  const docRelsExtra = [];
  const mediaFiles = [];

  circuitImages.forEach((imgObj, idx) => {
    const rId = `rIdCircuit${idx + 1}`;
    const filename = `circuit_${idx + 1}.png`;
    docRelsExtra.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${filename}"/>`
    );
    mediaFiles.push({ name: `word/media/${filename}`, data: imgObj.bytes });

    const maxW = 5.5;
    const maxH = circuitImages.length >= 2 ? 3.55 : 5.4;
    const ratio = imgObj.width / Math.max(1, imgObj.height);
    let wIn = maxW;
    let hIn = wIn / ratio;
    if (hIn > maxH) {
      hIn = maxH;
      wIn = hIn * ratio;
    }

    bodyParts.push(
      makeInlineImageParagraphXml({
        docPrId: 300 + idx,
        name: `Esquema Circuito ${idx + 1}`,
        rId,
        widthIn: +wIn.toFixed(2),
        heightIn: +hIn.toFixed(2)
      })
    );
  });

  if (includeConclusion && reportData.conclusion) {
    bodyParts.push(
      makeParagraphXml(makeRunXml('Conclusión', { bold: true, sizePt: 12 }), {
        align: 'left',
        beforeTwips: 260,
        afterTwips: 160
      }),
      makeParagraphXml(makeRunXml(reportData.conclusion, { sizePt: 11.5 }), {
        align: 'both',
        beforeTwips: 0,
        afterTwips: 180,
        lineTwips: 276
      })
    );
  }

  // Configuración de sección Carta US + encabezado distinto en primera página (<w:titlePg/>)
  const sectPrXml = `<w:sectPr>
    <w:headerReference w:type="first" r:id="rIdHeaderFirst"/>
    <w:headerReference w:type="default" r:id="rIdHeaderDefault"/>
    <w:pgSz w:w="12240" w:h="15840"/>
    <w:pgMar w:top="1880" w:right="1700" w:bottom="1440" w:left="1700" w:header="280" w:footer="720" w:gutter="0"/>
    <w:titlePg/>
  </w:sectPr>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
  <w:body>
    ${bodyParts.join('\n')}
    ${sectPrXml}
  </w:body>
</w:document>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:cs="Aptos"/>
        <w:sz w:val="23"/>
        <w:szCs w:val="23"/>
        <w:lang w:val="es-MX"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="160" w:line="276" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
</w:styles>`;

  const numberingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0">
    <w:multiLevelType w:val="hybridMultilevel"/>
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="bullet"/>
      <w:lvlText w:val="&#x2022;"/>
      <w:lvlJc w:val="left"/>
      <w:pPr>
        <w:ind w:left="720" w:hanging="360"/>
      </w:pPr>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:hint="default"/>
      </w:rPr>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1">
    <w:abstractNumId w:val="0"/>
  </w:num>
</w:numbering>`;

  const header1Xml = buildHeaderXml({
    includeWatermark: true,
    hasTecNM,
    hasITA,
    hasWatermark
  });
  const header2Xml = buildHeaderXml({
    includeWatermark: false,
    hasTecNM,
    hasITA,
    hasWatermark: false
  });

  const header1Rels = [];
  const header2Rels = [];
  if (hasTecNM) {
    mediaFiles.push({ name: 'word/media/logo-tecnm.png', data: logoTecNMBytes });
    const rel = `<Relationship Id="rIdLogoTecNM" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo-tecnm.png"/>`;
    header1Rels.push(rel);
    header2Rels.push(rel);
  }
  if (hasITA) {
    mediaFiles.push({ name: 'word/media/logo-ita.png', data: logoITABytes });
    const rel = `<Relationship Id="rIdLogoITA" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo-ita.png"/>`;
    header1Rels.push(rel);
    header2Rels.push(rel);
  }
  if (hasWatermark) {
    mediaFiles.push({ name: 'word/media/watermark-tecnm.png', data: watermarkBytes });
    header1Rels.push(
      `<Relationship Id="rIdWatermark" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/watermark-tecnm.png"/>`
    );
  }

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
  <Override PartName="/word/header2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const documentRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rIdNumbering" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
  <Relationship Id="rIdHeaderFirst" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>
  <Relationship Id="rIdHeaderDefault" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header2.xml"/>
  ${docRelsExtra.join('\n  ')}
</Relationships>`;

  const header1RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${header1Rels.join('\n  ')}
</Relationships>`;

  const header2RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${header2Rels.join('\n  ')}
</Relationships>`;

  const zipEntries = [
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: rootRelsXml },
    { name: 'word/document.xml', data: documentXml },
    { name: 'word/styles.xml', data: stylesXml },
    { name: 'word/numbering.xml', data: numberingXml },
    { name: 'word/header1.xml', data: header1Xml },
    { name: 'word/header2.xml', data: header2Xml },
    { name: 'word/_rels/document.xml.rels', data: documentRelsXml },
    { name: 'word/_rels/header1.xml.rels', data: header1RelsXml },
    { name: 'word/_rels/header2.xml.rels', data: header2RelsXml },
    ...mediaFiles
  ];

  return createDocxZipBlob(zipEntries);
}
