import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Grado } from '../../core/models/school.model';
import { CatalogosService } from '../../core/services/catalogos.service';
import { NotifyService } from '../../core/services/notify.service';

@Component({
  selector: 'app-grados',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Grados Académicos</h2>
        <small class="text-muted">Administración de los grados escolares de la telesecundaria</small>
      </div>
      <button type="button" class="btn btn-telesec" (click)="openNew()">
        <i class="bi bi-plus-circle me-1"></i> Nuevo Grado
      </button>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-hover align-middle w-100 mb-0">
            <thead class="table-light">
              <tr>
                <th>Número</th>
                <th>Nombre</th>
                <th>Grupos Activos</th>
                <th>Materias Activas</th>
                <th>Estado</th>
                <th class="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.id_grado) {
                <tr>
                  <td class="fw-bold">{{ item.numero_grado }}°</td>
                  <td>{{ item.nombre }}</td>
                  <td>{{ item.total_grupos ?? 0 }}</td>
                  <td>{{ item.total_materias ?? 0 }}</td>
                  <td>
                    <span class="badge" [class.bg-success]="+item.activo === 1" [class.bg-secondary]="+item.activo !== 1">
                      {{ +item.activo === 1 ? 'Activo' : 'Inactivo' }}
                    </span>
                  </td>
                  <td class="text-end">
                    <button class="btn btn-sm btn-outline-primary me-1" (click)="edit(item)"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-outline-danger" (click)="remove(item)"><i class="bi bi-trash"></i></button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="text-center text-muted py-4">Sin grados registrados.</td></tr>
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
              <h5 class="modal-title fw-semibold">{{ editingId() ? 'Editar Grado' : 'Nuevo Grado' }}</h5>
              <button type="button" class="btn-close" (click)="modalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label fw-semibold">Número de Grado</label>
                <input type="number" class="form-control" formControlName="numero_grado" min="1" max="12" placeholder="Solo números (1-12)" />
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Nombre del Grado</label>
                <input type="text" class="form-control" formControlName="nombre" maxlength="50" placeholder="Ej. 1° Grado" />
              </div>
              <div class="form-check form-switch">
                <input class="form-check-input" type="checkbox" formControlName="activo" id="gradoActivo" />
                <label class="form-check-label" for="gradoActivo">Grado activo</label>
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
export class GradosComponent implements OnInit {
  private readonly catalogos = inject(CatalogosService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Grado[]>([]);
  readonly editingId = signal<number | null>(null);
  readonly modalOpen = signal(false);

  readonly form = this.fb.nonNullable.group({
    numero_grado: [1, [Validators.required, Validators.min(1), Validators.max(12)]],
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    activo: [true],
  });

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.catalogos.getGrados().subscribe({ next: (res) => this.items.set(res.data.items) });
  }

  openNew(): void {
    this.editingId.set(null);
    this.form.reset({ numero_grado: 1, nombre: '', activo: true });
    this.modalOpen.set(true);
  }

  edit(item: Grado): void {
    this.editingId.set(item.id_grado);
    this.form.patchValue({
      numero_grado: Number(item.numero_grado),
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
      numero_grado: Number(val.numero_grado),
      nombre: val.nombre.trim(),
      activo: val.activo ? 1 : 0,
    };

    const req = this.editingId()
      ? this.catalogos.updateGrado(this.editingId()!, payload)
      : this.catalogos.createGrado(payload);

    req.subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.modalOpen.set(false);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'Error al guardar grado.'),
    });
  }

  async remove(item: Grado): Promise<void> {
    const ok = await this.notify.confirm(`¿Eliminar el grado "${item.nombre}"?`);
    if (!ok) return;

    this.catalogos.deleteGrado(item.id_grado).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }
}
