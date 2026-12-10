"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Cpu, 
  Mic, 
  MicOff, 
  Plus, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Sparkles, 
  Check, 
  Camera, 
  Search, 
  X, 
  FileText, 
  ShieldCheck, 
  Loader2,
  Maximize2,
  ExternalLink,
  Eye,
  Smartphone,
  ZoomIn,
  ZoomOut,
  Zap,
  Battery,
  BatteryCharging,
  BatteryWarning,
  AlertTriangle
} from 'lucide-react';
import QrMobileModal from '@/components/modals/QrMobileModal';
import ImageCropModal from '@/components/modals/ImageCropModal';
import RepuestoCombobox from '@/components/common/RepuestoCombobox';
import { OrdersService } from '@/lib/services/orders.service';
import { generarDescripcionServicio, buildHardwareDiagnosticBullets, getDeviceType, parseEquipoMetadata, serializeEquipoMetadata } from '@/lib/utils/deviceType';

// Lista de los 10 accesorios estándar requeridos
const ACCESORIOS_DEFAULT = [
  'Antena',
  'Batería',
  'Cargador completo',
  'Clip de cinturón',
  'Micrófono externo',
  'Adaptador',
  'Base de cargador',
  'Micrófono de radio',
  'Cable de alimentación',
  'Fuente de poder'
];

const CATEGORIAS_FALLAS = [
  { id: 'TODAS', label: 'Todas' },
  { id: 'TX', label: 'TX (Transmisión)' },
  { id: 'RX', label: 'RX (Recepción)' },
  { id: 'AUDIO', label: 'Audio & Micro' },
  { id: 'ALIMENTACION', label: 'Alimentación' },
  { id: 'LOGICA', label: 'Lógica & Display' },
  { id: 'CHASIS', label: 'Chasis & Conectores' },
];

const FALLAS_PLACA_PREDEFINIDAS = [
  // TX
  { codigo: 'ETAPA_TX', categoria: 'TX', label: 'Etapa TX Inoperativa', descripcion: 'Circuito transmisor sin emisión de portadora RF' },
  { codigo: 'MODULO_POTENCIA', categoria: 'TX', label: 'Módulo P.A. Degradado', descripcion: 'Potencia baja (<1.5 Watts) o transistores finales dañados' },
  { codigo: 'FRECUENCIA_DESPLAZADA', categoria: 'TX', label: 'Frecuencia Desplazada', descripcion: 'Oscilador descalibrado, error de frecuencia > 500 Hz' },
  { codigo: 'DISTORSION_TX', categoria: 'TX', label: 'Modulación TX Distorsionada', descripcion: 'Audio recortado o sobremodulación por desviador defectuoso' },
  { codigo: 'PTT_SWITCH', categoria: 'TX', label: 'Pulsador PTT Roto', descripcion: 'Microswitch lateral no conmuta a transmisión' },

  // RX
  { codigo: 'ETAPA_RX', categoria: 'RX', label: 'Etapa RX Sorda / Débil', descripcion: 'Sensibilidad degradada, no recibe señales lejanas' },
  { codigo: 'SQUELCH_ABIERTO', categoria: 'RX', label: 'Squelch Abierto Permanente', descripcion: 'Ruido blanco constante sin silenciamiento' },
  { codigo: 'DIODO_RX', categoria: 'RX', label: 'Diodo PIN RX en Corto', descripcion: 'Diodo de conmutación quemado por exceso de RF' },
  { codigo: 'FILTRO_FI', categoria: 'RX', label: 'Filtro FI Descalibrado', descripcion: 'Filtro cerámico de 455 kHz cristalizado con pérdida' },

  // Audio
  { codigo: 'CHIP_AUDIO', categoria: 'AUDIO', label: 'Amplificador Audio Mudo', descripcion: 'Sin salida al altavoz, chip BTL o capacitor en corto' },
  { codigo: 'PARLANTE_ROTO', categoria: 'AUDIO', label: 'Cono de Parlante Roto', descripcion: 'Membrana perforada o bobina abierta / raspando' },
  { codigo: 'MIC_INTERNO', categoria: 'AUDIO', label: 'Micrófono Electret Inoperativo', descripcion: 'Cápsula de micrófono interno muda o con falso contacto' },
  { codigo: 'POTENCIOMETRO_VOL', categoria: 'AUDIO', label: 'Potenciómetro Volumen Falso', descripcion: 'Pistas resistivas desgastadas o eje quebrado' },
  { codigo: 'SELECTOR_CANALES', categoria: 'AUDIO', label: 'Selector Canales Desgastado', descripcion: 'Encoder rotativo salta canales o gira libre' },

  // Alimentación
  { codigo: 'NO_ENCIENDE', categoria: 'ALIMENTACION', label: 'Equipo No Enciende', descripcion: 'Consumo cero o cortocircuito directo en fuente DC' },
  { codigo: 'BORNES_BATERIA', categoria: 'ALIMENTACION', label: 'Terminales Batería Sulfatados', descripcion: 'Contactos dorados deformados o con corrosión' },
  { codigo: 'SE_APAGA_PTT', categoria: 'ALIMENTACION', label: 'Se Apaga al Transmitir', descripcion: 'Caída brusca de voltaje por alta resistencia interna' },

  // Lógica
  { codigo: 'PANTALLA_LCD', categoria: 'LOGICA', label: 'Display LCD Roto', descripcion: 'Segmentos faltantes o cristal líquido derramado' },
  { codigo: 'FIRMWARE_CODEPLUG', categoria: 'LOGICA', label: 'Corrupción de Codeplug', descripcion: 'Error de memoria EEPROM o microcontrolador bloqueado' },

  // Chasis & Conectores
  { codigo: 'ENTRADA_HUMEDAD', categoria: 'CHASIS', label: 'Ingreso Humedad / Sulfato', descripcion: 'Placa con óxido de cobre y residuos minerales' },
  { codigo: 'CONECTOR_SMA', categoria: 'CHASIS', label: 'Conector Antena Quebrado', descripcion: 'Pin central SMA o rosca arrancada de la placa' },
  { codigo: 'CARCASA_FRACTURADA', categoria: 'CHASIS', label: 'Carcasa Frontal Rajada', descripcion: 'Sellos de protección IP54/IP67 comprometidos' }
];

// Generador e inicializador de los 10 accesorios estándar + extras
const inicializarEvaluacionAccesorios = (equipoActual = {}) => {
  const accsRecepcion = equipoActual.accesoriosRecepcion || {};
  const accsArray = Array.isArray(equipoActual.accesorios)
    ? equipoActual.accesorios
    : (Array.isArray(equipoActual.equipo_accesorios_recepcion) ? equipoActual.equipo_accesorios_recepcion : []);
  const repuestosGuardados = equipoActual.repuestos || equipoActual.repuestos_cotizados || equipoActual.equipo_repuestos_cotizados || [];
  const tipoDispositivo = getDeviceType(equipoActual);

  const mapaGuardados = new Map();
  repuestosGuardados.forEach(r => {
    if (r.nombre) {
      mapaGuardados.set(r.nombre.trim().toLowerCase(), r);
    }
  });

  const batAccRow = accsArray.find(a => (a?.accesorio_nombre || a?.nombre || '').toLowerCase().includes('bater'));
  const antAccRow = accsArray.find(a => (a?.accesorio_nombre || a?.nombre || '').toLowerCase().includes('anten'));

  const resultado = [];

  ACCESORIOS_DEFAULT.forEach((nombre, idx) => {
    const key = nombre.trim().toLowerCase();
    const isBateria = key.includes('bater');
    const isAntena = key.includes('anten');
    const guardado = mapaGuardados.get(key);

    // Verificar si vino con el radio según recepción (cruzando objeto accesoriosRecepcion y array accesorios)
    let recibidoEnMostrador = false;
    let marcadoSinEnRecepcion = false;

    for (const [recKey, val] of Object.entries(accsRecepcion)) {
      const rkLow = recKey.toLowerCase();
      if (!rkLow.includes('_') && (rkLow.includes(key) || key.includes(rkLow))) {
        if (val === 'CON') recibidoEnMostrador = true;
        if (val === 'SIN') marcadoSinEnRecepcion = true;
      }
    }

    for (const accRow of accsArray) {
      const aNom = (accRow?.accesorio_nombre || accRow?.nombre || '').toLowerCase();
      if (aNom && (aNom.includes(key) || key.includes(aNom))) {
        if (accRow.presencia === 'SIN') marcadoSinEnRecepcion = true;
        else if (!accRow.presencia || accRow.presencia === 'CON') recibidoEnMostrador = true;
      }
    }

    if (isBateria) {
      const batPresExp = equipoActual.bateriaPresencia || equipoActual.bateria_presencia;
      if (batPresExp === 'CON') {
        recibidoEnMostrador = true;
        marcadoSinEnRecepcion = false;
      } else if (batPresExp === 'SIN') {
        recibidoEnMostrador = false;
        marcadoSinEnRecepcion = true;
      } else if (tipoDispositivo === 'Handy / Portátil' && !marcadoSinEnRecepcion) {
        recibidoEnMostrador = true;
      }
    }

    if (isAntena && tipoDispositivo === 'Handy / Portátil' && !marcadoSinEnRecepcion) {
      recibidoEnMostrador = true;
    }

    const rawBatPct = guardado?.porcentaje_carga !== undefined && guardado?.porcentaje_carga !== null
      ? guardado.porcentaje_carga
      : (equipoActual.bateriaCarga !== undefined && equipoActual.bateriaCarga !== null
          ? equipoActual.bateriaCarga
          : (equipoActual.bateria_porcentaje_carga !== undefined && equipoActual.bateria_porcentaje_carga !== null
              ? equipoActual.bateria_porcentaje_carga
              : (batAccRow?.bateria_porcentaje_carga !== undefined && batAccRow?.bateria_porcentaje_carga !== null
                  ? batAccRow.bateria_porcentaje_carga
                  : 80)));
    const parsedBatPct = parseInt(rawBatPct, 10) >= 0 ? parseInt(rawBatPct, 10) : 80;

    if (guardado) {
      let seReemplaza = Boolean(guardado.se_reemplaza);
      let estadoCond = guardado.estado_condicion || (seReemplaza ? 'Se sugiere reemplazo' : null);

      // Si no vino en mostrador y la BD solo guardó default 'Operativa' sin reemplazo, mantener null
      if (!recibidoEnMostrador && !seReemplaza && estadoCond === 'Operativa') {
        estadoCond = null;
      }

      if (isAntena) {
        if (estadoCond === 'Dañado/Roto' || estadoCond === 'Se sugiere reemplazo' || seReemplaza) {
          seReemplaza = true;
          estadoCond = estadoCond || 'Dañado/Roto';
        } else if (recibidoEnMostrador) {
          const antRecRaw = String(equipoActual.antenaEstado || equipoActual.antena_estado || antAccRow?.antena_estado || accsRecepcion['Antena_estado'] || '').toLowerCase();
          if (!estadoCond && (antRecRaw.includes('reemplazo') || antRecRaw.includes('dañad') || antRecRaw.includes('roto'))) {
            estadoCond = 'Dañado/Roto';
            seReemplaza = true;
          } else {
            estadoCond = estadoCond || 'Operativa';
          }
        }
      }

      if (isBateria && recibidoEnMostrador) {
        const batNecesitaCambio = seReemplaza || estadoCond === 'Dañado/Roto' || estadoCond === 'Se sugiere reemplazo' || parsedBatPct < 50;
        seReemplaza = batNecesitaCambio;
        estadoCond = batNecesitaCambio ? (estadoCond === 'Dañado/Roto' ? 'Dañado/Roto' : 'Se sugiere reemplazo') : 'Operativa';
      }

      resultado.push({
        ...guardado,
        id: guardado.id || `acc-std-${idx}`,
        nombre: guardado.nombre || nombre,
        estado_condicion: estadoCond,
        se_reemplaza: seReemplaza,
        porcentaje_carga: isBateria ? parsedBatPct : null,
        falla_detalle: guardado.falla_detalle || '',
        repuesto_sugerido: guardado.repuesto_sugerido || `${nombre} Original`,
        cantidad: guardado.cantidad || 1,
        precio: guardado.precio !== undefined ? guardado.precio : (isBateria ? 280 : (isAntena ? 90 : 50)),
        es_manual: false,
        recibido_mostrador: recibidoEnMostrador
      });
      mapaGuardados.delete(key);
    } else {
      let defaultCond = null;
      let defaultReemplaza = false;

      if (isBateria && recibidoEnMostrador) {
        defaultReemplaza = equipoActual.bateriaEstado === 'REEMPLAZO' || equipoActual.bateria_estado === 'REEMPLAZO' || parsedBatPct < 50;
        defaultCond = defaultReemplaza ? 'Se sugiere reemplazo' : 'Operativa';
      } else if (isAntena && recibidoEnMostrador) {
        const antRecRaw = String(equipoActual.antenaEstado || equipoActual.antena_estado || antAccRow?.antena_estado || accsRecepcion['Antena_estado'] || '').toLowerCase();
        if (antRecRaw.includes('reemplazo') || antRecRaw.includes('dañad') || antRecRaw.includes('roto')) {
          defaultCond = 'Dañado/Roto';
          defaultReemplaza = true;
        } else {
          defaultCond = 'Operativa';
          defaultReemplaza = false;
        }
      }

      resultado.push({
        id: `acc-std-${idx}`,
        nombre: nombre,
        estado_condicion: defaultCond,
        se_reemplaza: defaultReemplaza,
        porcentaje_carga: isBateria ? parsedBatPct : null,
        falla_detalle: '',
        repuesto_sugerido: `${nombre} Original`,
        cantidad: 1,
        precio: isBateria ? 280 : (isAntena ? 90 : (key.includes('cargador') ? 180 : 50)),
        es_manual: false,
        recibido_mostrador: recibidoEnMostrador
      });
    }
  });

  // Conservar repuestos manuales adicionales previamente guardados
  mapaGuardados.forEach((guardado, key) => {
    resultado.push({
      ...guardado,
      id: guardado.id || `manual-${Date.now()}-${key}`,
      es_manual: true
    });
  });

  return resultado;
};

export default function Step2Diagnosis({ 
  equipo = {}, 
  moneda = 'BOB', 
  tasaCambio = 6.96,
  onSave, 
  onChange,
  isLoading = false,
  hidePrices = true,
  readOnly = false
}) {
  // 1. Procedencia del Servicio (Aceptada / Rechazada)
  const [reparacionRechazada, setReparacionRechazada] = useState(Boolean(equipo.reparacion_rechazada));
  const [motivoRechazo, setMotivoRechazo] = useState(equipo.motivo_rechazo || '');

  // --- Módulo Dedicado: Evaluación de Batería en Laboratorio ---
  const accsRecepcion = equipo.accesoriosRecepcion || {};
  const batAccRecepcion = (Array.isArray(equipo.accesorios) ? equipo.accesorios.find(a => (a.accesorio_nombre || '').toLowerCase().includes('bater')) : null);
  
  const isAccSueltoInit = getDeviceType(equipo) === 'Accesorio Suelto';
  const initialPresencia = isAccSueltoInit
    ? 'SIN'
    : (equipo.bateriaPresencia || equipo.bateria_presencia || (
        accsRecepcion['Batería'] || accsRecepcion['Bateria'] || accsRecepcion['bateria'] ||
        (batAccRecepcion ? (batAccRecepcion.presencia || 'CON') : 'CON')
      ));

  const initialModelo = equipo.bateriaModelo || equipo.bateria_modelo || 
    accsRecepcion['Batería_modelo'] || accsRecepcion['bateria_modelo'] ||
    batAccRecepcion?.bateria_modelo || '';

  const initialSerie = equipo.bateriaSerie || equipo.bateria_serie || 
    accsRecepcion['Batería_lote'] || accsRecepcion['bateria_lote'] ||
    batAccRecepcion?.bateria_serie || '';

  const batRepuesto = (equipo.repuestos || []).find(r => (r.nombre || '').toLowerCase().includes('bater'));
  const rawPorcentaje = batRepuesto?.porcentaje_carga !== undefined && batRepuesto?.porcentaje_carga !== null
    ? batRepuesto.porcentaje_carga
    : (equipo.bateriaCarga !== undefined && equipo.bateriaCarga !== null
        ? equipo.bateriaCarga
        : (equipo.bateria_porcentaje_carga !== undefined && equipo.bateria_porcentaje_carga !== null
            ? equipo.bateria_porcentaje_carga
            : (batAccRecepcion?.bateria_porcentaje_carga !== undefined && batAccRecepcion?.bateria_porcentaje_carga !== null
                ? batAccRecepcion.bateria_porcentaje_carga
                : (accsRecepcion['Batería_carga'] !== undefined ? accsRecepcion['Batería_carga'] : 80))));

  const initialPorcentaje = parseInt(rawPorcentaje, 10) >= 0 ? parseInt(rawPorcentaje, 10) : 80;

  const initialReemplazo = Boolean(
    batRepuesto
      ? (batRepuesto.se_reemplaza || initialPorcentaje < 50)
      : (equipo.bateriaEstado === 'REEMPLAZO' || equipo.bateria_estado === 'REEMPLAZO' || initialPorcentaje < 50)
  );

  const [bateriaPresencia, setBateriaPresencia] = useState(initialPresencia);
  const [bateriaModelo, setBateriaModelo] = useState(initialModelo);
  const [bateriaSerie, setBateriaSerie] = useState(initialSerie);
  const [bateriaPorcentaje, setBateriaPorcentaje] = useState(initialPorcentaje);
  const [bateriaRecomendarReemplazo, setBateriaRecomendarReemplazo] = useState(initialReemplazo);

  // 2. Accesorios Pre-Cargados y Evaluación Técnica
  const [repuestos, setRepuestos] = useState(() => inicializarEvaluacionAccesorios(equipo));

  // 3. Fallas de Placa con Buscador y Filtro por Categoría
  const [fallasCatalogo, setFallasCatalogo] = useState(FALLAS_PLACA_PREDEFINIDAS);
  const [fallasSeleccionadas, setFallasSeleccionadas] = useState(equipo.fallas || []);
  const [busquedaFalla, setBusquedaFalla] = useState('');
  const [categoriaFallaActiva, setCategoriaFallaActiva] = useState('TODAS');
  const [showAddFaultModal, setShowAddFaultModal] = useState(false);
  const [nuevaFalla, setNuevaFalla] = useState({ label: '', categoria: 'TX', descripcion: '', guardarEnCatalogo: true });

  // 4. Modal de Código QR para Fotos con Celular y Galería
  const [showQrModal, setShowQrModal] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [imagenesInternas, setImagenesInternas] = useState(
    (Array.isArray(equipo.imagenesInternas) && equipo.imagenesInternas.length > 0)
      ? equipo.imagenesInternas
      : (Array.isArray(equipo.imagenesDiagnostico) && equipo.imagenesDiagnostico.length > 0
          ? equipo.imagenesDiagnostico
          : [])
  );
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState(null);

  // Escuchar tecla Esc para cerrar el Lightbox
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxImage(null);
        setZoomLevel(1);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, []);

  // 1. Fotos de Ingreso (Recepción) [Modo Lectura]
  const fotosRecepcion = useMemo(() => {
    const list = [];
    const seenUrls = new Set();
    const pushFoto = (f, idx) => {
      if (!f) return;
      const url = typeof f === 'string' ? f : (f.url || f.url_archivo || f.dataUrl || f.preview || '');
      if (!url || seenUrls.has(url)) return;
      seenUrls.add(url);
      list.push({
        id: f.id || `rec-${idx}`,
        url,
        url_archivo: url,
        name: f.name || f.nombre_archivo || `Foto Ingreso #${list.length + 1}`,
        etapa: 'RECEPCION'
      });
    };

    if (Array.isArray(equipo.imagenesRecepcion) && equipo.imagenesRecepcion.length > 0) {
      equipo.imagenesRecepcion.forEach(pushFoto);
    } else if (Array.isArray(equipo.imagenes) && equipo.imagenes.length > 0) {
      equipo.imagenes
        .filter(f => {
          const et = String(f?.etapa || '').toUpperCase();
          return et !== 'DIAGNOSTICO' && et !== 'INTERNA' && et !== 'INTERNO';
        })
        .forEach(pushFoto);
    }

    if (Array.isArray(equipo.evidencias) && equipo.evidencias.length > 0) {
      equipo.evidencias
        .filter(f => {
          const et = String(f?.etapa || '').toUpperCase();
          return et === 'RECEPCION' || (!et && !seenUrls.has(f.url_archivo || f.url));
        })
        .forEach(pushFoto);
    }

    return list;
  }, [equipo.imagenesRecepcion, equipo.imagenes, equipo.evidencias]);

  // Procesador unificado de fotos de daños / laboratorio con compresión WebP
  const procesarFotosDiagnostico = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    setIsOptimizing(true);
    const safetyTimer = setTimeout(() => {
      setIsOptimizing(false);
    }, 15000);

    try {
      const { compressToSafeEvidence } = await import('@/lib/utils/imageCompressor');
      const nuevasFotos = [];

      for (const file of Array.from(fileList)) {
        try {
          const safeImg = await compressToSafeEvidence(file, {
            etapa: 'DIAGNOSTICO',
            name: file.name || `diag-${Date.now()}.webp`,
            equipoId: equipo?.id,
            ordenId: equipo?.orden_id
          });
          if (safeImg) {
            nuevasFotos.push(safeImg);
          }
        } catch (fErr) {
          console.warn('Error comprimiendo foto de diagnóstico:', fErr);
        }
      }

      if (nuevasFotos.length > 0) {
        setImagenesInternas((prev) => [...prev, ...nuevasFotos]);
      }
    } catch (err) {
      console.error('Error optimizando evidencias de diagnóstico:', err);
      alert('Error al optimizar evidencias: ' + (err.message || 'Error desconocido'));
    } finally {
      clearTimeout(safetyTimer);
      setIsOptimizing(false);
    }
  };

  // Sincronizar inmediatamente evidencias de diagnóstico cuando cargan del backend
  useEffect(() => {
    const list = (Array.isArray(equipo.imagenesInternas) && equipo.imagenesInternas.length > 0)
      ? equipo.imagenesInternas
      : (Array.isArray(equipo.imagenesDiagnostico) && equipo.imagenesDiagnostico.length > 0
          ? equipo.imagenesDiagnostico
          : (Array.isArray(equipo.evidencias)
              ? equipo.evidencias
                  .filter(ev => String(ev.etapa || '').toUpperCase() === 'DIAGNOSTICO')
                  .map(ev => ({ id: ev.id, url: ev.url_archivo, url_archivo: ev.url_archivo, name: ev.nombre_archivo, etapa: 'DIAGNOSTICO' }))
              : []));

    if (list && list.length > 0) {
      setImagenesInternas(list);
    }
  }, [equipo?.id, equipo?.imagenesInternas, equipo?.imagenesDiagnostico, equipo?.evidencias]);

  const handleCropComplete = async (croppedBlob) => {
    setCropModalOpen(false);
    setIsOptimizing(true);
    const safetyTimer = setTimeout(() => {
      setIsOptimizing(false);
    }, 15000);

    try {
      const { compressToSafeEvidence } = await import('@/lib/utils/imageCompressor');
      const safeImg = await compressToSafeEvidence(croppedBlob, {
        etapa: 'DIAGNOSTICO',
        name: `diag-${Date.now()}.webp`,
        equipoId: equipo?.id,
        ordenId: equipo?.orden_id
      });
      if (safeImg) {
        setImagenesInternas((prev) => [...prev, safeImg]);
      }
    } catch (err) {
      console.error('Error procesando imagen recortada en diagnóstico:', err);
      alert('Error al procesar foto recortada: ' + (err.message || 'Error desconocido'));
    } finally {
      clearTimeout(safetyTimer);
      setIsOptimizing(false);
    }
  };

  // Generador automático de texto técnico basado en fallas y repuestos (usa el helper único compartido)
  const sintetizarTextoTecnico = (
    fallas,
    repuestosList,
    pctBateriaOverride,
    presBateriaOverride,
    reemplazoBatOverride
  ) => {
    const lineas = [];

    if (!fallas || fallas.length === 0) {
      lineas.push('- El equipo presenta desgaste por uso operativo, requiere ajuste-calibración de parámetros, limpieza y mantenimiento general.');
    } else if (fallas.length === 1) {
      const fName = (fallas[0].label || fallas[0].descripcion || 'componente de placa').toLowerCase();
      lineas.push(`- El equipo presenta falla en ${fName}, requiere ajuste-calibración de parámetros, limpieza y mantenimiento general.`);
    } else {
      const lista = fallas.map(f => (f.label || f.descripcion || 'componente de placa').toLowerCase()).join(', ');
      lineas.push(`- El equipo presenta fallas en: ${lista}, requiere ajuste-calibración de parámetros, limpieza y mantenimiento general.`);
    }

    const effPresencia = presBateriaOverride !== undefined ? presBateriaOverride : bateriaPresencia;
    const effPct = pctBateriaOverride !== undefined && pctBateriaOverride !== null ? pctBateriaOverride : bateriaPorcentaje;
    const effReemplazoBat = reemplazoBatOverride !== undefined ? reemplazoBatOverride : bateriaRecomendarReemplazo;

    const { allBullets } = buildHardwareDiagnosticBullets({
      ...equipo,
      repuestos: repuestosList || [],
      bateria_presencia: effPresencia,
      bateriaPresencia: effPresencia,
      bateria_porcentaje_carga: effPresencia === 'CON' ? effPct : null,
      bateriaCarga: effPresencia === 'CON' ? effPct : null,
      bateria_estado: effPresencia === 'CON' ? (effReemplazoBat ? 'REEMPLAZO' : 'OPERATIVA') : 'SIN_BATERIA',
      bateriaEstado: effPresencia === 'CON' ? (effReemplazoBat ? 'REEMPLAZO' : 'OPERATIVA') : 'SIN_BATERIA'
    });

    allBullets.forEach(bullet => {
      lineas.push(`- ${bullet}`);
    });

    return lineas.join('\n');
  };

  // 5. Dictado por Voz y Redacción Oficial
  const [textoDiagnostico, setTextoDiagnostico] = useState(() => {
    const existente = String(equipo.texto_diagnostico || '').trim();
    if (existente) return equipo.texto_diagnostico;
    return sintetizarTextoTecnico(fallasSeleccionadas, repuestos);
  });
  const [notasAdicionales, setNotasAdicionales] = useState(() => parseEquipoMetadata(equipo).notasLimpias);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  // Cargar catálogo de fallas desde API
  useEffect(() => {
    let isMounted = true;
    fetch('/api/catalogs/faults')
      .then(r => r.json())
      .then(json => {
        if (isMounted && json.success && Array.isArray(json.data) && json.data.length > 0) {
          setFallasCatalogo(json.data);
        }
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, []);

  // Web Speech API
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.lang = 'es-BO';
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
          }
          setTextoDiagnostico((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
        };

        recognition.onerror = () => setIsListening(false);
        recognition.onend = () => setIsListening(false);
        recognitionRef.current = recognition;
      }
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Tu navegador no soporta Web Speech API para dictado por voz.');
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const aplicarPlantilla = (texto) => {
    setTextoDiagnostico((prev) => prev ? `${prev.trim()}. ${texto}` : texto);
  };

  // Actualizador centralizado del Módulo de Batería con sincronización de repuestos y texto
  const handleActualizarBateria = (nuevosValores = {}) => {
    const nextPresencia = nuevosValores.presencia !== undefined ? nuevosValores.presencia : bateriaPresencia;
    const nextModelo = nuevosValores.modelo !== undefined ? nuevosValores.modelo : bateriaModelo;
    const nextSerie = nuevosValores.serie !== undefined ? nuevosValores.serie : bateriaSerie;
    let nextPct = nuevosValores.porcentaje !== undefined ? nuevosValores.porcentaje : bateriaPorcentaje;
    if (nextPct !== null && nextPct !== undefined && nextPct !== '') {
      nextPct = Math.max(0, Math.min(100, parseInt(nextPct, 10) || 0));
    } else if (nextPct === '') {
      nextPct = 0;
    }

    let nextReemplazo = nuevosValores.recomendarReemplazo !== undefined
      ? Boolean(nuevosValores.recomendarReemplazo)
      : (nuevosValores.porcentaje !== undefined ? (nextPct < 50) : bateriaRecomendarReemplazo);

    if (nextPresencia === 'SIN') {
      nextReemplazo = false;
    }

    if (nuevosValores.presencia !== undefined) setBateriaPresencia(nextPresencia);
    if (nuevosValores.modelo !== undefined) setBateriaModelo(nextModelo);
    if (nuevosValores.serie !== undefined) setBateriaSerie(nextSerie);
    if (nuevosValores.porcentaje !== undefined) setBateriaPorcentaje(nextPct);
    if (nuevosValores.recomendarReemplazo !== undefined || nuevosValores.porcentaje !== undefined || nuevosValores.presencia !== undefined) {
      setBateriaRecomendarReemplazo(nextReemplazo);
    }

    setRepuestos(prev => {
      const updated = [...prev];
      let batIndex = updated.findIndex(r => (r.nombre || '').toLowerCase().includes('bater'));
      
      const batData = {
        id: batIndex >= 0 ? updated[batIndex].id : 'acc-std-1',
        nombre: 'Batería',
        estado_condicion: nextPresencia === 'SIN' ? null : (nextReemplazo ? 'Se sugiere reemplazo' : 'Operativa'),
        se_reemplaza: nextPresencia === 'CON' && nextReemplazo,
        porcentaje_carga: nextPresencia === 'CON' ? nextPct : null,
        falla_detalle: nextReemplazo ? `Capacidad remanente del ${nextPct}% (requiere cambio)` : '',
        repuesto_sugerido: nextModelo ? `Batería ${nextModelo}` : 'Batería Original',
        cantidad: 1,
        precio: (batIndex >= 0 && updated[batIndex]?.precio) ? updated[batIndex].precio : 280,
        es_manual: false,
        recibido_mostrador: nextPresencia === 'CON'
      };

      if (batIndex >= 0) {
        updated[batIndex] = { ...updated[batIndex], ...batData };
      } else {
        updated.splice(1, 0, batData);
      }

      const nuevoTexto = sintetizarTextoTecnico(fallasSeleccionadas, updated, nextPct, nextPresencia, nextReemplazo);
      setTextoDiagnostico(nuevoTexto);

      return updated;
    });
  };

  // Helper sintetizador ya declarado antes de textoDiagnostico para inicialización limpia sin efectos secundarios

  const handleAgregarRepuestoCatalogo = (item) => {
    const nuevo = {
      id: `rep-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      nombre: item.nombre,
      estado_condicion: 'Se sugiere reemplazo',
      se_reemplaza: true,
      porcentaje_carga: item.nombre.toLowerCase().includes('bater') ? 100 : null,
      falla_detalle: `Reemplazo recomendado (${item.categoria || 'Repuesto'})`,
      repuesto_sugerido: item.nombre,
      cantidad: 1,
      precio: item.precioCalculado || (moneda === 'USD' ? item.precio_usd : item.precio_bs),
      es_manual: true,
      recibido_mostrador: false
    };

    const updated = [...repuestos, nuevo];
    setRepuestos(updated);
    const nuevoTexto = sintetizarTextoTecnico(fallasSeleccionadas, updated);
    setTextoDiagnostico(nuevoTexto);
  };

  // Manejo de condición en accesorios: Operativa / Dañado/Roto / Se sugiere reemplazo
  const handleSetCondicion = (idx, condicion) => {
    const copia = [...repuestos];
    const item = { ...copia[idx] };
    const nombreLow = (item.nombre || '').toLowerCase();
    const esAntena = nombreLow.includes('anten');
    const esBateria = nombreLow.includes('bater');

    let nextBatPres = bateriaPresencia;
    let nextBatReemp = bateriaRecomendarReemplazo;

    if (item.estado_condicion === condicion) {
      // Toggle off si se vuelve a presionar el mismo
      item.estado_condicion = null;
      item.se_reemplaza = false;
      if (esBateria) {
        nextBatReemp = false;
        setBateriaRecomendarReemplazo(false);
      }
    } else {
      item.estado_condicion = condicion;
      if (condicion === 'Se sugiere reemplazo') {
        item.se_reemplaza = true;
      } else if (condicion === 'Dañado/Roto') {
        // Sincronizar automáticamente se_reemplaza = true para Antena (y Batería) cuando están dañadas/rotas
        if (esAntena || esBateria) {
          item.se_reemplaza = true;
        }
      } else if (condicion === 'Operativa') {
        item.se_reemplaza = false;
      }

      if (esBateria) {
        nextBatPres = 'CON';
        nextBatReemp = Boolean(item.se_reemplaza);
        setBateriaPresencia('CON');
        setBateriaRecomendarReemplazo(nextBatReemp);
      }
    }

    copia[idx] = item;
    setRepuestos(copia);

    // Actualizar texto técnico automáticamente
    const nuevoTexto = sintetizarTextoTecnico(fallasSeleccionadas, copia, bateriaPorcentaje, nextBatPres, nextBatReemp);
    setTextoDiagnostico(nuevoTexto);
  };

  const handleRepuestoChange = (index, field, value) => {
    const copia = [...repuestos];
    const updatedItem = { ...copia[index], [field]: value };
    const nombreLow = (updatedItem.nombre || '').toLowerCase();
    const esAntena = nombreLow.includes('anten');
    const esBateria = nombreLow.includes('bater');

    let nextBatPct = bateriaPorcentaje;
    let nextBatPres = bateriaPresencia;
    let nextBatReemp = bateriaRecomendarReemplazo;

    if (esBateria) {
      if (field === 'porcentaje_carga') {
        const pctNum = value === null || value === undefined ? null : Math.max(0, Math.min(100, parseInt(value, 10) || 0));
        updatedItem.porcentaje_carga = pctNum;
        nextBatPct = pctNum ?? 0;
        nextBatPres = 'CON';
        nextBatReemp = pctNum !== null ? pctNum < 50 : false;
        updatedItem.se_reemplaza = nextBatReemp;
        updatedItem.estado_condicion = nextBatReemp ? 'Se sugiere reemplazo' : 'Operativa';
        setBateriaPresencia('CON');
        setBateriaPorcentaje(nextBatPct);
        setBateriaRecomendarReemplazo(nextBatReemp);
      } else if (field === 'se_reemplaza') {
        nextBatPres = 'CON';
        nextBatReemp = Boolean(value);
        updatedItem.estado_condicion = nextBatReemp
          ? (updatedItem.estado_condicion === 'Dañado/Roto' ? 'Dañado/Roto' : 'Se sugiere reemplazo')
          : 'Operativa';
        setBateriaPresencia('CON');
        setBateriaRecomendarReemplazo(nextBatReemp);
      }
    } else if (esAntena && field === 'se_reemplaza') {
      // Sincronización bidireccional Antena <-> se_reemplaza
      if (!value && updatedItem.estado_condicion === 'Dañado/Roto') {
        updatedItem.estado_condicion = 'Operativa';
      } else if (value && updatedItem.estado_condicion === 'Operativa') {
        updatedItem.estado_condicion = 'Se sugiere reemplazo';
      }
    }

    copia[index] = updatedItem;
    setRepuestos(copia);

    if (field === 'nombre' || field === 'porcentaje_carga' || field === 'falla_detalle' || field === 'se_reemplaza' || field === 'estado_condicion') {
      const nuevoTexto = sintetizarTextoTecnico(fallasSeleccionadas, copia, nextBatPct, nextBatPres, nextBatReemp);
      setTextoDiagnostico(nuevoTexto);
    }
  };

  const agregarAccesorioManual = () => {
    const nuevoItem = {
      id: `manual-${Date.now()}`,
      nombre: 'Nuevo Accesorio',
      estado_condicion: 'Dañado/Roto',
      se_reemplaza: false,
      porcentaje_carga: null,
      falla_detalle: '',
      repuesto_sugerido: '',
      cantidad: 1,
      precio: 0,
      es_manual: true,
      recibido_mostrador: false
    };
    const updated = [...repuestos, nuevoItem];
    setRepuestos(updated);
    const nuevoTexto = sintetizarTextoTecnico(fallasSeleccionadas, updated);
    setTextoDiagnostico(nuevoTexto);
  };

  const eliminarRepuesto = (index) => {
    const filtered = repuestos.filter((_, i) => i !== index);
    setRepuestos(filtered);
    const nuevoTexto = sintetizarTextoTecnico(fallasSeleccionadas, filtered);
    setTextoDiagnostico(nuevoTexto);
  };

  // Manejo de selección de fallas
  const toggleFalla = (falla) => {
    let updated;
    const existe = fallasSeleccionadas.some(f => f.codigo === falla.codigo);
    if (existe) {
      updated = fallasSeleccionadas.filter(f => f.codigo !== falla.codigo);
    } else {
      updated = [...fallasSeleccionadas, {
        codigo: falla.codigo,
        label: falla.label,
        descripcion: falla.descripcion,
        categoria: falla.categoria,
        es_custom: !falla.es_sistema,
        reparado: false
      }];
    }
    setFallasSeleccionadas(updated);
    
    // Auto-generar redacción técnica formal instantánea
    const nuevoTexto = sintetizarTextoTecnico(updated, repuestos);
    setTextoDiagnostico(nuevoTexto);
  };

  const handleCrearFalla = async (e) => {
    e.preventDefault();
    if (!nuevaFalla.label.trim()) return;

    const codigoGenerado = nuevaFalla.label.toUpperCase().trim().replace(/[^A-Z0-9_]/g, '_');
    const fallaObj = {
      codigo: codigoGenerado,
      label: nuevaFalla.label.trim(),
      categoria: nuevaFalla.categoria || 'TX',
      descripcion: nuevaFalla.descripcion.trim(),
      es_sistema: false
    };

    if (nuevaFalla.guardarEnCatalogo) {
      try {
        await fetch('/api/catalogs/faults', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fallaObj)
        });
      } catch (err) {}
    }

    const updatedSeleccionadas = [...fallasSeleccionadas, { ...fallaObj, es_custom: true, reparado: false }];
    setFallasCatalogo(prev => [...prev, fallaObj]);
    setFallasSeleccionadas(updatedSeleccionadas);
    setNuevaFalla({ label: '', categoria: 'TX', descripcion: '', guardarEnCatalogo: true });
    setShowAddFaultModal(false);

    // Auto-generar redacción técnica formal instantánea incluyendo la nueva falla
    const nuevoTexto = sintetizarTextoTecnico(updatedSeleccionadas, repuestos);
    setTextoDiagnostico(nuevoTexto);
  };

  // Cálculos para propagar al estado global
  const subtotal1_servicio = reparacionRechazada ? 0 : (parseFloat(equipo.costo_servicio) || 150);
  const subtotal2_accesorios = reparacionRechazada 
    ? 0 
    : repuestos
        .filter(r => r.se_reemplaza)
        .reduce((acc, curr) => acc + ((parseInt(curr.cantidad, 10) || 1) * (parseFloat(curr.precio) || 0)), 0);
  const totalEquipo = subtotal1_servicio + subtotal2_accesorios;

  // Payload sincronizado
  const diagnosisPayload = useMemo(() => {
    const antRep = repuestos.find(r => (r.nombre || '').toLowerCase().includes('anten'));
    const antEstadoSync = antRep
      ? (antRep.se_reemplaza || antRep.estado_condicion === 'Dañado/Roto' || antRep.estado_condicion === 'Se sugiere reemplazo'
          ? 'REEMPLAZO'
          : (antRep.estado_condicion === 'Operativa' ? 'OPERATIVA' : (equipo.antenaEstado || equipo.antena_estado || null)))
      : (equipo.antenaEstado || equipo.antena_estado || null);

    return {
      reparacion_rechazada: reparacionRechazada,
      motivo_rechazo: reparacionRechazada ? motivoRechazo : null,
      estado_individual: reparacionRechazada ? 'RECHAZADO' : 'EN_DIAGNOSTICO',
      texto_diagnostico: textoDiagnostico,
      notas_adicionales: serializeEquipoMetadata({ ...equipo, notas_adicionales: notasAdicionales }),
      descripcion_servicio: equipo.descripcion_servicio_manual && equipo.descripcion_servicio
        ? equipo.descripcion_servicio
        : generarDescripcionServicio({
            ...equipo,
            fallas: fallasSeleccionadas,
            repuestos: repuestos,
            texto_diagnostico: textoDiagnostico,
            no_autorizo_revision: reparacionRechazada
          }),
      costo_servicio: subtotal1_servicio,
      fallas: fallasSeleccionadas,
      repuestos: repuestos,
      imagenesInternas: imagenesInternas,
      imagenesDiagnostico: imagenesInternas,
      antena_estado: antEstadoSync,
      antenaEstado: antEstadoSync,
      bateria_porcentaje_carga: bateriaPresencia === 'CON' ? bateriaPorcentaje : null,
      bateriaCarga: bateriaPresencia === 'CON' ? bateriaPorcentaje : null,
      bateria_modelo: bateriaModelo || null,
      bateriaModelo: bateriaModelo || null,
      bateria_serie: bateriaSerie || null,
      bateriaSerie: bateriaSerie || null,
      bateria_estado: bateriaPresencia === 'CON' ? (bateriaRecomendarReemplazo || bateriaPorcentaje < 50 ? 'REEMPLAZO' : 'OPERATIVA') : 'SIN_BATERIA',
      bateriaEstado: bateriaPresencia === 'CON' ? (bateriaRecomendarReemplazo || bateriaPorcentaje < 50 ? 'REEMPLAZO' : 'OPERATIVA') : 'SIN_BATERIA',
      bateriaPresencia: bateriaPresencia,
      bateria_presencia: bateriaPresencia,
      subtotales: {
        subtotal1_servicio,
        subtotal2_accesorios,
        total: totalEquipo
      }
    };
  }, [reparacionRechazada, motivoRechazo, textoDiagnostico, notasAdicionales, equipo, subtotal1_servicio, subtotal2_accesorios, totalEquipo, fallasSeleccionadas, repuestos, imagenesInternas, bateriaPresencia, bateriaPorcentaje, bateriaModelo, bateriaSerie, bateriaRecomendarReemplazo]);

  const lastSyncedRef = useRef('');
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    const payloadStr = JSON.stringify(diagnosisPayload);
    if (lastSyncedRef.current !== payloadStr) {
      lastSyncedRef.current = payloadStr;
      onChangeRef.current?.(diagnosisPayload);
    }
  }, [diagnosisPayload]);

  // Fallas filtradas por buscador y categoría
  const fallasFiltradas = useMemo(() => {
    return fallasCatalogo.filter(f => {
      if (categoriaFallaActiva !== 'TODAS' && f.categoria && f.categoria !== categoriaFallaActiva) {
        return false;
      }
      if (busquedaFalla.trim()) {
        const q = busquedaFalla.toLowerCase().trim();
        const label = (f.label || '').toLowerCase();
        const desc = (f.descripcion || '').toLowerCase();
        const cod = (f.codigo || '').toLowerCase();
        return label.includes(q) || desc.includes(q) || cod.includes(q);
      }
      return true;
    });
  }, [fallasCatalogo, categoriaFallaActiva, busquedaFalla]);

  return (
    <div className="space-y-6 animate-slideUp font-sans pb-10">
      {readOnly && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-300 text-amber-950 text-xs sm:text-sm font-semibold flex items-center gap-3 shadow-xs">
          <ShieldCheck size={22} className="text-amber-600 shrink-0" />
          <div>
            <strong>Modo Solo Consulta:</strong> Estás visualizando los datos y fallas de este equipo. Los campos están bloqueados para edición. Para modificar el diagnóstico, debes ser el técnico asignado por Recepción o Administración.
          </div>
        </div>
      )}

      <fieldset disabled={readOnly} className={`space-y-6 border-0 p-0 m-0 ${readOnly ? 'opacity-90 select-text' : ''}`}>
      <div className={`p-4 sm:p-5 rounded-3xl border transition-all ${
        reparacionRechazada 
          ? 'bg-red-50/60 border-red-200 text-red-900 shadow-sm' 
          : 'bg-white border-slate-200/80 text-gray-800 shadow-sm'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              reparacionRechazada ? 'bg-red-600 text-white' : 'bg-emerald-50 text-emerald-600'
            }`}>
              <ShieldCheck size={18} />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-bold text-gray-900 leading-tight">
                Procedencia del Servicio
              </h4>
              <p className="text-xs text-gray-500 mt-0.5">
                Determine si la reparación procede o es rechazada (irreparable/no costeable).
              </p>
            </div>
          </div>

          {/* Toggle Segmentado Aceptada / Rechazada */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setReparacionRechazada(false)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                !reparacionRechazada
                  ? 'bg-[#00a86b] text-white shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Aceptada
            </button>
            <button
              type="button"
              onClick={() => setReparacionRechazada(true)}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                reparacionRechazada
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Rechazada
            </button>
          </div>
        </div>

        {reparacionRechazada && (
          <div className="mt-4 pt-3 border-t border-red-200 animate-slideUp">
            <label className="block text-xs font-bold text-red-800 uppercase mb-1">
              Motivo Técnico de Rechazo / Inviabilidad:
            </label>
            <input
              type="text"
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
              placeholder="Ej. Placa multicapa sulfatada con pistas internas cortadas / Microcontrolador descontinuado..."
              className="w-full px-3.5 py-2.5 bg-white border border-red-300 rounded-xl text-xs sm:text-sm text-gray-900 outline-none focus:ring-2 focus:ring-red-500/20 font-medium"
            />
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 1.1 EVIDENCIAS DE RECEPCIÓN (ESTADO INICIAL) [MODO LECTURA] */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Camera size={18} className="text-slate-600" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-gray-900">
                  Evidencias de Recepción (Estado Inicial)
                </h3>
                <span className="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md uppercase">
                  Modo Lectura
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Fotografías de ingreso capturadas en mostrador (haz clic en cualquier foto para abrirla en zoom).
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold text-gray-600 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200 self-start sm:self-auto shrink-0">
            {fotosRecepcion.length} foto(s) de ingreso
          </span>
        </div>

        {fotosRecepcion.length === 0 ? (
          <div className="p-4 bg-slate-50/70 border border-dashed border-slate-200 rounded-2xl text-center text-xs text-gray-500 italic">
            Sin fotos de ingreso registradas en mostrador
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {fotosRecepcion.map((foto, idx) => (
              <div
                key={foto.id || idx}
                onClick={() => {
                  setZoomLevel(1);
                  setLightboxImage({
                    url: foto.url,
                    name: foto.name,
                    etapa: 'RECEPCION',
                    equipo: `${equipo.marca || 'Radio'} ${equipo.modelo || ''} (S/N: ${equipo.numero_serie || equipo.serie || 'S/N'})`,
                    idx: idx + 1,
                    total: fotosRecepcion.length
                  });
                }}
                className="group relative aspect-square rounded-2xl overflow-hidden border-2 border-slate-200/90 bg-slate-100 hover:border-slate-400 hover:shadow-md transition-all cursor-pointer"
                title="Clic para ampliar foto de recepción"
              >
                <img
                  src={foto.url}
                  alt={foto.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-black/70 text-white text-[10px] font-bold rounded-md backdrop-blur-xs">
                  #{idx + 1}
                </span>
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 flex items-center justify-center transition-colors">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 text-gray-900 rounded-full p-2 shadow-lg">
                    <Maximize2 size={16} />
                  </div>
                </div>
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 text-center">
                  <span className="text-[10px] text-white font-medium truncate block">
                    {foto.name}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

            {/* ============================================================== */}
      {/* 2. EVALUACIÓN DE BANCO DE BATERÍA EN LABORATORIO (ANALIZADOR DE CARGA) */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <span className="p-2.5 bg-amber-500/10 text-amber-600 rounded-2xl border border-amber-500/20">
              <Zap size={22} className="fill-amber-500 text-amber-500" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-gray-900">
                  Evaluación de Banco de Batería en Laboratorio
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300">
                  Analizador de Carga
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Medición analítica de retención de carga, salud de celdas y determinación de reemplazo en cotización.
              </p>
            </div>
          </div>

          {/* Selector de Presencia de Batería */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl border border-slate-200/80 shrink-0">
            <button
              type="button"
              onClick={() => handleActualizarBateria({ presencia: 'CON' })}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                bateriaPresencia === 'CON'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              ✓ Con Batería
            </button>
            <button
              type="button"
              onClick={() => handleActualizarBateria({ presencia: 'SIN' })}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                bateriaPresencia === 'SIN'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              ✕ Sin Batería
            </button>
          </div>
        </div>

        {bateriaPresencia === 'SIN' ? (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
            <p className="text-xs font-bold text-gray-700">
              El equipo ingresó al taller técnico sin batería.
            </p>
            <p className="text-[11px] text-gray-500">
              No aplica prueba de analizador de carga ni cotización de reemplazo a menos que el cliente entregue la pieza posteriormente.
            </p>
          </div>
        ) : (
          <div className="space-y-5 animate-slideUp">
            {/* Fila 1: Datos Técnicos del Módulo (Modelo / N° Parte y Serie / Lote) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-black uppercase text-gray-700 block mb-1.5 tracking-wider">
                  Modelo / N° de Parte de la Batería:
                </label>
                <input
                  type="text"
                  placeholder="Ej. PMNN4409AR / NNTN8023..."
                  value={bateriaModelo}
                  onChange={(e) => handleActualizarBateria({ modelo: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#E30613] text-xs sm:text-sm font-semibold text-gray-900 outline-none transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-black uppercase text-gray-700 block mb-1.5 tracking-wider">
                  Código de Lote o N° de Serie:
                </label>
                <input
                  type="text"
                  placeholder="Ej. Lote 1745 / S/N..."
                  value={bateriaSerie}
                  onChange={(e) => handleActualizarBateria({ serie: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#E30613] text-xs sm:text-sm font-semibold text-gray-900 outline-none transition-all"
                />
              </div>
            </div>

            {/* Fila 2: Banco de Medición del Analizador de Carga */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100/60 border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-gray-800 uppercase tracking-wide">
                    Capacidad / Retención Medida en Analizador:
                  </span>
                </div>

                {/* Badge Dinámico de Diagnóstico de Celda */}
                <div className={`px-3 py-1 rounded-full text-xs font-black border flex items-center gap-1.5 self-start sm:self-auto ${
                  bateriaPorcentaje < 50
                    ? 'bg-red-50 text-red-700 border-red-300'
                    : bateriaPorcentaje <= 70
                    ? 'bg-amber-50 text-amber-700 border-amber-300'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-300'
                }`}>
                  <span className="text-sm">
                    {bateriaPorcentaje < 50 ? '🔴' : (bateriaPorcentaje <= 70 ? '🟡' : '🟢')}
                  </span>
                  <span>
                    {bateriaPorcentaje < 50 
                      ? 'Celda Crítica / Degradada (< 50%)' 
                      : (bateriaPorcentaje <= 70 ? 'Rendimiento Regular / Desgaste Operativo (50%-70%)' : 'Celda Óptima / Buen Rendimiento (71%-100%)')}
                  </span>
                </div>
              </div>

              {/* Controles de Porcentaje: Slider + Input Numérico */}
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={bateriaPorcentaje}
                  onChange={(e) => handleActualizarBateria({ porcentaje: e.target.value })}
                  className={`flex-1 h-3 rounded-lg cursor-pointer appearance-none transition-all ${
                    bateriaPorcentaje < 50 
                      ? 'accent-red-600 bg-red-100' 
                      : bateriaPorcentaje <= 70 
                      ? 'accent-amber-500 bg-amber-100' 
                      : 'accent-emerald-600 bg-emerald-100'
                  }`}
                />

                <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl px-3 py-1.5 shadow-2xs shrink-0">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={bateriaPorcentaje}
                    onChange={(e) => handleActualizarBateria({ porcentaje: e.target.value })}
                    className="w-14 text-center font-mono font-black text-base text-gray-900 outline-none"
                  />
                  <span className="font-bold text-gray-500 text-sm">%</span>
                </div>
              </div>

              {/* Botones Rápidos de Presets */}
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mr-1">
                  Valores Rápidos:
                </span>
                {[100, 80, 60, 40, 20, 0].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleActualizarBateria({ porcentaje: pct })}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                      bateriaPorcentaje === pct
                        ? (pct < 50 ? 'bg-red-600 text-white border-red-600 shadow-xs' : (pct <= 70 ? 'bg-amber-600 text-white border-amber-600 shadow-xs' : 'bg-emerald-600 text-white border-emerald-600 shadow-xs'))
                        : 'bg-white text-gray-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>

            {/* Fila 3: Recomendación Técnica de Reemplazo */}
            <div className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              bateriaRecomendarReemplazo
                ? 'bg-red-50/70 border-red-200 text-red-900'
                : 'bg-slate-50 border-slate-200 text-gray-700'
            }`}>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-black text-xs sm:text-sm">
                    Recomendar Reemplazo de Batería en Cotización
                  </span>
                  {bateriaPorcentaje < 50 && (
                    <span className="text-[10px] font-bold bg-red-200 text-red-800 px-2 py-0.5 rounded-md">
                      Auto-sugerido por baja capacidad
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500">
                  {bateriaRecomendarReemplazo
                    ? 'Se añadirá la batería a la cotización de repuestos y se incluirá la viñeta oficial en el informe técnico.'
                    : 'La batería se considerará operativa y no se incluirá cotización de reemplazo.'}
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={bateriaRecomendarReemplazo}
                  onChange={(e) => handleActualizarBateria({ recomendarReemplazo: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
              </label>
            </div>
          </div>
        )}
      </div>

{/* ============================================================== */}
      {/* 2. ESTADO DE ACCESORIOS Y DIAGNÓSTICO */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-gray-900">
                Estado de Accesorios y Diagnóstico
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Revise piezas, capacidad de batería y determine reemplazos
              </p>
            </div>
          </div>
        </div>

        {/* Lista de Accesorios con botones individuales */}
        <div className="space-y-2.5">
          {repuestos.map((item, idx) => {
            const nombreItem = item.nombre || '';
            const esBateria = nombreItem.toLowerCase().includes('bater') || (item.porcentaje_carga !== null && item.porcentaje_carga !== undefined);

            return (
              <div 
                key={item.id || idx}
                className="rounded-2xl border border-slate-200/80 bg-white hover:border-slate-300 p-4 transition-all space-y-3"
              >
                {/* Fila Principal */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {item.es_manual ? (
                      <input
                        type="text"
                        value={item.nombre}
                        onChange={(e) => handleRepuestoChange(idx, 'nombre', e.target.value)}
                        placeholder="Nombre del accesorio..."
                        className="font-bold text-gray-900 text-sm sm:text-base border-b border-dashed border-slate-300 focus:border-[#E30613] outline-none bg-transparent"
                      />
                    ) : (
                      <span className="font-bold text-gray-900 text-sm sm:text-base">
                        {nombreItem}
                      </span>
                    )}

                    {item.recibido_mostrador && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        Recibido (CON)
                      </span>
                    )}
                  </div>

                  {/* Grupo de 3 Botones de Estado */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleSetCondicion(idx, 'Operativa')}
                      className={`px-3.5 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        item.estado_condicion === 'Operativa'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white text-gray-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Operativa
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetCondicion(idx, 'Dañado/Roto')}
                      className={`px-3.5 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        item.estado_condicion === 'Dañado/Roto'
                          ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                          : 'bg-white text-gray-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Dañado/Roto
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetCondicion(idx, 'Se sugiere reemplazo')}
                      className={`px-3.5 sm:px-4 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        item.estado_condicion === 'Se sugiere reemplazo'
                          ? 'bg-red-600 text-white border-red-600 shadow-xs'
                          : 'bg-white text-gray-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      Se sugiere reemplazo
                    </button>

                    {item.es_manual && (
                      <button
                        type="button"
                        onClick={() => eliminarRepuesto(idx)}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer ml-1"
                        title="Eliminar accesorio manual"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Opción de Reemplazo si está Dañado/Roto */}
                {item.estado_condicion === 'Dañado/Roto' && (
                  <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                    <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(item.se_reemplaza)}
                        onChange={(e) => handleRepuestoChange(idx, 'se_reemplaza', e.target.checked)}
                        className="w-4 h-4 text-red-600 rounded border-slate-300 focus:ring-red-500 cursor-pointer"
                      />
                      <span>Sugerir reemplazo en presupuesto/cotización</span>
                    </label>
                    {item.se_reemplaza && (
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Cotización incluida
                      </span>
                    )}
                  </div>
                )}

                {/* Sub-fila para Batería: Capacidad y Retención de Carga */}
                {esBateria && (
                  <div className="pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-slideUp">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-500 text-sm">⚡</span>
                      <span className="text-xs font-bold text-gray-700">
                        Capacidad / Retención de Carga:
                      </span>
                      <span className={`text-xs font-mono font-black px-2.5 py-0.5 rounded-full border ${
                        (item.porcentaje_carga ?? 100) >= 80 
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                          : (item.porcentaje_carga ?? 100) >= 50 
                          ? 'bg-amber-50 text-amber-700 border-amber-200' 
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}>
                        {item.porcentaje_carga ?? 100}%
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[100, 80, 50, 20, 0].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => handleRepuestoChange(idx, 'porcentaje_carga', pct)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                            item.porcentaje_carga === pct
                              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                              : 'bg-white text-gray-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}

                      {/* Input Otro % */}
                      <div className="relative inline-flex items-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          placeholder="Otro %"
                          value={[100, 80, 50, 20, 0].includes(item.porcentaje_carga) ? '' : (item.porcentaje_carga ?? '')}
                          onChange={(e) => {
                            const val = e.target.value === '' ? null : Math.min(100, Math.max(0, parseInt(e.target.value, 10) || 0));
                            handleRepuestoChange(idx, 'porcentaje_carga', val);
                          }}
                          className={`w-20 px-2 py-1 text-xs text-center border rounded-lg font-medium outline-none transition-all ${
                            ![100, 80, 50, 20, 0].includes(item.porcentaje_carga) && item.porcentaje_carga !== null
                              ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                              : 'bg-white border-slate-200 text-gray-700 placeholder:text-gray-400 focus:border-blue-500'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Buscador de Repuestos del Catálogo */}
          <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2">
            <label className="block text-xs font-bold text-gray-700 uppercase">
              Buscar y Añadir Repuesto Técnico del Catálogo:
            </label>
            <RepuestoCombobox
              moneda={moneda}
              placeholder="Buscar en catálogo oficial (ej: Batería, PTT, Diodo PIN, Amplificador Audio)..."
              onSelect={handleAgregarRepuestoCatalogo}
            />
          </div>

          {/* Botón de Agregar Accesorio Manual */}
          <button
            type="button"
            onClick={agregarAccesorioManual}
            className="w-full py-3.5 border-2 border-dashed border-slate-200 hover:border-slate-300 rounded-2xl text-xs sm:text-sm font-bold text-gray-600 hover:text-gray-900 hover:bg-slate-50/60 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
          >
            <Plus size={16} className="text-gray-400" />
            <span>+ Agregar accesorio manual libre</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. DETECCIÓN Y CHECKLIST DE FALLAS DE PLACA */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <Cpu size={18} className="text-[#E30613]" />
              <h3 className="text-base sm:text-lg font-black text-gray-900">
                Chequeo y Fallas de Placa / Circuito Electrónico
              </h3>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Filtre o busque fallas de circuito para registrar anomalías y redactar el informe técnico automáticamente.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Buscador de Fallas */}
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar falla (ej. potencia, audio)..."
                value={busquedaFalla}
                onChange={(e) => setBusquedaFalla(e.target.value)}
                className="pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-[#E30613] outline-none w-48 sm:w-60 font-medium"
              />
              {busquedaFalla && (
                <button
                  type="button"
                  onClick={() => setBusquedaFalla('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Añadir Falla Personalizada */}
            <button
              type="button"
              onClick={() => setShowAddFaultModal(true)}
              className="flex items-center gap-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-gray-800 px-3 py-1.5 rounded-xl transition-all cursor-pointer"
            >
              <Plus size={14} className="text-[#E30613]" />
              <span>+ Nueva Falla</span>
            </button>
          </div>
        </div>

        {/* Pestañas de Categoría */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold scrollbar-none">
          {CATEGORIAS_FALLAS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoriaFallaActiva(cat.id)}
              className={`px-3 py-1.5 rounded-xl shrink-0 transition-all cursor-pointer ${
                categoriaFallaActiva === cat.id
                  ? 'bg-navy text-white shadow-xs'
                  : 'bg-slate-50 text-gray-600 hover:bg-slate-100'
              }`}
            >
              {cat.label}
            </button>
          ))}
          <span className="ml-auto text-[11px] font-bold text-gray-400 shrink-0">
            {fallasSeleccionadas.length} seleccionada(s)
          </span>
        </div>

        {/* Grid de Fallas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {fallasFiltradas.length === 0 ? (
            <div className="col-span-full py-8 text-center text-gray-400 text-xs">
              No se encontraron fallas con el criterio &quot;{busquedaFalla}&quot;. Puede presionar <strong>+ Nueva Falla</strong> para registrarla.
            </div>
          ) : (
            fallasFiltradas.map((falla) => {
              const isSelected = fallasSeleccionadas.some(f => f.codigo === falla.codigo);

              return (
                <button
                  key={falla.codigo}
                  type="button"
                  onClick={() => toggleFalla(falla)}
                  className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                    isSelected 
                      ? 'border-red-400 bg-red-50/50 shadow-xs ring-1 ring-red-500/20' 
                      : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <span className={`text-xs font-bold uppercase leading-tight ${isSelected ? 'text-red-700' : 'text-gray-900'}`}>
                      {falla.label}
                    </span>
                    <div className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                      isSelected ? 'bg-red-600 border-red-600 text-white' : 'border-slate-300 bg-white'
                    }`}>
                      {isSelected && <Check size={11} className="stroke-[3]" />}
                    </div>
                  </div>
                  <span className="text-[11px] text-gray-500 line-clamp-2 mt-1">
                    {falla.descripcion}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. FOTOGRAFÍAS DE DAÑOS Y ESTADO INTERNO (TÉCNICO) */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-red-50 text-[#E30613] flex items-center justify-center shrink-0">
              <Camera size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-gray-900">
                  Fotografías de Daños y Estado Interno (Técnico)
                </h3>
                <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-md uppercase">
                  Modo Edición
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Registre evidencias de componentes dañados, sulfato, pistas quemadas o roturas internas.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold text-gray-600 bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200 self-start sm:self-auto shrink-0">
            {imagenesInternas.length} foto(s) de laboratorio
          </span>
        </div>

        {/* Botones de Captura */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Opción A: Tomar con Cámara directa */}
          <label className={`w-full border-2 border-emerald-300 bg-emerald-50/50 hover:bg-emerald-100/60 rounded-2xl p-3.5 flex items-center gap-3 text-emerald-900 transition-all group cursor-pointer text-left shadow-xs ${isOptimizing ? 'opacity-60 cursor-not-allowed' : ''}`}>
            <input 
              type="file" 
              accept="image/*" 
              capture="environment"
              className="hidden" 
              disabled={isOptimizing}
              onChange={async (e) => {
                const files = e.target.files;
                if (!files || files.length === 0) return;
                await procesarFotosDiagnostico(files);
                e.target.value = '';
              }}
            />
            <div className="w-10 h-10 bg-emerald-600 text-white rounded-xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
              {isOptimizing ? <Loader2 className="animate-spin" size={18} /> : <Camera size={20} />}
            </div>
            <div>
              <p className="font-black text-xs sm:text-sm text-emerald-950 leading-tight">Tomar con Cámara</p>
              <p className="text-[10px] text-emerald-700 mt-0.5 font-bold">Dispositivo / Celular</p>
            </div>
          </label>

          {/* Opción B: Tomar con Celular vía Código QR */}
          <button 
            type="button"
            onClick={() => setShowQrModal(true)}
            className="w-full border border-emerald-200 hover:border-emerald-300 bg-white hover:bg-emerald-50/40 rounded-2xl p-3.5 flex items-center gap-3 text-emerald-900 transition-all group cursor-pointer text-left shadow-xs"
          >
            <div className="w-10 h-10 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
              <Smartphone size={20} />
            </div>
            <div>
              <p className="font-bold text-xs sm:text-sm text-emerald-950 leading-tight">Vincular Celular</p>
              <p className="text-[10px] text-emerald-700 mt-0.5 font-medium">Escanear Código QR</p>
            </div>
          </button>

          {/* Opción C: Subir desde PC / Archivos */}
          <label className={`w-full border border-slate-200 hover:border-slate-300 bg-slate-50/80 hover:bg-slate-100/80 rounded-2xl p-3.5 flex items-center gap-3 text-gray-700 transition-all group cursor-pointer text-left shadow-xs ${isOptimizing ? 'opacity-60 cursor-not-allowed' : ''}`}>
            <input 
              type="file" 
              accept="image/*" 
              multiple 
              className="hidden" 
              disabled={isOptimizing}
              onChange={async (e) => {
                const files = e.target.files;
                if (!files || files.length === 0) return;

                if (files.length === 1) {
                  const rawUrl = URL.createObjectURL(files[0]);
                  setCropImageSrc(rawUrl);
                  setCropModalOpen(true);
                  e.target.value = '';
                  return;
                }

                await procesarFotosDiagnostico(files);
                e.target.value = '';
              }}
            />
            <div className="w-10 h-10 bg-white border border-slate-200 text-navy rounded-xl flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
              {isOptimizing ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
            </div>
            <div>
              <p className="font-bold text-xs sm:text-sm text-gray-900 leading-tight">
                {isOptimizing ? 'Comprimiendo...' : 'Subir desde PC'}
              </p>
              <p className="text-[10px] text-gray-500 mt-0.5">
                {isOptimizing ? 'Canvas WebP < 200 KB' : 'Explorar archivos locales'}
              </p>
            </div>
          </label>
        </div>

        {/* Galería Interna de Evidencias */}
        {imagenesInternas.length === 0 ? (
          <div className="p-4 bg-slate-50/70 border border-dashed border-slate-200 rounded-2xl text-center text-xs text-gray-400 italic">
            No hay fotos internas registradas aún. Suba o tome fotos del estado de la placa, pistas dañadas, sulfato o componentes quemados.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-1">
            {imagenesInternas.map((img, idx) => (
              <div 
                key={img.id || idx}
                onClick={() => {
                  setZoomLevel(1);
                  setLightboxImage({
                    url: img.url,
                    name: img.name || `Evidencia Daño #${idx + 1}`,
                    etapa: 'DIAGNOSTICO',
                    equipo: `${equipo.marca || 'Radio'} ${equipo.modelo || ''} (S/N: ${equipo.numero_serie || equipo.serie || 'S/N'})`,
                    idx: idx + 1,
                    total: imagenesInternas.length
                  });
                }}
                className="group relative aspect-square rounded-2xl overflow-hidden border-2 border-slate-200/90 shadow-sm bg-slate-100 hover:border-red-400 hover:shadow-md transition-all cursor-pointer"
                title="Clic para ampliar evidencia"
              >
                <img src={img.url} alt={`Evidencia Interna ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />
                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-black/70 text-white text-[10px] font-black rounded-md backdrop-blur-xs">
                  #{idx + 1}
                </span>

                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 flex items-center justify-center transition-colors pointer-events-none">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 text-gray-900 rounded-full p-2 shadow-lg">
                    <Maximize2 size={16} />
                  </div>
                </div>

                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 text-center pointer-events-none">
                  <span className="text-[10px] text-white font-medium truncate block">
                    {img.name || `Foto Placa #${idx + 1}`}
                  </span>
                </div>

                {/* Botón de eliminación (basurero rojo) */}
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (typeof window !== 'undefined' && !window.confirm('¿Desea eliminar esta fotografía de evidencia de diagnóstico?')) {
                      return;
                    }
                    const foto = imagenesInternas[idx];
                    const filtered = imagenesInternas.filter((_, i) => i !== idx);
                    setImagenesInternas(filtered);
                    if (foto?.id) {
                      OrdersService.deleteEvidenceFoto(foto).catch(() => {});
                    }
                  }}
                  className="absolute top-1.5 right-1.5 w-7 h-7 bg-red-600 hover:bg-red-700 active:scale-90 text-white rounded-full shadow-lg transition-all cursor-pointer z-10 flex items-center justify-center ring-2 ring-white/80"
                  title="Eliminar foto de diagnóstico"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 5. DICTADO POR VOZ Y REDACCIÓN OFICIAL DEL INFORME TÉCNICO */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <FileText size={18} className="text-[#E30613]" />
              <h3 className="text-base sm:text-lg font-black text-gray-900">
                Redacción del Informe Técnico de Laboratorio
              </h3>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Texto que se imprime en el informe membretado oficial y se exporta a Word para el cliente.
            </p>
          </div>

          <button
            type="button"
            onClick={toggleListening}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer ${
              isListening 
                ? 'bg-red-600 text-white animate-pulse' 
                : 'bg-navy text-white hover:bg-slate-800'
            }`}
          >
            {isListening ? (
              <>
                <MicOff size={15} /> <span>Grabando audio... (Clic para parar)</span>
              </>
            ) : (
              <>
                <Mic size={15} className="text-red-400" /> <span>Dictar por Voz (Web Speech)</span>
              </>
            )}
          </button>
        </div>

        {/* Atajos de Frases Rápidas de Telecomunicaciones */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTextoDiagnostico(sintetizarTextoTecnico(fallasSeleccionadas, repuestos))}
            className="text-[11px] bg-red-50 border border-red-200 hover:bg-red-100 text-[#E30613] font-bold px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Regenerar automáticamente la redacción técnica según fallas y accesorios marcados"
          >
            <Sparkles size={13} className="text-[#E30613]" /> Regenerar redacción técnica
          </button>

          <span className="text-xs text-gray-400 font-bold flex items-center gap-1 ml-1">
            Insertar frase rápida:
          </span>
          {[
            'Potencia RF baja (< 1 Watt en TX)',
            'Audio distorsionado en recepción por cono dañado',
            'Diodo PIN quemado por descarga electrostática',
            'Batería agotada, pérdida de retención de carga en ciclos',
            'Antena descalibrada con alto ROE en banda VHF'
          ].map((snippet, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => aplicarPlantilla(snippet)}
              className="text-[11px] bg-slate-50 border border-slate-200 hover:border-red-300 hover:text-red-600 px-2.5 py-1 rounded-lg transition-colors text-gray-600 font-medium cursor-pointer"
            >
              + {snippet}
            </button>
          ))}
        </div>

        <textarea
          rows={4}
          value={textoDiagnostico}
          onChange={(e) => setTextoDiagnostico(e.target.value)}
          placeholder="Describa el diagnóstico técnico oficial, mediciones osciloscópicas, frecuencia y potencia obtenidas en el banco de pruebas..."
          className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs sm:text-sm text-gray-900 focus:bg-white focus:border-[#E30613] focus:ring-4 focus:ring-red-500/10 outline-none transition-all font-medium"
        />
      </div>

      {/* Modal para Añadir Falla Personalizada */}
      {showAddFaultModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Cpu size={18} className="text-[#E30613]" />
                <h3 className="font-black text-gray-900 text-base">Añadir Falla de Circuito</h3>
              </div>
              <button 
                type="button" 
                onClick={() => setShowAddFaultModal(false)}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCrearFalla} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Nombre de la Falla *
                </label>
                <input
                  type="text"
                  required
                  value={nuevaFalla.label}
                  onChange={(e) => setNuevaFalla({ ...nuevaFalla, label: e.target.value })}
                  placeholder="Ej: VCO Bloqueado / PLL Desenganchado"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-gray-900 focus:bg-white focus:border-[#E30613] outline-none font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Categoría Técnica
                </label>
                <select
                  value={nuevaFalla.categoria}
                  onChange={(e) => setNuevaFalla({ ...nuevaFalla, categoria: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-gray-900 focus:bg-white focus:border-[#E30613] outline-none font-semibold"
                >
                  <option value="TX">Transmisión RF (TX)</option>
                  <option value="RX">Recepción RF (RX)</option>
                  <option value="AUDIO">Audio & Micrófono</option>
                  <option value="ALIMENTACION">Alimentación & Batería</option>
                  <option value="LOGICA">Lógica & Display</option>
                  <option value="CHASIS">Chasis & Conectores</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Descripción Técnica (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={nuevaFalla.descripcion}
                  onChange={(e) => setNuevaFalla({ ...nuevaFalla, descripcion: e.target.value })}
                  placeholder="Circuito oscilador sin enganche por capacitor defectuoso..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-gray-900 focus:bg-white focus:border-[#E30613] outline-none"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-gray-700 pt-1">
                <input
                  type="checkbox"
                  checked={nuevaFalla.guardarEnCatalogo}
                  onChange={(e) => setNuevaFalla({ ...nuevaFalla, guardarEnCatalogo: e.target.checked })}
                  className="w-4 h-4 rounded text-red-600 focus:ring-red-500 accent-red-600"
                />
                <span>Guardar en el catálogo permanente de fallas</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddFaultModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 hover:bg-slate-100 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-red-600 to-red-700 text-white shadow-sm hover:from-red-500 transition-all"
                >
                  Guardar Falla
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </fieldset>

      {/* Modal de Sincronización Móvil vía Código QR */}
      <QrMobileModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        ordenId={equipo.orden_id || '1'}
        equipoId={equipo.id}
        equipoNombre={`${equipo.marca || 'Radio'} ${equipo.modelo || ''} (S/N: ${equipo.numero_serie || 'Pendiente'})`}
        onImagesUpdated={(newImgs) => {
          if (Array.isArray(newImgs) && newImgs.length > 0) {
            setImagenesInternas(prev => {
              const existingUrls = new Set(prev.map(p => p.url || p.url_archivo));
              const toAdd = newImgs.filter(img => !existingUrls.has(img.url || img.url_archivo));
              return toAdd.length > 0 ? [...prev, ...toAdd] : prev;
            });
          }
        }}
      />

      {/* Herramienta de Recorte y Rotación estilo WhatsApp */}
      <ImageCropModal
        isOpen={cropModalOpen}
        imageSrc={cropImageSrc}
        onCropComplete={handleCropComplete}
        onClose={() => setCropModalOpen(false)}
      />

      {/* ============================================================== */}
      {/* MODAL DE AMPLIACIÓN / LIGHTBOX / ZOOM DE EVIDENCIAS */}
      {/* ============================================================== */}
      {lightboxImage && (
        <div 
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col items-center justify-between p-3 sm:p-6 animate-in fade-in duration-200"
          onClick={() => {
            setLightboxImage(null);
            setZoomLevel(1);
          }}
        >
          {/* Header Superior del Lightbox */}
          <div 
            className="w-full max-w-5xl flex items-center justify-between text-white pb-3 border-b border-white/10 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-md tracking-wider ${
                lightboxImage.etapa === 'RECEPCION'
                  ? 'bg-emerald-400 text-black'
                  : 'bg-red-600 text-white'
              }`}>
                {lightboxImage.etapa === 'RECEPCION' ? 'Recepción (Estado Inicial)' : 'Evidencia de Daño / Laboratorio'}
              </span>
              <div className="text-xs font-semibold text-gray-200 hidden sm:block truncate max-w-md">
                {lightboxImage.equipo}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomLevel(prev => prev === 1 ? 1.5 : (prev === 1.5 ? 2 : 1))}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                title="Cambiar nivel de zoom"
              >
                {zoomLevel > 1 ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
                <span>{zoomLevel}x</span>
              </button>

              <a
                href={lightboxImage.url}
                target="_blank"
                rel="noreferrer"
                download={lightboxImage.name}
                className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-xl transition-colors cursor-pointer"
                title="Abrir imagen original"
              >
                <ExternalLink size={16} />
              </a>

              <button
                type="button"
                onClick={() => {
                  setLightboxImage(null);
                  setZoomLevel(1);
                }}
                className="p-2 bg-white/10 hover:bg-red-600 text-white rounded-xl transition-colors cursor-pointer"
                title="Cerrar visor (Esc)"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Área Central de la Imagen con Zoom */}
          <div 
            className="flex-1 flex items-center justify-center p-2 sm:p-4 overflow-auto max-w-5xl w-full my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage.url}
              alt={lightboxImage.name}
              style={{ transform: `scale(${zoomLevel})` }}
              className={`max-h-[75vh] max-w-full object-contain rounded-2xl shadow-2xl transition-transform duration-200 cursor-zoom-in ${
                zoomLevel > 1 ? 'cursor-zoom-out' : ''
              }`}
              onClick={() => setZoomLevel(prev => prev === 1 ? 1.5 : 1)}
            />
          </div>

          {/* Footer del Lightbox con detalles */}
          <div 
            className="w-full max-w-5xl flex flex-col sm:flex-row items-center justify-between text-gray-400 text-xs pt-3 border-t border-white/10 gap-2 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-mono text-gray-300 truncate max-w-lg">
              {lightboxImage.name}
            </div>
            <div className="text-[11px] text-gray-400">
              {zoomLevel > 1 ? 'Clic para reducir escala' : 'Clic sobre la foto para zoom 1.5x'} • Presiona [Esc] para cerrar
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
