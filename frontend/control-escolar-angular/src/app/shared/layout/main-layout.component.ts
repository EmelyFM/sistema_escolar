import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CatalogosService } from '../../core/services/catalogos.service';
import { NotifyService } from '../../core/services/notify.service';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="d-flex min-vh-100">
      <!-- Sidebar -->
      <aside
        class="app-sidebar d-flex flex-column p-3"
        [class.d-none]="!sidebarOpen()"
        [class.d-lg-flex]="true"
      >
        <div class="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom border-white border-opacity-25">
          <div class="d-flex align-items-center gap-2">
            <i class="bi bi-mortarboard-fill fs-4 text-warning"></i>
            <div>
              <div class="fw-bold lh-1">Telesecundaria</div>
              <small class="text-white-50">Control Escolar</small>
            </div>
          </div>
          <button class="btn btn-sm btn-outline-light d-lg-none" (click)="sidebarOpen.set(false)">
            <i class="bi bi-x-lg"></i>
          </button>
        </div>

        <nav class="nav flex-column flex-grow-1">
          <div class="text-uppercase text-white-50 small fw-semibold mb-1 px-2">Principal</div>
          <a class="nav-link" routerLink="/dashboard" routerLinkActive="active" (click)="closeMobile()">
            <i class="bi bi-speedometer2"></i> Panel Principal
          </a>

          @if (auth.isAdmin()) {
            <div class="text-uppercase text-white-50 small fw-semibold mt-3 mb-1 px-2">Catálogos Institucionales</div>
            <a class="nav-link" routerLink="/alumnos" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-people"></i> Alumnos
            </a>
            <a class="nav-link" routerLink="/docentes" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-person-badge"></i> Docentes y Asignaciones
            </a>
            <a class="nav-link" routerLink="/inscripciones" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-card-checklist"></i> Inscripciones
            </a>
            <a class="nav-link" routerLink="/grados" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-layers"></i> Grados
            </a>
            <a class="nav-link" routerLink="/grupos" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-collection"></i> Grupos
            </a>
            <a class="nav-link" routerLink="/materias" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-book"></i> Materias
            </a>
            <a class="nav-link" routerLink="/ciclos" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-calendar3"></i> Ciclos Escolares
            </a>

            <div class="text-uppercase text-white-50 small fw-semibold mt-3 mb-1 px-2">Control Académico</div>
            <a class="nav-link" routerLink="/asistencias" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-calendar-check"></i> Asistencias y Excel
            </a>
            <a class="nav-link" routerLink="/evaluaciones/periodos" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-calendar-range"></i> Períodos de Evaluación
            </a>
            <a class="nav-link" routerLink="/calificaciones" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-journal-check"></i> Consulta Calificaciones
            </a>
            <a class="nav-link" routerLink="/incidencias" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-exclamation-triangle"></i> Incidencias Escolares
            </a>

            <div class="text-uppercase text-white-50 small fw-semibold mt-3 mb-1 px-2">Reportes</div>
            <a class="nav-link" routerLink="/reportes/boletas" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-file-earmark-pdf"></i> Boletas PDF
            </a>
            <a class="nav-link" routerLink="/reportes/estadisticas" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-bar-chart-line"></i> Estadísticas
            </a>
          }

          @if (auth.isDocente()) {
            <div class="text-uppercase text-white-50 small fw-semibold mt-3 mb-1 px-2">Mi Grupo</div>
            <a class="nav-link" routerLink="/alumnos/mi-grupo" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-people"></i> Mi Lista de Alumnos
            </a>
            <a class="nav-link" routerLink="/asistencias/pase-lista" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-check2-square"></i> Pase de Lista Diario
            </a>
            <a class="nav-link" routerLink="/asistencias" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-calendar-check"></i> Historial Asistencias
            </a>
            <a class="nav-link" routerLink="/evaluaciones/actividades" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-list-task"></i> Actividades Académicas
            </a>
            <a class="nav-link" routerLink="/calificaciones" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-journal-check"></i> Sábana Calificaciones
            </a>
            <a class="nav-link" routerLink="/reportes/boletas" routerLinkActive="active" (click)="closeMobile()">
              <i class="bi bi-file-earmark-pdf"></i> Boletas PDF
            </a>
          }
        </nav>
      </aside>

      <!-- Main content -->
      <div class="flex-grow-1 d-flex flex-column min-w-0">
        <header class="bg-white border-bottom px-3 px-md-4 py-2 d-flex align-items-center justify-content-between shadow-sm">
          <div class="d-flex align-items-center gap-2">
            <button class="btn btn-outline-secondary btn-sm d-lg-none" (click)="sidebarOpen.set(!sidebarOpen())">
              <i class="bi bi-list fs-5"></i>
            </button>
            <span class="fw-semibold text-secondary d-none d-sm-inline">
              Sistema Web de Control Escolar — Telesecundaria
            </span>
          </div>

          <div class="d-flex align-items-center gap-3">
            @if (cicloActivoNombre()) {
              <span class="badge bg-light text-dark border px-2 py-1">
                <i class="bi bi-calendar3 text-primary me-1"></i>Ciclo: {{ cicloActivoNombre() }}
              </span>
            }
            @if (auth.user()?.asignacion; as asig) {
              <span class="badge bg-primary-subtle text-primary-emphasis border border-primary-subtle">
                {{ asig.grado_nombre }} "{{ asig.grupo_nombre }}"
              </span>
            }
            <div class="text-end d-none d-md-block lh-sm">
              <div class="small fw-semibold">{{ auth.user()?.nombre_completo }}</div>
              <span class="badge" style="background-color: #7A1C33;">
                {{ auth.isAdmin() ? 'Administrador (Director)' : 'Docente Titular' }}
              </span>
            </div>
            <button class="btn btn-outline-danger btn-sm" (click)="onLogout()">
              <i class="bi bi-box-arrow-right me-1"></i>Cerrar sesión
            </button>
          </div>
        </header>

        <main class="flex-grow-1 p-3 p-md-4">
          <router-outlet />
        </main>

        <footer class="bg-white border-top px-4 py-2 d-flex flex-column flex-sm-row justify-content-between align-items-center small text-muted">
          <div><strong>Sistema de Control Escolar — Telesecundaria</strong></div>
          <div>Angular 19 + CodeIgniter 4 API REST · 2026</div>
        </footer>
      </div>
    </div>
  `,
})
export class MainLayoutComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notify = inject(NotifyService);
  readonly sidebarOpen = signal(false);
  readonly cicloActivoNombre = signal<string>('');

  ngOnInit(): void {
    this.catalogos.getCiclos().subscribe({
      next: (res) => {
        const activo = (res.data.items || []).find((c) => Number(c.activo) === 1);
        if (activo) {
          this.cicloActivoNombre.set(activo.nombre);
        }
      },
    });
  }

  closeMobile(): void {
    this.sidebarOpen.set(false);
  }

  async onLogout(): Promise<void> {
    const ok = await this.notify.confirm('¿Deseas cerrar tu sesión actual?', 'Cerrar sesión', 'Sí, salir');
    if (ok) {
      this.auth.logout(true);
    }
  }
}
