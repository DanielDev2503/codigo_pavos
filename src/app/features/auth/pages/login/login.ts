import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);

  loginForm: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]]
  });

  errorMessage: string | null = null;
  cargando = false;

  // Helpers para validación en la vista
  isValidField(field: string): boolean {
    const control = this.loginForm.get(field);
    return !!(control && control.valid && (control.dirty || control.touched));
  }

  isInvalidField(field: string): boolean {
    const control = this.loginForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  getFieldError(field: string): string {
    const control = this.loginForm.get(field);
    if (!control || !control.errors) return '';
    
    if (control.errors['required']) return 'Este campo es obligatorio';
    if (control.errors['email']) return 'Ingrese un formato de correo electrónico válido';
    if (control.errors['minlength']) {
      const min = control.errors['minlength'].requiredLength;
      return `La contraseña debe tener al menos ${min} caracteres`;
    }
    
    return '';
  }

  onSubmit() {
    if (this.loginForm.invalid) {
      // Marcar campos como tocados para forzar validación visual si se intenta enviar
      this.loginForm.markAllAsTouched();
      return;
    }
    
    this.cargando = true;
    this.errorMessage = null;

    const { email, password } = this.loginForm.value;

    // Retraso para retroalimentación visual al usuario (IHM)
    setTimeout(() => {
      if (email === 'admin@turkeysmart.com' && password === 'admin123') {
        localStorage.setItem('turkeysmart_user', JSON.stringify({
          nombre: 'Administrador Avícola',
          email: email,
          rol: 'admin'
        }));
        this.router.navigate(['/dashboard']);
      } else {
        this.errorMessage = 'Credenciales de demostración incorrectas. Utilice: admin@turkeysmart.com y admin123.';
      }
      this.cargando = false;
    }, 600);
  }
}
