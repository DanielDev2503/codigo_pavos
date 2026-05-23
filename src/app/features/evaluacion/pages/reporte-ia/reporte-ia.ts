import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GranjasService } from '../../../../core/services/granjas';
import { IaReportService } from '../../../../core/services/ia-report';
import { EvaluacionCompleta, Granja } from '../../../../core/models/evaluacion.interface';

@Component({
  selector: 'app-reporte-ia',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reporte-ia.html',
  styleUrl: './reporte-ia.css'
})
export class ReporteIaComponent implements OnInit {
  private granjasService = inject(GranjasService);
  private iaReportService = inject(IaReportService);
  private cdr = inject(ChangeDetectorRef);

  granjas: Granja[] = [];
  evaluaciones: EvaluacionCompleta[] = [];
  filteredEvaluaciones: EvaluacionCompleta[] = [];
  
  selectedEvalId = '';
  selectedEvaluacion: EvaluacionCompleta | null = null;
  
  fuenteReporte: 'gemini' | 'local' | null = null;
  errorDetalleReporte: string | null = null;

  reporteMarkdown = '';
  reporteHtml = '';
  cargandoReporte = false;
  errorReporte: string | null = null;

  copiadoExitoso = false;

  ngOnInit() {
    this.cargarDatos();
  }

  cargarDatos() {
    this.granjasService.obtenerGranjas().subscribe({
      next: (g) => {
        this.granjas = g;
        this.cdr.detectChanges();
      }
    });

    this.granjasService.obtenerEvaluaciones().subscribe({
      next: (evals) => {
        // Ordenar por fecha descendiente (más reciente primero)
        this.evaluaciones = evals.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
        this.filteredEvaluaciones = this.evaluaciones;
        this.cdr.detectChanges();
      }
    });
  }

  onSelectEvaluacion(event: any) {
    const id = event.target.value;
    this.selectedEvalId = id;
    const found = this.evaluaciones.find(e => e.id === id);
    this.selectedEvaluacion = found || null;
    this.reporteMarkdown = '';
    this.reporteHtml = '';
    this.errorReporte = null;
    this.errorDetalleReporte = null;
    this.fuenteReporte = null;
  }

  obtenerNombreGranja(id: string): string {
    const granja = this.granjas.find(g => g.id === id);
    return granja ? granja.nombre : 'Granja Desconocida';
  }

  generarReporte() {
    if (!this.selectedEvaluacion) return;
    
    this.cargandoReporte = true;
    this.errorReporte = null;
    this.errorDetalleReporte = null;
    this.reporteMarkdown = '';
    this.reporteHtml = '';
    this.fuenteReporte = null;

    const granjaNombre = this.obtenerNombreGranja(this.selectedEvaluacion.granjaId);

    this.iaReportService.generarReporte(this.selectedEvaluacion, granjaNombre).subscribe({
      next: (response) => {
        this.reporteMarkdown = response.markdown;
        this.reporteHtml = this.convertMarkdownToHtml(response.markdown);
        this.fuenteReporte = response.source;
        if (response.source === 'local' && response.errorDetails) {
          this.errorDetalleReporte = response.errorDetails;
        }
        this.cargandoReporte = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.errorReporte = `Error crítico al generar el reporte de IA: ${err.message || err}`;
        this.cargandoReporte = false;
        this.cdr.detectChanges();
      }
    });
  }

  copiarReporte() {
    if (!this.reporteMarkdown) return;
    
    navigator.clipboard.writeText(this.reporteMarkdown).then(() => {
      this.copiadoExitoso = true;
      setTimeout(() => this.copiadoExitoso = false, 2500);
    });
  }

  imprimirReporte() {
    window.print();
  }

  // Motor analítico de renderizado Markdown a HTML local
  convertMarkdownToHtml(md: string): string {
    const lines = md.split('\n');
    let html = '';
    let inList = false;
    let inTable = false;
    let tableHeaderParsed = false;
    let currentAlertClass = '';
    let inAlert = false;

    for (let line of lines) {
      let trimmed = line.trim();

      // Manejar alertas (> [!WARNING])
      if (trimmed.startsWith('&gt;') || trimmed.startsWith('>')) {
        const cleanBlockquote = trimmed.replace(/^(&gt;|>)\s?/, '');
        const alertMatch = cleanBlockquote.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i);
        
        if (alertMatch) {
          if (inAlert) html += `</div></div>`; // Cerrar alerta previa si existe
          inAlert = true;
          const alertType = alertMatch[1].toUpperCase();
          currentAlertClass = `alert-${alertType.toLowerCase()}`;
          
          let icon = 'fa-info-circle';
          if (alertType === 'WARNING') icon = 'fa-exclamation-triangle';
          if (alertType === 'CAUTION') icon = 'fa-radiation-alt';
          if (alertType === 'TIP') icon = 'fa-lightbulb';
          if (alertType === 'IMPORTANT') icon = 'fa-exclamation-circle';

          html += `<div class="ia-alert ${currentAlertClass}"><div class="alert-icon-wrapper"><i class="fas ${icon}"></i></div><div class="alert-content">`;
          continue;
        } else {
          if (inAlert) {
            html += `<p class="alert-paragraph">${this.parseInline(cleanBlockquote)}</p>`;
            continue;
          } else {
            html += `<blockquote>${this.parseInline(cleanBlockquote)}</blockquote>`;
            continue;
          }
        }
      } else if (inAlert) {
        // Cerrar alerta si la línea no empieza con >
        html += `</div></div>`;
        inAlert = false;
      }

      // Cerrar lista si es necesario
      if (!trimmed.startsWith('-') && !trimmed.startsWith('*') && inList) {
        html += '</ul>';
        inList = false;
      }

      // Cerrar tabla si es necesario
      if (!trimmed.startsWith('|') && inTable) {
        html += '</tbody></table></div>';
        inTable = false;
        tableHeaderParsed = false;
      }

      // Encabezados
      if (trimmed.startsWith('# ')) {
        html += `<h1 class="report-h1">${this.parseInline(trimmed.substring(2))}</h1>`;
      } else if (trimmed.startsWith('## ')) {
        html += `<h2 class="report-h2">${this.parseInline(trimmed.substring(3))}</h2>`;
      } else if (trimmed.startsWith('### ')) {
        html += `<h3 class="report-h3">${this.parseInline(trimmed.substring(4))}</h3>`;
      }
      // Listas
      else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        if (!inList) {
          html += '<ul class="report-ul">';
          inList = true;
        }
        html += `<li>${this.parseInline(trimmed.substring(2))}</li>`;
      }
      // Tablas
      else if (trimmed.startsWith('|')) {
        if (!inTable) {
          html += '<div class="report-table-wrapper"><table class="report-table">';
          inTable = true;
        }
        
        // Ignorar línea separadora | :--- | :--- |
        if (trimmed.includes('---')) {
          continue;
        }

        const cells = trimmed.split('|').map(c => c.trim()).filter((c, idx, arr) => idx > 0 && idx < arr.length - 1);
        if (!tableHeaderParsed) {
          html += '<thead><tr>';
          cells.forEach(cell => html += `<th>${this.parseInline(cell)}</th>`);
          html += '</tr></thead><tbody>';
          tableHeaderParsed = true;
        } else {
          html += '<tr>';
          cells.forEach(cell => html += `<td>${this.parseInline(cell)}</td>`);
          html += '</tr>';
        }
      }
      // Regla Horizontal
      else if (trimmed === '---') {
        html += '<hr class="report-hr"/>';
      }
      // Párrafo normal
      else if (trimmed !== '') {
        html += `<p class="report-p">${this.parseInline(trimmed)}</p>`;
      }
    }

    // Cerrar bloques que queden abiertos
    if (inList) html += '</ul>';
    if (inTable) html += '</tbody></table></div>';
    if (inAlert) html += '</div></div>';

    return html;
  }

  private parseInline(text: string): string {
    let clean = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Reemplazar negritas **texto**
    clean = clean.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Reemplazar código en línea `codigo`
    clean = clean.replace(/`(.*?)`/g, '<code>$1</code>');
    
    return clean;
  }
}
