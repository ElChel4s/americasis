"use client";

import React, { useState, useRef, useEffect } from 'react';
import { User, ScanLine, Settings2, Camera, Upload, ImagePlus, X, Aperture, Plus, Radio, Trash2, Smartphone, UserCheck } from 'lucide-react';
import QrMobileModal from '@/components/modals/QrMobileModal';
import ImageCropModal from '@/components/modals/ImageCropModal';
import BarcodeScannerModal from '@/components/modals/BarcodeScannerModal';
import EquipmentTabs from '@/components/orders/EquipmentTabs';
import { OrdersService } from '@/lib/services/orders.service';
import {
  TIPOS_DISPOSITIVO,
  ACCESORIOS_SUELTOS_DESTINOS,
  ACCESORIOS_SUELTOS_TIPOS,
  CATALOGOS_ACCESORIOS_POR_TIPO,
  getDeviceType,
  getDevicePrefix,
  parseEquipoMetadata,
  serializeEquipoMetadata
} from '@/lib/utils/deviceType';

const MARCAS_RADIO = ['Motorola', 'Vertex Standard', 'Yaesu', 'Kenwood', 'Icom', 'Hytera', 'Baofeng', 'Otro'];
const MODELOS_COMUNES = ['DEP450', 'PRO5150', 'EP450', 'DGM4100', 'DGP8550', 'VX-2100', 'VX-2200', 'FT-2980R', 'EM200', 'FTM-3100'];
const DEFAULT_CATALOGO = ['Antena', 'Batería', 'Cargador de Base', 'Clip de Cinturón', 'Micrófono de Palma', 'Manos Libres / PTT', 'Eliminador de Batería', 'Funda de Cuero', 'Otros'];


export default function Step1Reception({ 
  formData = { ordenServicio: '', cliente: '', equipos: [{ id: '1', accesoriosRecepcion: {} }] }, 
  updateForm, 
  updateEquipo, 
  addEquipo, 
  removeEquipo, 
  activeEquipoIndex = 0, 
  setActiveEquipoIndex,
  onNext
}) {
  const [showQRModal, setShowQRModal] = useState(false);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
  const [technicians, setTechnicians] = useState([]);

  useEffect(() => {
    const loadTechs = () => {
      OrdersService.getTechnicians().then(list => {
        setTechnicians(Array.isArray(list) ? list : []);
      }).catch(() => {});
    };

    loadTechs();
    window.addEventListener('americasis_users_updated', loadTechs);
    window.addEventListener('storage', loadTechs);
    return () => {
      window.removeEventListener('americasis_users_updated', loadTechs);
      window.removeEventListener('storage', loadTechs);
    };
  }, []);

  const [nuevoAccesorioRecepcion, setNuevoAccesorioRecepcion] = useState('');
  const [catalogoRecepcion, setCatalogoRecepcion] = useState(DEFAULT_CATALOGO);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('america_catalogo_accesorios');
      if (saved) setCatalogoRecepcion(JSON.parse(saved));
    } catch (e) {}
  }, []);
  const fileInputRef = useRef(null);

  const equipo = formData.equipos[activeEquipoIndex] || {};
  const metaEquipo = parseEquipoMetadata(equipo);
  const currentTipo = getDeviceType(equipo);
  const isAccesorioSuelto = currentTipo === 'Accesorio Suelto';
  const catalogoActivo = currentTipo === 'Radio Móvil / Base'
    ? CATALOGOS_ACCESORIOS_POR_TIPO['Radio Móvil / Base']
    : (currentTipo === 'Repetidora / Estación Base'
      ? CATALOGOS_ACCESORIOS_POR_TIPO['Repetidora / Estación Base']
      : (isAccesorioSuelto ? [] : catalogoRecepcion));

  const handleAgregarAccesorio = (e) => {
    if (e) e.preventDefault();
    const texto = nuevoAccesorioRecepcion.trim();
    if (!texto) return;
    if (!catalogoRecepcion.includes(texto)) {
      const nuevoCat = [...catalogoRecepcion, texto];
      setCatalogoRecepcion(nuevoCat);
      try {
        localStorage.setItem('america_catalogo_accesorios', JSON.stringify(nuevoCat));
      } catch (err) {}
    }
    setNuevoAccesorioRecepcion('');
  };

  const eliminarAccesorioRecepcion = (item) => {
    const nuevoCat = catalogoRecepcion.filter(a => a !== item);
    setCatalogoRecepcion(nuevoCat);
    try {
      localStorage.setItem('america_catalogo_accesorios', JSON.stringify(nuevoCat));
    } catch (err) {}
  };

  // Sincronizar evidencias recibidas en vivo desde el celular
  const handleSyncEvidencias = (syncedImages) => {
    if (!Array.isArray(syncedImages)) return;
    const currentImages = equipo.imagenes || [];
    const currentUrls = new Set(currentImages.map(img => img.url));
    const newItems = syncedImages.filter(img => !currentUrls.has(img.url));
    if (newItems.length > 0) {
      updateEquipo(activeEquipoIndex, {
        imagenes: [...currentImages, ...newItems]
      });
    }
  };

  const [isOptimizing, setIsOptimizing] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState(null);

  const handleImageSelect = async (files) => {
    if (!files || files.length === 0) return;

    // Si es una sola foto (ej. tomada con la cámara), abrir herramienta de recorte tipo WhatsApp
    if (files.length === 1) {
      const rawUrl = URL.createObjectURL(files[0]);
      setCropImageSrc(rawUrl);
      setCropModalOpen(true);
      return;
    }
    
    setIsOptimizing(true);
    const safetyTimer = setTimeout(() => {
      setIsOptimizing(false);
    }, 15000);

    try {
      const { compressToSafeEvidence } = await import('@/lib/utils/imageCompressor');
      const currentImages = equipo.imagenes || equipo.imagenesRecepcion || [];
      const newItems = [];
      
      for (const file of Array.from(files)) {
        try {
          const safeImg = await compressToSafeEvidence(file, {
            etapa: 'RECEPCION',
            name: file.name,
            equipoId: equipo.id,
            ordenId: formData?.id
          });
          if (safeImg) newItems.push(safeImg);
        } catch (fErr) {
          console.warn('Error procesando foto:', fErr);
        }
      }
      
      if (newItems.length > 0) {
        const combined = [...currentImages, ...newItems];
        updateEquipo(activeEquipoIndex, { 
          imagenes: combined,
          imagenesRecepcion: combined
        });

        if (formData?.id) {
          const updatedEquipos = [...(formData.equipos || [])];
          updatedEquipos[activeEquipoIndex] = {
            ...updatedEquipos[activeEquipoIndex],
            imagenes: combined,
            imagenesRecepcion: combined
          };
          OrdersService.updateOrderLocal(formData.id, {
            ...formData,
            equipos: updatedEquipos
          });
        }
      }
    } catch (err) {
      console.error('Error optimizando imágenes en Step 1:', err);
      alert('Hubo un error al optimizar las imágenes: ' + (err.message || 'Error desconocido'));
    } finally {
      clearTimeout(safetyTimer);
      setIsOptimizing(false);
    }
  };

  const handleCropComplete = async (croppedBlob, croppedUrl) => {
    setCropModalOpen(false);
    setIsOptimizing(true);
    const safetyTimer = setTimeout(() => {
      setIsOptimizing(false);
    }, 15000);

    try {
      const { compressToSafeEvidence } = await import('@/lib/utils/imageCompressor');
      const safeImg = await compressToSafeEvidence(croppedBlob, {
        etapa: 'RECEPCION',
        name: `recepcion-${Date.now()}.webp`,
        equipoId: equipo.id,
        ordenId: formData?.id
      });
      const currentImages = equipo.imagenes || equipo.imagenesRecepcion || [];
      const combined = [...currentImages, safeImg];
      updateEquipo(activeEquipoIndex, {
        imagenes: combined,
        imagenesRecepcion: combined
      });

      if (formData?.id) {
        const updatedEquipos = [...(formData.equipos || [])];
        updatedEquipos[activeEquipoIndex] = {
          ...updatedEquipos[activeEquipoIndex],
          imagenes: combined,
          imagenesRecepcion: combined
        };
        OrdersService.updateOrderLocal(formData.id, {
          ...formData,
          equipos: updatedEquipos
        });
      }
    } catch (err) {
      console.error('Error procesando imagen recortada:', err);
      alert('Error procesando foto recortada: ' + (err.message || 'Error desconocido'));
    } finally {
      clearTimeout(safetyTimer);
      setIsOptimizing(false);
    }
  };

  const handleRemoveImage = async (index) => {
    if (typeof window !== 'undefined' && !window.confirm('¿Desea eliminar esta fotografía de recepción?')) {
      return;
    }
    const current = equipo.imagenes || equipo.imagenesRecepcion || [];
    const foto = current[index];
    const updated = current.filter((_, i) => i !== index);

    // 1. Actualizar estado local de React
    updateEquipo(activeEquipoIndex, { 
      imagenes: updated,
      imagenesRecepcion: updated
    });

    // 2. Actualizar inmediatamente el objeto de la orden en el contexto y localStorage
    if (formData?.id) {
      const updatedEquipos = [...(formData.equipos || [])];
      updatedEquipos[activeEquipoIndex] = {
        ...updatedEquipos[activeEquipoIndex],
        imagenes: updated,
        imagenesRecepcion: updated
      };
      const ordenActualizada = {
        ...formData,
        equipos: updatedEquipos
      };
      OrdersService.updateOrderLocal(formData.id, ordenActualizada);
    }

    // 3. Si la foto ya tenía ID en Supabase (equipo_evidencias), disparar eliminación en BD/Storage:
    if (foto?.id) {
      try {
        await OrdersService.deleteEvidenceFoto(foto);
      } catch (err) {
        console.error("Error al borrar foto en Supabase:", err);
      }
    }
  };

  const imagePreviews = equipo.imagenes || equipo.imagenesRecepcion || [];

  return (
    <div className="space-y-6 animate-slideUp">
      {/* Title */}
      <div className="mb-2">
        <h2 className="section-title">
          Recepción del Equipo
        </h2>
        <p className="text-gray-400 text-sm sm:text-base">Registre los datos del equipo para iniciar la orden de servicio.</p>
      </div>

      {/* Cliente y Orden de Servicio */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <label className="input-label">Número de Orden de Servicio (# O.S.)</label>
            <input 
              type="text" 
              placeholder="Ej. OS-00124"
              className="input-field text-lg font-bold text-primary-600 placeholder:font-normal placeholder:text-primary-300 bg-primary-50/50 border-primary-200 focus:border-primary-500 focus:ring-primary-500/20"
              value={formData.ordenServicio || ''}
              onChange={(e) => updateForm({ ordenServicio: e.target.value })}
            />
          </div>
          <div>
            <label className="input-label">
              <User size={14} className="text-muted-foreground"/> Cliente o Empresa
            </label>
            <input 
              type="text" 
              placeholder="Ej. MINERA SAN CRISTOBAL"
              className="input-field text-lg uppercase"
              value={formData.cliente || ''}
              onChange={(e) => updateForm({ cliente: e.target.value.toUpperCase() })}
            />
          </div>
          <div>
            <label className="input-label flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-bold text-gray-800">
                <UserCheck size={14} className="text-[#E30613]"/> Técnico Asignado
              </span>
              <span className="text-[10px] text-gray-400 font-normal">Opcional</span>
            </label>
            <select
              className="input-field text-xs sm:text-sm font-semibold text-gray-800 bg-slate-50 border border-slate-300 focus:border-[#E30613] focus:bg-white cursor-pointer"
              value={(() => {
                const currentTechId = formData.usuario_tecnico_id || formData.tecnicoAsignadoId || formData.tecnico_asignado_id || '';
                const matched = technicians.find(t => 
                  (currentTechId && (String(t.id) === String(currentTechId) || (t.legacy_id && String(t.legacy_id) === String(currentTechId)))) ||
                  (formData.tecnico_nombre_manual && t.nombre_completo.toLowerCase() === formData.tecnico_nombre_manual.toLowerCase()) ||
                  (formData.tecnicoNombre && t.nombre_completo.toLowerCase() === formData.tecnicoNombre.toLowerCase())
                );
                return matched ? matched.id : currentTechId;
              })()}
              onChange={(e) => {
                const techId = e.target.value;
                const tech = technicians.find(t => String(t.id) === String(techId) || (t.legacy_id && String(t.legacy_id) === String(techId)));
                updateForm({
                  tecnicoAsignadoId: techId || null,
                  tecnico_asignado_id: techId || null,
                  tecnicoNombre: tech ? tech.nombre_completo : null,
                  usuario_tecnico_id: techId || null,
                  tecnico_nombre_manual: tech ? tech.nombre_completo : null
                });
              }}
            >
              <option value="">-- Sin Asignar (Cualquier técnico puede solicitar) --</option>
              {technicians.map(t => (
                <option key={t.id} value={t.id}>
                  👤 {t.nombre_completo} ({t.email})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tabs de equipos */}
      <EquipmentTabs
        equipos={formData.equipos}
        activeIndex={activeEquipoIndex}
        onSelect={setActiveEquipoIndex}
        onAdd={addEquipo}
        onRemove={removeEquipo}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
        
        {/* Left Column: Main data */}
        <div className="lg:col-span-7 space-y-5">
          <div className="card space-y-5">
            {/* Tipo de Dispositivo + Marca + Modelo */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="input-label flex items-center justify-between">
                  <span>Tipo Dispositivo</span>
                  <span className="text-[10px] text-red-600 font-bold uppercase">{getDevicePrefix(equipo)}</span>
                </label>
                <select 
                  className="input-field cursor-pointer font-bold text-gray-800 bg-slate-50 border-slate-300 focus:bg-white focus:border-red-500"
                  value={equipo.tipo_dispositivo || currentTipo}
                  onChange={(e) => {
                    const nuevoTipo = e.target.value;
                    if (nuevoTipo === 'Accesorio Suelto') {
                      const nextEq = {
                        ...equipo,
                        tipo_dispositivo: nuevoTipo,
                        tipoDispositivo: nuevoTipo,
                        banda: 'OTRA',
                        accesorio_para: metaEquipo.accesorioPara || 'Handy',
                        accesorioPara: metaEquipo.accesorioPara || 'Handy',
                        accesorio_tipo: metaEquipo.accesorioTipo || 'Cargador de mesa completo',
                        accesorioTipo: metaEquipo.accesorioTipo || 'Cargador de mesa completo',
                        serie: equipo.serie && equipo.serie.trim() ? equipo.serie : 'SIN SERIE',
                        numero_serie: equipo.numero_serie && equipo.numero_serie.trim() ? equipo.numero_serie : 'SIN SERIE',
                        accesoriosRecepcion: {},
                        accesorios: []
                      };
                      nextEq.notas_adicionales = serializeEquipoMetadata(nextEq);
                      updateEquipo(activeEquipoIndex, nextEq);
                    } else {
                      const nextEq = {
                        ...equipo,
                        tipo_dispositivo: nuevoTipo,
                        tipoDispositivo: nuevoTipo,
                        banda: equipo.banda === 'OTRA' || !equipo.banda ? 'VHF' : equipo.banda,
                        serie: equipo.serie === 'SIN SERIE' ? '' : (equipo.serie || ''),
                        numero_serie: equipo.numero_serie === 'SIN SERIE' ? '' : (equipo.numero_serie || '')
                      };
                      nextEq.notas_adicionales = serializeEquipoMetadata(nextEq);
                      updateEquipo(activeEquipoIndex, nextEq);
                    }
                  }}
                >
                  {TIPOS_DISPOSITIVO.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="input-label">Marca</label>
                <select 
                  className="input-field appearance-none cursor-pointer"
                  value={equipo.marca || ''}
                  onChange={(e) => updateEquipo(activeEquipoIndex, { marca: e.target.value })}
                >
                  <option value="" disabled>Seleccionar...</option>
                  {MARCAS_RADIO.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="input-label">{isAccesorioSuelto ? 'Modelo Compatible' : 'Modelo'}</label>
                <input 
                  type="text" 
                  list="modelos-comunes-list"
                  placeholder={isAccesorioSuelto ? 'Ej. DEP450, PMLN5228, EM200' : 'Ej. DEP450, VX-2100, FTM-3100'}
                  className="input-field uppercase font-bold text-gray-900"
                  value={equipo.modelo || ''}
                  onChange={(e) => {
                    const nuevoModelo = e.target.value;
                    const updates = { modelo: nuevoModelo };
                    if (!equipo.tipo_dispositivo) {
                      const detected = getDeviceType({ ...equipo, modelo: nuevoModelo });
                      updates.tipo_dispositivo = detected;
                      updates.tipoDispositivo = detected;
                    }
                    updateEquipo(activeEquipoIndex, updates);
                  }}
                />
                <datalist id="modelos-comunes-list">
                  {MODELOS_COMUNES.map(m => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Campos específicos cuando es Accesorio Suelto */}
            {isAccesorioSuelto && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 animate-slideUp">
                <div>
                  <label className="input-label">¿Para qué equipo es?</label>
                  <div className="flex gap-2 h-[46px]">
                    {ACCESORIOS_SUELTOS_DESTINOS.map((dest) => {
                      const activeDest = (metaEquipo.accesorioPara || 'Handy') === dest;
                      return (
                        <button
                          key={dest}
                          type="button"
                          onClick={() => {
                            const nextEq = {
                              ...equipo,
                              tipo_dispositivo: 'Accesorio Suelto',
                              accesorio_para: dest,
                              accesorioPara: dest
                            };
                            nextEq.notas_adicionales = serializeEquipoMetadata(nextEq);
                            updateEquipo(activeEquipoIndex, nextEq);
                          }}
                          className={`flex-1 rounded-xl border-2 font-bold text-xs transition-all cursor-pointer ${
                            activeDest
                              ? 'bg-[#E30613] text-white border-[#E30613] shadow-sm'
                              : 'bg-white text-gray-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          Para {dest === 'Radio Móvil / Base' ? 'Radio Móvil' : dest}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="input-label">Tipo de Accesorio Suelto</label>
                  {(() => {
                    const currentAccTipo = metaEquipo.accesorioTipo || 'Cargador de mesa completo';
                    const isPreset = ACCESORIOS_SUELTOS_TIPOS.includes(currentAccTipo) && currentAccTipo !== 'Otro';
                    const selectVal = isPreset ? currentAccTipo : 'Otro';

                    return (
                      <div className="space-y-2">
                        <select
                          className="input-field cursor-pointer font-semibold text-gray-800 bg-white"
                          value={selectVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            const nextTipoText = val === 'Otro' ? '' : val;
                            const nextEq = {
                              ...equipo,
                              tipo_dispositivo: 'Accesorio Suelto',
                              accesorio_tipo: nextTipoText,
                              accesorioTipo: nextTipoText
                            };
                            nextEq.notas_adicionales = serializeEquipoMetadata(nextEq);
                            updateEquipo(activeEquipoIndex, nextEq);
                          }}
                        >
                          {ACCESORIOS_SUELTOS_TIPOS.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                        {selectVal === 'Otro' && (
                          <input
                            type="text"
                            placeholder="Especifique el accesorio (ej. Eliminador de batería, Cable programación...)"
                            className="input-field bg-white text-xs font-semibold"
                            value={currentAccTipo === 'Otro' ? '' : currentAccTipo}
                            onChange={(e) => {
                              const nextEq = {
                                ...equipo,
                                tipo_dispositivo: 'Accesorio Suelto',
                                accesorio_tipo: e.target.value,
                                accesorioTipo: e.target.value
                              };
                              nextEq.notas_adicionales = serializeEquipoMetadata(nextEq);
                              updateEquipo(activeEquipoIndex, nextEq);
                            }}
                          />
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Serial Number y Banda */}
            <div className={`grid grid-cols-1 ${isAccesorioSuelto ? '' : 'sm:grid-cols-2'} gap-4`}>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="input-label mb-0">
                    {isAccesorioSuelto ? 'Número de Serie (Opcional)' : 'Número de Serie (S/N)'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {isAccesorioSuelto && (
                      <button
                        type="button"
                        onClick={() => updateEquipo(activeEquipoIndex, { serie: 'SIN SERIE', numero_serie: 'SIN SERIE' })}
                        className="text-[11px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg border border-slate-300 transition-all cursor-pointer"
                      >
                        SIN SERIE
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsBarcodeModalOpen(true)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-red-600 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg border border-red-200 transition-all shadow-xs cursor-pointer active:scale-95"
                      title="Abrir lector inalámbrico con la cámara de tu celular"
                    >
                      <Smartphone size={13} className="text-red-600" />
                      <span>Escanear con Celular</span>
                    </button>
                    {!isAccesorioSuelto && (
                      <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        <ScanLine size={11} className="text-emerald-600" />
                        Pistola USB
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    id={`input-serie-equipo-${activeEquipoIndex}`}
                    placeholder={isAccesorioSuelto ? 'SIN SERIE (opcional)...' : 'Dispare pistola o ingrese S/N...'}
                    className="input-field flex-1 font-mono text-base sm:text-lg uppercase tracking-wider border-2 focus:border-red-500"
                    value={equipo.serie || ''}
                    onChange={(e) => {
                      const v = e.target.value.toUpperCase();
                      updateEquipo(activeEquipoIndex, { serie: v, numero_serie: v });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = e.target.value.trim().toUpperCase();
                        if (val) {
                          updateEquipo(activeEquipoIndex, { serie: val, numero_serie: val });
                        }
                      }
                    }}
                  />
                  <button 
                    type="button"
                    onClick={() => setIsBarcodeModalOpen(true)}
                    className="px-3.5 rounded-xl border-2 flex items-center justify-center gap-1.5 transition-all bg-red-600 border-red-600 text-white hover:bg-red-700 shadow-md shadow-red-600/20 active:scale-95 cursor-pointer"
                    title="Usar la cámara de tu celular como lector de código de barras"
                  >
                    <Smartphone size={16} />
                    <ScanLine size={18} />
                  </button>
                </div>
              </div>
              {!isAccesorioSuelto && (
                <div>
                  <label className="input-label">Banda de Frecuencia</label>
                  <div className="flex gap-2 h-[58px]">
                    <button
                      type="button"
                      onClick={() => updateEquipo(activeEquipoIndex, { banda: 'VHF' })}
                      className={`flex-1 rounded-xl border-2 font-bold text-sm transition-all ${
                        equipo.banda === 'VHF' 
                          ? 'bg-primary-500 text-white border-primary-500 shadow-md shadow-primary-500/20' 
                          : 'bg-muted/50 text-muted-foreground border-border hover:bg-muted hover:border-muted-foreground/30'
                      }`}
                    >
                      VHF
                    </button>
                    <button
                      type="button"
                      onClick={() => updateEquipo(activeEquipoIndex, { banda: 'UHF' })}
                      className={`flex-1 rounded-xl border-2 font-bold text-sm transition-all ${
                        equipo.banda === 'UHF' 
                          ? 'bg-primary-500 text-white border-primary-500 shadow-md shadow-primary-500/20' 
                          : 'bg-muted/50 text-muted-foreground border-border hover:bg-muted hover:border-muted-foreground/30'
                      }`}
                    >
                      UHF
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Falla declarada por el cliente */}
            <div>
              <label className="input-label">Falla declarada por el cliente</label>
              <textarea
                rows={3}
                placeholder="Ej. No transmite, se apaga al presionar PTT..."
                className="input-field resize-y min-h-[90px] text-sm"
                value={equipo.falla_declarada_cliente || ''}
                onChange={(e) => updateEquipo(activeEquipoIndex, { falla_declarada_cliente: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Right Column: Accessories + Images */}
        <div className="lg:col-span-5 space-y-5">
          {/* Accessories Check-in (oculto cuando es Accesorio Suelto) */}
          {isAccesorioSuelto ? (
            <div className="bg-amber-50/70 border border-amber-200/90 rounded-2xl shadow-sm p-5 space-y-2.5">
              <div className="flex items-center gap-2">
                <Settings2 size={16} className="text-[#E30613]" />
                <h3 className="text-gray-900 font-bold text-sm">
                  Ingreso de Accesorio Suelto
                </h3>
              </div>
              <p className="text-xs text-gray-700 leading-relaxed">
                Este ítem se registra sin cuerpo de radio, sin banda VHF/UHF y sin checklist de antena/batería/clip.
              </p>
              <div className="text-xs bg-white/90 border border-amber-200 rounded-xl p-3 space-y-1 text-gray-800">
                <p><strong>Accesorio:</strong> {metaEquipo.accesorioTipo || 'Accesorio'}</p>
                <p><strong>Compatible con:</strong> Para {metaEquipo.accesorioPara === 'Radio Móvil / Base' ? 'Radio Móvil' : (metaEquipo.accesorioPara || 'Handy')} {equipo.marca || ''} {equipo.modelo || ''}</p>
                <p><strong>Serie:</strong> {equipo.serie || 'SIN SERIE'}</p>
              </div>
            </div>
          ) : (
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Settings2 size={16} className="text-[#E30613]"/>
                <div>
                  <h3 className="text-gray-900 font-bold text-sm leading-tight">
                    Inventario de Accesorios
                  </h3>
                  <span className="text-[10px] font-bold text-gray-500 uppercase">{currentTipo}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  {Object.values(equipo.accesoriosRecepcion || {}).filter(v => v === 'CON').length} con equipo
                </span>
                <button
                  type="button"
                  onClick={() => setShowCatalogModal(true)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-slate-200/60 transition-colors"
                  title="Administrar opciones del catálogo de accesorios"
                >
                  <Settings2 size={15} />
                </button>
              </div>
            </div>

            {/* Lista de Accesorios con marcado CON / SIN */}
            <div className="p-4 space-y-2 max-h-[380px] overflow-y-auto scrollbar-thin">
              {catalogoActivo.map((item) => {
                const accesoriosObj = equipo.accesoriosRecepcion || {};
                const val = accesoriosObj[item] || 'SIN';
                const isOtros = item.toLowerCase() === 'otros';

                return (
                  <div 
                    key={item} 
                    className={`flex flex-col p-2.5 rounded-xl border transition-all ${
                      val === 'CON' 
                        ? 'border-emerald-300 bg-emerald-50/40 shadow-xs' 
                        : 'border-slate-200/80 bg-slate-50/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs sm:text-sm font-semibold text-gray-800 truncate">
                          {item}
                        </span>
                        {!['Antena', 'Batería', 'Cargador de Base', 'Clip de Cinturón', 'Micrófono de Palma', 'Cable de Alimentación DC', 'Soporte de Montaje', 'Otros'].includes(item) && (
                          <button
                            type="button"
                            onClick={() => eliminarAccesorioRecepcion(item)}
                            className="text-gray-400 hover:text-red-500 p-0.5 rounded transition-colors"
                            title="Eliminar del catálogo"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>

                      <div className="flex gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateEquipo(activeEquipoIndex, { 
                            accesoriosRecepcion: { 
                              ...accesoriosObj, 
                              [item]: 'CON' 
                            } 
                          })}
                          className={`px-3 py-1 text-xs font-black rounded-lg transition-all border cursor-pointer ${
                            val === 'CON' 
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-500/20' 
                              : 'bg-white text-gray-500 border-slate-200 hover:bg-slate-100 hover:text-gray-800'
                          }`}
                        >
                          CON
                        </button>
                        <button
                          type="button"
                          onClick={() => updateEquipo(activeEquipoIndex, { 
                            accesoriosRecepcion: { 
                              ...accesoriosObj, 
                              [item]: 'SIN' 
                            } 
                          })}
                          className={`px-3 py-1 text-xs font-black rounded-lg transition-all border cursor-pointer ${
                            val === 'SIN' 
                              ? 'bg-red-50 text-red-700 border-red-200' 
                              : 'bg-white text-gray-400 border-slate-200 hover:bg-slate-100 hover:text-gray-600'
                          }`}
                        >
                          SIN
                        </button>
                      </div>
                    </div>

                    {isOtros && val === 'CON' && (
                      <div className="mt-2 pt-2 border-t border-slate-200 w-full animate-slideUp">
                        <input
                          type="text"
                          placeholder="Especifique el accesorio extra recibido..."
                          className="w-full px-3 py-1.5 rounded-lg text-xs bg-white text-gray-900 border border-slate-300 focus:border-[#E30613] focus:ring-1 focus:ring-red-500/20 outline-none placeholder:text-gray-400 transition-all font-medium"
                          value={equipo.otrosDescripcion || ''}
                          onChange={(e) => updateEquipo(activeEquipoIndex, { otrosDescripcion: e.target.value })}
                        />
                      </div>
                    )}

                    {item === 'Antena' && val === 'CON' && (
                      <div className="mt-2 pt-2 border-t border-slate-200 w-full animate-slideUp">
                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Estado Visual (Antena)</label>
                        <select
                          className="w-full px-3 py-1.5 rounded-lg text-xs bg-white text-gray-900 border border-slate-300 focus:border-[#E30613] outline-none font-medium"
                          value={accesoriosObj[`${item}_estado`] || 'Operativa'}
                          onChange={(e) => updateEquipo(activeEquipoIndex, { 
                            accesoriosRecepcion: { ...accesoriosObj, [`${item}_estado`]: e.target.value } 
                          })}
                        >
                          <option value="Operativa">Operativa</option>
                          <option value="Se sugiere reemplazo">Se sugiere reemplazo</option>
                        </select>
                      </div>
                    )}

                    {item === 'Micrófono de Palma' && val === 'CON' && (
                      <div className="mt-2 pt-2 border-t border-slate-200 w-full animate-slideUp grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Tipo de Conector</label>
                          <select
                            className="w-full px-3 py-1.5 rounded-lg text-xs bg-white text-gray-900 border border-slate-300 focus:border-[#E30613] outline-none font-medium"
                            value={accesoriosObj[`${item}_conector`] || 'RJ45 Modular (8 pines)'}
                            onChange={(e) => updateEquipo(activeEquipoIndex, { 
                              accesoriosRecepcion: { ...accesoriosObj, [`${item}_conector`]: e.target.value } 
                            })}
                          >
                            <option value="RJ45 Modular (8 pines)">RJ45 Modular (8 pines)</option>
                            <option value="8 Pines Redondo">8 Pines Redondo</option>
                            <option value="10 Pines Modular">10 Pines Modular</option>
                            <option value="Conector Estándar / Otro">Conector Estándar / Otro</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Estado del Micrófono</label>
                          <select
                            className="w-full px-3 py-1.5 rounded-lg text-xs bg-white text-gray-900 border border-slate-300 focus:border-[#E30613] outline-none font-medium"
                            value={accesoriosObj[`${item}_estado`] || 'Operativo'}
                            onChange={(e) => updateEquipo(activeEquipoIndex, { 
                              accesoriosRecepcion: { ...accesoriosObj, [`${item}_estado`]: e.target.value } 
                            })}
                          >
                            <option value="Operativo">Operativo</option>
                            <option value="Cable resortado estirado/desgastado">Cable resortado estirado/desgastado</option>
                            <option value="Pulsador PTT defectuoso">Pulsador PTT defectuoso</option>
                            <option value="Se sugiere cambio">Se sugiere cambio</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {item === 'Cable de Alimentación DC' && val === 'CON' && (
                      <div className="mt-2 pt-2 border-t border-slate-200 w-full animate-slideUp">
                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Estado del Cable DC</label>
                        <select
                          className="w-full px-3 py-1.5 rounded-lg text-xs bg-white text-gray-900 border border-slate-300 focus:border-[#E30613] outline-none font-medium"
                          value={accesoriosObj[`${item}_estado`] || 'Original con portafusible'}
                          onChange={(e) => updateEquipo(activeEquipoIndex, { 
                            accesoriosRecepcion: { ...accesoriosObj, [`${item}_estado`]: e.target.value } 
                          })}
                        >
                          <option value="Original con portafusible">Original con portafusible</option>
                          <option value="Cable adaptado / empalmado">Cable adaptado / empalmado</option>
                          <option value="Sin portafusible">Sin portafusible</option>
                        </select>
                      </div>
                    )}

                    {item === 'Soporte de Montaje' && val === 'CON' && (
                      <div className="mt-2 pt-2 border-t border-slate-200 w-full animate-slideUp">
                        <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Accesorios de Fijación</label>
                        <select
                          className="w-full px-3 py-1.5 rounded-lg text-xs bg-white text-gray-900 border border-slate-300 focus:border-[#E30613] outline-none font-medium"
                          value={accesoriosObj[`${item}_perillas`] || 'Con soporte y perillas laterales'}
                          onChange={(e) => updateEquipo(activeEquipoIndex, { 
                            accesoriosRecepcion: { ...accesoriosObj, [`${item}_perillas`]: e.target.value } 
                          })}
                        >
                          <option value="Con soporte y perillas laterales">Con soporte y perillas laterales</option>
                          <option value="Solo soporte metálico (sin perillas)">Solo soporte metálico (sin perillas)</option>
                        </select>
                      </div>
                    )}

                    {item === 'Batería' && val === 'CON' && (
                      <div className="mt-2 pt-2 border-t border-slate-200 w-full animate-slideUp grid grid-cols-1 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Modelo / N° Parte</label>
                          <input
                            type="text"
                            placeholder="Ej. PMNN4409AR"
                            className="w-full px-3 py-1.5 rounded-lg text-xs bg-white text-gray-900 border border-slate-300 focus:border-[#E30613] outline-none"
                            value={accesoriosObj[`${item}_modelo`] || ''}
                            onChange={(e) => updateEquipo(activeEquipoIndex, { 
                              accesoriosRecepcion: { ...accesoriosObj, [`${item}_modelo`]: e.target.value } 
                            })}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">Código Lote/Serie</label>
                          <input
                            type="text"
                            placeholder="Ej. 1745 o S/N"
                            className="w-full px-3 py-1.5 rounded-lg text-xs bg-white text-gray-900 border border-slate-300 focus:border-[#E30613] outline-none"
                            value={accesoriosObj[`${item}_lote`] || ''}
                            onChange={(e) => updateEquipo(activeEquipoIndex, { 
                              accesoriosRecepcion: { ...accesoriosObj, [`${item}_lote`]: e.target.value } 
                            })}
                          />
                        </div>
                        <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/70 flex items-start gap-2 text-xs text-amber-800">
                          <span className="text-sm shrink-0">⚡</span>
                          <div>
                            <span className="font-bold block">Medición de Capacidad en Laboratorio:</span>
                            <span className="text-[11px] text-amber-700 leading-tight block">
                              El porcentaje de carga y estado de celda será analizado e ingresado por el técnico en la mesa de diagnóstico con el analizador de carga.
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Añadir Accesorio Rápido */}
            <div className="p-3 bg-slate-50 border-t border-slate-100 mt-auto">
              <form onSubmit={handleAgregarAccesorio} className="flex gap-2">
                <input
                  type="text"
                  placeholder="+ Añadir otro accesorio (ej. Funda)..."
                  className="flex-1 px-3 py-1.5 rounded-xl text-xs bg-white text-gray-900 border border-slate-200 focus:border-[#E30613] focus:ring-1 focus:ring-red-500/20 outline-none placeholder:text-gray-400 font-medium"
                  value={nuevoAccesorioRecepcion}
                  onChange={(e) => setNuevoAccesorioRecepcion(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={!nuevoAccesorioRecepcion.trim()}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-bold transition-all flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Añadir</span>
                </button>
              </form>
            </div>
          </div>
          )}

          {/* Evidencias Fotográficas con Celular (QR) y en Vivo */}
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera size={16} className="text-[#E30613]" />
                <h3 className="text-gray-900 font-bold text-sm">
                  Evidencias Fotográficas en Recepción
                </h3>
              </div>
              <span className="text-[11px] font-bold text-gray-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {imagePreviews.length} foto(s)
              </span>
            </div>

            {/* Dos Acciones: Escanear QR con Celular o Subir desde PC */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button 
                type="button"
                onClick={() => setShowQRModal(true)}
                className="w-full border-2 border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50/80 rounded-2xl p-3.5 flex items-center gap-3 text-emerald-800 transition-all group cursor-pointer text-left shadow-xs"
              >
                <div className="w-10 h-10 bg-emerald-500 text-white rounded-xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <Camera size={20} />
                </div>
                <div>
                  <p className="font-black text-xs sm:text-sm text-emerald-950 leading-tight">Tomar con Celular</p>
                  <p className="text-[10px] text-emerald-700 mt-0.5 font-bold">Escanear Código QR</p>
                </div>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={isOptimizing}
                onChange={(e) => {
                  handleImageSelect(e.target.files);
                  e.target.value = '';
                }}
              />
              <button 
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isOptimizing}
                className="w-full border border-slate-200 hover:border-slate-300 bg-slate-50/60 hover:bg-slate-100/60 rounded-2xl p-3.5 flex items-center gap-3 text-gray-700 transition-all group cursor-pointer text-left disabled:opacity-60"
              >
                <div className="w-10 h-10 bg-white border border-slate-200 text-navy rounded-xl flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                  {isOptimizing ? <Aperture className="animate-spin" size={18} /> : <ImagePlus size={18} />}
                </div>
                <div>
                  <p className="font-bold text-xs sm:text-sm text-gray-900 leading-tight">
                    {isOptimizing ? 'Optimizando...' : 'Subir desde PC'}
                  </p>
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    {isOptimizing ? 'Procesando imágenes' : 'Explorar archivos'}
                  </p>
                </div>
              </button>
            </div>

            {/* Galería de fotos en vivo para este radio */}
            {imagePreviews.length === 0 ? (
              <p className="text-[11px] text-gray-400 italic text-center py-2">
                Sin fotos aún. Escanee el QR con su celular para fotografiar el radio y sus placas al instante.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
                {imagePreviews.map((img, idx) => (
                  <div key={idx} className="relative group aspect-square rounded-2xl overflow-hidden border-2 border-slate-200/90 shadow-sm bg-slate-100 hover:border-[#E30613]/50 transition-all">
                    <img src={img.url} alt={img.name || `Evidencia ${idx + 1}`} className="w-full h-full object-cover" />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-black/65 text-white text-[10px] font-black rounded-md backdrop-blur-xs">
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="absolute top-1.5 right-1.5 w-7 h-7 bg-red-600 hover:bg-red-700 active:scale-90 text-white rounded-full shadow-lg transition-all cursor-pointer z-10 flex items-center justify-center ring-2 ring-white/80"
                      title="Eliminar foto de recepción"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Gestión de Catálogo de Accesorios */}
      {showCatalogModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Settings2 size={18} className="text-[#E30613]" />
                <h3 className="font-black text-gray-900 text-base">Catálogo de Accesorios</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCatalogModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-gray-500">
              Personalice la lista de accesorios estándar para la recepción de radios Motorola, Yaesu y Vertex:
            </p>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {catalogoRecepcion.map((acc, i) => (
                <div key={i} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <span className="font-semibold text-gray-800">{acc}</span>
                  {!['Antena', 'Batería', 'Cargador de Base', 'Clip de Cinturón', 'Otros'].includes(acc) && (
                    <button
                      type="button"
                      onClick={() => eliminarAccesorioRecepcion(acc)}
                      className="text-gray-400 hover:text-red-600 p-1"
                      title="Eliminar del catálogo"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAgregarAccesorio} className="flex gap-2 pt-2 border-t border-slate-100">
              <input
                type="text"
                placeholder="Nuevo accesorio estándar..."
                className="flex-1 px-3 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#E30613] outline-none text-gray-900 font-medium"
                value={nuevoAccesorioRecepcion}
                onChange={(e) => setNuevoAccesorioRecepcion(e.target.value)}
              />
              <button
                type="submit"
                disabled={!nuevoAccesorioRecepcion.trim()}
                className="px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
              >
                Añadir
              </button>
            </form>

            <div className="pt-2 text-right">
              <button
                type="button"
                onClick={() => setShowCatalogModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-gray-700 font-bold text-xs rounded-xl transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Modal for Mobile Link con sincronización en vivo */}
      <QrMobileModal 
        isOpen={showQRModal} 
        onClose={() => setShowQRModal(false)} 
        ordenId={formData.ordenServicio || 'NUEVA'}
        equipoId={equipo.id || `eq-${activeEquipoIndex}`}
        equipoNombre={`${equipo.marca || 'Radio'} ${equipo.modelo || ''} (S/N: ${equipo.serie || 'Pendiente'})`}
        onImagesUpdated={handleSyncEvidencias}
      />

      <input 
        ref={fileInputRef}
        type="file" 
        accept="image/*" 
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files.length > 0) {
            handleImageSelect(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <ImageCropModal
        isOpen={cropModalOpen}
        imageSrc={cropImageSrc}
        onCropComplete={handleCropComplete}
        onClose={() => setCropModalOpen(false)}
      />

      <BarcodeScannerModal
        isOpen={isBarcodeModalOpen}
        onClose={() => setIsBarcodeModalOpen(false)}
        onScan={(scannedCode) => {
          updateEquipo(activeEquipoIndex, { serie: scannedCode });
        }}
        title={`Lector Móvil — ${getDevicePrefix(equipo)} #${activeEquipoIndex + 1}`}
        subtitle="Escanea el código QR con tu celular para enviar el serial directamente a este campo"
      />
    </div>
  );
}

