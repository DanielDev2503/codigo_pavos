export interface OpcionRespuesta {
  texto: string;
  puntaje: 100 | 55 | 20 | 0 | 'N/A';
}

export interface Pregunta {
  id: string;
  categoria: 'Recursos' | 'Animales' | 'Gestión' | 'Animal';
  enunciado: string;
  opciones?: OpcionRespuesta[];
  puntajeSeleccionado?: 100 | 55 | 20 | 0 | null | 'N/A';
  observaciones?: string;
  evidenciasUrl?: string[];
  valorCalculado?: string;
  totalMuestreado?: number;
  afectadosMuestreado?: number;
}

export interface CategoriaEvaluacion {
  nombre: string;
  preguntas: Pregunta[];
}

export interface Granja {
  id: string;
  nombre: string;
  ubicacion: string;
  capacidad: number;
  dueno?: string;
  fechaRegistro: Date;
}

export interface EvaluacionCompleta {
  id: string;
  granjaId: string;
  fecha: Date;
  categorias: CategoriaEvaluacion[];
  clasificacionFinal: string;
  puntajeTotal: number;
  puntajesPorModulo?: { [nombreModulo: string]: number };
}
