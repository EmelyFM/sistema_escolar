import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Actividad, Materia, PeriodoEvaluacion } from '../../core/models/school.model';
import { AuthService } from '../../core/services/auth.service';
import { CatalogosService } from '../../core/services/catalogos.service';
import { EvaluacionesService } from '../../core/services/evaluaciones.service';
import { NotifyService } from '../../core/services/notify.service';

@Component({
  selector: 'app-actividades',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Actividades Académicas</h2>
        <small class="text-muted">Solo se pueden crear o editar actividades en períodos vigentes (RN-05, RN-09)</small>
      </div>
      <button type="button" class="btn btn-telesec" (click)="openNew()">
        <i class="bi bi-plus-circle me-1"></i> Nueva Actividad
      </button>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-hover align-middle w-100 mb-0">
            <thead class="table-light">
              <tr>
                <th>Materia</th>
                <th>Período</th>
                <th>Tipo</th>
                <th>Título</th>
                <th>Ponderación</th>
                <th>Fecha Entrega</th>
                <th class="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (a of items(); track a.id_actividad) {
                <tr>
                  <td>{{ a.materia_nombre }}</td>
                  <td>{{ a.periodo_nombre }}</td>
                  <td><span class="badge bg-light text-dark border">{{ a.tipo }}</span></td>
                  <td>{{ a.titulo }}</td>
                  <td>{{ a.ponderacion }}%</td>
                  <td>{{ a.fecha_entrega }}</td>
                  <td class="text-end">
                    <button class="btn btn-sm btn-outline-primary me-1" (click)="edit(a)"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-outline-danger" (click)="remove(a)"><i class="bi bi-trash"></i></button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="text-center text-muted py-4">Sin actividades registradas.</td></tr>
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
              <h5 class="modal-title fw-semibold">{{ editingId() ? 'Editar Actividad' : 'Nueva Actividad Académica' }}</h5>
              <button type="button" class="btn-close" (click)="modalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label fw-semibold">Materia</label>
                <select class="form-select" formControlName="id_materia">
                  <option [ngValue]="0">Selecciona...</option>
                  @for (m of materias(); track m.id_materia) {
                    <option [ngValue]="m.id_materia">{{ m.nombre }}</option>
                  }
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Período (solo vigentes)</label>
                <select class="form-select" formControlName="id_periodo">
                  <option [ngValue]="0">Selecciona...</option>
                  @for (p of periodos(); track p.id_periodo) {
                    <option [ngValue]="p.id_periodo">
                      {{ p.nombre }} {{ p.vigente_hoy ? '(Vigente)' : '(Cerrado)' }}
                    </option>
                  }
                </select>
              </div>
              <div class="row g-2 mb-3">
                <div class="col-md-4">
                  <label class="form-label fw-semibold">Tipo</label>
                  <select class="form-select" formControlName="tipo">
                    <option value="ACTIVIDAD">ACTIVIDAD</option>
                    <option value="TAREA">TAREA</option>
                    <option value="EXAMEN">EXAMEN</option>
                  </select>
                </div>
                <div class="col-md-4">
                  <label class="form-label fw-semibold">Ponderación (%)</label>
                  <input type="number" class="form-control" formControlName="ponderacion" min="0" max="100" />
                </div>
                <div class="col-md-4">
                  <label class="form-label fw-semibold">Fecha Entrega</label>
                  <input type="date" class="form-control" formControlName="fecha_entrega" />
                </div>
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Título</label>
                <input type="text" class="form-control" formControlName="titulo" />
              </div>
              <div class="mb-2">
                <label class="form-label fw-semibold">Descripción</label>
                <textarea class="form-control" rows="2" formControlName="descripcion"></textarea>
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
export class ActividadesComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly evaluaciones = inject(EvaluacionesService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Actividad[]>([]);
  readonly materias = signal<Materia[]>([]);
  readonly periodos = signal<PeriodoEvaluacion[]>([]);
  readonly editingId = signal<number | null>(null);
  readonly modalOpen = signal(false);

  readonly form = this.fb.nonNullable.group({
    id_materia: [0, [Validators.required, Validators.min(1)]],
    id_periodo: [0, [Validators.required, Validators.min(1)]],
    tipo: ['ACTIVIDAD' as 'ACTIVIDAD' | 'TAREA' | 'EXAMEN'],
    titulo: ['', [Validators.required, Validators.minLength(3)]],
    descripcion: [''],
    ponderacion: [20, [Validators.required, Validators.min(0), Validators.max(100)]],
    fecha_entrega: [new Date().toISOString().slice(0, 10), [Validators.required]],
  });

  ngOnInit(): void {
    const idGrado = this.auth.user()?.asignacion?.id_grado;
    this.catalogos.getMaterias(idGrado, true).subscribe({ next: (r) => this.materias.set(r.data.items) });
    this.evaluaciones.listPeriodos(undefined, true).subscribe({ next: (r) => this.periodos.set(r.data.items) });
    this.load();
  }

  load(): void {
    this.evaluaciones.listActividades().subscribe({ next: (r) => this.items.set(r.data.items) });
  }

  openNew(): void {
    this.editingId.set(null);
    this.form.reset({
      id_materia: 0,
      id_periodo: 0,
      tipo: 'ACTIVIDAD',
      titulo: '',
      descripcion: '',
      ponderacion: 20,
      fecha_entrega: new Date().toISOString().slice(0, 10),
    });
    this.modalOpen.set(true);
  }

  edit(a: Actividad): void {
    this.editingId.set(a.id_actividad);
    this.form.patchValue({
      id_materia: Number(a.id_materia),
      id_periodo: Number(a.id_periodo),
      tipo: a.tipo,
      titulo: a.titulo,
      descripcion: a.descripcion ?? '',
      ponderacion: Number(a.ponderacion),
      fecha_entrega: a.fecha_entrega,
    });
    this.modalOpen.set(true);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const val = this.form.getRawValue();
    const body = {
      id_materia: Number(val.id_materia),
      id_periodo: Number(val.id_periodo),
      tipo: val.tipo,
      titulo: val.titulo.trim(),
      descripcion: val.descripcion.trim(),
      ponderacion: Number(val.ponderacion),
      fecha_entrega: val.fecha_entrega,
    };
    const req = this.editingId()
      ? this.evaluaciones.updateActividad(this.editingId()!, body)
      : this.evaluaciones.createActividad(body);

    req.subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.modalOpen.set(false);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'Error al guardar actividad.'),
    });
  }

  async remove(a: Actividad): Promise<void> {
    const ok = await this.notify.confirm(`¿Eliminar la actividad "${a.titulo}"?`);
    if (!ok) return;
    this.evaluaciones.deleteActividad(a.id_actividad).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }
}
