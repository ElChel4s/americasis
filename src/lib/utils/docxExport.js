import {
  Document,
  Paragraph,
  TextRun,
  Packer,
  Table,
  TableRow,
  TableCell,
  AlignmentType,
  WidthType,
  BorderStyle,
  PageBreak,
  Header,
  Footer,
  ImageRun
} from 'docx';
import {
  formatCurrency,
  getImporteLiteral,
  CLAUSULA_CAMBIARIA_USD,
  getRevisionCostText,
  normalizeCurrency
} from './currencyFormat.js';
import {
  formatEquipmentReceptionText,
  getDeviceType,
  getDevicePrefix,
  getDeviceFullLabel,
  formatEquipoHeaderWithSerial,
  getDescripcionEfectiva,
  obtenerLineasDiagnosticoEquipo,
  agruparAccesoriosCotizados
} from './deviceType.js';

function resolveImageUrl(img) {
  if (!img) return '';
  if (typeof img === 'string') return img.trim();
  if (typeof img.url === 'string' && img.url) return img.url.trim();
  if (typeof img.preview === 'string' && img.preview) return img.preview.trim();
  if (typeof img.dataUrl === 'string' && img.dataUrl) return img.dataUrl.trim();
  if (typeof img.data === 'string' && img.data) return img.data.trim();
  if (typeof img.url_archivo === 'string' && img.url_archivo) return img.url_archivo.trim();
  return '';
}


/**
 * Sanitiza valores de texto para evitar que null o undefined corrompan la estructura XML de docx
 */
const safeStr = (val) => String(val ?? '').trim();

/**
 * Helper para cargar bytes de imagen tanto en navegador como en entorno Node.js
 * Devuelve { data: Uint8Array|Buffer, type: 'png' | 'jpg' }
 * Convierte formatos incompatibles (ej. WebP) a JPEG estándar compatible con Word Desktop.
 */
async function getImageBytes(urlOrPath) {
  if (!urlOrPath) return null;
  try {
    // 1. Data URLs
    if (typeof urlOrPath === 'string' && urlOrPath.startsWith('data:')) {
      const mimeMatch = urlOrPath.match(/^data:image\/([a-zA-Z0-9+]+);base64,/);
      let imgType = mimeMatch ? mimeMatch[1].toLowerCase() : 'png';
      if (imgType === 'jpeg') imgType = 'jpg';
      if (!['png', 'jpg', 'jpeg'].includes(imgType)) imgType = 'png';

      const commaIdx = urlOrPath.indexOf(',');
      const base64 = commaIdx !== -1 ? urlOrPath.slice(commaIdx + 1) : urlOrPath;

      if (typeof window !== 'undefined') {
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        return { data: bytes, type: imgType === 'jpeg' ? 'jpg' : imgType };
      } else {
        return { data: Buffer.from(base64, 'base64'), type: imgType === 'jpeg' ? 'jpg' : imgType };
      }
    }

    // 2. Navegador (Client-side)
    if (typeof window !== 'undefined') {
      const res = await fetch(urlOrPath);
      if (!res.ok) return null;
      const blob = await res.blob();
      const mimeType = blob.type.toLowerCase();

      // Si es PNG (Membrete oficial)
      if (mimeType.includes('png') || (typeof urlOrPath === 'string' && urlOrPath.endsWith('.png'))) {
        const arrayBuf = await blob.arrayBuffer();
        return { data: new Uint8Array(arrayBuf), type: 'png' };
      }

      // Para fotos de evidencia (WebP, JPG o canvas), convertir en canvas a JPEG estándar
      if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
        const converted = await new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            try {
              const canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth || img.width;
              canvas.height = img.naturalHeight || img.height;
              const ctx = canvas.getContext('2d');
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0);
              canvas.toBlob((jpgBlob) => {
                if (jpgBlob) {
                  jpgBlob.arrayBuffer().then((buf) => resolve({ data: new Uint8Array(buf), type: 'jpg' }));
                } else {
                  blob.arrayBuffer().then((buf) => resolve({ data: new Uint8Array(buf), type: 'png' }));
                }
              }, 'image/jpeg', 0.85);
            } catch (cErr) {
              blob.arrayBuffer().then((buf) => resolve({ data: new Uint8Array(buf), type: 'png' }));
            }
          };
          img.onerror = () => {
            blob.arrayBuffer().then((buf) => resolve({ data: new Uint8Array(buf), type: 'png' })).catch(() => resolve(null));
          };
          img.src = URL.createObjectURL(blob);
        });
        if (converted) return converted;
      }

      const arrayBuf = await blob.arrayBuffer();
      const isJpg = mimeType.includes('jpeg') || mimeType.includes('jpg');
      return { data: new Uint8Array(arrayBuf), type: isJpg ? 'jpg' : 'png' };
    } else {
      // 3. Servidor Node.js (Pruebas unitarias o generación server-side)
      const fs = await import('fs');
      const path = await import('path');
      const cleanPath = urlOrPath.replace(/^\//, '');
      const fullPath = path.join(process.cwd(), 'public', cleanPath);
      if (fs.existsSync(fullPath)) {
        const fileBytes = fs.readFileSync(fullPath);
        const ext = path.extname(fullPath).toLowerCase().replace('.', '');
        const type = (ext === 'jpg' || ext === 'jpeg') ? 'jpg' : 'png';
        return { data: fileBytes, type };
      }
      return null;
    }
  } catch (err) {
    console.warn('[docxExport] No se pudo obtener bytes de imagen:', err.message);
    return null;
  }
}

/**
 * Genera el documento oficial .docx con exactitud milimétrica
 * @param {Object} formData
 * @param {Object} currentUser
 * @returns {Promise<Blob>}
 */
export async function generateDocxBlob(formData = {}, currentUser = null) {
  // 0. Cargar membretes oficiales para encabezado y pie de página
  let headerImgObj = null;
  let footerImgObj = null;
  try {
    headerImgObj = await getImageBytes('/images/header_membrete.png');
    footerImgObj = await getImageBytes('/images/footer_membrete.png');
  } catch (err) {
    console.warn('[docxExport] No se pudieron cargar membretes PNG:', err);
  }

  const moneda = normalizeCurrency(formData.moneda || 'BOB');
  const numeroOrden = safeStr(formData.ordenServicio || formData.numero_orden || (formData.id ? String(formData.id) : '001'));
  const cliente = safeStr(formData.cliente || formData.razon_social || 'CLIENTE MOSTRADOR').toUpperCase();
  const condiciones = formData.condiciones || formData.condiciones_comerciales_json || {};
  const firmaIzquierdaTexto = condiciones.firmaIzquierda !== undefined && condiciones.firmaIzquierda !== null
    ? safeStr(condiciones.firmaIzquierda)
    : 'Servicio Técnico América Sis';
  const firmaDerechaTexto = condiciones.firmaDerecha !== undefined && condiciones.firmaDerecha !== null
    ? safeStr(condiciones.firmaDerecha)
    : 'Técnico 1 América Sis';

  const fechaActual = new Date().toLocaleDateString('es-BO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  // Cálculo de Subtotal 1 y 2 (excluye estrictamente opcionales y agrupa repetidos)
  const subtotal1 = (formData.equipos || []).reduce((acc, eq) => {
    if (eq.reparacion_rechazada && !eq.no_autorizo_revision) return acc;
    return acc + (parseFloat(eq.costo_servicio) || 0);
  }, 0);

  const {
    obligatorios: accesoriosList,
    opcionales: accesoriosOpcionales,
    subtotalObligatorios: subtotal2
  } = agruparAccesoriosCotizados(formData.equipos, moneda, { agrupar: true });

  const totalGeneral = subtotal1 + subtotal2;

  // Helper para crear fila alineada (izq / der) con anchos de celda estandarizados en porcentaje
  const createDottedLine = (leftText, rightText, isBold = false) => {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        insideHorizontal: { style: BorderStyle.NONE },
        insideVertical: { style: BorderStyle.NONE }
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 75, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: safeStr(leftText), bold: isBold, size: 21 })]
                })
              ]
            }),
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [new TextRun({ text: safeStr(rightText), bold: isBold, size: 21, font: 'Consolas' })]
                })
              ]
            })
          ]
        })
      ]
    });
  };

  // Array de párrafos del documento
  const paragraphs = [];

  // Fecha y Destinatario
  paragraphs.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Santa Cruz de la Sierra, ${fechaActual}`,
          size: 21
        })
      ],
      spacing: { after: 200 }
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Señores:', size: 21 })]
    }),
    new Paragraph({
      children: [new TextRun({ text: cliente, bold: true, size: 23 })]
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Presente. -', size: 21 })],
      spacing: { after: 200 }
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `REF.: INFORME TECNICO PRELIMINAR DE ORDEN DE SERVICIO: N° ${numeroOrden}${condiciones.referenciaAdicional ? ' ' + safeStr(condiciones.referenciaAdicional) : ''}`,
          bold: true,
          underline: {},
          size: 22
        })
      ],
      spacing: { after: 150 }
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      children: [
        new TextRun({
          text: 'Atendiendo a su requerimiento, le enviamos el informe técnico de la Orden de Servicio.',
          size: 21
        })
      ],
      spacing: { after: 250 }
    })
  );

  // SECCIÓN 1: SOLICITUD DEL CLIENTE
  paragraphs.push(
    new Paragraph({
      children: [
        new TextRun({
          text: '1. Solicitud del cliente:',
          bold: true,
          underline: {},
          size: 22
        })
      ]
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'Para reparación y mantenimiento general de equipos:',
          size: 21
        })
      ],
      spacing: { after: 150 }
    })
  );

  (formData.equipos || []).forEach((eq) => {
    // Redacción técnica precisa según tipo de dispositivo (Radio Móvil vs Handy vs Repetidora)
    const lineText = formatEquipmentReceptionText(eq);
    paragraphs.push(
      new Paragraph({
        bullet: { level: 0 },
        alignment: AlignmentType.JUSTIFIED,
        children: [
          new TextRun({
            text: safeStr(lineText),
            size: 21
          })
        ]
      })
    );
  });

  // SECCIÓN 2: DIAGNÓSTICO DE RADIOS
  paragraphs.push(
    new Paragraph({
      spacing: { before: 250 },
      children: [
        new TextRun({
          text: '2. Diagnóstico de radios:',
          bold: true,
          underline: {},
          size: 22
        })
      ]
    })
  );

  (formData.equipos || []).forEach((eq, idx) => {
    const isAccSuelto = getDeviceType(eq) === 'Accesorio Suelto';
    const headerDiag = formatEquipoHeaderWithSerial(eq, { includeBand: !isAccSuelto });
    paragraphs.push(
      new Paragraph({
        spacing: { before: 150, after: 80 },
        children: [
          new TextRun({
            text: `[${idx + 1}]. ${safeStr(headerDiag)}, ${isAccSuelto ? 'se realizó la revisión general:' : 'se realizó la revisión general del equipo:'}`,
            bold: true,
            size: 21
          })
        ]
      })
    );

    if (eq.reparacion_rechazada) {
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          children: [
            new TextRun({
              text: `NOTA: EQUIPO NO REPARADO NO AUTORIZADO POR EL CLIENTE, REPARACION COTIZADA ${formatCurrency(eq.costo_servicio || condiciones.costoRevision, moneda)}, SI SE DESEA REPARAR EL EQUIPO, SE DEBE ACTUALIZAR EL PRECIO.`,
              bold: false,
              color: 'E30613',
              size: 20
            })
          ]
        })
      );
    } else {
      // Prioridad exclusiva: usar únicamente el texto limpio (sin negritas excesivas y justificado)
      const lineasDiag = obtenerLineasDiagnosticoEquipo(eq);
      lineasDiag.forEach((linea) => {
        paragraphs.push(
          new Paragraph({
            bullet: { level: 0 },
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 40, after: 40 },
            children: [
              new TextRun({
                text: safeStr(linea),
                bold: false,
                size: 20
              })
            ]
          })
        );
      });
    }
  });

  // SECCIÓN 3: CONCLUSIONES / RECOMENDACIONES (CONDICIONAL)
  const conclusionesList = Array.isArray(condiciones.conclusiones)
    ? condiciones.conclusiones.filter(Boolean)
    : (condiciones.conclusionesTexto ? condiciones.conclusionesTexto.split('\n').filter(Boolean) : []);

  if (condiciones.incluirConclusiones && conclusionesList.length > 0) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 250 },
        children: [
          new TextRun({
            text: 'CONCLUSIONES / RECOMENDACIONES:',
            bold: true,
            underline: {},
            size: 22
          })
        ]
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: 'De acuerdo a la revisión realizada se observa:',
            size: 21
          })
        ]
      })
    );

    conclusionesList.forEach((c) => {
      paragraphs.push(
        new Paragraph({
          bullet: { level: 0 },
          alignment: AlignmentType.JUSTIFIED,
          children: [new TextRun({ text: safeStr(c), bold: false, size: 20 })]
        })
      );
    });

    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        children: [
          new TextRun({
            text: 'Confirmarnos si se procede con el servicio técnico indicado.',
            italics: true,
            bold: false,
            size: 20
          })
        ],
        spacing: { after: 150 }
      })
    );
  }

  // OBSERVACIONES / NOTAS ADICIONALES (CONDICIONAL)
  if (condiciones.incluirNotas && condiciones.notasObservaciones?.trim()) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 200 },
        children: [
          new TextRun({
            text: 'OBSERVACIONES / NOTAS:',
            bold: true,
            underline: {},
            size: 22
          })
        ]
      }),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        children: [
          new TextRun({
            text: safeStr(condiciones.notasObservaciones.trim()),
            bold: false,
            size: 20
          })
        ],
        spacing: { after: 150 }
      })
    );
  }

  // SECCIÓN 4: CUADRO ECONÓMICO ("Costo del Servicio:")
  paragraphs.push(
    new Paragraph({
      spacing: { before: 250 },
      children: [
        new TextRun({
          text: 'Costo del Servicio:',
          bold: true,
          underline: {},
          size: 22
        })
      ]
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'Costo de la reparación, cambio de repuestos, mantenimiento y control operativo:',
          size: 21
        })
      ],
      spacing: { after: 150 }
    })
  );

  // Bloque 1: Servicio Técnico por equipo
  (formData.equipos || []).forEach((eq) => {
    const costo = parseFloat(eq.costo_servicio) || 0;
    const desc = getDescripcionEfectiva(eq);
    const headerCosto = formatEquipoHeaderWithSerial(eq, { includeBand: false });

    paragraphs.push(
      createDottedLine(
        headerCosto,
        formatCurrency(costo, moneda),
        true
      ),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        children: [
          new TextRun({
            text: safeStr(desc),
            italics: true,
            size: 19
          })
        ],
        spacing: { after: 100 }
      })
    );
  });

  // REGLA DE NEGOCIO: Condición Dinámica de Sumatoria Total
  if (subtotal2 === 0) {
    paragraphs.push(
      new Paragraph({ spacing: { before: 150 } }),
      createDottedLine(
        'TOTAL SERVICIO TÉCNICO -------------------------------------------------------------',
        formatCurrency(subtotal1, moneda),
        true
      ),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { before: 100 },
        children: [
          new TextRun({
            text: safeStr(getImporteLiteral(subtotal1, moneda)),
            bold: false,
            size: 20
          })
        ]
      })
    );
  } else {
    paragraphs.push(
      createDottedLine(
        'Sub total 1 Servicio técnico ...................................................',
        formatCurrency(subtotal1, moneda),
        true
      )
    );

    // Bloque 2: Accesorios y Repuestos Cotizados Obligatorios
    paragraphs.push(
      new Paragraph({
        spacing: { before: 150, after: 50 },
        children: [new TextRun({ text: 'Accesorios y Repuestos Cotizados:', bold: true, size: 21 })]
      })
    );

    accesoriosList.forEach((acc) => {
      const itemSubtotal = acc.cantidad * acc.precio;
      const modText = acc.modeloRef && acc.modeloRef.toLowerCase() !== acc.nombre.toLowerCase() ? ` - ${safeStr(acc.modeloRef)}` : '';
      paragraphs.push(
        createDottedLine(
          `${safeStr(acc.nombre)}${modText} (${acc.cantidad} Unid X ${formatCurrency(acc.precio, moneda)} c/u)`,
          formatCurrency(itemSubtotal, moneda),
          false
        )
      );
    });

    paragraphs.push(
      createDottedLine(
        'Sub total 2 Accesorios y Repuestos Cotizados ...................................',
        formatCurrency(subtotal2, moneda),
        true
      )
    );

    // Sumatoria Total
    paragraphs.push(
      new Paragraph({ spacing: { before: 150 } }),
      createDottedLine(
        'SUMATORIA TOTAL: Servicio técnico + Accesorios ----------------------------------------',
        formatCurrency(totalGeneral, moneda),
        true
      ),
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { before: 100 },
        children: [
          new TextRun({
            text: safeStr(getImporteLiteral(totalGeneral, moneda)),
            bold: false,
            size: 20
          })
        ]
      })
    );
  }

  // Bloque 3: Cotización Opcional / Sugerida (separado, no suma al total obligatorio)
  if (accesoriosOpcionales.length > 0) {
    paragraphs.push(
      new Paragraph({
        spacing: { before: 180, after: 60 },
        children: [
          new TextRun({
            text: 'Cotización Opcional / Sugerida (No incluida en el total):',
            bold: true,
            size: 21
          })
        ]
      })
    );

    accesoriosOpcionales.forEach((acc) => {
      const itemSubtotal = acc.cantidad * acc.precio;
      const modText = acc.modeloRef && acc.modeloRef.toLowerCase() !== acc.nombre.toLowerCase() ? ` - ${safeStr(acc.modeloRef)}` : '';
      paragraphs.push(
        createDottedLine(
          `• ${safeStr(acc.nombre)}${modText} (${acc.cantidad} Unid X ${formatCurrency(acc.precio, moneda)} c/u)`,
          formatCurrency(itemSubtotal, moneda),
          false
        )
      );
    });
  }

  // Nota cambiaria si USD: texto regular justificado
  if (moneda === 'USD') {
    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { before: 100 },
        children: [
          new TextRun({
            text: 'Nota: “Precios en USD, pagaderos en Bs al TC oficial del día de pago. Sujetos a reconfirmación si las condiciones cambiarias varían significativamente”.',
            bold: false,
            size: 20
          })
        ]
      })
    );
  }

  // SECCIÓN 5: TÉRMINOS COMERCIALES Y POLÍTICAS (Sin negritas en cuerpo y con alineación justificada)
  paragraphs.push(
    new Paragraph({
      spacing: { before: 250 },
      children: [
        new TextRun({
          text: 'Términos Comerciales y Políticas de Servicio:',
          bold: true,
          underline: {},
          size: 22
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      children: [
        new TextRun({ text: '• Forma de pago: Al contado.', bold: false, size: 20 })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      children: [
        new TextRun({ text: `• Vigencia de informe: ${condiciones.diasVigencia || 5} días para su aprobación a partir de la fecha de entrega del presente informe.`, bold: false, size: 20 })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      children: [
        new TextRun({ text: '• Accesorios y repuestos: Disponibles en Stock, salvo ventas sin previo aviso.', bold: false, size: 20 })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      children: [
        new TextRun({ text: `• Entrega de equipos reparados: ${safeStr(condiciones.tiempoEntrega || '1 a 2 semanas')}, posterior al día de la autorización por escrito del presente informe.`, bold: false, size: 20 })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      children: [
        new TextRun({ text: `• Garantía de la reparación: ${safeStr(condiciones.textoGarantia || '5 días calendario a partir de la entrega para verificación operativa.')}`, bold: false, size: 20 })
      ]
    })
  );

  if (condiciones.incluirGarantiaBaterias) {
    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        children: [
          new TextRun({ text: '• Tiempo de prueba de baterías: Las baterías nuevas cuentan con 3 meses de garantía por defectos de fábrica.', bold: false, size: 20 })
        ]
      })
    );
  }

  paragraphs.push(
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      children: [
        new TextRun({ text: '• Cuenta de cheque: Para pagos con cheque, este debe ser girado a nombre de: AMERICA SISTEMAS DE COMUNICACIÓN KEMLO SRL', bold: false, size: 20 })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      children: [
        new TextRun({ text: `• Penalidad por no autorización: ${safeStr(getRevisionCostText(condiciones.costoRevision, moneda))}`, bold: false, size: 20 })
      ]
    }),
    ...(condiciones.incluirPoliticasGenerales !== false
      ? [
          new Paragraph({
            spacing: { before: 150 },
            children: [
              new TextRun({
                text: 'CONDICIONES Y POLÍTICAS GENERALES DE LA EMPRESA:',
                bold: true,
                size: 20
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 60 },
            children: [
              new TextRun({
                text:
                  'SERVICIOS - Toda cotización de servicios, como ser instalaciones, servicio técnico, revisiones, reparaciones, mantenimientos, etc., son solo una estimación del precio por servicio y no el precio final, el cual variará de acuerdo a la particularidad de cada servicio. Se debe tomar en cuenta que en cada servicio se debe realizar las pruebas operativas de los equipos y posteriormente se pueden requerir más cambios de repuestos u accesorios, que serán cobrados de forma adicional.',
                bold: false,
                size: 19
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 80 },
            children: [
              new TextRun({
                text: 'Sin otro particular, me despido.',
                italics: true,
                bold: false,
                size: 19
              })
            ]
          })
        ]
      : [
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 150 },
            children: [
              new TextRun({
                text: 'Sin otro particular, me despido atentamente.',
                italics: true,
                bold: false,
                size: 20
              })
            ]
          })
        ])
  );

  // SECCIÓN 6: FIRMAS AL PIE (2 bloques institucionales editables, sin nombres propios quemados)
  paragraphs.push(
    new Paragraph({ spacing: { before: 450 } }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        insideHorizontal: { style: BorderStyle.NONE },
        insideVertical: { style: BorderStyle.NONE }
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({ text: '____________________________________\n', bold: false }),
                    new TextRun({ text: `${firmaIzquierdaTexto}\n`, bold: false, size: 21 }),
                    new TextRun({ text: 'AMERICA SISTEMAS DE COMUNICACIÓN', bold: false, size: 18 })
                  ]
                })
              ]
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({ text: '____________________________________\n', bold: false }),
                    new TextRun({ text: `${firmaDerechaTexto}\n`, bold: false, size: 21 }),
                    new TextRun({ text: 'AMERICA SISTEMAS DE COMUNICACIÓN', bold: false, size: 18 })
                  ]
                })
              ]
            })
          ]
        })
      ]
    })
  );

  // SECCIÓN 7: ANEXO FOTOGRÁFICO OFICIAL (ORGANIZADO POR RADIO)
  const equiposConFotosDocx = [];
  const seenDocxUrls = new Set();

  (formData.equipos || []).forEach((eq, eqIdx) => {
    const handyNum = eq.orden_indice || (eqIdx + 1);
    const handyLabel = getDeviceFullLabel(eq, handyNum);
    const serie = safeStr(eq.serie || eq.numero_serie || `S/N #${handyNum}`);

    const rawRecepcion = [
      ...(Array.isArray(eq.imagenesRecepcion) ? eq.imagenesRecepcion : []),
      ...(Array.isArray(eq.fotosRecepcion) ? eq.fotosRecepcion : []),
      ...(Array.isArray(eq.imagenes)
        ? eq.imagenes.filter((img) => {
            const et = String(img?.etapa || img?.tipo || '').toUpperCase();
            return et !== 'DIAGNOSTICO' && et !== 'INTERNA' && et !== 'INTERNO';
          })
        : []),
      ...(Array.isArray(eq.evidencias)
        ? eq.evidencias.filter((img) => {
            const et = String(img?.etapa || img?.tipo || '').toUpperCase();
            return et !== 'DIAGNOSTICO' && et !== 'INTERNA' && et !== 'INTERNO';
          })
        : [])
    ];

    const rawDiagnostico = [
      ...(Array.isArray(eq.imagenesInternas) ? eq.imagenesInternas : []),
      ...(Array.isArray(eq.imagenesDiagnostico) ? eq.imagenesDiagnostico : []),
      ...(Array.isArray(eq.fotosDiagnostico) ? eq.fotosDiagnostico : []),
      ...(Array.isArray(eq.imagenes)
        ? eq.imagenes.filter((img) => {
            const et = String(img?.etapa || img?.tipo || '').toUpperCase();
            return et === 'DIAGNOSTICO' || et === 'INTERNA' || et === 'INTERNO';
          })
        : []),
      ...(Array.isArray(eq.evidencias)
        ? eq.evidencias.filter((img) => {
            const et = String(img?.etapa || img?.tipo || '').toUpperCase();
            return et === 'DIAGNOSTICO' || et === 'INTERNA' || et === 'INTERNO';
          })
        : [])
    ];

    const reception = [];
    rawRecepcion.forEach((img, i) => {
      const url = resolveImageUrl(img);
      if (!url || seenDocxUrls.has(url)) return;
      seenDocxUrls.add(url);
      reception.push({
        ...img,
        url,
        name: safeStr(img?.name || img?.nombre_archivo || `Foto Ingreso #${i + 1}`)
      });
    });

    const diagnosis = [];
    rawDiagnostico.forEach((img, i) => {
      const url = resolveImageUrl(img);
      if (!url || seenDocxUrls.has(url)) return;
      seenDocxUrls.add(url);
      diagnosis.push({
        ...img,
        url,
        name: safeStr(img?.name || img?.nombre_archivo || `Foto Placa / Daño #${i + 1}`)
      });
    });

    if (reception.length > 0 || diagnosis.length > 0) {
      equiposConFotosDocx.push({
        handyLabel,
        serie,
        reception,
        diagnosis
      });
    }
  });

  if (equiposConFotosDocx.length > 0) {
    paragraphs.push(
      new Paragraph({ children: [new PageBreak()] }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: 'ANEXO FOTOGRAFICO OFICIAL',
            bold: true,
            underline: {},
            size: 26
          })
        ]
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: 'Estado de los equipos.\nEvidencias técnicas de Recepción y Laboratorio organizadas por radio.',
            size: 20
          })
        ],
        spacing: { after: 250 }
      })
    );

    for (let eqIdx = 0; eqIdx < equiposConFotosDocx.length; eqIdx++) {
      const eqFoto = equiposConFotosDocx[eqIdx];

      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `RADIO #${eqIdx + 1}: ${eqFoto.handyLabel} (S/N: ${eqFoto.serie})`,
              bold: true,
              size: 22,
              color: '1E293B'
            })
          ],
          spacing: { before: 200, after: 100 }
        })
      );

      // Bloque 1: Registro de Ingreso (Recepción)
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `1. Registro de Ingreso (Recepción) — ${eqFoto.handyLabel} (S/N: ${eqFoto.serie})`,
              bold: true,
              size: 20,
              color: 'E30613'
            })
          ],
          spacing: { before: 80, after: 60 }
        })
      );

      if (eqFoto.reception.length === 0) {
        paragraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: '• Sin fotos de ingreso registradas en mostrador.',
                italics: true,
                size: 19,
                color: '64748B'
              })
            ],
            spacing: { after: 80 }
          })
        );
      } else {
        for (let fi = 0; fi < eqFoto.reception.length; fi++) {
          const foto = eqFoto.reception[fi];
          let imgRes = null;
          try {
            imgRes = await getImageBytes(foto.url);
          } catch (e) {}

          const photoChildren = [
            new TextRun({
              text: `  [Foto ${fi + 1}] ${foto.name} — S/N: ${eqFoto.serie}\n`,
              bold: true,
              size: 19,
              color: '334155'
            })
          ];

          if (imgRes && imgRes.data) {
            try {
              photoChildren.push(
                new ImageRun({
                  data: imgRes.data,
                  transformation: {
                    width: 250,
                    height: 180
                  },
                  type: imgRes.type || 'jpg'
                })
              );
            } catch (err) {
              console.warn('[docxExport] Error adjuntando foto recepción:', err.message);
            }
          }

          paragraphs.push(
            new Paragraph({
              children: photoChildren,
              spacing: { after: 120 }
            })
          );
        }
      }

      // Bloque 2: Evidencia Técnica de Daños y Laboratorio
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `2. Evidencia Técnica de Daños y Laboratorio — ${eqFoto.handyLabel} (S/N: ${eqFoto.serie})`,
              bold: true,
              size: 20,
              color: '0F172A'
            })
          ],
          spacing: { before: 100, after: 60 }
        })
      );

      if (eqFoto.diagnosis.length === 0) {
        paragraphs.push(
          new Paragraph({
            children: [
              new TextRun({
                text: '• Sin fotos de daños o placa registradas en laboratorio.',
                italics: true,
                size: 19,
                color: '64748B'
              })
            ],
            spacing: { after: 150 }
          })
        );
      } else {
        for (let fi = 0; fi < eqFoto.diagnosis.length; fi++) {
          const foto = eqFoto.diagnosis[fi];
          let imgRes = null;
          try {
            imgRes = await getImageBytes(foto.url);
          } catch (e) {}

          const photoChildren = [
            new TextRun({
              text: `  [Foto ${fi + 1}] ${foto.name} — S/N: ${eqFoto.serie}\n`,
              bold: true,
              size: 19,
              color: '334155'
            })
          ];

          if (imgRes && imgRes.data) {
            try {
              photoChildren.push(
                new ImageRun({
                  data: imgRes.data,
                  transformation: {
                    width: 250,
                    height: 180
                  },
                  type: imgRes.type || 'jpg'
                })
              );
            } catch (err) {
              console.warn('[docxExport] Error adjuntando foto diagnóstico:', err.message);
            }
          }

          paragraphs.push(
            new Paragraph({
              children: photoChildren,
              spacing: { after: 120 }
            })
          );
        }
      }
    }
  }

  // Configuración de encabezados y pies de página oficiales con tipo MIME explícito
  const headersObj = headerImgObj && headerImgObj.data
    ? {
        default: new Header({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new ImageRun({
                  data: headerImgObj.data,
                  transformation: {
                    width: 535,
                    height: 65
                  },
                  type: headerImgObj.type || 'png'
                })
              ]
            })
          ]
        })
      }
    : undefined;

  const footersObj = footerImgObj && footerImgObj.data
    ? {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new ImageRun({
                  data: footerImgObj.data,
                  transformation: {
                    width: 535,
                    height: 65
                  },
                  type: footerImgObj.type || 'png'
                })
              ]
            })
          ]
        })
      }
    : undefined;

  const doc = new Document({
    creator: 'AMERICA SISTEMAS DE COMUNICACIÓN KEMLO SRL',
    title: `Informe Técnico OS-${numeroOrden}`,
    styles: {
      default: {
        document: {
          run: {
            font: 'Calibri',
            size: 21,
            color: '1E293B'
          }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 Ancho en twips
              height: 16838 // A4 Alto en twips
            },
            margin: {
              top: headerImgObj ? 1300 : 1440,
              bottom: footerImgObj ? 1200 : 1440,
              left: 1000,
              right: 1000,
              header: 450,
              footer: 400
            }
          }
        },
        headers: headersObj,
        footers: footersObj,
        children: paragraphs
      }
    ]
  });

  return await Packer.toBlob(doc);
}
