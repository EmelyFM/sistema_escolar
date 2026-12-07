import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CicloEscolar } from '../../core/models/school.model';
import { CatalogosService } from '../../core/services/catalogos.service';
import { NotifyService } from '../../core/services/notify.service';

@Component({
  selector: 'app-ciclos',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Ciclos Escolares</h2>
        <small class="text-muted">Solo puede existir un ciclo escolar activo a la vez</small>
      </div>
      <button type="button" class="btn btn-telesec" (click)="openNew()">
        <i class="bi bi-plus-circle me-1"></i> Nuevo Ciclo
      </button>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-hover align-middle w-100 mb-0">
            <thead class="table-light">
              <tr>
                <th>Nombre</th>
                <th>Fecha Inicio</th>
                <th>Fecha Fin</th>
                <th>Inscripciones</th>
                <th>Estado</th>
                <th class="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.id_ciclo) {
                <tr>
                  <td class="fw-bold">{{ item.nombre }}</td>
                  <td>{{ item.fecha_inicio }}</td>
                  <td>{{ item.fecha_fin }}</td>
                  <td>{{ item.total_inscripciones ?? 0 }}</td>
                  <td>
                    <span class="badge" [class.bg-success]="+item.activo === 1" [class.bg-secondary]="+item.activo !== 1">
                      {{ +item.activo === 1 ? 'Activo' : 'Inactivo' }}
                    </span>
                  </td>
                  <td class="text-end">
                    @if (+item.activo !== 1) {
                      <button class="btn btn-sm btn-outline-success me-1" title="Activar ciclo" (click)="activar(item)">
                        <i class="bi bi-check-circle"></i>
                      </button>
                    }
                    <button class="btn btn-sm btn-outline-primary me-1" (click)="edit(item)"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-outline-danger" (click)="remove(item)"><i class="bi bi-trash"></i></button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="text-center text-muted py-4">Sin ciclos escolares registrados.</td></tr>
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
              <h5 class="modal-title fw-semibold">{{ editingId() ? 'Editar Ciclo Escolar' : 'Nuevo Ciclo Escolar' }}</h5>
              <button type="button" class="btn-close" (click)="modalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label fw-semibold">Nombre (YYYY-YYYY)</label>
                <input type="text" class="form-control" formControlName="nombre" placeholder="Ej. 2026-2027" />
              </div>
              <div class="row g-2 mb-3">
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Fecha de Inicio</label>
                  <input type="date" class="form-control" formControlName="fecha_inicio" />
                </div>
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Fecha de Fin</label>
                  <input type="date" class="form-control" formControlName="fecha_fin" />
                </div>
              </div>
              <div class="form-check form-switch">
                <input class="form-check-input" type="checkbox" formControlName="activo" id="cicloActivo" />
                <label class="form-check-label" for="cicloActivo">Marcar como ciclo escolar activo</label>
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
export class CiclosComponent implements OnInit {
  private readonly catalogos = inject(CatalogosService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<CicloEscolar[]>([]);
  readonly editingId = signal<number | null>(null);
  readonly modalOpen = signal(false);

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required]],
    fecha_inicio: ['', [Validators.required]],
    fecha_fin: ['', [Validators.required]],
    activo: [false],
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.catalogos.getCiclos().subscribe({ next: (res) => this.items.set(res.data.items) });
  }

  openNew(): void {
    this.editingId.set(null);
    this.form.reset({ nombre: '', fecha_inicio: '', fecha_fin: '', activo: false });
    this.modalOpen.set(true);
  }

  edit(item: CicloEscolar): void {
    this.editingId.set(item.id_ciclo);
    this.form.patchValue({
      nombre: item.nombre,
      fecha_inicio: item.fecha_inicio,
      fecha_fin: item.fecha_fin,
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
      nombre: val.nombre.trim(),
      fecha_inicio: val.fecha_inicio,
      fecha_fin: val.fecha_fin,
      activo: val.activo ? 1 : 0,
    };
    const req = this.editingId()
      ? this.catalogos.updateCiclo(this.editingId()!, payload)
      : this.catalogos.createCiclo(payload);

    req.subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.modalOpen.set(false);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'Error al guardar ciclo.'),
    });
  }

  async activar(item: CicloEscolar): Promise<void> {
    const ok = await this.notify.confirm(`¿Activar el ciclo escolar "${item.nombre}"?`);
    if (!ok) return;

    this.catalogos.activarCiclo(item.id_ciclo).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo activar.'),
    });
  }

  async remove(item: CicloEscolar): Promise<void> {
    const ok = await this.notify.confirm(`¿Eliminar el ciclo "${item.nombre}"?`);
    if (!ok) return;

    this.catalogos.deleteCiclo(item.id_ciclo).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }
}
