import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layout/main-layout/main-layout';
import { DashboardComponent } from './features/dashboard/pages/dashboard/dashboard';
import { ListaGranjasComponent } from './features/granjas/pages/lista-granjas/lista-granjas';
import { EvaluacionDinamicaComponent } from './features/evaluacion/pages/evaluacion-dinamica/evaluacion-dinamica.component';

export const routes: Routes = [
  {
    path: '',
    component: MainLayoutComponent,
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'granjas', component: ListaGranjasComponent },
      { path: 'granjas/:id/evaluar', component: EvaluacionDinamicaComponent },
      { path: 'evaluacion/:evalId/editar', component: EvaluacionDinamicaComponent },
      { path: 'evaluacion/:evalId/ver', component: EvaluacionDinamicaComponent }
    ]
  }
];
