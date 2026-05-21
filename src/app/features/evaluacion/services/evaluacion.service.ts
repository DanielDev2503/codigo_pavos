import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { CategoriaEvaluacion } from '../../../core/models/evaluacion.interface';

@Injectable({
  providedIn: 'root'
})
export class EvaluacionService {
  private STORAGE_KEY = 'evaluacion_pavos_draft';

  constructor() { }

  obtenerEstadoActual(): Observable<{ categorias: CategoriaEvaluacion[], ultimoGuardado: Date | null }> {
    const draft = localStorage.getItem(this.STORAGE_KEY);
    if (draft) {
      const data = JSON.parse(draft);
      return of({
        categorias: data.categorias,
        ultimoGuardado: new Date(data.fecha)
      });
    }
    
    return of({
      categorias: this.generarEstructuraBaseJSON(),
      ultimoGuardado: null
    });
  }

  guardarProgreso(categorias: CategoriaEvaluacion[]): Observable<boolean> {
    const dataToSave = {
      fecha: new Date().toISOString(),
      categorias: categorias
    };
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(dataToSave));
    return of(true);
  }

  validarFormularioCompleto(categorias: CategoriaEvaluacion[]): boolean {
    for (const cat of categorias) {
      for (const preg of cat.preguntas) {
        if (preg.puntajeSeleccionado === undefined || preg.puntajeSeleccionado === null) {
          return false;
        }
        if (preg.puntajeSeleccionado === 0 && (!preg.observaciones && (!preg.evidenciasUrl || preg.evidenciasUrl.length === 0))) {
           console.warn(`La pregunta ${preg.id} requiere evidencia por tener puntaje 0.`);
           return false;
        }
      }
    }
    return true;
  }

  enviarEvaluacionFinal(categorias: CategoriaEvaluacion[]): Observable<any> {
    localStorage.removeItem(this.STORAGE_KEY);
    const clasificacion = this.calcularClasificacionFinal(categorias);
    const porcentaje = this.calcularPorcentaje(categorias);
    const puntajesPorModulo = this.calcularPuntajesPorModulo(categorias);
    return of({ success: true, clasificacion, porcentaje, puntajesPorModulo });
  }

  private calcularPuntajesPorModulo(categorias: CategoriaEvaluacion[]): { [nombreModulo: string]: number } {
    const puntajes: { [nombreModulo: string]: number } = {};
    categorias.forEach(cat => {
      let puntosObtenidos = 0;
      let puntosMaximos = 0;
      cat.preguntas.forEach(preg => {
        if (preg.puntajeSeleccionado !== 'N/A') {
          puntosObtenidos += (preg.puntajeSeleccionado as number) || 0;
          puntosMaximos += 100;
        }
      });
      puntajes[cat.nombre] = puntosMaximos > 0 ? (puntosObtenidos / puntosMaximos) * 100 : 0;
    });
    return puntajes;
  }

  private calcularPorcentaje(categorias: CategoriaEvaluacion[]): number {
    let puntosObtenidos = 0;
    let puntosMaximos = 0;

    categorias.forEach(cat => {
      cat.preguntas.forEach(preg => {
        if (preg.puntajeSeleccionado !== 'N/A' && typeof preg.puntajeSeleccionado === 'number') {
          puntosObtenidos += preg.puntajeSeleccionado;
          puntosMaximos += 100;
        }
      });
    });

    return puntosMaximos > 0 ? (puntosObtenidos / puntosMaximos) * 100 : 0;
  }

  private calcularClasificacionFinal(categorias: CategoriaEvaluacion[]): string {
    const porcentaje = this.calcularPorcentaje(categorias);

    if (porcentaje >= 90) return 'Excelente bienestar';
    if (porcentaje >= 75) return 'Alto bienestar';
    if (porcentaje >= 50) return 'Medio bienestar';
    return 'Bajo bienestar';
  }

  private generarEstructuraBaseJSON(): CategoriaEvaluacion[] {
    const modulo1: CategoriaEvaluacion = {
      nombre: 'Módulo 1: Medidas Basadas en los Recursos',
      preguntas: [
        {
          id: '1',
          categoria: 'Recursos',
          enunciado: '¿Los comederos se encuentran limpios? / ¿Los comederos se encuentran en buenas condiciones?',
          opciones: [
            { puntaje: 100, texto: 'Más del 90% comederos limpios y en buen estado de conservación y mantenimiento.' },
            { puntaje: 55, texto: 'Más del 80% comederos limpios y en buen estado.' },
            { puntaje: 20, texto: 'Entre el 61% y 80% comederos limpios y en buen estado.' },
            { puntaje: 0, texto: 'El 60% o menos comederos limpios y en buen estado.' }
          ]
        },
        {
          id: '2',
          categoria: 'Recursos',
          enunciado: '¿Hay oferta de alimento para todos los animales? / ¿Todos los animales tienen acceso al alimento?',
          opciones: [
            { puntaje: 100, texto: 'Más del 90% de los comederos tienen alimento disponible y acceso correcto.' },
            { puntaje: 55, texto: 'Más del 80% tienen alimento disponible y acceso correcto.' },
            { puntaje: 20, texto: 'Entre el 70% y 80% tienen alimento, o >80% tienen alimento pero no todos los animales pueden acceder.' },
            { puntaje: 0, texto: 'Menos del 70% tienen alimento, o <80% tienen alimento pero no todos pueden acceder.' }
          ]
        },
        {
          id: '3',
          categoria: 'Recursos',
          enunciado: '¿Se dispone de una cantidad suficiente de chupos o bebederos? / ¿Los animales pueden beber agua a voluntad?',
          opciones: [
            { puntaje: 100, texto: 'Más del 90% bebederos funcionales, con cantidad suficiente y acceso fácil.' },
            { puntaje: 55, texto: 'Entre el 80% y 90% bebederos funcionales.' },
            { puntaje: 20, texto: 'Entre el 50% y 80% bebederos funcionales.' },
            { puntaje: 0, texto: 'Los animales no tienen acceso al agua.' }
          ]
        },
        {
          id: '4',
          categoria: 'Recursos',
          enunciado: '¿El estado de los bebederos es apropiado para su uso?',
          opciones: [
            { puntaje: 100, texto: 'Más del 90% en buen estado de funcionamiento, conservación y aseo.' },
            { puntaje: 55, texto: 'Entre el 80% y 90% en buen estado.' },
            { puntaje: 20, texto: 'Entre el 70% y 80% en buen estado.' },
            { puntaje: 0, texto: 'Menos del 80% inspeccionados se encuentran en buen estado.' }
          ]
        },
        {
          id: '5',
          categoria: 'Recursos',
          enunciado: '¿Cuál es el espacio disponible para los animales?',
          opciones: [
            { puntaje: 100, texto: 'El espacio se encuentra acorde o por encima de lo establecido.' },
            { puntaje: 0, texto: 'El espacio se encuentra por debajo de lo establecido.' }
          ]
        },
        {
          id: '6',
          categoria: 'Recursos',
          enunciado: '¿Las instalaciones disponen de iluminación apropiada (natural o artificial) y como mínimo se ofrecen 8 horas de oscuridad al día?',
          opciones: [
            { puntaje: 100, texto: 'Todas las instalaciones cuentan con iluminación suficiente y régimen de oscuridad apropiado.' },
            { puntaje: 55, texto: 'Más del 80% cuentan con iluminación y régimen de oscuridad.' },
            { puntaje: 20, texto: 'Entre el 60% y 80% cuentan con iluminación suficiente.' },
            { puntaje: 0, texto: 'Menos del 60% cuentan con iluminación suficiente.' }
          ]
        },
        {
          id: '7',
          categoria: 'Recursos',
          enunciado: '¿Los galpones disponen de suficiente ventilación?',
          opciones: [
            { puntaje: 100, texto: 'Todos los galpones cuentan con ventilación suficiente.' },
            { puntaje: 55, texto: 'Más del 80% de los galpones cuentan con ventilación.' },
            { puntaje: 20, texto: 'Entre el 60% y 80% cuentan con ventilación.' },
            { puntaje: 0, texto: 'Menos del 60% cuentan con ventilación suficiente.' }
          ]
        },
        {
          id: '8',
          categoria: 'Recursos',
          enunciado: '¿La calidad de la cama es adecuada?',
          opciones: [
            { puntaje: 100, texto: 'Cama seca y suelta. No hay evidencia de compactación.' },
            { puntaje: 55, texto: 'Cama con primeros signos de humedad, pero aún está suelta.' },
            { puntaje: 20, texto: 'Cama húmeda, huellas se marcan, comienza a compactar.' },
            { puntaje: 0, texto: 'Cama compacta, pegajosa, difícil de mover o endurecida.' }
          ]
        },
        {
          id: '9',
          categoria: 'Recursos',
          enunciado: '¿Los animales disponen de enriquecimiento ambiental o área de pastoreo?',
          opciones: [
            { puntaje: 100, texto: 'Todos los galpones cuentan con enriquecimiento o pastoreo.' },
            { puntaje: 55, texto: 'Más del 80% cuentan con enriquecimiento o pastoreo.' },
            { puntaje: 20, texto: 'Entre el 60% y 80% cuentan con enriquecimiento o pastoreo.' },
            { puntaje: 0, texto: 'Menos del 60% cuentan con enriquecimiento o pastoreo.' }
          ]
        }
      ]
    };

    const modulo2: CategoriaEvaluacion = {
      nombre: 'Módulo 2: Medidas Basadas en el Animal',
      preguntas: [
        {
          id: '10',
          categoria: 'Animal',
          enunciado: '¿El predio cuenta con un área de aislamiento para animales enfermos?',
          opciones: [
            { puntaje: 100, texto: 'El predio cuenta con un área de aislamiento.' },
            { puntaje: 0, texto: 'El predio no cuenta con un área de aislamiento.' }
          ]
        },
        {
          id: '11',
          categoria: 'Animal',
          enunciado: '¿Qué porcentaje de animales presentan signos de estrés térmico?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 10% de los animales observados presentan signos.' },
            { puntaje: 55, texto: 'Entre el 10% y 15% presentan signos.' },
            { puntaje: 20, texto: 'Entre el 16% y 20% presentan signos.' },
            { puntaje: 0, texto: 'Más del 20% presentan signos.' }
          ]
        },
        {
          id: '12',
          categoria: 'Animal',
          enunciado: '¿Qué proporción de animales presentan emplume deficiente?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 5% de los animales observados.' },
            { puntaje: 55, texto: 'Entre el 5% y 7% observados.' },
            { puntaje: 20, texto: 'Entre el 8% y 10% observados.' },
            { puntaje: 0, texto: 'Más del 10% observados.' }
          ]
        },
        {
          id: '13',
          categoria: 'Animal',
          enunciado: '¿Qué porcentaje de animales presentan un tamaño notablemente menor al promedio del lote?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 5% presentan menor tamaño.' },
            { puntaje: 55, texto: 'Entre el 5% y 10% presentan menor tamaño.' },
            { puntaje: 0, texto: 'Más del 10% presentan menor tamaño.' }
          ]
        },
        {
          id: '14',
          categoria: 'Animal',
          enunciado: '¿Los animales presentan heridas?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 5% de animales observados presentan heridas.' },
            { puntaje: 55, texto: 'Entre el 5% y 7% presentan heridas.' },
            { puntaje: 20, texto: 'Entre el 8% y 10% presentan heridas.' },
            { puntaje: 0, texto: 'Más del 10% presentan heridas.' }
          ]
        },
        {
          id: '15',
          categoria: 'Animal',
          enunciado: '¿Qué porcentaje de animales se encuentran inmóviles?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 3% de los animales observados se encuentran inmóviles.' },
            { puntaje: 55, texto: 'Entre el 4% y 6% se encuentran inmóviles.' },
            { puntaje: 20, texto: 'Entre el 6% y 8% se encuentran inmóviles.' },
            { puntaje: 0, texto: 'Más del 8% se encuentran inmóviles.' }
          ]
        },
        {
          id: '16',
          categoria: 'Animal',
          enunciado: '¿Qué porcentaje de animales presentan cojeras?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 3% presentan cojeras.' },
            { puntaje: 55, texto: 'Entre el 4% y 6% presentan cojeras.' },
            { puntaje: 20, texto: 'Entre el 6% y 8% presentan cojeras.' },
            { puntaje: 0, texto: 'Más del 8% presentan cojeras.' }
          ]
        },
        {
          id: '17',
          categoria: 'Animal',
          enunciado: '¿Hay presencia de animales enfermos?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 5% de los animales observados se encuentran enfermos.' },
            { puntaje: 55, texto: 'Entre el 6% y 8% se encuentran enfermos.' },
            { puntaje: 20, texto: 'Entre el 8% y 10% se encuentran enfermos.' },
            { puntaje: 0, texto: 'Más del 10% se encuentran enfermos.' }
          ]
        },
        {
          id: '18',
          categoria: 'Animal',
          enunciado: '¿Hay presencia de animales muertos?',
          opciones: [
            { puntaje: 100, texto: 'No hay presencia o se evidencia recolección según procedimiento.' },
            { puntaje: 55, texto: 'Presencia de <1% sin evidencia de protocolo.' },
            { puntaje: 0, texto: 'Presencia de >1% o sin evidencia de protocolo de recolección.' }
          ]
        },
        {
          id: '19',
          categoria: 'Animal',
          enunciado: '¿Se presentan agresiones intraespecíficas?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 5% presentan comportamientos agresivos.' },
            { puntaje: 55, texto: 'Entre el 6% y 8% presentan comportamientos agresivos.' },
            { puntaje: 20, texto: 'Entre el 8% y 10% presentan comportamientos agresivos.' },
            { puntaje: 0, texto: 'Más del 10% presentan comportamientos agresivos.' }
          ]
        },
        {
          id: '20',
          categoria: 'Animal',
          enunciado: '¿Qué porcentaje de animales presentan comportamiento de monta?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 3% presentan comportamiento de monta.' },
            { puntaje: 55, texto: 'Entre el 4% y 6% presentan comportamiento de monta.' },
            { puntaje: 20, texto: 'Entre el 6% y 8% presentan comportamiento de monta.' },
            { puntaje: 0, texto: 'Más del 8% presentan comportamiento de monta.' }
          ]
        },
        { id: 'A20', categoria: 'Animales', enunciado: '¿Qué porcentaje de animales presentan lesiones internas?', opciones: [
            { puntaje: 100, texto: 'Menos del 5% de animales presentan lesiones internas.' },
            { puntaje: 55, texto: 'Entre el 5% y 10% presentan lesiones internas.' },
            { puntaje: 20, texto: 'Entre el 10% y 20% presentan lesiones internas.' },
            { puntaje: 0, texto: 'Más del 20% presentan lesiones internas.' }
          ] },
        { id: 'A21', categoria: 'Animales', enunciado: '¿Qué porcentaje de animales presentan problemas respiratorios?', opciones: [
            { puntaje: 100, texto: 'Menos del 5% presentan problemas respiratorios.' },
            { puntaje: 55, texto: 'Entre el 5% y 10% presentan problemas respiratorios.' },
            { puntaje: 20, texto: 'Entre el 10% y 20% presentan problemas respiratorios.' },
            { puntaje: 0, texto: 'Más del 20% presentan problemas respiratorios.' }
          ] },
        {
          id: '21',
          categoria: 'Animales',
          enunciado: '¿Qué porcentaje de los animales presentan conductas agresivas hacia el humano?',
          opciones: [
            { puntaje: 100, texto: 'Menos del 3% presentan comportamientos agresivos al evaluador.' },
            { puntaje: 55, texto: 'Entre el 4% y 6% presentan comportamientos agresivos.' },
            { puntaje: 20, texto: 'Entre el 6% y 8% presentan comportamientos agresivos.' },
            { puntaje: 0, texto: 'Más del 8% presentan comportamientos agresivos.' }
          ]
        }
      ]
    };

    const modulo3: CategoriaEvaluacion = {
      nombre: 'Módulo 3: Medidas Basadas en la Gestión',
      preguntas: [
        {
          id: '22',
          categoria: 'Gestión',
          enunciado: '¿Cuál es el porcentaje de mortalidad en el predio durante los últimos 12 meses?',
          opciones: [
            { puntaje: 100, texto: 'Mortalidad menor o igual al 3% y se llevan registros escritos.' },
            { puntaje: 55, texto: 'Mortalidad menor o igual al 3% y no se llevan registros escritos.' },
            { puntaje: 20, texto: 'Mortalidad entre el 3% y 5%.' },
            { puntaje: 0, texto: 'Mortalidad superior al 5% o no proporciona información.' }
          ]
        },
        {
          id: '23',
          categoria: 'Gestión',
          enunciado: '¿Existen procedimientos y registros documentados que describan cómo realizar el manejo de los animales de acuerdo en la etapa de vida?',
          opciones: [
            { puntaje: 100, texto: 'Se evidencia la existencia de un protocolo documentado e implementado.' },
            { puntaje: 55, texto: 'Procedimiento escrito no implementado o buen manejo sin procedimiento escrito.' },
            { puntaje: 0, texto: 'Procedimientos no buscan disminuir dolor, o no se evidencian procedimientos.' }
          ]
        },
        {
          id: '24',
          categoria: 'Gestión',
          enunciado: '¿Existe plan sanitario firmado por MV o MVZ y este está implementado?',
          opciones: [
            { puntaje: 100, texto: 'Existe plan escrito, firmado por MV/MVZ e implementado con registros.' },
            { puntaje: 55, texto: 'Existen registros de tratamientos, pero no hay plan escrito.' },
            { puntaje: 20, texto: 'Existe plan sanitario, pero no está implementado ni hay registros.' },
            { puntaje: 0, texto: 'No hay plan sanitario ni registros de tratamientos.' }
          ]
        },
        {
          id: '25',
          categoria: 'Gestión',
          enunciado: '¿Se cumplen las buenas prácticas en el uso de medicamentos veterinarios?',
          opciones: [
            { puntaje: 100, texto: 'Se cumple con todas las BPUMV.' },
            { puntaje: 55, texto: 'Se evidencia mal almacenamiento de medicamentos.' },
            { puntaje: 20, texto: 'Sin prescripción por MV/MVZ, sin registro de tratamientos o equipos en mal estado.' },
            { puntaje: 0, texto: 'Sustancias prohibidas, sin registro ICA, vencidos, reenvasados o antibióticos/biológicos sin prescripción.' }
          ]
        },
        {
          id: '26',
          categoria: 'Gestión',
          enunciado: '¿Qué conocimiento tienen sobre bienestar animal? / ¿Tienen certificados que acrediten la capacitación?',
          opciones: [
            { puntaje: 100, texto: 'Todas las personas demuestran conocimiento y cuentan con certificación escrita.' },
            { puntaje: 55, texto: 'Más del 50% demuestran conocimiento y tienen certificación O el 100% demuestra conocimiento sin certificación.' },
            { puntaje: 20, texto: 'Más del 50% demuestran conocimiento y no cuentan con certificación.' },
            { puntaje: 0, texto: 'Menos del 50% demuestran conocimiento y no cuentan con certificación.' }
          ]
        },
        {
          id: '27',
          categoria: 'Gestión',
          enunciado: '¿Existe un protocolo de sacrificio de animales destinados para consumo humano?',
          opciones: [
            { puntaje: 100, texto: 'Existe sitio específico y/o procedimiento/registro que garantiza que los animales no sufran dolor innecesario ni maltrato.' },
            { puntaje: 0, texto: 'No existe procedimiento/registro o se evidencia dolor innecesario/crueldad.' },
            { puntaje: 'N/A', texto: 'En el predio no se realiza sacrificio para consumo humano.' }
          ]
        },
        {
          id: '28',
          categoria: 'Gestión',
          enunciado: '¿El predio dispone de un procedimiento y sistema de registro para el sacrificio humanitario?',
          opciones: [
            { puntaje: 100, texto: 'Existe protocolo elaborado/firmado por MV/MVZ con matrícula vigente y acorde a la OMSA.' },
            { puntaje: 0, texto: 'No existe, no está firmado por MV/MVZ o no es acorde a la OMSA.' }
          ]
        },
        {
          id: '29',
          categoria: 'Gestión',
          enunciado: '¿Existe un plan de contingencia para desastres naturales escrito y esta implementado?',
          opciones: [
            { puntaje: 100, texto: 'Si tiene plan escrito y esta implementado.' },
            { puntaje: 55, texto: 'Hay plan escrito, pero no se ha implementado.' },
            { puntaje: 20, texto: 'No existe plan escrito, pero se evidencia el conocimiento.' },
            { puntaje: 0, texto: 'No existe plan y no hay conocimiento.' }
          ]
        }
      ]
    };

    return [modulo1, modulo2, modulo3];
  }
}
