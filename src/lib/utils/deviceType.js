/**
 * Utilidades para clasificación y redacción técnica de equipos de radiocomunicación
 * AMÉRICA SISTEMAS DE COMUNICACIÓN SRL
 */

export const TIPOS_DISPOSITIVO = [
  'Handy / Portátil',
  'Radio Móvil / Base',
  'Repetidora / Estación Base',
  'Accesorio Suelto'
];

export const ACCESORIOS_SUELTOS_DESTINOS = [
  'Handy',
  'Radio Móvil / Base'
];

export const ACCESORIOS_SUELTOS_TIPOS = [
  'Cargador de mesa completo',
  'Base de cargador',
  'Transformador / Fuente de poder',
  'Micrófono de palma',
  'Antena',
  'Batería',
  'Otro'
];

export const CATALOGOS_ACCESORIOS_POR_TIPO = {
  'Handy / Portátil': [
    'Antena',
    'Batería',
    'Cargador de Base',
    'Clip de Cinturón',
    'Micrófono de Palma',
    'Manos Libres / PTT',
    'Eliminador de Batería',
    'Funda de Cuero',
    'Otros'
  ],
  'Radio Móvil / Base': [
    'Micrófono de Palma',
    'Cable de Alimentación DC',
    'Soporte de Montaje',
    'Antena Móvil / Base',
    'Parlante Externo',
    'Otros'
  ],
  'Repetidora / Estación Base': [
    'Cable de Alimentación AC / DC',
    'Duplexer',
    'Soporte de Rack',
    'Jumpers / Conectores RF',
    'Otros'
  ],
  'Accesorio Suelto': []
};

/**
 * Patrones conocidos para detección automática de Radios Móviles / Bases
 */
const PATRONES_MOVIL_BASE = [
  // Yaesu móviles
  /\bFTM[-_\s]?\d+/i,
  /\bFT[-_\s]?(2900|2980|1900|7900|8800|8900|2800|1802|1500)/i,
  // Motorola móviles
  /\bDGM[-_\s]?\d+/i,
  /\bDEM[-_\s]?\d+/i,
  /\bEM[-_\s]?(200|400)/i,
  /\bGM[-_\s]?(300|340|360|380|140|160|600|950)/i,
  /\bPRO[-_\s]?(3100|5100|7100)/i,
  /\bXPR[-_\s]?(4350|4550|5350|5550)/i,
  /\bCDM[-_\s]?(750|1250|1550)/i,
  /\bCM[-_\s]?(200|300)/i,
  /\bSM[-_\s]?(50|120)/i,
  /\bM[-_\s]?(120|130|208|216)/i,
  /\bMAXTRAC/i,
  // Vertex móviles
  /\bVX[-_\s]?(2100|2200|4500|4600|4100|4200|5500|6000)/i,
  // Kenwood móviles
  /\bTK[-_\s]?(7102|7160|7180|7302|7360|8102|8160|8180|8302|8360|760|762|860|862)/i,
  /\bTM[-_\s]?(271|281|471|481|V71|D710)/i,
  /\bNX[-_\s]?(700|800|720|820|3720|3820|5700|5800)/i,
  // Icom móviles
  /\bIC[-_\s]?(2200H|2300H|F5021|F6021|F5061|F6061|F110|F210|F510|F610|2730|208H|V8000)/i,
  // Hytera móviles
  /\bMD[-_\s]?(656|786|616|626|785|655)/i,
  /\bHM[-_\s]?(786|686|656)/i,
  // Palabras clave genéricas
  /\b(MOVIL|MÓVIL|MOBILE|BASE|VEHICULAR|VEHICULO)\b/i
];

/**
 * Patrones conocidos para Repetidoras / Estaciones Base
 */
const PATRONES_REPETIDORA = [
  /\bSLR[-_\s]?\d+/i,
  /\bCDR[-_\s]?(700|500)/i,
  /\bMTR[-_\s]?(2000|3000)/i,
  /\bGR[-_\s]?(1225|300|500)/i,
  /\bTKR[-_\s]?(750|850|720|820)/i,
  /\bNXR[-_\s]?(700|800|710|810)/i,
  /\bVXR[-_\s]?(7000|9000)/i,
  /\bRD[-_\s]?(986|985|625)/i,
  /\bHR[-_\s]?(1065|655)/i,
  /\b(REPETIDOR|REPETIDORA|REPEATER|ESTACION BASE|ESTACIÓN BASE)\b/i
];

/**
 * Extrae metadatos estructurados guardados en campos directos o serializados en `notas_adicionales`
 * (retrocompatible con la columna TEXT existente en `orden_equipos`).
 * @param {Object} equipo
 */
export function parseEquipoMetadata(equipo = {}) {
  const notas = typeof equipo?.notas_adicionales === 'string' ? equipo.notas_adicionales : '';
  const matchTipo = notas.match(/TIPO_DISPOSITIVO:\s*([^;\n\]]+)/i);
  const matchPara = notas.match(/ACCESORIO_PARA:\s*([^;\n\]]+)/i);
  const matchAccTipo = notas.match(/ACCESORIO_TIPO:\s*([^;\n\]]+)/i);
  const matchOmitBat = notas.match(/OMITIR_BAT_COT:\s*(true|1)/i);
  const matchOmitAnt = notas.match(/OMITIR_ANT_COT:\s*(true|1)/i);

  const rawTipo = equipo?.tipo_dispositivo || equipo?.tipoDispositivo || (matchTipo?.[1]?.trim() || '');
  const tipoDispositivo = TIPOS_DISPOSITIVO.includes(rawTipo) ? rawTipo : '';

  const accesorioPara = (equipo?.accesorio_para || equipo?.accesorioPara || matchPara?.[1] || '').trim();
  const accesorioTipo = (equipo?.accesorio_tipo || equipo?.accesorioTipo || matchAccTipo?.[1] || '').trim();

  const notasLimpias = notas
    .replace(/\[META:[^\]]+\]\s*\n?/gi, '')
    .replace(/TIPO_DISPOSITIVO:\s*[^;\n]+;?\s*/gi, '')
    .replace(/ACCESORIO_PARA:\s*[^;\n]+;?\s*/gi, '')
    .replace(/ACCESORIO_TIPO:\s*[^;\n]+;?\s*/gi, '')
    .replace(/OMITIR_BAT_COT:\s*(?:true|false|1|0);?\s*/gi, '')
    .replace(/OMITIR_ANT_COT:\s*(?:true|false|1|0);?\s*/gi, '')
    .trim();

  return {
    tipoDispositivo,
    accesorioPara,
    accesorioTipo,
    bateriaOmitidaCotizacion: Boolean(equipo?.bateria_omitida_cotizacion || matchOmitBat),
    antenaOmitidaCotizacion: Boolean(equipo?.antena_omitida_cotizacion || matchOmitAnt),
    notasLimpias
  };
}

/**
 * Serializa metadatos estructurados dentro de `notas_adicionales` preservando notas libres del técnico.
 * @param {Object} equipo
 * @returns {string}
 */
export function serializeEquipoMetadata(equipo = {}) {
  const { notasLimpias, accesorioPara, accesorioTipo, bateriaOmitidaCotizacion, antenaOmitidaCotizacion } = parseEquipoMetadata(equipo);
  const tipo = equipo?.tipo_dispositivo || equipo?.tipoDispositivo || '';
  const tags = [];

  if (tipo && TIPOS_DISPOSITIVO.includes(tipo)) {
    tags.push(`TIPO_DISPOSITIVO: ${tipo}`);
  }
  if (tipo === 'Accesorio Suelto') {
    if (accesorioPara) tags.push(`ACCESORIO_PARA: ${accesorioPara}`);
    if (accesorioTipo) tags.push(`ACCESORIO_TIPO: ${accesorioTipo}`);
  }
  if (bateriaOmitidaCotizacion) tags.push('OMITIR_BAT_COT: true');
  if (antenaOmitidaCotizacion) tags.push('OMITIR_ANT_COT: true');

  const metaHeader = tags.length > 0 ? `[META:${tags.join('; ')}]` : '';
  if (metaHeader && notasLimpias) return `${metaHeader}\n${notasLimpias}`;
  return metaHeader || notasLimpias || '';
}

/**
 * Determina el tipo de dispositivo normalizado de un equipo
 * @param {Object} equipo
 * @returns {'Handy / Portátil' | 'Radio Móvil / Base' | 'Repetidora / Estación Base' | 'Accesorio Suelto'}
 */
export function getDeviceType(equipo = {}) {
  // 1. Si viene explícito en tipo_dispositivo o tipoDispositivo
  const rawType = equipo.tipo_dispositivo || equipo.tipoDispositivo;
  if (rawType && TIPOS_DISPOSITIVO.includes(rawType)) {
    return rawType;
  }

  // 2. Si fue serializado en notas_adicionales
  if (equipo.notas_adicionales && typeof equipo.notas_adicionales === 'string') {
    const match = equipo.notas_adicionales.match(/TIPO_DISPOSITIVO:\s*([^;\n\]]+)/i);
    if (match && match[1]) {
      const parsed = match[1].trim();
      if (TIPOS_DISPOSITIVO.includes(parsed)) return parsed;
    }
  }

  // 3. Auto-detección por modelo / marca
  const modelo = String(equipo.modelo || '').trim();
  const falla = String(equipo.falla_declarada_cliente || '').trim();
  const fullText = `${equipo.marca || ''} ${modelo} ${falla}`.trim();

  for (const regex of PATRONES_REPETIDORA) {
    if (regex.test(fullText)) {
      return 'Repetidora / Estación Base';
    }
  }

  for (const regex of PATRONES_MOVIL_BASE) {
    if (regex.test(fullText)) {
      return 'Radio Móvil / Base';
    }
  }

  // Por defecto en taller de radiocomunicaciones
  return 'Handy / Portátil';
}

/**
 * Retorna el prefijo formal para títulos y redacciones
 * @param {Object|string} equipoOrType
 * @returns {string} 'Radio Móvil' | 'Handy' | 'Repetidora' | 'Accesorio'
 */
export function getDevicePrefix(equipoOrType) {
  const tipo = typeof equipoOrType === 'string' ? equipoOrType : getDeviceType(equipoOrType);
  if (tipo === 'Radio Móvil / Base') return 'Radio Móvil';
  if (tipo === 'Repetidora / Estación Base') return 'Repetidora';
  if (tipo === 'Accesorio Suelto') return 'Accesorio';
  return 'Handy';
}

/**
 * Retorna la etiqueta formateada para identificación de equipo
 * Ej: "Radio Móvil Yaesu FTM-3100", "Handy Motorola DEP450" o "Cargador de mesa completo (Para Handy) Motorola DEP-250"
 */
export function getDeviceFullLabel(equipo = {}, fallbackIdx = 1) {
  const tipo = getDeviceType(equipo);
  const marca = (equipo.marca || 'Motorola').trim();
  const modelo = (equipo.modelo || (tipo === 'Accesorio Suelto' ? '' : `Equipo #${fallbackIdx}`)).trim();

  if (tipo === 'Accesorio Suelto') {
    const meta = parseEquipoMetadata(equipo);
    const accTipo = meta.accesorioTipo || 'Accesorio';
    const paraLabel = meta.accesorioPara === 'Radio Móvil / Base' ? 'Radio Móvil' : (meta.accesorioPara || 'Handy');
    return `${accTipo} (Para ${paraLabel})${marca ? ` ${marca}` : ''}${modelo ? ` ${modelo}` : ''}`.trim();
  }

  const prefix = getDevicePrefix(equipo);
  return `${prefix} ${marca} ${modelo}`.trim();
}

/**
 * Formatea el título con serie para Sección 2, Costo del Servicio y tarjetas de equipo.
 * @param {Object} equipo
 * @param {Object} options { includeBand?: boolean }
 * @returns {string}
 */
export function formatEquipoHeaderWithSerial(equipo = {}, { includeBand = true } = {}) {
  const tipo = getDeviceType(equipo);
  const serie = (equipo.serie || equipo.numero_serie || (tipo === 'Accesorio Suelto' ? 'SIN SERIE' : 'S/N')).trim();

  if (tipo === 'Accesorio Suelto') {
    const label = getDeviceFullLabel(equipo);
    return `${label} – Serie: ${serie}`;
  }

  const prefix = getDevicePrefix(equipo);
  const marca = (equipo.marca || 'Motorola').trim();
  const modelo = (equipo.modelo || 'Radio').trim();
  const banda = (equipo.banda || 'VHF').trim();
  return includeBand
    ? `${prefix} ${marca} ${modelo} ${banda} – Serie: ${serie}`
    : `${prefix} ${marca} ${modelo} – Serie: ${serie}`;
}

/**
 * Formatea la redacción de recepción de accesorios para la Sección 1 del informe
 * @param {Object} equipo
 * @returns {string} Texto redactado con estilo formal de taller
 */
export function formatEquipmentReceptionText(equipo = {}) {
  const tipo = getDeviceType(equipo);
  const prefix = getDevicePrefix(equipo);
  const marca = (equipo.marca || 'Motorola').trim();
  const modelo = (equipo.modelo || 'Radio').trim();
  const banda = (equipo.banda || 'VHF').trim();
  const serie = (equipo.serie || equipo.numero_serie || (tipo === 'Accesorio Suelto' ? 'SIN SERIE' : 'S/N')).trim();
  const acc = equipo.accesoriosRecepcion || {};

  const fallaRaw = String(
    equipo.falla_declarada_cliente || 
    equipo.falla_reportada || 
    equipo.fallaDeclaradaCliente || 
    ''
  ).trim();
  const fallaLimpia = fallaRaw.replace(/\.+$/, '').trim();
  const fallaTxt = (fallaLimpia && !['ninguna', 'ninguno', 's/f', 'sin falla'].includes(fallaLimpia.toLowerCase()))
    ? ` (Falla reportada: ${fallaLimpia}).`
    : '';

  // Caso Especial: Accesorio Suelto (sin banda VHF/UHF ni checklist de batería/antena/clip)
  if (tipo === 'Accesorio Suelto') {
    const header = formatEquipoHeaderWithSerial(equipo, { includeBand: false });
    return `${header}.${fallaTxt ? `${fallaTxt}` : ''}`;
  }

  // Caso A: Radio Móvil / Base
  if (tipo === 'Radio Móvil / Base') {
    const micPresencia = acc['Micrófono de Palma'] || acc['Microfono de Palma'] || 'CON';
    const micConector = acc['Micrófono de Palma_conector'] || acc['Microfono de Palma_conector'];
    const cablePresencia = acc['Cable de Alimentación DC'] || acc['Cable de Alimentacion DC'] || 'CON';
    const soportePresencia = acc['Soporte de Montaje'] || 'CON';
    const otros = acc['Otros'] === 'CON' && equipo.otrosDescripcion ? `, ${equipo.otrosDescripcion}` : '';

    let accesorioDetalle = '';
    if (micPresencia === 'CON') {
      const conectorTxt = micConector ? ` (${micConector})` : '';
      if (cablePresencia === 'CON' && soportePresencia === 'CON') {
        accesorioDetalle = `Con micrófono de palma${conectorTxt} y accesorios de montaje`;
      } else if (cablePresencia === 'CON') {
        accesorioDetalle = `Con micrófono de palma${conectorTxt} y cable de alimentación DC`;
      } else if (soportePresencia === 'CON') {
        accesorioDetalle = `Con micrófono de palma${conectorTxt} y soporte de montaje`;
      } else {
        accesorioDetalle = `Con micrófono de palma${conectorTxt}`;
      }
    } else {
      if (cablePresencia === 'CON' || soportePresencia === 'CON') {
        accesorioDetalle = 'Sin micrófono de palma, con accesorios de montaje';
      } else {
        accesorioDetalle = 'Sin micrófono de palma ni cables de montaje';
      }
    }

    if (otros) accesorioDetalle += otros;

    return `${prefix} ${marca} ${modelo} ${banda} – Serie: ${serie} - ${accesorioDetalle}.${fallaTxt ? `${fallaTxt}` : ''}`;
  }

  // Caso B: Repetidora / Estación Base
  if (tipo === 'Repetidora / Estación Base') {
    const cableAC = acc['Cable de Alimentación AC / DC'] || 'CON';
    const duplexer = acc['Duplexer'] || 'CON';
    const rack = acc['Soporte de Rack'] || 'CON';
    const otros = acc['Otros'] === 'CON' && equipo.otrosDescripcion ? `, ${equipo.otrosDescripcion}` : '';

    const partes = [];
    if (cableAC === 'CON') partes.push('cable de poder');
    if (duplexer === 'CON') partes.push('duplexer');
    if (rack === 'CON') partes.push('soporte para rack');

    const accDetalle = partes.length > 0 
      ? `Con ${partes.join(', ')}` 
      : 'Sin cables ni módulos externos';

    return `${prefix} ${marca} ${modelo} ${banda} – Serie: ${serie} - ${accDetalle}${otros}.${fallaTxt ? `${fallaTxt}` : ''}`;
  }

  // Caso C: Handy / Portátil
  const bat = acc['Batería'] || acc['Bateria'] || 'CON';
  const ant = acc['Antena'] || 'CON';
  const clip = acc['Clip de Cinturón'] || acc['Clip de Cinturon'] || 'CON';
  const carg = acc['Cargador de Base'] || 'SIN';
  const mic = acc['Micrófono de Palma'] || acc['Microfono de Palma'] || 'SIN';
  const otros = acc['Otros'] === 'CON' && equipo.otrosDescripcion ? `, ${equipo.otrosDescripcion}` : '';

  const presentes = [];
  if (bat === 'CON') presentes.push('batería');
  if (ant === 'CON') presentes.push('antena');
  if (clip === 'CON') presentes.push('clip');
  if (carg === 'CON') presentes.push('cargador de base');
  if (mic === 'CON') presentes.push('micrófono de palma');

  let accDetalle = '';
  if (presentes.length >= 3) {
    accDetalle = `Con ${presentes.slice(0, -1).join(', ')} y ${presentes[presentes.length - 1]}`;
  } else if (presentes.length > 0) {
    accDetalle = `Con ${presentes.join(' y ')}`;
  } else {
    accDetalle = 'Sin accesorios (solo cuerpo de radio)';
  }

  return `${prefix} ${marca} ${modelo} ${banda} – Serie: ${serie} - ${accDetalle}${otros}.${fallaTxt ? `${fallaTxt}` : ''}`;
}

export const DEFAULT_GENERIC_SERVICE_DESCRIPTION = '(Servicio técnico, revisión general, limpieza, ajuste-calibración de parámetros y mantenimiento general)';

/**
 * Genera la descripción técnica formal del trabajo por equipo
 * incorporando fallas de placa y repuestos cotizados en Fase 2.
 * @param {Object} equipo
 * @returns {string}
 */
export function generarDescripcionServicio(equipo = {}) {
  if (equipo.no_autorizo_revision) {
    return '(El cliente no autorizo la reparación, solo se cobra el servicio de revisión y diagnostico)';
  }

  // 1. Extraer fallas registradas en Fase 2 (códigos o labels)
  const fallas = (equipo.fallas_placa || equipo.equipo_fallas || equipo.fallas || [])
    .map(f => {
      if (typeof f === 'string') return f.trim();
      return f.label || f.codigo || f.nombre || '';
    })
    .filter(Boolean);

  // 2. Extraer repuestos con reemplazo sugerido o marcados como Dañado/Roto
  const repuestos = (equipo.repuestos_cotizados || equipo.equipo_repuestos_cotizados || equipo.repuestos || [])
    .filter(r => r.se_reemplaza || r.estado_condicion === 'Dañado/Roto' || r.estado_condicion === 'Se sugiere reemplazo')
    .map(r => (typeof r === 'string' ? r : r.nombre || ''))
    .filter(Boolean);

  const intervenciones = [...new Set([...fallas, ...repuestos])];

  if (intervenciones.length > 0) {
    const detalleIntervencion = intervenciones.join(', ');
    return `(Servicio técnico, reparación/reemplazo de ${detalleIntervencion}, revisión general, limpieza, ajuste-calibración de parámetros y mantenimiento general)`;
  }

  // Si el usuario guardó un texto_diagnostico específico no genérico en Fase 2, respetarlo si no hay fallas/repuestos
  const diag = String(equipo.texto_diagnostico || '').trim();
  if (diag && diag !== DEFAULT_GENERIC_SERVICE_DESCRIPTION && !diag.startsWith('(Servicio técnico, revisión general')) {
    return diag.startsWith('(') && diag.endsWith(')') ? diag : `(${diag})`;
  }

  // Si no hubo fallas específicas registradas, usar el texto base:
  return DEFAULT_GENERIC_SERVICE_DESCRIPTION;
}

/**
 * Retorna la descripción efectiva de un equipo para presupuestos e informes.
 * Si fue editada manualmente o difiere de la genérica, se respeta la del equipo.
 * De lo contrario, se autogenera dinámicamente según fallas/repuestos.
 * @param {Object} equipo
 * @returns {string}
 */
export function getDescripcionEfectiva(equipo = {}) {
  if (!equipo) return DEFAULT_GENERIC_SERVICE_DESCRIPTION;

  if (equipo.no_autorizo_revision) {
    return '(El cliente no autorizo la reparación, solo se cobra el servicio de revisión y diagnostico)';
  }

  const descActual = String(equipo.descripcion_servicio || '').trim();

  // Si el usuario modificó manualmente el texto en Fase 3
  if (equipo.descripcion_servicio_manual && descActual) {
    return descActual;
  }

  // Si tiene un texto no vacío y NO es exactamente el texto genérico base
  const isGeneric = !descActual || 
    descActual === DEFAULT_GENERIC_SERVICE_DESCRIPTION ||
    (descActual.startsWith('(Servicio técnico, revisión general') && descActual.endsWith('mantenimiento general)'));

  if (!isGeneric) {
    return descActual;
  }

  // Si es genérico o está vacío, autogenerar según fallas y repuestos
  return generarDescripcionServicio(equipo);
}


/**
 * Construye las viñetas normalizadas de hardware y accesorios evaluados (Batería, Antena y otros repuestos)
 * cruzando recepción (`accesorios`, `accesoriosRecepcion`) y laboratorio (`repuestos`, `repuestos_cotizados`).
 * Garantiza reporte explícito de Batería (operativa con % o reemplazo con %) y Antena (desgaste/operativa o corte/reemplazo).
 * @param {Object} equipo
 * @returns {{ batteryBullet: string|null, antennaBullet: string|null, otherAccessoryBullets: string[], allBullets: string[] }}
 */
export function buildHardwareDiagnosticBullets(equipo = {}) {
  if (!equipo) {
    return { batteryBullet: null, antennaBullet: null, otherAccessoryBullets: [], allBullets: [] };
  }

  const tipo = getDeviceType(equipo);
  const accs = Array.isArray(equipo.accesorios)
    ? equipo.accesorios
    : (Array.isArray(equipo.equipo_accesorios_recepcion) ? equipo.equipo_accesorios_recepcion : []);
  const accRec = equipo.accesoriosRecepcion || {};
  const reps = Array.isArray(equipo.repuestos)
    ? equipo.repuestos
    : (Array.isArray(equipo.repuestos_cotizados)
        ? equipo.repuestos_cotizados
        : (Array.isArray(equipo.equipo_repuestos_cotizados) ? equipo.equipo_repuestos_cotizados : []));

  // 1. BATERÍA (Operativa y Degradada)
  const batAcc = accs.find(a => (a?.accesorio_nombre || a?.nombre || '').toLowerCase().includes('bater'));
  const batRep = reps.find(r => (r?.nombre || r?.descripcion || '').toLowerCase().includes('bater'));

  const batPresExplicitRaw = equipo.bateria_presencia ?? equipo.bateriaPresencia;
  const batRecObjPres = accRec['Batería'] ?? accRec['Bateria'] ?? accRec['bateria'];
  const batAccPres = batAcc?.presencia;

  const batRepForcePresent = Boolean(
    batRep && (
      batRep.se_reemplaza ||
      batRep.estado_condicion === 'Dañado/Roto' ||
      batRep.estado_condicion === 'Se sugiere reemplazo'
    )
  );
  const batRepEvaluada = Boolean(
    batRep && (batRepForcePresent || batRep.estado_condicion === 'Operativa')
  );

  let hasBattery = false;
  if (tipo === 'Accesorio Suelto') {
    hasBattery = batRepForcePresent;
  } else if (
    batPresExplicitRaw === 'SIN' ||
    equipo.bateria_estado === 'SIN_BATERIA' ||
    equipo.bateriaEstado === 'SIN_BATERIA'
  ) {
    hasBattery = batRepForcePresent;
  } else if (batAccPres === 'SIN' || batRecObjPres === 'SIN') {
    hasBattery = batPresExplicitRaw === 'CON' || batRepForcePresent;
  } else {
    hasBattery = Boolean(
      batPresExplicitRaw === 'CON' ||
      batRecObjPres === 'CON' ||
      (batAcc && (!batAcc.presencia || batAcc.presencia === 'CON')) ||
      batRepEvaluada ||
      batRep?.recibido_mostrador ||
      (equipo.bateria_porcentaje_carga !== null && equipo.bateria_porcentaje_carga !== undefined && equipo.bateria_porcentaje_carga !== '') ||
      (equipo.bateriaCarga !== null && equipo.bateriaCarga !== undefined && equipo.bateriaCarga !== '') ||
      tipo === 'Handy / Portátil'
    );
  }

  let batteryBullet = null;
  if (hasBattery) {
    const rawPctCandidates = [
      batRep?.porcentaje_carga,
      equipo.bateria_porcentaje_carga,
      equipo.bateriaCarga,
      batAcc?.bateria_porcentaje_carga,
      accRec['Batería_carga'],
      accRec['bateria_carga']
    ];
    let pctNum = null;
    for (const cand of rawPctCandidates) {
      if (cand !== null && cand !== undefined && cand !== '' && !isNaN(Number(cand))) {
        pctNum = Math.max(0, Math.min(100, parseInt(cand, 10)));
        break;
      }
    }

    const batEstadoExplicit = String(equipo.bateria_estado || equipo.bateriaEstado || '').toUpperCase();
    const isDegradedOrReplace = Boolean(
      batRep?.se_reemplaza ||
      batRep?.estado_condicion === 'Dañado/Roto' ||
      batRep?.estado_condicion === 'Se sugiere reemplazo' ||
      batEstadoExplicit === 'REEMPLAZO' ||
      (pctNum !== null && pctNum < 50)
    );

    if (isDegradedOrReplace) {
      if (pctNum !== null) {
        batteryBullet = `La batería tiene una capacidad de carga del ${pctNum}%, se debe reemplazar (se cotizará en accesorios).`;
      } else {
        batteryBullet = 'La batería se encuentra dañada/agotada, se debe reemplazar (se cotizará en accesorios).';
      }
    } else {
      if (pctNum !== null) {
        batteryBullet = `La batería tiene una capacidad de carga del ${pctNum}% y funciona con normalidad.`;
      } else {
        batteryBullet = 'La batería se encuentra operativa y funciona con normalidad.';
      }
    }
  }

  // 2. ANTENA (Operativa y Dañada/Corte)
  const antAcc = accs.find(a => (a?.accesorio_nombre || a?.nombre || '').toLowerCase().includes('anten'));
  const antRep = reps.find(r => (r?.nombre || r?.descripcion || '').toLowerCase().includes('anten'));

  const antRecObjPres = accRec['Antena'] ?? accRec['antena'];
  const antAccPres = antAcc?.presencia;

  const antRepForcePresent = Boolean(
    antRep && (
      antRep.se_reemplaza ||
      antRep.estado_condicion === 'Dañado/Roto' ||
      antRep.estado_condicion === 'Se sugiere reemplazo'
    )
  );
  const antRepEvaluada = Boolean(
    antRep && (antRepForcePresent || antRep.estado_condicion === 'Operativa')
  );

  let hasAntenna = false;
  if (tipo === 'Accesorio Suelto') {
    hasAntenna = antRepForcePresent;
  } else if (antAccPres === 'SIN' || antRecObjPres === 'SIN') {
    hasAntenna = antRepForcePresent;
  } else {
    hasAntenna = Boolean(
      antRecObjPres === 'CON' ||
      (antAcc && (!antAcc.presencia || antAcc.presencia === 'CON')) ||
      equipo.antenaEstado ||
      equipo.antena_estado ||
      antRepEvaluada ||
      antRep?.recibido_mostrador ||
      tipo === 'Handy / Portátil'
    );
  }

  let antennaBullet = null;
  if (hasAntenna) {
    const antLabCond = antRep?.estado_condicion || null;
    const antLabReemplazo = Boolean(antRep?.se_reemplaza);
    const antRecEstado = String(
      equipo.antenaEstado ||
      equipo.antena_estado ||
      antAcc?.antena_estado ||
      accRec['Antena_estado'] ||
      ''
    ).toLowerCase();

    let isAntennaDamagedOrReplace = false;
    if (antLabCond === 'Dañado/Roto' || antLabCond === 'Se sugiere reemplazo' || antLabReemplazo) {
      isAntennaDamagedOrReplace = true;
    } else if (antLabCond === 'Operativa' && !antLabReemplazo) {
      isAntennaDamagedOrReplace = false;
    } else if (
      antRecEstado.includes('reemplazo') ||
      antRecEstado.includes('dañad') ||
      antRecEstado.includes('danad') ||
      antRecEstado.includes('roto') ||
      antRecEstado.includes('corte')
    ) {
      isAntennaDamagedOrReplace = true;
    }

    if (isAntennaDamagedOrReplace) {
      antennaBullet = 'La antena presenta corte / daño físico (no operativa), se debe reemplazar (se cotizará en accesorios).';
    } else {
      antennaBullet = 'La antena presenta desgaste por uso y funciona con normalidad.';
    }
  }

  // 3. OTROS ACCESORIOS Y REPUESTOS (Cover PTT, Clip, Micrófono, etc.)
  const otherAccessoryBullets = [];
  reps.forEach(r => {
    const nombre = (r?.nombre || r?.descripcion || '').trim();
    if (!nombre) return;
    const low = nombre.toLowerCase();
    if (low.includes('bater') || low.includes('anten')) return;

    const condicion = r.estado_condicion;
    const detalleRaw = String(r.falla_detalle || '').trim();
    const detalleLower = detalleRaw.toLowerCase();
    const esDetalleRedundante = !detalleRaw ||
      detalleLower === 'se sugiere reemplazo' ||
      detalleLower === 'dañado/roto' ||
      detalleLower === 'danado/roto' ||
      detalleLower === 'desgaste operativo';

    if (r.se_reemplaza || condicion === 'Se sugiere reemplazo') {
      otherAccessoryBullets.push(
        esDetalleRedundante
          ? `Se sugiere reemplazo de ${nombre}.`
          : `Se sugiere reemplazo de ${nombre} (${detalleRaw}).`
      );
    } else if (condicion === 'Dañado/Roto') {
      otherAccessoryBullets.push(`El equipo presenta ${nombre} dañado/roto.`);
    }
  });

  const allBullets = [
    ...(batteryBullet ? [batteryBullet] : []),
    ...(antennaBullet ? [antennaBullet] : []),
    ...otherAccessoryBullets
  ];

  return {
    batteryBullet,
    antennaBullet,
    otherAccessoryBullets,
    allBullets
  };
}

/**
 * Consolida y opcionalmente agrupa accesorios/repuestos cotizados en todos los equipos de la orden,
 * separando estrictamente ítems obligatorios (Subtotal 2) de ítems opcionales.
 * @param {Array} equipos
 * @param {string} moneda
 * @param {{ agrupar?: boolean }} options
 */
export function agruparAccesoriosCotizados(equipos = [], moneda = 'BOB', { agrupar = true } = {}) {
  const rawItems = [];

  (equipos || []).forEach((eq, eqIdx) => {
    if (!eq) return;
    const meta = parseEquipoMetadata(eq);
    const reps = Array.isArray(eq.repuestos)
      ? eq.repuestos
      : (Array.isArray(eq.repuestos_cotizados)
          ? eq.repuestos_cotizados
          : (Array.isArray(eq.equipo_repuestos_cotizados) ? eq.equipo_repuestos_cotizados : []));

    const eqLabel = getDeviceFullLabel(eq, eqIdx + 1);

    reps.forEach((rep, repIdx) => {
      if (!rep || !rep.se_reemplaza) return;
      const nombre = String(rep.nombre || rep.descripcion || 'Repuesto / Accesorio').trim();
      const modeloRef = String(rep.repuesto_sugerido || rep.modelo_compatible || '').trim();
      rawItems.push({
        id: rep.id || `rep-${eqIdx}-${repIdx}`,
        equipoIdx: eqIdx,
        repIndex: repIdx,
        equipoNombre: eqLabel,
        nombre,
        modeloRef,
        cantidad: Math.max(1, parseInt(rep.cantidad, 10) || 1),
        precio: parseFloat(rep.precio) || 0,
        es_opcional: Boolean(rep.es_opcional),
        origen: rep.es_manual ? 'manual' : 'fase2'
      });
    });

    // Fallback Fase 1 solo si el ítem no existe en repuestos ni fue omitido explícitamente en Fase 3
    if (
      !meta.antenaOmitidaCotizacion &&
      eq.antenaEstado === 'REEMPLAZO' &&
      !reps.some(r => (r.nombre || r.descripcion || '').toLowerCase().includes('anten'))
    ) {
      rawItems.push({
        id: `ant-${eqIdx}`,
        equipoIdx: eqIdx,
        repIndex: -1,
        equipoNombre: eqLabel,
        nombre: `Antena ${eq.banda || 'VHF'} (${eq.antenaModelo || 'Original'})`,
        modeloRef: eq.antenaModelo || '',
        cantidad: 1,
        precio: moneda === 'USD' ? 25 : 175,
        es_opcional: true,
        origen: 'fase1'
      });
    }

    if (
      !meta.bateriaOmitidaCotizacion &&
      getDeviceType(eq) !== 'Accesorio Suelto' &&
      (eq.bateriaEstado === 'REEMPLAZO' || (eq.bateriaCarga !== null && eq.bateriaCarga !== undefined && parseInt(eq.bateriaCarga, 10) < 50)) &&
      !reps.some(r => (r.nombre || r.descripcion || '').toLowerCase().includes('bater'))
    ) {
      rawItems.push({
        id: `bat-${eqIdx}`,
        equipoIdx: eqIdx,
        repIndex: -1,
        equipoNombre: eqLabel,
        nombre: `Batería Li-Ion ${eq.bateriaModelo || 'Alta Capacidad'}`,
        modeloRef: eq.bateriaModelo || '',
        cantidad: 1,
        precio: moneda === 'USD' ? 55 : 380,
        es_opcional: false,
        origen: 'fase1'
      });
    }
  });

  if (!agrupar) {
    const todos = rawItems.map(item => ({
      ...item,
      origenItems: [item],
      equiposLabels: [item.equipoNombre],
      agrupado: false
    }));
    const obligatorios = todos.filter(i => !i.es_opcional);
    const opcionales = todos.filter(i => i.es_opcional);
    const subtotalObligatorios = obligatorios.reduce((s, i) => s + (i.cantidad * i.precio), 0);
    const subtotalOpcionales = opcionales.reduce((s, i) => s + (i.cantidad * i.precio), 0);
    return { todos, obligatorios, opcionales, subtotalObligatorios, subtotalOpcionales };
  }

  const groupMap = new Map();
  rawItems.forEach(item => {
    const normNombre = item.nombre.toLowerCase().replace(/\s+/g, ' ').trim();
    const normModelo = item.modeloRef.toLowerCase().replace(/\s+/g, ' ').trim();
    const key = `${normNombre}|${normModelo}|${Number(item.precio).toFixed(2)}|${item.es_opcional ? '1' : '0'}`;

    if (groupMap.has(key)) {
      const grp = groupMap.get(key);
      grp.cantidad += item.cantidad;
      grp.origenItems.push(item);
      if (!grp.equiposLabels.includes(item.equipoNombre)) {
        grp.equiposLabels.push(item.equipoNombre);
      }
      grp.agrupado = grp.origenItems.length > 1;
    } else {
      groupMap.set(key, {
        ...item,
        origenItems: [item],
        equiposLabels: [item.equipoNombre],
        agrupado: false
      });
    }
  });

  const todos = Array.from(groupMap.values());
  const obligatorios = todos.filter(i => !i.es_opcional);
  const opcionales = todos.filter(i => i.es_opcional);
  const subtotalObligatorios = obligatorios.reduce((s, i) => s + (i.cantidad * i.precio), 0);
  const subtotalOpcionales = opcionales.reduce((s, i) => s + (i.cantidad * i.precio), 0);

  return {
    todos,
    obligatorios,
    opcionales,
    subtotalObligatorios,
    subtotalOpcionales
  };
}

/**
 * Retorna las líneas limpias de diagnóstico técnico para un equipo en la sección 2 del informe.
 * Combina el diagnóstico electrónico principal (texto_diagnostico o fallas de placa) con las viñetas
 * obligatorias de hardware (`buildHardwareDiagnosticBullets`) sin duplicar ni omitir batería/antena.
 * @param {Object} equipo
 * @returns {string[]}
 */
export function obtenerLineasDiagnosticoEquipo(equipo = {}) {
  if (!equipo) return [];

  const {
    batteryBullet,
    antennaBullet,
    otherAccessoryBullets
  } = buildHardwareDiagnosticBullets(equipo);

  // 1. Obtener líneas principales (redactadas en texto_diagnostico o autogeneradas desde fallas)
  const textoManual = String(equipo.texto_diagnostico || '').trim();
  let baseLines = [];

  if (textoManual.length > 0) {
    baseLines = textoManual
      .split('\n')
      .map(line => line.trim().replace(/^[-–—•*\s]+/, '').trim())
      .filter(line => line.length > 0);
  }

  if (baseLines.length === 0) {
    const fallas = (equipo.fallas_placa || equipo.equipo_fallas || equipo.fallas || [])
      .map(f => {
        if (typeof f === 'string') return f.trim();
        return f.label || f.descripcion || f.nombre || '';
      })
      .filter(Boolean);

    if (fallas.length === 1) {
      baseLines.push(
        `El equipo presenta falla en ${fallas[0].toLowerCase()}, requiere ajuste-calibración de parámetros, limpieza y mantenimiento general.`
      );
    } else if (fallas.length > 1) {
      baseLines.push(
        `El equipo presenta fallas en: ${fallas.map(f => f.toLowerCase()).join(', ')}, requiere ajuste-calibración de parámetros, limpieza y mantenimiento general.`
      );
    } else {
      baseLines.push(
        'Revisión técnica general, pruebas de transmisión/recepción operativas y mantenimiento preventivo.'
      );
    }
  }

  // 2. Normalizar / reemplazar viñetas automáticas de batería o antena para evitar duplicación
  const isAutoBatteryLine = (line) =>
    /^(la\s+)?bater[ií]a\s+(tiene\s+una\s+capacidad|se\s+encuentra\s+(operativa|dañada|danada))/i.test(line);

  const isAutoAntennaLine = (line) =>
    /^(la\s+)?antena\s+(funciona\s+con\s+normalidad|dañada\/rota|danada\/rota|presenta\s+(desgaste|corte))/i.test(line);

  const finalLines = [];
  let batteryHandled = false;
  let antennaHandled = false;

  baseLines.forEach(line => {
    if (isAutoBatteryLine(line)) {
      if (batteryBullet && !batteryHandled) {
        finalLines.push(batteryBullet);
        batteryHandled = true;
      }
      return;
    }

    if (isAutoAntennaLine(line)) {
      if (antennaBullet && !antennaHandled) {
        finalLines.push(antennaBullet);
        antennaHandled = true;
      }
      return;
    }

    if (/\bbater[ií]a\b/i.test(line)) {
      batteryHandled = true;
    }
    if (/\bantena\b/i.test(line)) {
      antennaHandled = true;
    }

    finalLines.push(line);
  });

  // 3. Garantizar que batería y antena aparezcan si el equipo ingresó con ellas
  if (batteryBullet && !batteryHandled) {
    finalLines.push(batteryBullet);
  }
  if (antennaBullet && !antennaHandled) {
    finalLines.push(antennaBullet);
  }

  // 4. Garantizar otros accesorios dañados / con reemplazo sugerido sin duplicar
  otherAccessoryBullets.forEach(bullet => {
    const normBullet = bullet.toLowerCase();
    const alreadyExists = finalLines.some(l => l.toLowerCase() === normBullet);
    if (!alreadyExists) {
      const matchNombre = bullet.match(/(?:reemplazo de|el equipo presenta)\s+(.+?)\s*(?:\(|dañado\/roto\.?$)/i);
      const accNameLow = matchNombre && matchNombre[1] ? matchNombre[1].trim().toLowerCase() : '';
      const hasAccMention = accNameLow && finalLines.some(l => l.toLowerCase().includes(accNameLow));
      if (!hasAccMention) {
        finalLines.push(bullet);
      }
    }
  });

  return finalLines;
}

/**
 * Retorna el texto unificado de diagnóstico técnico para un equipo (sección 2).
 * @param {Object} equipo
 * @returns {string}
 */
export function obtenerTextoDiagnosticoEquipo(equipo = {}) {
  const lineas = obtenerLineasDiagnosticoEquipo(equipo);
  return lineas.join('\n');
}
