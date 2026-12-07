import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AsignacionDocente, Docente, Grupo } from '../../core/models/school.model';
import { CatalogosService } from '../../core/services/catalogos.service';
import { DocentesService } from '../../core/services/docentes.service';
import { NotifyService } from '../../core/services/notify.service';

@Component({
  selector: 'app-docentes',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Docentes y Asignaciones Titulares</h2>
        <small class="text-muted">Un docente titular activo por grupo y ciclo escolar (RN-02, RN-03)</small>
      </div>
      <div class="d-flex gap-2">
        <button type="button" class="btn btn-telesec" (click)="openNewDocente()">
          <i class="bi bi-person-plus-fill me-1"></i> Nuevo Docente
        </button>
        <button type="button" class="btn btn-telesec-accent" (click)="openNewAsignacion()">
          <i class="bi bi-diagram-3-fill me-1"></i> Asignar Grupo
        </button>
      </div>
    </div>

    <ul class="nav nav-tabs mb-3">
      <li class="nav-item">
        <button class="nav-link fw-semibold" [class.active]="activeTab() === 'docentes'" (click)="activeTab.set('docentes')" type="button">
          <i class="bi bi-person-badge me-1"></i> Catálogo de Docentes
        </button>
      </li>
      <li class="nav-item">
        <button class="nav-link fw-semibold" [class.active]="activeTab() === 'asignaciones'" (click)="activeTab.set('asignaciones')" type="button">
          <i class="bi bi-link-45deg me-1"></i> Asignaciones por Ciclo
        </button>
      </li>
    </ul>

    @if (activeTab() === 'docentes') {
      <div class="card border-0 shadow-sm">
        <div class="card-body">
          <div class="table-responsive">
            <table class="table table-hover align-middle w-100 mb-0">
              <thead class="table-light">
                <tr>
                  <th>Docente</th>
                  <th>Usuario de Acceso</th>
                  <th>Grupo Titular (Ciclo Activo)</th>
                  <th>Estado</th>
                  <th class="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (d of docentes(); track d.id_docente) {
                  <tr>
                    <td>{{ d.nombre_completo }}</td>
                    <td>
                      @if (d.username) {
                        <span class="badge bg-light text-dark border">{{ d.username }}</span>
                      } @else {
                        <button class="btn btn-sm btn-outline-secondary" (click)="selectForAccount(d)">
                          Crear cuenta
                        </button>
                      }
                    </td>
                    <td>
                      @if (d.grado_actual) {
                        <span class="badge bg-primary-subtle text-primary-emphasis">{{ d.grado_actual }} "{{ d.grupo_actual }}"</span>
                      } @else {
                        <span class="text-muted small">Sin grupo</span>
                      }
                    </td>
                    <td>
                      <span class="badge" [class.bg-success]="+d.activo === 1" [class.bg-secondary]="+d.activo !== 1">
                        {{ +d.activo === 1 ? 'Activo' : 'Inactivo' }}
                      </span>
                    </td>
                    <td class="text-end">
                      <button class="btn btn-sm btn-outline-primary me-1" (click)="editDocente(d)"><i class="bi bi-pencil"></i></button>
                      <button class="btn btn-sm btn-outline-danger" (click)="removeDocente(d)"><i class="bi bi-trash"></i></button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="text-center text-muted py-4">Sin docentes registrados.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    } @else {
      <div class="card border-0 shadow-sm">
        <div class="card-body">
          <div class="table-responsive">
            <table class="table table-hover align-middle w-100 mb-0">
              <thead class="table-light">
                <tr>
                  <th>Ciclo Escolar</th>
                  <th>Docente Titular</th>
                  <th>Grado y Grupo</th>
                  <th>Estado</th>
                  <th class="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (a of asignaciones(); track a.id_asignacion) {
                  <tr>
                    <td>{{ a.ciclo_nombre }}</td>
                    <td>{{ a.docente_nombre }}</td>
                    <td class="fw-semibold">{{ a.grado_nombre }} "{{ a.grupo_nombre }}"</td>
                    <td>
                      <span class="badge" [class.bg-success]="+a.activo === 1" [class.bg-secondary]="+a.activo !== 1">
                        {{ +a.activo === 1 ? 'Activa' : 'Inactiva' }}
                      </span>
                    </td>
                    <td class="text-end">
                      @if (+a.activo === 1) {
                        <button class="btn btn-sm btn-outline-warning me-1" title="Desactivar" (click)="desactivarAsig(a)">
                          <i class="bi bi-pause-circle"></i>
                        </button>
                      }
                      <button class="btn btn-sm btn-outline-danger" (click)="deleteAsig(a)"><i class="bi bi-trash"></i></button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="text-center text-muted py-4">Sin asignaciones registradas.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }

    <!-- Modal Docente -->
    @if (docenteModalOpen()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog">
          <form [formGroup]="form" (ngSubmit)="saveDocente()" class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">{{ editingId() ? 'Editar Docente' : 'Nuevo Docente' }}</h5>
              <button type="button" class="btn-close" (click)="docenteModalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label fw-semibold">Nombre(s)</label>
                <input type="text" class="form-control" formControlName="nombre" placeholder="Solo letras" />
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Apellido Paterno</label>
                <input type="text" class="form-control" formControlName="apellido_paterno" placeholder="Solo letras" />
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Apellido Materno</label>
                <input type="text" class="form-control" formControlName="apellido_materno" placeholder="Solo letras" />
              </div>
              @if (editingId()) {
                <div class="form-check form-switch">
                  <input class="form-check-input" type="checkbox" formControlName="activo" id="docActivo" />
                  <label class="form-check-label" for="docActivo">Docente activo</label>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="docenteModalOpen.set(false)">Cancelar</button>
              <button type="submit" class="btn btn-telesec">Guardar</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal Crear Cuenta -->
    @if (accountDocente()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog">
          <form [formGroup]="accountForm" (ngSubmit)="saveAccount()" class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">Crear Cuenta de Acceso</h5>
              <button type="button" class="btn-close" (click)="accountDocente.set(null)"></button>
            </div>
            <div class="modal-body">
              <p class="small text-muted mb-3">Docente: <strong>{{ accountDocente()?.nombre_completo }}</strong></p>
              <div class="mb-3">
                <label class="form-label fw-semibold">Nombre de Usuario</label>
                <input type="text" class="form-control" formControlName="username" placeholder="Ej. docente4" />
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Contraseña Inicial</label>
                <input type="password" class="form-control" formControlName="password" placeholder="Mínimo 6 caracteres" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="accountDocente.set(null)">Cancelar</button>
              <button type="submit" class="btn btn-telesec">Crear Usuario</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal Asignación Titular -->
    @if (asigModalOpen()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog">
          <form [formGroup]="asigForm" (ngSubmit)="saveAsignacion()" class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">Asignar Grupo Titular (RN-03)</h5>
              <button type="button" class="btn-close" (click)="asigModalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label fw-semibold">Docente</label>
                <select class="form-select" formControlName="id_docente">
                  <option [ngValue]="0">Selecciona docente...</option>
                  @for (d of docentes(); track d.id_docente) {
                    @if (+d.activo === 1) {
                      <option [ngValue]="d.id_docente">{{ d.nombre_completo }}</option>
                    }
                  }
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Grado y Grupo</label>
                <select class="form-select" formControlName="id_grupo">
                  <option [ngValue]="0">Selecciona grupo...</option>
                  @for (g of grupos(); track g.id_grupo) {
                    <option [ngValue]="g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
                  }
                </select>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="asigModalOpen.set(false)">Cancelar</button>
              <button type="submit" class="btn btn-telesec-accent">Asignar Titular</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class DocentesComponent implements OnInit {
  private readonly docentesService = inject(DocentesService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  readonly activeTab = signal<'docentes' | 'asignaciones'>('docentes');
  readonly docentes = signal<Docente[]>([]);
  readonly grupos = signal<Grupo[]>([]);
  readonly asignaciones = signal<AsignacionDocente[]>([]);
  readonly editingId = signal<number | null>(null);
  readonly docenteModalOpen = signal(false);
  readonly asigModalOpen = signal(false);
  readonly accountDocente = signal<Docente | null>(null);

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    apellido_paterno: ['', [Validators.required, Validators.minLength(2)]],
    apellido_materno: ['', [Validators.required, Validators.minLength(2)]],
    activo: [true],
  });

  readonly accountForm = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(4)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  readonly asigForm = this.fb.nonNullable.group({
    id_docente: [0, [Validators.required, Validators.min(1)]],
    id_grupo: [0, [Validators.required, Validators.min(1)]],
  });

  ngOnInit(): void {
    this.catalogos.getGrupos(undefined, true).subscribe({ next: (res) => this.grupos.set(res.data.items) });
    this.loadAll();
  }

  loadAll(): void {
    this.docentesService.list().subscribe({ next: (res) => this.docentes.set(res.data.items) });
    this.docentesService.listAsignaciones().subscribe({ next: (res) => this.asignaciones.set(res.data.items) });
  }

  openNewDocente(): void {
    this.editingId.set(null);
    this.form.reset({ nombre: '', apellido_paterno: '', apellido_materno: '', activo: true });
    this.docenteModalOpen.set(true);
  }

  editDocente(d: Docente): void {
    this.editingId.set(d.id_docente);
    this.form.patchValue({
      nombre: d.nombre,
      apellido_paterno: d.apellido_paterno,
      apellido_materno: d.apellido_materno,
      activo: Number(d.activo) === 1,
    });
    this.docenteModalOpen.set(true);
  }

  saveDocente(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const val = this.form.getRawValue();
    const req = this.editingId()
      ? this.docentesService.update(this.editingId()!, {
          nombre: val.nombre.trim(),
          apellido_paterno: val.apellido_paterno.trim(),
          apellido_materno: val.apellido_materno.trim(),
          activo: val.activo ? 1 : 0,
        })
      : this.docentesService.create({
          nombre: val.nombre.trim(),
          apellido_paterno: val.apellido_paterno.trim(),
          apellido_materno: val.apellido_materno.trim(),
        });

    req.subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.docenteModalOpen.set(false);
        this.loadAll();
      },
      error: (err) => this.notify.error(err.error?.message || 'Error al guardar docente.'),
    });
  }

  async removeDocente(d: Docente): Promise<void> {
    const ok = await this.notify.confirm(`¿Eliminar al docente "${d.nombre_completo}"?`);
    if (!ok) return;

    this.docentesService.delete(d.id_docente).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.loadAll();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }

  selectForAccount(d: Docente): void {
    this.accountDocente.set(d);
    this.accountForm.reset({ username: '', password: '' });
  }

  saveAccount(): void {
    const doc = this.accountDocente();
    if (!doc || this.accountForm.invalid) {
      this.accountForm.markAllAsTouched();
      return;
    }
    const val = this.accountForm.getRawValue();
    this.docentesService.crearCuenta(doc.id_docente, { username: val.username.trim(), password: val.password }).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.accountDocente.set(null);
        this.loadAll();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo crear la cuenta.'),
    });
  }

  openNewAsignacion(): void {
    this.asigForm.reset({ id_docente: 0, id_grupo: 0 });
    this.asigModalOpen.set(true);
  }

  saveAsignacion(): void {
    if (this.asigForm.invalid) {
      this.notify.warning('Selecciona un docente y un grupo activos.');
      return;
    }
    const val = this.asigForm.getRawValue();
    this.docentesService
      .createAsignacion({ id_docente: Number(val.id_docente), id_grupo: Number(val.id_grupo) })
      .subscribe({
        next: (res) => {
          this.notify.success(res.message);
          this.asigModalOpen.set(false);
          this.loadAll();
        },
        error: (err) => this.notify.error(err.error?.message || 'Error al asignar titular.'),
      });
  }

  async desactivarAsig(a: AsignacionDocente): Promise<void> {
    const ok = await this.notify.confirm(`¿Desactivar la asignación de ${a.docente_nombre} en ${a.grado_nombre} "${a.grupo_nombre}"?`);
    if (!ok) return;
    this.docentesService.desactivarAsignacion(a.id_asignacion).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.loadAll();
      },
      error: (err) => this.notify.error(err.error?.message || 'Error al desactivar.'),
    });
  }

  async deleteAsig(a: AsignacionDocente): Promise<void> {
    const ok = await this.notify.confirm('¿Eliminar esta asignación?');
    if (!ok) return;
    this.docentesService.deleteAsignacion(a.id_asignacion).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.loadAll();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }
}
