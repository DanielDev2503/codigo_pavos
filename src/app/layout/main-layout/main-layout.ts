import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.css'
})
export class MainLayoutComponent implements OnInit {
  private router = inject(Router);

  usuario: any = null;
  mobileMenuOpen = false;

  ngOnInit() {
    const userStr = localStorage.getItem('turkeysmart_user');
    if (userStr) {
      this.usuario = JSON.parse(userStr);
    }
  }

  toggleMobileMenu() {
    this.mobileMenuOpen = !this.mobileMenuOpen;
  }

  closeMobileMenu() {
    this.mobileMenuOpen = false;
  }

  logout() {
    localStorage.removeItem('turkeysmart_user');
    this.router.navigate(['/login']);
  }
}
