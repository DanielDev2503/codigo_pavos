import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { GranjasService } from '../../../../core/services/granjas';
import { Granja, EvaluacionCompleta } from '../../../../core/models/evaluacion.interface';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardComponent implements OnInit {
  private granjasService = inject(GranjasService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  granjas: Granja[] = [];
  evaluaciones: EvaluacionCompleta[] = [];
  filteredEvaluaciones: EvaluacionCompleta[] = [];

  selectedGranjaId: string = '';
  startDate: string = '';
  endDate: string = '';

  estadisticas = {
    totalGranjas: 0,
    totalEvaluaciones: 0,
    promedioGeneral: 0,
    excelente: 0,
    alto: 0,
    medio: 0,
    bajo: 0,
  };

  cargando = true;
  mensajeExito: string | null = null;

  ngOnInit() {
    this.cargarDatos();
  }

  mostrarMensaje(mensaje: string) {
    this.mensajeExito = mensaje;
    setTimeout(() => this.mensajeExito = null, 4000);
  }

  cargarDatos() {
    this.cargando = true;
    this.granjasService.obtenerGranjas().subscribe({
      next: (g) => {
        this.granjas = g;
        this.estadisticas.totalGranjas = g.length;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error cargando granjas:', err);
        this.cdr.detectChanges();
      }
    });

    this.granjasService.obtenerEvaluaciones().subscribe({
      next: (evals) => {
        this.evaluaciones = evals;
        this.filteredEvaluaciones = evals;
        this.estadisticas.totalEvaluaciones = evals.length;
        this.calcularEstadisticas(evals);
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error cargando evaluaciones:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  aplicarFiltros() {
    let ev = this.evaluaciones;
    if (this.selectedGranjaId) {
      ev = ev.filter(v => v.granjaId === this.selectedGranjaId);
    }
    if (this.startDate) {
      const start = new Date(this.startDate);
      ev = ev.filter(v => new Date(v.fecha) >= start);
    }
    if (this.endDate) {
      const end = new Date(this.endDate);
      ev = ev.filter(v => new Date(v.fecha) <= end);
    }
    this.filteredEvaluaciones = ev;
  }

  resetFilters() {
    this.selectedGranjaId = '';
    this.startDate = '';
    this.endDate = '';
    this.aplicarFiltros();
  }

  calcularEstadisticas(evals: EvaluacionCompleta[]) {
    this.estadisticas.excelente = 0;
    this.estadisticas.alto = 0;
    this.estadisticas.medio = 0;
    this.estadisticas.bajo = 0;
    let sumaPuntajes = 0;
    evals.forEach(ev => {
      sumaPuntajes += ev.puntajeTotal || 0;
      switch (ev.clasificacionFinal) {
        case 'Excelente bienestar':
          this.estadisticas.excelente++;
          break;
        case 'Alto bienestar':
          this.estadisticas.alto++;
          break;
        case 'Medio bienestar':
          this.estadisticas.medio++;
          break;
        case 'Bajo bienestar':
          this.estadisticas.bajo++;
          break;
      }
    });
    this.estadisticas.promedioGeneral = evals.length ? sumaPuntajes / evals.length : 0;
  }

  obtenerNombreGranja(id: string): string {
    const granja = this.granjas.find(g => g.id === id);
    return granja ? granja.nombre : 'Granja Desconocida';
  }

  eliminarEvaluacion(id: string) {
    if(confirm('¿Estás seguro de eliminar esta evaluación?')) {
      this.granjasService.eliminarEvaluacion(id).subscribe(() => {
        this.cargarDatos();
      });
    }
  }

  editarEvaluacion(id: string) {
    this.router.navigate(['/evaluacion', id, 'editar']);
  }

  verEvaluacion(id: string) {
    this.router.navigate(['/evaluacion', id, 'ver']);
  }
}
