import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Grado, Materia } from '../../core/models/school.model';
import { CatalogosService } from '../../core/services/catalogos.service';
import { NotifyService } from '../../core/services/notify.service';

@Component({
  selector: 'app-materias',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Catálogo de Materias</h2>
        <small class="text-muted">Cada materia pertenece a un grado académico específico (RN-05)</small>
      </div>
      <button type="button" class="btn btn-telesec" (click)="openNew()">
        <i class="bi bi-plus-circle me-1"></i> Nueva Materia
      </button>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-hover align-middle w-100 mb-0">
            <thead class="table-light">
              <tr>
                <th>Grado</th>
                <th>Clave</th>
                <th>Nombre de la Materia</th>
                <th>Estado</th>
                <th class="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.id_materia) {
                <tr>
                  <td>{{ item.grado_nombre }}</td>
                  <td><span class="badge bg-light text-dark border">{{ item.clave }}</span></td>
                  <td>{{ item.nombre }}</td>
                  <td>
                    <span class="badge" [class.bg-success]="+item.activo === 1" [class.bg-secondary]="+item.activo !== 1">
                      {{ +item.activo === 1 ? 'Activa' : 'Inactiva' }}
                    </span>
                  </td>
                  <td class="text-end">
                    <button class="btn btn-sm btn-outline-primary me-1" (click)="edit(item)"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-outline-danger" (click)="remove(item)"><i class="bi bi-trash"></i></button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="text-center text-muted py-4">Sin materias registradas.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    @if (modalOpen()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog">
          <form [formGroup]="form" (ngSubmit)="save()" class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">{{ editingId() ? 'Editar Materia' : 'Nueva Materia' }}</h5>
              <button type="button" class="btn-close" (click)="modalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label fw-semibold">Grado Académico (RN-05)</label>
                <select class="form-select" formControlName="id_grado">
                  <option [ngValue]="0">Selecciona...</option>
                  @for (g of grados(); track g.id_grado) {
                    <option [ngValue]="g.id_grado">{{ g.nombre }}</option>
                  }
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Clave (ej. ESP-101)</label>
                <input type="text" class="form-control text-uppercase" formControlName="clave" maxlength="20" />
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Nombre de la Materia</label>
                <input type="text" class="form-control" formControlName="nombre" maxlength="120" />
              </div>
              <div class="form-check form-switch">
                <input class="form-check-input" type="checkbox" formControlName="activo" id="matActiva" />
                <label class="form-check-label" for="matActiva">Materia activa</label>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="modalOpen.set(false)">Cancelar</button>
              <button type="submit" class="btn btn-telesec">Guardar</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class MateriasComponent implements OnInit {
  private readonly catalogos = inject(CatalogosService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Materia[]>([]);
  readonly grados = signal<Grado[]>([]);
  readonly editingId = signal<number | null>(null);
  readonly modalOpen = signal(false);

  readonly form = this.fb.nonNullable.group({
    id_grado: [0, [Validators.required, Validators.min(1)]],
    clave: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(20)]],
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    activo: [true],
  });

  ngOnInit(): void {
    this.catalogos.getGrados(true).subscribe({ next: (res) => this.grados.set(res.data.items) });
    this.load();
  }

  load(): void {
    this.catalogos.getMaterias().subscribe({ next: (res) => this.items.set(res.data.items) });
  }

  openNew(): void {
    this.editingId.set(null);
    this.form.reset({ id_grado: 0, clave: '', nombre: '', activo: true });
    this.modalOpen.set(true);
  }

  edit(item: Materia): void {
    this.editingId.set(item.id_materia);
    this.form.patchValue({
      id_grado: Number(item.id_grado),
      clave: item.clave,
      nombre: item.nombre,
      activo: Number(item.activo) === 1,
    });
    this.modalOpen.set(true);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const val = this.form.getRawValue();
    const payload = {
      id_grado: Number(val.id_grado),
      clave: val.clave.trim().toUpperCase(),
      nombre: val.nombre.trim(),
      activo: val.activo ? 1 : 0,
    };
    const req = this.editingId()
      ? this.catalogos.updateMateria(this.editingId()!, payload)
      : this.catalogos.createMateria(payload);

    req.subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.modalOpen.set(false);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'Error al guardar materia.'),
    });
  }

  async remove(item: Materia): Promise<void> {
    const ok = await this.notify.confirm(`¿Eliminar la materia "${item.nombre}"?`);
    if (!ok) return;

    this.catalogos.deleteMateria(item.id_materia).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }
}
