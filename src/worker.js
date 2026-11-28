// Servidor puente en Cloudflare Workers hacia la API de Gemini (modelo: gemini-4-hydrogen).
// La clave privada se lee exclusivamente desde `env.GEMINI_API_KEY` (Cloudflare Secret)
// para que jamás quede expuesta en el navegador ni en el repositorio de GitHub.

const GEMINI_MODEL = 'gemini-4-hydrogen';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const REPORT_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'tituloPracticaPortada',
    'introduccion',
    'objetivoGeneral',
    'objetivosEspecificos',
    'materiales',
    'desarrolloIntro',
    'explicacionSimulacion',
    'conclusion'
  ],
  properties: {
    tituloPracticaPortada: {
      type: 'STRING',
      description: 'Título para la portada con formato: PRACTICA N, Nombre descriptivo de la práctica'
    },
    introduccion: {
      type: 'ARRAY',
      description: 'Exactamente 2 párrafos extensos, formales y técnicos en español sobre el marco teórico y el funcionamiento específico del programa.',
      items: { type: 'STRING' }
    },
    objetivoGeneral: {
      type: 'STRING',
      description: 'Un párrafo en infinitivo (Desarrollar e implementar...) describiendo la finalidad técnica global de la práctica.'
    },
    objetivosEspecificos: {
      type: 'ARRAY',
      description: 'Entre 4 y 5 objetivos específicos técnicos siguiendo el formato Acción + Detalle.',
      items: {
        type: 'OBJECT',
        required: ['accion', 'detalle'],
        properties: {
          accion: {
            type: 'STRING',
            description: 'Frase breve inicial en infinitivo sin dos puntos al final (ej. Configurar puertos digitales)'
          },
          detalle: {
            type: 'STRING',
            description: 'Explicación técnica precisa de cómo se logra en el código y hardware de esta práctica.'
          }
        }
      }
    },
    materiales: {
      type: 'ARRAY',
      description: 'Lista puntual de software, microcontrolador, sensores, actuadores, resistencias y herramientas empleadas.',
      items: { type: 'STRING' }
    },
    desarrolloIntro: {
      type: 'STRING',
      description: 'Párrafo introductorio de la sección Desarrollo explicando cómo se escribió y compiló el código fuente antes de mostrar el listado del programa.'
    },
    explicacionSimulacion: {
      type: 'STRING',
      description: 'Párrafo técnico que acompaña los diagramas/capturas explicando la conexión física o simulación y la verificación del funcionamiento.'
    },
    conclusion: {
      type: 'STRING',
      description: 'Párrafo de conclusión técnica sintetizando los aprendizajes y el comportamiento verificado en el hardware.'
    }
  }
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

function buildSystemInstruction() {
  return [
    'Eres un redactor académico experto en Ingeniería Mecatrónica y Sistemas Embebidos del Tecnológico Nacional de México (Instituto Tecnológico de Apizaco).',
    'Tu tarea es redactar el contenido técnico de un reporte formal de práctica de laboratorio a partir del código fuente real, metadatos y esquemas proporcionados.',
    'Reglas estrictas de estilo y exactitud técnica:',
    '1. Redacta en español técnico formal, en tercera persona / impersonal ("El presente reporte detalla...", "La práctica inició escribiendo...").',
    '2. Analiza con rigor el código fuente real entregado: menciona los pines exactos, registros (ej. DDRA, PORTA si aparecen), funciones (pinMode, analogRead, analogWrite, Keypad, Servo, LiquidCrystal_I2C, OneWire, machine.Pin, etc.), constantes, tiempos y librerías realmente usadas.',
    '3. En "introduccion" entrega exactamente 2 párrafos sustanciosos (de 90 a 150 palabras cada uno): el primero sobre el fundamento teórico en sistemas embebidos y el microcontrolador empleado; el segundo detallando cómo opera específicamente el algoritmo implementado.',
    '4. En "objetivosEspecificos" entrega de 4 a 5 puntos claros donde "accion" sea un subtítulo conciso en infinitivo y "detalle" explique el mecanismo técnico exacto.',
    '5. En "materiales" incluye tanto el software (ej. Arduino IDE / Thonny, simulador Proteus o conexión directa Web Serial) como la placa exacta, componentes electrónicos deducidos del código/esquema y computadora de trabajo.',
    '6. Devuelve únicamente JSON válido que cumpla el esquema solicitado, sin bloques markdown.'
  ].join('\n');
}

function buildUserPrompt(payload) {
  const {
    num,
    titulo,
    plataformaNombre,
    materia,
    descripcion,
    notas,
    codigo,
    observacionesAlumno
  } = payload;

  return [
    `Materia: ${materia || 'MICROCONTROLADORES'}`,
    `Número de práctica: ${num || 1}`,
    `Título registrado: ${titulo || 'Práctica de laboratorio'}`,
    `Plataforma / Microcontrolador: ${plataformaNombre || 'Arduino Mega 2560 (ATmega2560)'}`,
    `Descripción general: ${descripcion || ''}`,
    notas ? `Notas / BOM de referencia:\n${notas}` : '',
    observacionesAlumno ? `Contexto adicional indicado por el alumno:\n${observacionesAlumno}` : '',
    'Código fuente exacto de la práctica:',
    '```',
    String(codigo || '').slice(0, 18000),
    '```'
  ]
    .filter(Boolean)
    .join('\n\n');
}

async function handleGenerateReport(request, env) {
  const apiKey = env.GEMINI_API_KEY ? String(env.GEMINI_API_KEY).trim() : '';
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          'Falta configurar la variable privada GEMINI_API_KEY en Cloudflare Workers (Settings -> Variables and Secrets).'
      },
      500
    );
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse({ error: 'Cuerpo JSON inválido en la solicitud.' }, 400);
  }

  if (!payload || (!payload.codigo && !payload.titulo)) {
    return jsonResponse({ error: 'Se requiere al menos el título o código de la práctica.' }, 400);
  }

  const parts = [{ text: buildUserPrompt(payload) }];

  // Soporte multimodal opcional: si el frontend adjunta el esquema o captura en base64,
  // gemini-4-hydrogen inspecciona visualmente el circuito para enriquecer Materiales y Simulación.
  if (Array.isArray(payload.imagenesContexto)) {
    for (const img of payload.imagenesContexto.slice(0, 2)) {
      if (img && typeof img.base64 === 'string' && typeof img.mimeType === 'string') {
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64
          }
        });
      }
    }
  }

  const geminiBody = {
    systemInstruction: {
      parts: [{ text: buildSystemInstruction() }]
    },
    contents: [
      {
        role: 'user',
        parts
      }
    ],
    generationConfig: {
      temperature: 0.35,
      responseMimeType: 'application/json',
      responseSchema: REPORT_RESPONSE_SCHEMA
    }
  };

  let upstream;
  try {
    upstream = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(geminiBody)
    });
  } catch (err) {
    return jsonResponse(
      { error: `No se pudo conectar con el servicio de Gemini: ${err.message}` },
      502
    );
  }

  const rawData = await upstream.json().catch(() => null);

  if (!upstream.ok) {
    const detail =
      rawData?.error?.message ||
      `Error HTTP ${upstream.status} devuelto por la API de Gemini (${GEMINI_MODEL}).`;
    return jsonResponse({ error: detail }, upstream.status);
  }

  const candidateText =
    rawData?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim() || '';

  if (!candidateText) {
    return jsonResponse(
      { error: 'El modelo gemini-4-hydrogen no devolvió texto estructurado.' },
      502
    );
  }

  let parsedReport;
  try {
    const cleaned = candidateText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    parsedReport = JSON.parse(cleaned);
  } catch {
    return jsonResponse(
      { error: 'La respuesta del modelo no pudo interpretarse como JSON válido.' },
      502
    );
  }

  return jsonResponse({
    ok: true,
    model: GEMINI_MODEL,
    report: parsedReport
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Endpoint de estado para verificar si el Worker está activo (sin revelar jamás la clave)
    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        model: GEMINI_MODEL,
        configured: Boolean(env.GEMINI_API_KEY)
      });
    }

    // Endpoint privado para generación de reportes con gemini-4-hydrogen
    if (url.pathname === '/api/generate-report') {
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'Método no permitido. Usa POST.' }, 405);
      }
      return handleGenerateReport(request, env);
    }

    // Servir todos los archivos estáticos de ./public (escena 3D, CSS, JS, .ino, .hex, esquemas)
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Recurso no encontrado.', { status: 404 });
  }
};
