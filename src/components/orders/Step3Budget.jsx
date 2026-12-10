"use client";

import React, { useMemo, useState, useEffect } from 'react';
import {
  DollarSign, Wrench, ShieldCheck, AlertCircle, Plus, Trash2,
  FileText, Clock, Calendar, CheckSquare, Sparkles, ShieldAlert,
  Info, Check, ChevronRight, Lock, Radio, Layers
} from 'lucide-react';
import EquipmentTabs from '@/components/orders/EquipmentTabs';
import RepuestoCombobox from '@/components/common/RepuestoCombobox';
import {
  formatCurrency,
  getImporteLiteral,
  CLAUSULA_CAMBIARIA_USD,
  DEFAULT_REVISION_COST,
  normalizeCurrency
} from '@/lib/utils/currencyFormat';
import {
  generarDescripcionServicio,
  getDescripcionEfectiva,
  DEFAULT_GENERIC_SERVICE_DESCRIPTION,
  agruparAccesoriosCotizados,
  getDeviceFullLabel,
  formatEquipoHeaderWithSerial,
  serializeEquipoMetadata
} from '@/lib/utils/deviceType';

const GARANTIA_OPTIONS = [
  {
    id: 'ESTANDAR_5_DIAS',
    label: 'Garantía Estándar (5 días)',
    desc: 'Equipos operativos estándar',
    texto: '5 días calendario a partir de la entrega para verificación operativa de los trabajos realizados.'
  },
  {
    id: 'DIAS_30',
    label: 'Garantía Extendida (30 días)',
    desc: 'Reparación integral con repuestos nuevos',
    texto: '30 días calendario por el mismo trabajo realizado y repuestos cambiados, no cubre golpes, humedad ni sobrecargas.'
  },
  {
    id: 'SIN_GARANTIA',
    label: 'Sin Garantía',
    desc: 'Modelos descontinuados o daño por agua',
    texto: 'Sin garantía debido a tratarse de modelo descontinuado/antiguo o presentar daños severos previos por sulfato/humedad.'
  }
];

export default function Step3Budget({
  formData = { moneda: 'BOB', equipos: [], condiciones: {} },
  updateForm,
  updateEquipo,
  activeEquipoIndex = 0,
  setActiveEquipoIndex,
  currentUser,
  userRole,
  onNext,
  onPrevious
}) {
  const isTecnico = (userRole || currentUser?.rol) === 'TECNICO';
  const moneda = normalizeCurrency(formData.moneda || 'BOB');
  const [agruparLote, setAgruparLote] = useState(true);

  // Inicializar condiciones comerciales si no existen
  const condiciones = useMemo(() => {
    return {
      incluirConclusiones: false,
      conclusiones: [
        'Los equipos operan en ambientes industriales con exposición a polvo y vibraciones mecánicas.',
        'Se recomienda programar limpiezas y calibración preventiva periódica cada 6 meses.'
      ],
      incluirGarantiaBaterias: true,
      diasVigencia: 5,
      tiempoEntrega: '1 a 2 semanas',
      costoRevision: DEFAULT_REVISION_COST[moneda],
      tipoGarantia: 'ESTANDAR_5_DIAS',
      textoGarantia: GARANTIA_OPTIONS[0].texto,
      referenciaAdicional: '',
      ...(formData.condiciones || {})
    };
  }, [formData.condiciones, moneda]);

  const updateCondiciones = (updates) => {
    if (isTecnico) return;
    updateForm({
      condiciones: {
        ...condiciones,
        ...updates
      }
    });
  };

  // Cambio de moneda: actualiza el costo de revisión por defecto
  const handleMonedaChange = (newMoneda) => {
    if (isTecnico) return;
    const defaultCost = DEFAULT_REVISION_COST[newMoneda];
    updateForm({
      moneda: newMoneda,
      condiciones: {
        ...condiciones,
        costoRevision: defaultCost
      }
    });

    // Si algún equipo tiene marcado "no autorizó", actualizar su costo al nuevo costo de revisión
    formData.equipos.forEach((eq, idx) => {
      if (eq.no_autorizo_revision) {
        updateEquipo(idx, { costo_servicio: defaultCost });
      }
    });
  };

  const equipo = formData.equipos[activeEquipoIndex] || {};

  // Aplicar el precio de mano de obra del radio activo a todos los radios del lote
  const handleAplicarPrecioATodos = () => {
    if (isTecnico) return;
    const currentCost = parseFloat(equipo.costo_servicio) || 0;
    const updatedEquipos = formData.equipos.map((eqItem) => {
      if (eqItem.reparacion_rechazada && !eqItem.no_autorizo_revision) return eqItem;
      return {
        ...eqItem,
        costo_servicio: currentCost
      };
    });
    updateForm({ equipos: updatedEquipos });
  };

  // Auto-hidratar descripción de servicio para cada equipo del lote si no fue editada manualmente
  useEffect(() => {
    if (!formData.equipos || formData.equipos.length === 0) return;

    let modified = false;
    const updatedEquipos = formData.equipos.map((eq) => {
      // Si fue editada manualmente por el usuario, respetarla
      if (eq.descripcion_servicio_manual && eq.descripcion_servicio) {
        return eq;
      }

      const generated = generarDescripcionServicio(eq);
      const currentDesc = String(eq.descripcion_servicio || '').trim();
      const isGeneric = !currentDesc || 
        currentDesc === DEFAULT_GENERIC_SERVICE_DESCRIPTION ||
        (currentDesc.startsWith('(Servicio técnico, revisión general') && currentDesc.endsWith('mantenimiento general)'));

      if (!currentDesc || (isGeneric && generated !== currentDesc)) {
        modified = true;
        return {
          ...eq,
          descripcion_servicio: generated
        };
      }
      return eq;
    });

    if (modified) {
      updateForm({ equipos: updatedEquipos });
    }
  }, [formData.equipos?.length]);

  // Manejo de toggle "no autorizó reparación"
  const handleToggleNoAutorizo = (checked) => {
    if (isTecnico) return;
    const revCost = condiciones.costoRevision || DEFAULT_REVISION_COST[moneda];
    updateEquipo(activeEquipoIndex, {
      no_autorizo_revision: checked,
      costo_servicio: checked ? revCost : (equipo.costo_servicio || 150),
      descripcion_servicio: checked 
        ? '(El cliente no autorizo la reparación, solo se cobra el servicio de revisión y diagnostico)'
        : generarDescripcionServicio({ ...equipo, no_autorizo_revision: false }),
      descripcion_servicio_manual: false
    });
  };

  // Cálculo de Subtotal 1 (Servicio técnico de todos los equipos)
  const subtotal1 = useMemo(() => {
    return formData.equipos.reduce((sum, eq) => {
      if (eq.reparacion_rechazada && !eq.no_autorizo_revision) return sum;
      return sum + (parseFloat(eq.costo_servicio) || 0);
    }, 0);
  }, [formData.equipos]);

  // Cálculo de Subtotal 2 (Accesorios obligatorios vs opcionales, con agrupación por modelo/cantidad)
  const {
    todos: todosAccesorios,
    obligatorios: accesoriosObligatorios,
    opcionales: accesoriosOpcionales,
    subtotalObligatorios: subtotal2,
    subtotalOpcionales
  } = useMemo(() => {
    return agruparAccesoriosCotizados(formData.equipos, moneda, { agrupar: agruparLote });
  }, [formData.equipos, moneda, agruparLote]);

  // Actualizar un accesorio o grupo en la lista
  const handleUpdateAccesorio = (accItem, field, value) => {
    if (isTecnico) return;
    const origenes = Array.isArray(accItem.origenItems) && accItem.origenItems.length > 0
      ? accItem.origenItems
      : [accItem];

    const parsedVal = field === 'precio'
      ? Math.max(0, parseFloat(value) || 0)
      : (field === 'cantidad' ? Math.max(1, parseInt(value, 10) || 1) : value);

    const nextEquipos = (formData.equipos || []).map(eq => ({
      ...eq,
      repuestos: [...(eq.repuestos || [])]
    }));

    if (field === 'cantidad' && origenes.length > 1) {
      // Si está agrupado entre múltiples equipos y se edita la cantidad total, ajustar en el primer origen
      const sumOtros = origenes.slice(1).reduce((s, o) => s + (Math.max(1, parseInt(o.cantidad, 10) || 1)), 0);
      const first = origenes[0];
      const eq = nextEquipos[first.equipoIdx];
      if (eq) {
        const cantFirst = Math.max(1, parsedVal - sumOtros);
        if (first.repIndex >= 0 && eq.repuestos[first.repIndex]) {
          eq.repuestos[first.repIndex] = { ...eq.repuestos[first.repIndex], cantidad: cantFirst };
        }
      }
    } else {
      origenes.forEach((origin) => {
        const eq = nextEquipos[origin.equipoIdx];
        if (!eq) return;

        if (origin.repIndex >= 0 && eq.repuestos[origin.repIndex]) {
          eq.repuestos[origin.repIndex] = {
            ...eq.repuestos[origin.repIndex],
            [field]: parsedVal
          };
        } else {
          const repIndex = eq.repuestos.findIndex(r => (r.nombre || '').trim() === origin.nombre);
          if (repIndex >= 0) {
            eq.repuestos[repIndex] = {
              ...eq.repuestos[repIndex],
              [field]: parsedVal
            };
          } else {
            // Si era sugerencia de Fase 1, se integra a repuestos
            eq.repuestos.push({
              id: origin.id || `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              nombre: origin.nombre,
              repuesto_sugerido: origin.modeloRef || '',
              cantidad: origin.cantidad || 1,
              precio: origin.precio || 0,
              se_reemplaza: true,
              es_opcional: Boolean(origin.es_opcional),
              [field]: parsedVal
            });
          }
        }
      });
    }

    updateForm({ equipos: nextEquipos });
  };

  // Añadir un repuesto o accesorio directamente desde el catálogo interactivo
  const handleAgregarRepuestoCatalogo = (item) => {
    if (isTecnico) return;
    const targetEq = formData.equipos[activeEquipoIndex];
    if (!targetEq) return;

    const repuestos = [...(targetEq.repuestos || [])];
    const precio = item.precioCalculado !== undefined
      ? item.precioCalculado
      : (moneda === 'USD' ? item.precio_usd : item.precio_bs);

    const existingIdx = repuestos.findIndex(r => (r.nombre || '').toLowerCase() === item.nombre.toLowerCase());
    if (existingIdx >= 0) {
      repuestos[existingIdx] = {
        ...repuestos[existingIdx],
        cantidad: (parseInt(repuestos[existingIdx].cantidad, 10) || 1) + 1,
        se_reemplaza: true
      };
    } else {
      repuestos.push({
        id: `rep-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        nombre: item.nombre,
        repuesto_sugerido: item.modelo_compatible || item.nombre,
        categoria: item.categoria || 'Repuestos',
        cantidad: 1,
        precio: precio,
        se_reemplaza: true,
        es_opcional: false,
        es_manual: true,
        modelo_compatible: item.modelo_compatible || ''
      });
    }

    updateEquipo(activeEquipoIndex, { repuestos });
  };

  // Eliminar un accesorio cotizado (borrado real de Fase 2/3 en estado, localStorage y Supabase)
  const handleEliminarAccesorio = (accItem) => {
    if (isTecnico) return;
    const origenes = Array.isArray(accItem.origenItems) && accItem.origenItems.length > 0
      ? accItem.origenItems
      : [accItem];

    // Agrupar índices a borrar por equipoIdx
    const removalsByEq = new Map();
    origenes.forEach((origin) => {
      if (!removalsByEq.has(origin.equipoIdx)) {
        removalsByEq.set(origin.equipoIdx, []);
      }
      removalsByEq.get(origin.equipoIdx).push(origin);
    });

    const nextEquipos = (formData.equipos || []).map((eq, eqIdx) => {
      const toRemove = removalsByEq.get(eqIdx);
      if (!toRemove || toRemove.length === 0) return eq;

      const idxSet = new Set(toRemove.map(o => o.repIndex).filter(idx => idx >= 0));
      const nameSet = new Set(toRemove.filter(o => o.repIndex < 0).map(o => o.nombre));

      const filteredRepuestos = (eq.repuestos || []).filter((r, rIdx) => {
        if (idxSet.has(rIdx)) return false;
        if (nameSet.has(r.nombre)) return false;
        return true;
      });

      const updatedEq = {
        ...eq,
        repuestos: filteredRepuestos
      };

      toRemove.forEach((o) => {
        const nLow = (o.nombre || '').toLowerCase();
        if (nLow.includes('anten')) {
          updatedEq.antenaEstado = 'OPERATIVA';
          updatedEq.antena_estado = 'OPERATIVA';
          updatedEq.antena_omitida_cotizacion = true;
        }
        if (nLow.includes('bater')) {
          updatedEq.bateriaEstado = 'OPERATIVA';
          updatedEq.bateria_estado = 'OPERATIVA';
          updatedEq.bateria_omitida_cotizacion = true;
        }
      });

      updatedEq.notas_adicionales = serializeEquipoMetadata(updatedEq);
      return updatedEq;
    });

    updateForm({ equipos: nextEquipos });
  };

  // Sumatoria total general (excluye estrictamente ítems opcionales)
  const sumatoriaTotal = useMemo(() => {
    return subtotal1 + subtotal2;
  }, [subtotal1, subtotal2]);

  return (
    <div className="space-y-6 animate-slideUp font-sans pb-16">
      {/* Aviso de Modo Solo Lectura para Técnicos */}
      {isTecnico && (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center gap-3 text-amber-800 text-xs sm:text-sm font-medium">
          <Lock size={18} className="text-amber-600 shrink-0" />
          <span>
            <strong>Modo Consulta Técnica:</strong> Su perfil tiene acceso de visualización. Los precios, moneda de cobro y condiciones comerciales son administrados exclusivamente por Recepción y Gerencia.
          </span>
        </div>
      )}

      {/* Cabecera del Paso */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
            Fase 3: Presupuesto y Términos Comerciales
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Defina la moneda oficial, mano de obra por radio y condiciones para el informe formal.
          </p>
        </div>

        {/* 1. Selector Dual de Moneda (Bs. vs Usd.) */}
        <div className="flex items-center gap-1.5 p-1.5 bg-slate-200/80 rounded-2xl shrink-0 self-start sm:self-auto">
          <button
            type="button"
            disabled={isTecnico}
            onClick={() => handleMonedaChange('BOB')}
            className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              moneda === 'BOB'
                ? 'bg-white text-gray-900 shadow-md ring-1 ring-slate-300'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>Bolivianos</span>
            <span className={`text-[10px] px-2 py-0.5 rounded font-black ${
              moneda === 'BOB' ? 'bg-red-50 text-[#E30613]' : 'bg-slate-300 text-gray-600'
            }`}>
              Bs.
            </span>
          </button>

          <button
            type="button"
            disabled={isTecnico}
            onClick={() => handleMonedaChange('USD')}
            className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              moneda === 'USD'
                ? 'bg-white text-gray-900 shadow-md ring-1 ring-slate-300'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            <span>Dólares</span>
            <span className={`text-[10px] px-2 py-0.5 rounded font-black ${
              moneda === 'USD' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-300 text-gray-600'
            }`}>
              Usd.
            </span>
          </button>
        </div>
      </div>

      {/* Tabs de Selección de Equipos de la Flota */}
      <EquipmentTabs
        equipos={formData.equipos}
        activeIndex={activeEquipoIndex}
        onSelect={setActiveEquipoIndex}
        showAdd={false}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUMNA IZQUIERDA: DESGLOSE DE COSTOS (SUBTOTAL 1 Y 2) */}
        <div className="lg:col-span-7 space-y-6">
          {/* 2. Desglose Económico por Equipos (Subtotal 1) */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="p-2 bg-red-50 text-[#E30613] rounded-xl">
                  <Wrench size={18} />
                </span>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">
                    Sub total 1: Servicio Técnico y Mano de Obra
                  </h3>
                  <p className="text-xs text-gray-400">
                    Ítem seleccionado: <strong className="text-gray-700">{formatEquipoHeaderWithSerial(equipo, { includeBand: false })}</strong>
                  </p>
                </div>
              </div>
            </div>

            {/* Selector interactivo de radios de la flota */}
            {formData.equipos.length > 1 && (
              <div className="space-y-1.5 p-3.5 bg-slate-50 border border-slate-200/90 rounded-2xl">
                <div className="flex items-center justify-between pb-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                    <Radio size={13} className="text-[#E30613]" />
                    <span>Lote de Radios ({formData.equipos.length} equipos):</span>
                  </span>
                  <span className="text-[10px] text-gray-400 italic">Seleccione el radio a configurar</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {formData.equipos.map((eqItem, idx) => {
                    const isSelected = idx === activeEquipoIndex;
                    const cost = parseFloat(eqItem.costo_servicio) || 0;
                    const serieStr = eqItem.serie || eqItem.numero_serie || 'S/N';
                    return (
                      <button
                        key={eqItem.id || idx}
                        type="button"
                        onClick={() => setActiveEquipoIndex(idx)}
                        className={`p-3 rounded-xl text-left border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                          isSelected
                            ? 'bg-red-50/90 border-[#E30613] text-gray-900 shadow-sm ring-2 ring-red-500/20'
                            : 'bg-white border-slate-200 text-gray-600 hover:bg-slate-100/80 hover:border-slate-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                              isSelected ? 'bg-[#E30613] text-white' : 'bg-slate-200 text-gray-700'
                            }`}>
                              Radio #{idx + 1}
                            </span>
                            <span className="font-bold text-xs text-gray-900 truncate">
                              {getDeviceFullLabel(eqItem, idx + 1)}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-gray-500 block truncate mt-1">
                            Serie: {serieStr}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-[10px] text-gray-400 block font-bold">Mano de Obra:</span>
                          <span className={`font-mono font-black text-sm ${isSelected ? 'text-[#E30613]' : 'text-gray-900'}`}>
                            {formatCurrency(cost, moneda)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Checkbox: Cliente No Autorizó la Reparación */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-start gap-3">
              <input
                type="checkbox"
                id={`check-no-autorizo-${activeEquipoIndex}`}
                disabled={isTecnico}
                checked={Boolean(equipo.no_autorizo_revision)}
                onChange={(e) => handleToggleNoAutorizo(e.target.checked)}
                className="mt-1 h-4 w-4 rounded text-red-600 focus:ring-red-500 cursor-pointer"
              />
              <label htmlFor={`check-no-autorizo-${activeEquipoIndex}`} className="text-xs text-gray-700 font-medium cursor-pointer">
                <strong className="block text-gray-900 font-bold">
                  El cliente no autorizó la reparación (solo cobro de revisión)
                </strong>
                Si se activa, se aplica automáticamente la nota legal y el monto fijo de revisión acordado ({formatCurrency(condiciones.costoRevision, moneda)}).
              </label>
            </div>

            {/* Monto de Mano de Obra */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-700">
                  Mano de Obra / Servicio Técnico para Radio #{activeEquipoIndex + 1} ({moneda === 'USD' ? 'Usd.' : 'Bs.'})
                </label>
                {equipo.no_autorizo_revision && (
                  <span className="text-[11px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                    Tarifa de Revisión Aplicada
                  </span>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-gray-400 text-base">
                  {moneda === 'USD' ? 'Usd.' : 'Bs.'}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={isTecnico}
                  value={equipo.costo_servicio !== undefined ? equipo.costo_servicio : ''}
                  onChange={(e) => updateEquipo(activeEquipoIndex, { costo_servicio: e.target.value })}
                  placeholder="0.00"
                  className="w-full pl-16 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xl font-black text-gray-900 focus:outline-none focus:bg-white focus:border-[#E30613] disabled:bg-slate-100 disabled:text-gray-500"
                />
              </div>

              {/* Botón de Ayuda para aplicar precio a todos los radios del lote */}
              {formData.equipos.length > 1 && !isTecnico && (
                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleAplicarPrecioATodos}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100/80 px-3 py-1.5 rounded-xl border border-red-200/80 transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Copiar este costo de mano de obra a todos los equipos del lote"
                  >
                    <Sparkles size={13} className="text-[#E30613]" />
                    <span>Aplicar este precio ({formatCurrency(parseFloat(equipo.costo_servicio) || 0, moneda)}) a todos los radios del lote</span>
                  </button>
                  <span className="text-[11px] text-gray-400 font-medium">
                    {formData.equipos.length} radios en total
                  </span>
                </div>
              )}
            </div>

            {/* Descripción Técnica del Trabajo a realizar */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-700 block">
                  Descripción del Trabajo Técnico Realizado / Por Realizar (Radio #{activeEquipoIndex + 1})
                </label>
                {equipo.descripcion_servicio_manual ? (
                  <span className="text-[10px] text-amber-700 font-bold bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                    ✏️ Editado manualmente
                  </span>
                ) : (
                  <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <Check size={11} /> Autogenerado según Fase 2
                  </span>
                )}
              </div>
              <textarea
                rows={3}
                disabled={isTecnico}
                value={getDescripcionEfectiva(equipo)}
                onChange={(e) => {
                  const val = e.target.value;
                  updateEquipo(activeEquipoIndex, { 
                    descripcion_servicio: val,
                    descripcion_servicio_manual: true
                  });
                }}
                placeholder="Ej: (Servicio técnico, reparación/reemplazo de componentes, revisión general...)"
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-gray-800 focus:outline-none focus:bg-white focus:border-[#E30613] disabled:bg-slate-100 leading-relaxed font-mono"
              />
              <div className="flex items-center justify-between mt-1">
                <p className="text-[11px] text-gray-400 italic">
                  Este texto se incluirá en el Informe A4 y Word (.docx) debajo de este equipo específico.
                </p>
                {equipo.descripcion_servicio_manual && (
                  <button
                    type="button"
                    onClick={() => {
                      updateEquipo(activeEquipoIndex, {
                        descripcion_servicio: generarDescripcionServicio(equipo),
                        descripcion_servicio_manual: false
                      });
                    }}
                    className="text-[11px] text-red-600 hover:text-red-700 font-bold underline cursor-pointer"
                  >
                    Restaurar texto automático
                  </button>
                )}
              </div>
            </div>

            {/* Total parcial Subtotal 1 y resumen de lote */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              {formData.equipos.length > 1 && (
                <div className="space-y-1.5 pb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                    Resumen Mano de Obra de la Flota:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {formData.equipos.map((eqItem, idx) => (
                      <div key={eqItem.id || idx} className="flex justify-between items-center bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200/70">
                        <span className="text-gray-700 font-medium truncate">
                          Radio #{idx + 1}: {eqItem.marca} {eqItem.modelo || 'S/M'}
                        </span>
                        <span className="font-mono font-bold text-gray-900 ml-2 shrink-0">
                          {formatCurrency(parseFloat(eqItem.costo_servicio) || 0, moneda)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-xs sm:text-sm font-bold pt-1 border-t border-dotted border-slate-200">
                <span className="text-gray-600">Sub total 1 Servicio Técnico (Todos los radios):</span>
                <span className="font-mono text-gray-900 text-base font-black">
                  {formatCurrency(subtotal1, moneda)}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Desglose de Accesorios y Repuestos (Subtotal 2) */}
          <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">
                    Sub total 2: Accesorios y Repuestos Cotizados
                  </h3>
                  <p className="text-xs text-gray-400">
                    Piezas de Fase 1/2 y catálogo. Los ítems Opcionales se muestran aparte sin sumarse al total.
                  </p>
                </div>
              </div>

              {formData.equipos.length > 1 && (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-gray-700 bg-slate-100 hover:bg-slate-200/70 px-3 py-1.5 rounded-xl border border-slate-200 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={agruparLote}
                    onChange={(e) => setAgruparLote(e.target.checked)}
                    className="rounded text-[#E30613] cursor-pointer"
                  />
                  <Layers size={14} className="text-[#E30613]" />
                  <span>Agrupar repetidos</span>
                </label>
              )}
            </div>

            {/* Buscador Rápido Combobox de Repuestos y Accesorios */}
            {!isTecnico && (
              <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <label className="text-xs font-bold text-gray-700 uppercase flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-blue-600" />
                    <span>Añadir Accesorio o Repuesto del Catálogo:</span>
                  </label>
                  <span className="text-[11px] text-gray-400 font-medium">
                    Asignado a: <strong className="text-gray-700">{getDeviceFullLabel(equipo, activeEquipoIndex + 1)}</strong>
                  </span>
                </div>
                <RepuestoCombobox
                  moneda={moneda}
                  placeholder={`Buscar repuesto compatible con ${equipo.modelo || 'radio'} (ej: Batería, Antena, PTT, Clip)...`}
                  onSelect={handleAgregarRepuestoCatalogo}
                />
              </div>
            )}

            {todosAccesorios.length === 0 ? (
              <div className="p-6 text-center text-gray-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs">
                No hay accesorios o repuestos marcados con reemplazo para esta orden. Utilice el buscador superior para agregar ítems.
              </div>
            ) : (
              <div className="space-y-3">
                {/* Encabezado tipo tabla en desktop */}
                <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-3 text-[10px] font-black uppercase tracking-wider text-gray-400">
                  <div className="col-span-5">Descripción / Modelo</div>
                  <div className="col-span-2 text-center">Cantidad</div>
                  <div className="col-span-2 text-right">Precio Unit.</div>
                  <div className="col-span-3 text-right">Subtotal / Acciones</div>
                </div>

                {todosAccesorios.map((item) => {
                  const itemSubtotal = item.cantidad * item.precio;
                  return (
                    <div
                      key={`${item.id}-${item.es_opcional ? 'opt' : 'obl'}`}
                      className={`p-3.5 rounded-2xl border flex flex-col sm:grid sm:grid-cols-12 sm:items-center gap-3 text-xs transition-all ${
                        item.es_opcional
                          ? 'bg-amber-50/50 border-amber-200/90'
                          : 'bg-slate-50 border-slate-200/80'
                      }`}
                    >
                      <div className="sm:col-span-5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-gray-800 text-sm">{item.nombre}</span>
                          {item.modeloRef && item.modeloRef.toLowerCase() !== item.nombre.toLowerCase() && (
                            <span className="text-[10px] font-semibold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                              {item.modeloRef}
                            </span>
                          )}
                          {item.es_opcional && (
                            <span className="text-[10px] font-black text-amber-800 bg-amber-200/70 px-2 py-0.5 rounded">
                              Opcional (No suma al total)
                            </span>
                          )}
                          {item.agrupado && (
                            <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                              Agrupado ({item.origenItems?.length} ítems)
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-gray-500 block mt-0.5 truncate">
                          Para: {(item.equiposLabels || [item.equipoNombre]).join(', ')}
                        </span>
                      </div>

                      {/* Cantidad */}
                      <div className="sm:col-span-2 flex items-center sm:justify-center gap-1.5">
                        <span className="sm:hidden text-[10px] text-gray-400 uppercase font-bold">Cant:</span>
                        <input
                          type="number"
                          min="1"
                          disabled={isTecnico}
                          value={item.cantidad}
                          onChange={(e) => handleUpdateAccesorio(item, 'cantidad', e.target.value)}
                          className="w-16 px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-center font-mono font-bold"
                        />
                      </div>

                      {/* Precio Unitario */}
                      <div className="sm:col-span-2 flex items-center sm:justify-end gap-1.5">
                        <span className="sm:hidden text-[10px] text-gray-400 uppercase font-bold">P.U:</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          disabled={isTecnico}
                          value={item.precio}
                          onChange={(e) => handleUpdateAccesorio(item, 'precio', e.target.value)}
                          className="w-24 px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-right font-mono font-bold"
                        />
                      </div>

                      {/* Opcional + Subtotal + Eliminar */}
                      <div className="sm:col-span-3 flex items-center justify-between sm:justify-end gap-2.5 flex-wrap">
                        <label className="flex items-center gap-1.5 text-[11px] text-gray-700 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={isTecnico}
                            checked={item.es_opcional}
                            onChange={(e) => handleUpdateAccesorio(item, 'es_opcional', e.target.checked)}
                            className="rounded text-amber-600 cursor-pointer"
                          />
                          <span>Opcional</span>
                        </label>

                        <span className={`font-mono font-black min-w-[72px] text-right ${item.es_opcional ? 'text-amber-700' : 'text-gray-900'}`}>
                          {formatCurrency(itemSubtotal, moneda)}
                        </span>

                        {!isTecnico && (
                          <button
                            type="button"
                            onClick={() => handleEliminarAccesorio(item)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Eliminar ítem de la cotización"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold">
                    <span className="text-gray-600">Sub total 2 Accesorios y Repuestos (Obligatorios):</span>
                    <span className="font-mono text-gray-900 text-base font-black">
                      {formatCurrency(subtotal2, moneda)}
                    </span>
                  </div>
                  {subtotalOpcionales > 0 && (
                    <div className="flex items-center justify-between text-xs font-semibold text-amber-700 bg-amber-50/70 px-3 py-1.5 rounded-xl border border-amber-200/70">
                      <span>Cotización Opcional / Sugerida ({accesoriosOpcionales.length} ítem(s) — No suma al total):</span>
                      <span className="font-mono font-bold">
                        {formatCurrency(subtotalOpcionales, moneda)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* COLUMNA DERECHA: RESUMEN EJECUTIVO Y PARÁMETROS COMERCIALES */}
        <div className="lg:col-span-5 space-y-6">
          {/* 4. Tarjeta Ejecutiva Navy (#0B1B2B) con Sumatoria Total e Importe Literal */}
          <div className="bg-[#0B1B2B] text-white rounded-3xl p-6 sm:p-7 shadow-xl relative overflow-hidden space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#E30613]">
                Liquidación Económica
              </span>
              <span className="text-xs font-mono font-bold bg-white/10 px-2.5 py-1 rounded-lg">
                {moneda === 'USD' ? 'DÓLARES (Usd.)' : 'BOLIVIANOS (Bs.)'}
              </span>
            </div>

            {/* Desglose resumido */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-gray-300">
                <span>Sub total 1 (Servicio técnico):</span>
                <span className="font-mono font-bold">{formatCurrency(subtotal1, moneda)}</span>
              </div>
              <div className="flex justify-between text-gray-300">
                <span>Sub total 2 (Accesorios/Repuestos):</span>
                <span className="font-mono font-bold">{formatCurrency(subtotal2, moneda)}</span>
              </div>
              {subtotalOpcionales > 0 && (
                <div className="flex justify-between text-amber-300 pt-1 border-t border-white/10">
                  <span>Cotización Opcional (No incluida):</span>
                  <span className="font-mono font-bold">{formatCurrency(subtotalOpcionales, moneda)}</span>
                </div>
              )}
            </div>

            {/* Sumatoria Total */}
            <div className="pt-3 border-t border-white/10 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1">
                SUMATORIA TOTAL: Servicio técnico + Accesorios
              </span>
              <div className="text-3xl sm:text-4xl font-black text-white tracking-tight drop-shadow font-mono">
                {formatCurrency(sumatoriaTotal, moneda)}
              </div>
            </div>

            {/* Importe Literal Oficial */}
            <div className="p-3.5 bg-white/5 border border-white/10 rounded-2xl">
              <p className="text-[11px] leading-relaxed font-bold uppercase text-gray-200">
                {getImporteLiteral(sumatoriaTotal, moneda)}
              </p>

              {/* Cláusula cambiaria obligatoria para USD */}
              {moneda === 'USD' && (
                <p className="text-[11px] font-bold text-amber-300 mt-2.5 pt-2 border-t border-white/10 leading-relaxed">
                  {CLAUSULA_CAMBIARIA_USD}
                </p>
              )}
            </div>
          </div>

          {/* 5. Configuración de Parámetros y Cláusulas del Documento */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-5">
            <h3 className="font-bold text-gray-900 text-sm uppercase tracking-wider flex items-center gap-2">
              <FileText size={16} className="text-[#E30613]" />
              <span>Condiciones y Parámetros del Documento</span>
            </h3>

            {/* Selector de Garantía */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-2">
                Garantía de Reparación
              </label>
              <div className="space-y-2">
                {GARANTIA_OPTIONS.map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer text-xs ${
                      condiciones.tipoGarantia === opt.id
                        ? 'bg-red-50/60 border-red-300 text-gray-900 font-bold'
                        : 'bg-slate-50 border-slate-200 text-gray-600 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="radio"
                      name="tipoGarantia"
                      disabled={isTecnico}
                      checked={condiciones.tipoGarantia === opt.id}
                      onChange={() => updateCondiciones({ tipoGarantia: opt.id, textoGarantia: opt.texto })}
                      className="mt-0.5 text-red-600 cursor-pointer"
                    />
                    <div>
                      <span className="block font-bold">{opt.label}</span>
                      <span className="text-[10px] text-gray-500 font-normal">{opt.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Switches de Cláusulas */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              {/* Switch Conclusiones / Recomendaciones */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-gray-800 block">
                    Sección Conclusiones / Recomendaciones
                  </span>
                  <span className="text-[11px] text-gray-400">
                    Muestra viñetas de análisis técnico antes de los precios
                  </span>
                </div>
                <input
                  type="checkbox"
                  disabled={isTecnico}
                  checked={condiciones.incluirConclusiones}
                  onChange={(e) => updateCondiciones({ incluirConclusiones: e.target.checked })}
                  className="h-4 w-4 rounded text-red-600 cursor-pointer"
                />
              </div>

              {/* Switch Garantía Baterías */}
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-gray-800 block">
                    Garantía de Baterías Nuevas (3 meses)
                  </span>
                  <span className="text-[11px] text-gray-400">
                    Incluye la cláusula de prueba para baterías adquiridas
                  </span>
                </div>
                <input
                  type="checkbox"
                  disabled={isTecnico}
                  checked={condiciones.incluirGarantiaBaterias}
                  onChange={(e) => updateCondiciones({ incluirGarantiaBaterias: e.target.checked })}
                  className="h-4 w-4 rounded text-red-600 cursor-pointer"
                />
              </div>
            </div>

            {/* Inputs editables de términos */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                  Vigencia Informe
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    disabled={isTecnico}
                    value={condiciones.diasVigencia}
                    onChange={(e) => updateCondiciones({ diasVigencia: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-gray-800"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-gray-400">días</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                  Tiempo Entrega
                </label>
                <input
                  type="text"
                  disabled={isTecnico}
                  value={condiciones.tiempoEntrega}
                  onChange={(e) => updateCondiciones({ tiempoEntrega: e.target.value })}
                  placeholder="1 a 2 semanas"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-gray-800"
                />
              </div>
            </div>

            {/* Costo de revisión por no autorización */}
            <div>
              <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                Costo Revisión por No Autorización ({moneda === 'USD' ? 'Usd.' : 'Bs.'})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={isTecnico}
                value={condiciones.costoRevision}
                onChange={(e) => updateCondiciones({ costoRevision: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-gray-800"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
