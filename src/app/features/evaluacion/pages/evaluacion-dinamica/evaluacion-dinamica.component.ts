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

  ngOnInit() {
    // Detectar si la ruta es de solo lectura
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
    });
  }

  seleccionarPuntaje(pregunta: Pregunta, puntaje: 100 | 55 | 20 | 0 | 'N/A') {
    pregunta.puntajeSeleccionado = puntaje;
  }

  onFileSelected(event: any, pregunta: Pregunta) {
    const file = event.target.files[0];
    if (file) {
      pregunta.evidenciasUrl = pregunta.evidenciasUrl || [];
      pregunta.evidenciasUrl.push('https://storage.googleapis.com/.../evidencia_temp.jpg');
    }
  }

  guardarParcial() {
    this.evaluacionService.guardarProgreso(this.categorias).subscribe(() => {
      this.fechaUltimoGuardado = new Date();
      this.mostrarAlerta('Progreso guardado localmente.');
    });
  }

  finalizarEvaluacion() {
    if (this.evaluacionService.validarFormularioCompleto(this.categorias)) {
      this.evaluacionService.enviarEvaluacionFinal(this.categorias).subscribe(resultado => {
        this.clasificacionFinal = resultado.clasificacion;
        
        if (this.evalId) {
          const evalCompleta = {
            id: this.evalId,
            granjaId: this.granjaId,
            fecha: new Date(),
            categorias: JSON.parse(JSON.stringify(this.categorias)), // Clon profundo
            clasificacionFinal: resultado.clasificacion,
            puntajeTotal: resultado.porcentaje,
            puntajesPorModulo: resultado.puntajesPorModulo
          };
          this.granjasService.actualizarEvaluacion(evalCompleta).subscribe();
        } else if (this.granjaId) {
          const evalCompleta = {
            id: Date.now().toString(),
            granjaId: this.granjaId,
            fecha: new Date(),
            categorias: JSON.parse(JSON.stringify(this.categorias)), // Clon profundo
            clasificacionFinal: resultado.clasificacion,
            puntajeTotal: resultado.porcentaje,
            puntajesPorModulo: resultado.puntajesPorModulo
          };
          this.granjasService.guardarEvaluacion(evalCompleta).subscribe();
        }

        this.mostrarAlerta(`Evaluación finalizada con éxito. Clasificación: ${this.clasificacionFinal}`);
        setTimeout(() => this.router.navigate(['/dashboard']), 3000);
      });
    } else {
      this.mostrarAlerta('Faltan preguntas por responder o evidencias obligatorias en puntajes críticos (0).');
    }
  }

  mostrarAlerta(mensaje: string) {
    this.mensajeAlerta = mensaje;
    setTimeout(() => this.mensajeAlerta = null, 4000);
  }
}
