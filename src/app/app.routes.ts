import { Routes } from '@angular/router';
import { LoginComponent } from './features/auth/pages/login/login';
import { MainLayoutComponent } from './layout/main-layout/main-layout';
import { DashboardComponent } from './features/dashboard/pages/dashboard/dashboard';
import { ListaGranjasComponent } from './features/granjas/pages/lista-granjas/lista-granjas';
import { EvaluacionDinamicaComponent } from './features/evaluacion/pages/evaluacion-dinamica/evaluacion-dinamica.component';
import { ReporteIaComponent } from './features/evaluacion/pages/reporte-ia/reporte-ia';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardComponent },
      { path: 'granjas', component: ListaGranjasComponent },
      { path: 'granjas/:id/evaluar', component: EvaluacionDinamicaComponent },
      { path: 'evaluacion/:evalId/editar', component: EvaluacionDinamicaComponent },
      { path: 'evaluacion/:evalId/ver', component: EvaluacionDinamicaComponent },
      { path: 'reportes-ia', component: ReporteIaComponent }
    ]
  },
  { path: '**', redirectTo: 'login' }
];
