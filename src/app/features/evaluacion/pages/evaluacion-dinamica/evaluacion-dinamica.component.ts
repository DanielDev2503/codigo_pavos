import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { EvaluacionService } from '../../services/evaluacion.service';
import { GranjasService } from '../../../../core/services/granjas';
import { CategoriaEvaluacion, Pregunta, Granja } from '../../../../core/models/evaluacion.interface';

@Component({
  selector: 'app-evaluacion-dinamica',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './evaluacion-dinamica.component.html'
})
export class EvaluacionDinamicaComponent implements OnInit {
  private evaluacionService = inject(EvaluacionService);
  private granjasService = inject(GranjasService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  
  categorias: CategoriaEvaluacion[] = [];
  fechaUltimoGuardado: Date | null = null;
  mensajeAlerta: string | null = null;
  clasificacionFinal: string | null = null;
  
  granjaId: string = '';
  evalId: string = '';
  granjaActual: Granja | undefined;
  modoSoloLectura = false;

  // Mapa de inputs de la calculadora biológica indexados por ID de pregunta
  calculatorInputs: { [key: string]: { total: number; afectados: number } } = {};
  
  // Listado de preguntas que permiten uso de la calculadora biológica
  preguntasConCalculadora = ['11', '12', '13', '14', '15', '16', '17', '19', '20', 'A20', 'A21', '21', '22'];

  ngOnInit() {
    const url = this.router.url;
    this.modoSoloLectura = url.endsWith('/ver');

    this.route.paramMap.subscribe(params => {
      this.granjaId = params.get('id') || '';
      this.evalId = params.get('evalId') || '';

      if (this.evalId) {
        this.granjasService.obtenerEvaluaciones().subscribe(evals => {
          const evalEdit = evals.find(e => e.id === this.evalId);
          if (evalEdit) {
            this.granjaId = evalEdit.granjaId;
            this.categorias = JSON.parse(JSON.stringify(evalEdit.categorias));
            this.clasificacionFinal = evalEdit.clasificacionFinal;
            
            // Cargar datos guardados de la calculadora
            this.restaurarDatosCalculadora();

            this.granjasService.obtenerGranjaPorId(this.granjaId).subscribe(g => {
              this.granjaActual = g;
              this.cdr.detectChanges();
            });
          }
          this.cdr.detectChanges();
        });
      } else if (this.granjaId) {
        this.granjasService.obtenerGranjaPorId(this.granjaId).subscribe(g => {
          this.granjaActual = g;
          this.cdr.detectChanges();
        });
        this.cargarCuestionario();
      }
    });
  }

  cargarCuestionario() {
    this.evaluacionService.obtenerEstadoActual().subscribe(estado => {
      this.categorias = estado.categorias;
      this.fechaUltimoGuardado = estado.ultimoGuardado;
      this.restaurarDatosCalculadora();
    });
  }

  // Cargar datos persistidos si existen
  restaurarDatosCalculadora() {
    this.categorias.forEach(cat => {
      cat.preguntas.forEach(preg => {
        const pAny = preg as any;
        if (pAny.totalMuestreado !== undefined && pAny.totalMuestreado !== null) {
          this.calculatorInputs[preg.id] = {
            total: pAny.totalMuestreado,
            afectados: pAny.afectadosMuestreado
          };
        }
      });
    });
  }

  seleccionarPuntaje(pregunta: Pregunta, puntaje: 100 | 55 | 20 | 0 | 'N/A') {
    pregunta.puntajeSeleccionado = puntaje;
    
    // Si se selecciona puntaje manualmente, desconectar/limpiar la calculadora para evitar inconsistencias
    if (this.calculatorInputs[pregunta.id]) {
      delete this.calculatorInputs[pregunta.id];
      const pAny = pregunta as any;
      delete pAny.totalMuestreado;
      delete pAny.afectadosMuestreado;
      delete pAny.valorCalculado;
    }
  }

  // Ejecuta la lógica matemática biológica
  calcularVariableBiologica(pregunta: Pregunta) {
    const inputs = this.calculatorInputs[pregunta.id];
    if (!inputs || inputs.total <= 0) return;

    const n = inputs.total;
    const a = inputs.afectados;
    const porcentaje = (a / n) * 100;
    
    // Asignar valores temporales al objeto de la pregunta para guardado
    const pAny = pregunta as any;
    pAny.totalMuestreado = n;
    pAny.afectadosMuestreado = a;
    pAny.valorCalculado = porcentaje.toFixed(2);

    // Escribir en observaciones la traza de cálculo de forma automática
    pregunta.observaciones = `[Cálculo Biológico] Evaluadas: ${n} aves. Afectadas con síntoma: ${a}. Valor calculado: ${porcentaje.toFixed(2)}%`;

    // Obtener puntaje correspondiente
    const puntajeCalculado = this.determinarPuntaje(pregunta.id, porcentaje);
    pregunta.puntajeSeleccionado = puntajeCalculado;
  }

  determinarPuntaje(id: string, pct: number): 100 | 55 | 20 | 0 | 'N/A' {
    if (id === '11') { // Estrés Térmico
      if (pct < 10) return 100;
      if (pct <= 15) return 55;
      if (pct <= 20) return 20;
      return 0;
    }
    if (id === '12' || id === '14') { // Emplume o Heridas
      if (pct < 5) return 100;
      if (pct <= 7) return 55;
      if (pct <= 10) return 20;
      return 0;
    }
    if (id === '13') { // Menor tamaño
      if (pct < 5) return 100;
      if (pct <= 10) return 55;
      return 0;
    }
    if (id === '15' || id === '16' || id === '20' || id === '21') { // Inmóviles, cojeras, monta o agresivas al evaluador
      if (pct < 3) return 100;
      if (pct <= 6) return 55;
      if (pct <= 8) return 20;
      return 0;
    }
    if (id === '17' || id === '19') { // Enfermos o agresiones
      if (pct < 5) return 100;
      if (pct <= 8) return 55;
      if (pct <= 10) return 20;
      return 0;
    }
    if (id === 'A20' || id === 'A21') { // Lesiones internas o respiratorios
      if (pct < 5) return 100;
      if (pct <= 10) return 55;
      if (pct <= 20) return 20;
      return 0;
    }
    if (id === '22') { // Mortalidad
      if (pct <= 3) return 100;
      if (pct <= 5) return 20;
      return 0;
    }
    return 100;
  }

  habilitarCalculadora(pregunta: Pregunta) {
    if (this.modoSoloLectura) return;
    
    if (!this.calculatorInputs[pregunta.id]) {
      this.calculatorInputs[pregunta.id] = { total: 100, afectados: 0 };
      this.calcularVariableBiologica(pregunta);
    }
  }

  deshabilitarCalculadora(pregunta: Pregunta) {
    if (this.modoSoloLectura) return;
    
    delete this.calculatorInputs[pregunta.id];
    const pAny = pregunta as any;
    delete pAny.totalMuestreado;
    delete pAny.afectadosMuestreado;
    delete pAny.valorCalculado;
    pregunta.puntajeSeleccionado = undefined;
    pregunta.observaciones = '';
  }

  onFileSelected(event: any, pregunta: Pregunta) {
    const file = event.target.files[0];
    if (file) {
      pregunta.evidenciasUrl = pregunta.evidenciasUrl || [];
      // Simular guardado de archivo localmente o blob temporal
      const reader = new FileReader();
      reader.onload = (e: any) => {
        pregunta.evidenciasUrl?.push(e.target.result);
        this.cdr.detectChanges();
      };
      reader.readAsDataURL(file);
    }
  }

  guardarParcial() {
    this.evaluacionService.guardarProgreso(this.categorias).subscribe(() => {
      this.fechaUltimoGuardado = new Date();
      this.mostrarAlerta('Progreso guardado localmente en borrador.');
    });
  }

  finalizarEvaluacion() {
    if (this.evaluacionService.validarFormularioCompleto(this.categorias)) {
      this.evaluacionService.enviarEvaluacionFinal(this.categorias).subscribe(resultado => {
        this.clasificacionFinal = resultado.clasificacion;
        
        const evalCompleta = {
          id: this.evalId || Date.now().toString(),
          granjaId: this.granjaId,
          fecha: new Date(),
          categorias: JSON.parse(JSON.stringify(this.categorias)), // Clon profundo que incluye variables biológicas de la calculadora
          clasificacionFinal: resultado.clasificacion,
          puntajeTotal: resultado.porcentaje,
          puntajesPorModulo: resultado.puntajesPorModulo
        };

        if (this.evalId) {
          this.granjasService.actualizarEvaluacion(evalCompleta).subscribe({
            next: () => {
              this.mostrarAlerta(`Evaluación actualizada exitosamente. Clasificación: ${resultado.clasificacion}`);
              setTimeout(() => this.router.navigate(['/dashboard']), 2500);
            }
          });
        } else {
          this.granjasService.guardarEvaluacion(evalCompleta).subscribe({
            next: () => {
              this.mostrarAlerta(`Evaluación guardada exitosamente. Clasificación: ${resultado.clasificacion}`);
              setTimeout(() => this.router.navigate(['/dashboard']), 2500);
            }
          });
        }
      });
    } else {
      this.mostrarAlerta('Faltan indicadores por responder o evidencias en los puntajes críticos (0).');
    }
  }

  mostrarAlerta(mensaje: string) {
    this.mensajeAlerta = mensaje;
    setTimeout(() => this.mensajeAlerta = null, 4000);
  }

  // --- Propiedades Dinámicas en Tiempo Real (IHM) ---
  get puntajeTotalEnTiempoReal(): number {
    let puntosObtenidos = 0;
    let puntosMaximos = 0;
    this.categorias.forEach(cat => {
      cat.preguntas.forEach(preg => {
        if (preg.puntajeSeleccionado !== undefined && preg.puntajeSeleccionado !== null && preg.puntajeSeleccionado !== 'N/A') {
          puntosObtenidos += Number(preg.puntajeSeleccionado);
          puntosMaximos += 100;
        }
      });
    });
    return puntosMaximos > 0 ? (puntosObtenidos / puntosMaximos) * 100 : 0;
  }

  get clasificacionEnTiempoReal(): string {
    const pct = this.puntajeTotalEnTiempoReal;
    if (pct >= 90) return 'Excelente bienestar';
    if (pct >= 75) return 'Alto bienestar';
    if (pct >= 50) return 'Medio bienestar';
    return 'Bajo bienestar';
  }

  get progresoEvaluacion(): { respondidas: number; totales: number; porcentaje: number } {
    let totales = 0;
    let respondidas = 0;
    this.categorias.forEach(cat => {
      cat.preguntas.forEach(preg => {
        totales++;
        if (preg.puntajeSeleccionado !== undefined && preg.puntajeSeleccionado !== null) {
          respondidas++;
        }
      });
    });
    return {
      respondidas,
      totales,
      porcentaje: totales > 0 ? Math.round((respondidas / totales) * 100) : 0
    };
  }
}
