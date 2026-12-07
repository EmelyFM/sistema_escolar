import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Grado, Grupo } from '../../core/models/school.model';
import { CatalogosService } from '../../core/services/catalogos.service';
import { NotifyService } from '../../core/services/notify.service';

@Component({
  selector: 'app-grupos',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Grupos Escolares</h2>
        <small class="text-muted">Administración de grupos por grado académico</small>
      </div>
      <button type="button" class="btn btn-telesec" (click)="openNew()">
        <i class="bi bi-plus-circle me-1"></i> Nuevo Grupo
      </button>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-hover align-middle w-100 mb-0">
            <thead class="table-light">
              <tr>
                <th>Grado</th>
                <th>Grupo</th>
                <th>Alumnos Inscritos (Ciclo Activo)</th>
                <th>Estado</th>
                <th class="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.id_grupo) {
                <tr>
                  <td>{{ item.grado_nombre }}</td>
                  <td class="fw-bold">{{ item.nombre }}</td>
                  <td>{{ item.total_alumnos ?? 0 }}</td>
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
                <tr><td colspan="5" class="text-center text-muted py-4">Sin grupos registrados.</td></tr>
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
              <h5 class="modal-title fw-semibold">{{ editingId() ? 'Editar Grupo' : 'Nuevo Grupo' }}</h5>
              <button type="button" class="btn-close" (click)="modalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label fw-semibold">Grado</label>
                <select class="form-select" formControlName="id_grado">
                  <option [ngValue]="0">Selecciona...</option>
                  @for (g of grados(); track g.id_grado) {
                    <option [ngValue]="g.id_grado">{{ g.nombre }}</option>
                  }
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Nombre del Grupo (ej. A, B, C)</label>
                <input type="text" class="form-control text-uppercase" formControlName="nombre" maxlength="10" placeholder="Solo letras" />
              </div>
              <div class="form-check form-switch">
                <input class="form-check-input" type="checkbox" formControlName="activo" id="grupoActivo" />
                <label class="form-check-label" for="grupoActivo">Grupo activo</label>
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
export class GruposComponent implements OnInit {
  private readonly catalogos = inject(CatalogosService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Grupo[]>([]);
  readonly grados = signal<Grado[]>([]);
  readonly editingId = signal<number | null>(null);
  readonly modalOpen = signal(false);

  readonly form = this.fb.nonNullable.group({
    id_grado: [0, [Validators.required, Validators.min(1)]],
    nombre: ['', [Validators.required, Validators.maxLength(10)]],
    activo: [true],
  });

  ngOnInit(): void {
    this.catalogos.getGrados(true).subscribe({ next: (res) => this.grados.set(res.data.items) });
    this.load();
  }

  load(): void {
    this.catalogos.getGrupos().subscribe({ next: (res) => this.items.set(res.data.items) });
  }

  openNew(): void {
    this.editingId.set(null);
    this.form.reset({ id_grado: 0, nombre: '', activo: true });
    this.modalOpen.set(true);
  }

  edit(item: Grupo): void {
    this.editingId.set(item.id_grupo);
    this.form.patchValue({
      id_grado: Number(item.id_grado),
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
      nombre: val.nombre.trim().toUpperCase(),
      activo: val.activo ? 1 : 0,
    };
    const req = this.editingId()
      ? this.catalogos.updateGrupo(this.editingId()!, payload)
      : this.catalogos.createGrupo(payload);

    req.subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.modalOpen.set(false);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'Error al guardar grupo.'),
    });
  }

  async remove(item: Grupo): Promise<void> {
    const ok = await this.notify.confirm(`¿Eliminar el grupo "${item.grado_nombre} ${item.nombre}"?`);
    if (!ok) return;

    this.catalogos.deleteGrupo(item.id_grupo).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }
}
