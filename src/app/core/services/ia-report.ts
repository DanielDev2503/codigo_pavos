import { Injectable } from '@angular/core';
import { Observable, from, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { EvaluacionCompleta, Pregunta } from '../models/evaluacion.interface';
import { environment } from '../../../environments/environment';

export interface IaReportResponse {
  markdown: string;
  source: 'gemini' | 'local';
  errorDetails?: string;
}

@Injectable({
  providedIn: 'root'
})
export class IaReportService {
  constructor() {}

  /**
   * Genera el reporte y recomendaciones.
   * Se conecta con la API oficial de Gemini 2.5 Flash usando la clave del entorno.
   * En caso de error o falta de clave, recurre al motor de recomendaciones local.
   */
  generarReporte(evaluacion: EvaluacionCompleta, granjaNombre: string): Observable<IaReportResponse> {
    const apiKey = environment.geminiApiKey;

    if (!apiKey || apiKey.trim() === '') {
      return new Observable<IaReportResponse>(subscriber => {
        setTimeout(() => {
          try {
            const fallbackReport = this.generarReporteLocalFallback(evaluacion, granjaNombre);
            subscriber.next({
              markdown: fallbackReport,
              source: 'local',
              errorDetails: 'API Key de Gemini no configurada en environment.ts'
            });
            subscriber.complete();
          } catch (e: any) {
            subscriber.error(e);
          }
        }, 1500); // Pequeña latencia para simular el proceso de análisis
      });
    }

    const prompt = this.construirPrompt(evaluacion, granjaNombre);
    return from(this.llamarApiGemini(prompt, apiKey)).pipe(
      map(response => {
        if (response && response.candidates && response.candidates[0]?.content?.parts[0]?.text) {
          return {
            markdown: response.candidates[0].content.parts[0].text,
            source: 'gemini' as 'gemini' | 'local'
          };
        }
        throw new Error('Formato de respuesta inesperado de Gemini API.');
      }),
      catchError(err => {
        console.warn('Fallo en la API de Gemini, activando reporte local de contingencia:', err);
        // Fallback local en caso de error
        return new Observable<IaReportResponse>(subscriber => {
          const fallbackReport = this.generarReporteLocalFallback(evaluacion, granjaNombre);
          subscriber.next({
            markdown: fallbackReport,
            source: 'local',
            errorDetails: err.message || err.toString()
          });
          subscriber.complete();
        });
      })
    );
  }

  private construirPrompt(evaluacion: EvaluacionCompleta, granjaNombre: string): string {
    const totalScore = evaluacion.puntajeTotal;
    const classification = evaluacion.clasificacionFinal;
    const dateStr = new Date(evaluacion.fecha).toLocaleString('es-ES');
    
    // Serializar preguntas y hallazgos
    let preguntasStr = '';
    evaluacion.categorias.forEach(cat => {
      cat.preguntas.forEach(preg => {
        if (preg.puntajeSeleccionado !== undefined) {
          preguntasStr += `- [ID ${preg.id}] ${preg.enunciado} -> Puntaje: ${preg.puntajeSeleccionado}/100. `;
          if (preg.valorCalculado) {
            preguntasStr += `(Porcentaje medido: ${preg.valorCalculado}%). `;
          }
          if (preg.observaciones) {
            preguntasStr += `Obs: "${preg.observaciones}". `;
          }
          preguntasStr += '\n';
        }
      });
    });

    return `Actúa como un Asesor Veterinario Senior y Auditor de Bienestar Animal experto en Pavos (Meleagris gallopavo) comerciales.
Analiza la siguiente evaluación de bienestar animal de la granja "${granjaNombre}" realizada el ${dateStr}.

MÉTRICAS CLAVE:
- Puntaje de Bienestar Global: ${totalScore.toFixed(1)}%
- Clasificación de Bienestar: ${classification}

DETALLE DE INDICADORES EVALUADOS:
${preguntasStr}

Por favor, genera un reporte técnico, profesional y de fácil lectura para el productor avícola utilizando formato Markdown. La estructura del reporte DEBE incluir:
1. **Resumen Ejecutivo**: Diagnóstico general de la granja.
2. **Fortalezas del Lote**: Puntos clave donde el puntaje fue de 100/100.
3. **Áreas Críticas y Oportunidades de Mejora**: Identifica explícitamente cualquier indicador con 0 o 20 puntos, analizando las variables biológicas medidas (ej. tasa de mortalidad, porcentaje de cojeras o estrés térmico).
4. **Plan de Acción Veterinario**: Instrucciones claras de manejo y correctivas ordenadas por prioridad (Prioridad Alta, Media y Baja).
5. **Recomendaciones de Bioseguridad y Climatización**: Basadas en las deficiencias detectadas.

Utiliza alertas de Markdown de Github (ej: "> [!CAUTION]" o "> [!WARNING]") para los indicadores críticos o de riesgo sanitario (mortalidad > 3%, cojeras > 3%, estrés térmico > 10%). Sé muy profesional y técnico, ofreciendo consejos avícolas reales de sanidad y manejo.`;
  }

  private async llamarApiGemini(prompt: string, apiKey: string): Promise<any> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }]
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errText}`);
    }

    return response.json();
  }

  private generarReporteLocalFallback(evaluacion: EvaluacionCompleta, granjaNombre: string): string {
    const totalScore = evaluacion.puntajeTotal;
    const classification = evaluacion.clasificacionFinal;
    const dateStr = new Date(evaluacion.fecha).toLocaleDateString('es-ES', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    let reporte = `# Reporte de Análisis Veterinario - TurkeySmart\n\n`;
    reporte += `| Parámetro | Detalle |\n`;
    reporte += `| :--- | :--- |\n`;
    reporte += `| **Granja Evaluada** | ${granjaNombre} |\n`;
    reporte += `| **Fecha y Hora** | ${dateStr} |\n`;
    reporte += `| **Puntaje de Bienestar** | **${totalScore.toFixed(1)}%** |\n`;
    reporte += `| **Clasificación Final** | \`${classification}\` |\n\n`;

    // Analizar indicadores
    const criticos: string[] = [];
    const advertencias: string[] = [];
    const fortalezas: string[] = [];

    // Mapeo descriptivo de preguntas críticas
    const nombresIndicadores: { [key: string]: string } = {
      '11': 'Estrés Térmico (Jadaceo/Alas caídas)',
      '12': 'Estado de Emplume y Canibalismo',
      '13': 'Aves de Menor Tamaño (Retraso de crecimiento)',
      '14': 'Heridas y Picoteo de Cloaca',
      '15': 'Aves Inmóviles o Moribundas',
      '16': 'Cojeras y Postura Anómala',
      '17': 'Aves Enfermas (Síntomas generales)',
      '18': 'Debilidad del Lote',
      '19': 'Agresividad y Peleas',
      '20': 'Conducta Sexual y Social',
      '21': 'Reacción de Miedo al Evaluador',
      'A20': 'Lesiones Anatómicas / Pododermatitis',
      'A21': 'Síntomas Respiratorios',
      '22': 'Tasa de Mortalidad Semanal'
    };

    evaluacion.categorias.forEach(cat => {
      cat.preguntas.forEach(preg => {
        const nombre = nombresIndicadores[preg.id] || preg.enunciado;
        if (preg.puntajeSeleccionado === 0) {
          let obsStr = preg.observaciones ? ` (Obs: ${preg.observaciones})` : '';
          criticos.push(`- **${nombre}** (Puntaje: 0/100)${obsStr}`);
        } else if (preg.puntajeSeleccionado === 20) {
          let obsStr = preg.observaciones ? ` (Obs: ${preg.observaciones})` : '';
          advertencias.push(`- **${nombre}** (Puntaje: 20/100)${obsStr}`);
        } else if (preg.puntajeSeleccionado === 100) {
          fortalezas.push(`- **${nombre}**`);
        }
      });
    });

    // 1. Diagnóstico General
    reporte += `## 1. Resumen Ejecutivo\n\n`;
    if (totalScore >= 90) {
      reporte += `La instalación avícola presenta un **excelente nivel de bienestar animal**. Las aves demuestran condiciones fisiológicas estables, buen confort ambiental y un manejo de registros óptimo. Se recomienda sostener el protocolo actual de bioseguridad.\n\n`;
    } else if (totalScore >= 75) {
      reporte += `La granja se encuentra en una clasificación de **alto bienestar**, cumpliendo con la mayoría de estándares. Sin embargo, existen factores de manejo y de bioseguridad específicos que requieren ajustes preventivos inmediatos para evitar el deterioro de la salud del lote.\n\n`;
    } else if (totalScore >= 50) {
      reporte += `> [!WARNING]\n> **Diagnóstico**: La granja posee un **bienestar medio**. Se observan desviaciones sanitarias y biológicas evidentes. Es imperativo revisar las rutinas diarias de manejo, control de climatización y sanidad del pabellón.\n\n`;
    } else {
      reporte += `> [!CAUTION]\n> **ALERTA CRÍTICA SANITARIA**: Bienestar catalogado como **BAJO**. Se detectaron fallas veterinarias graves que ponen en peligro inmediato la viabilidad biológica del lote de pavos. Se requiere intervención del asesor veterinario en un lapso no mayor a 24 horas.\n\n`;
    }

    // 2. Fortalezas
    reporte += `## 2. Fortalezas Destacadas\n\n`;
    if (fortalezas.length > 0) {
      reporte += `El lote ha obtenido calificación perfecta (100 pts) en los siguientes indicadores:\n`;
      fortalezas.slice(0, 6).forEach(f => reporte += `${f}\n`);
    } else {
      reporte += `No se consolidaron indicadores con calificación perfecta en esta auditoría. Es prioritario estabilizar los manejos básicos.\n`;
    }
    reporte += `\n`;

    // 3. Hallazgos y Riesgos
    reporte += `## 3. Hallazgos Críticos y Advertencias\n\n`;
    if (criticos.length > 0) {
      reporte += `### 🚨 Indicadores Críticos (Prioridad Inmediata):\n`;
      criticos.forEach(c => reporte += `${c}\n`);
      reporte += `\n`;
    }
    if (advertencias.length > 0) {
      reporte += `### ⚠️ Indicadores en Alerta (Prioridad Media):\n`;
      advertencias.forEach(a => reporte += `${a}\n`);
      reporte += `\n`;
    }
    if (criticos.length === 0 && advertencias.length === 0) {
      reporte += `No se registraron hallazgos biológicos o de recursos críticos en esta evaluación.\n\n`;
    }

    // 4. Plan de Acción y Recomendaciones
    reporte += `## 4. Plan de Acción y Recomendaciones Veterinarias\n\n`;
    let acciones = '';
    
    // Analizar fallas específicas y dar soluciones veterinarias reales
    evaluacion.categorias.forEach(cat => {
      cat.preguntas.forEach(preg => {
        if (preg.puntajeSeleccionado === 0 || preg.puntajeSeleccionado === 20) {
          if (preg.id === '16' || preg.id === '15') {
            acciones += `* **Control de Cojeras y Pavos Postrados**: Se detectó una alta incidencia de cojera.
  - *Acción*: Inspeccionar la humedad de la yacija (cama) para evitar pododermatitis.
  - *Acción*: Realizar aislamiento selectivo de aves cojas a la zona de enfermería avícola con abundante viruta seca.
  - *Acción*: Monitorear la relación Calcio/Fósforo y Vitamina D3 en el alimento.\n`;
          }
          if (preg.id === '22') {
            acciones += `* **Mitigación de Mortalidad Elevada**: La tasa de mortalidad semanal ha excedido los umbrales de seguridad.
  - *Acción*: Retirar diariamente y con rigurosidad las bajas (cadáveres).
  - *Acción*: Realizar necropsia inmediata a una muestra para descartar brotes infecciosos (ej. Pasteurellosis o Colibacilosis).
  - *Acción*: Aplicar desinfección preventiva del agua de bebida clorando a 3 ppm.\n`;
          }
          if (preg.id === '11') {
            acciones += `* **Estrés Térmico y Climatización**: Alta tasa de jadaceo en las aves.
  - *Acción*: Aumentar la velocidad del aire a nivel de las aves utilizando extractores.
  - *Acción*: Encender los paneles evaporativos o nebulizadores en intervalos de 5 minutos si la humedad lo permite.
  - *Acción*: Adicionar electrolitos y Vitamina C en el agua de bebida para contrarrestar la alcalosis respiratoria.\n`;
          }
          if (preg.id === '12' || preg.id === '14') {
            acciones += `* **Picoteo y Heridas**: Aves con daños en plumaje o piel.
  - *Acción*: Reducir la intensidad lumínica del galpón a 5-10 lux para calmar la actividad.
  - *Acción*: Verificar la distribución y número de comederos/bebederos para evitar competencia por alimento.
  - *Acción*: Enriquecer el ambiente con pacas de paja o juguetes colgantes para desviar la conducta de picoteo.\n`;
          }
          if (preg.id === 'A21') {
            acciones += `* **Problemas Respiratorios**: Síntomas respiratorios detectados en el galpón.
  - *Acción*: Medir niveles de Amoniaco ($NH_3$). Si es mayor a 20 ppm, aumentar la ventilación mínima.
  - *Acción*: Evitar el resecamiento excesivo del polvo de la cama mediante rociado ligero controlado.\n`;
          }
        }
      });
    });

    if (acciones === '') {
      acciones = `* **Seguimiento Preventivo**: Mantener el plan higiénico y bioseguridad. Inspeccionar el lote en horarios de mayor calor (12:00 - 15:00) para detectar cualquier comportamiento de hacinamiento o estrés temprano.\n`;
    }

    reporte += acciones;
    reporte += `\n---\n*Reporte generado de manera autónoma por el motor analítico local de TurkeySmart.*`;

    return reporte;
  }
}
