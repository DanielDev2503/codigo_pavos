import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { GranjasService } from '../../../../core/services/granjas';
import { Granja } from '../../../../core/models/evaluacion.interface';

@Component({
  selector: 'app-lista-granjas',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './lista-granjas.html',
  styleUrl: './lista-granjas.css',
})
export class ListaGranjasComponent implements OnInit {
  private granjasService = inject(GranjasService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  granjas: Granja[] = [];
  mostrarFormulario = false;
  modoEdicion = false;
  nuevaGranja: Partial<Granja> = {};
  mensajeExito: string | null = null;
  cargando = true;

  ngOnInit() {
    this.cargarGranjas();
  }

  mostrarMensaje(mensaje: string) {
    this.mensajeExito = mensaje;
    setTimeout(() => this.mensajeExito = null, 4000);
  }

  cargarGranjas() {
    this.cargando = true;
    this.granjasService.obtenerGranjas().subscribe({
      next: (data) => {
        this.granjas = data;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al leer granjas:', err);
        alert('Error al leer datos de la base de datos: ' + err.message);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  abrirFormulario() {
    this.mostrarFormulario = true;
    this.modoEdicion = false;
    this.nuevaGranja = {};
  }

  cerrarFormulario() {
    this.mostrarFormulario = false;
    this.modoEdicion = false;
    this.nuevaGranja = {};
  }

  guardarGranja() {
    if (this.nuevaGranja.nombre && this.nuevaGranja.ubicacion && this.nuevaGranja.capacidad) {
      if (this.modoEdicion && this.nuevaGranja.id) {
        this.granjasService.actualizarGranja(this.nuevaGranja as Granja).subscribe({
          next: () => {
            this.cerrarFormulario();
            this.mostrarMensaje('Granja actualizada exitosamente en la nube.');
          },
          error: (err) => {
            console.error('Error al actualizar la granja:', err);
            alert('Error al actualizar: ' + err.message);
          }
        });
      } else {
        this.granjasService.agregarGranja(this.nuevaGranja as Granja).subscribe({
          next: () => {
            this.cerrarFormulario();
            this.mostrarMensaje('Granja guardada exitosamente en la nube.');
          },
          error: (err) => {
            console.error('Error al guardar la granja:', err);
            alert('Error al guardar: ' + err.message);
          }
        });
      }
    }
  }

  editarGranja(granja: Granja) {
    this.nuevaGranja = { ...granja };
    this.modoEdicion = true;
    this.mostrarFormulario = true;
  }

  eliminarGranja(id: string) {
    if(confirm('¿Estás seguro de eliminar esta granja? Se perderán sus evaluaciones.')) {
      this.granjasService.eliminarGranja(id).subscribe({
        next: () => {
          this.mostrarMensaje('Granja eliminada de la base de datos.');
        },
        error: (err) => {
          console.error('Error al eliminar:', err);
          alert('Error al eliminar: ' + err.message);
        }
      });
    }
  }

  evaluarGranja(id: string) {
    this.router.navigate(['/granjas', id, 'evaluar']);
  }
}
