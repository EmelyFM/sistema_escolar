import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Alumno, CicloEscolar, Grupo, Inscripcion } from '../../core/models/school.model';
import { AlumnosService } from '../../core/services/alumnos.service';
import { CatalogosService } from '../../core/services/catalogos.service';
import { InscripcionesService } from '../../core/services/inscripciones.service';
import { NotifyService } from '../../core/services/notify.service';

@Component({
  selector: 'app-inscripciones',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Gestión de Inscripciones</h2>
        <small class="text-muted">Un alumno solo puede estar inscrito una vez por ciclo escolar (RN-04)</small>
      </div>
      <button type="button" class="btn btn-telesec" (click)="openNew()">
        <i class="bi bi-plus-circle me-1"></i> Nueva Inscripción
      </button>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap gap-2 justify-content-between align-items-center">
        <span class="fw-semibold">Inscripciones Registradas</span>
        <div class="d-flex gap-2">
          <select class="form-select form-select-sm w-auto" [(ngModel)]="filtroCiclo" (ngModelChange)="load()">
            <option [ngValue]="0">Todos los ciclos</option>
            @for (c of ciclos(); track c.id_ciclo) {
              <option [ngValue]="c.id_ciclo">{{ c.nombre }}</option>
            }
          </select>
          <select class="form-select form-select-sm w-auto" [(ngModel)]="filtroGrupo" (ngModelChange)="load()">
            <option [ngValue]="0">Todos los grupos</option>
            @for (g of grupos(); track g.id_grupo) {
              <option [ngValue]="g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
            }
          </select>
        </div>
      </div>
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-hover align-middle w-100 mb-0">
            <thead class="table-light">
              <tr>
                <th>CURP</th>
                <th>Alumno</th>
                <th>Grupo</th>
                <th>Ciclo</th>
                <th>Fecha</th>
                <th>Estado</th>
                <th class="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (item of items(); track item.id_inscripcion) {
                <tr>
                  <td class="font-monospace small">{{ item.curp }}</td>
                  <td>{{ item.alumno_nombre }}</td>
                  <td>{{ item.grado_nombre }} "{{ item.grupo_nombre }}"</td>
                  <td>{{ item.ciclo_nombre }}</td>
                  <td>{{ item.fecha_inscripcion }}</td>
                  <td>
                    <span class="badge"
                      [class.bg-success]="item.estado === 'ACTIVA'"
                      [class.bg-danger]="item.estado === 'BAJA'"
                      [class.bg-warning]="item.estado === 'TRASLADO'">
                      {{ item.estado }}
                    </span>
                  </td>
                  <td class="text-end">
                    <button class="btn btn-sm btn-outline-danger" (click)="remove(item)"><i class="bi bi-trash"></i></button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="text-center text-muted py-4">Sin inscripciones.</td></tr>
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
              <h5 class="modal-title fw-semibold">Nueva Inscripción (Ciclo Activo)</h5>
              <button type="button" class="btn-close" (click)="modalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label fw-semibold">Alumno Activo</label>
                <select class="form-select" formControlName="id_alumno">
                  <option [ngValue]="0">Selecciona alumno...</option>
                  @for (a of alumnos(); track a.id_alumno) {
                    <option [ngValue]="a.id_alumno">{{ a.curp }} — {{ a.nombre_completo }}</option>
                  }
                </select>
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Grupo Destino</label>
                <select class="form-select" formControlName="id_grupo">
                  <option [ngValue]="0">Selecciona grupo...</option>
                  @for (g of grupos(); track g.id_grupo) {
                    <option [ngValue]="g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
                  }
                </select>
              </div>
              <div class="row g-2 mb-3">
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Fecha Inscripción</label>
                  <input type="date" class="form-control" formControlName="fecha_inscripcion" />
                </div>
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Estado</label>
                  <select class="form-select" formControlName="estado">
                    <option value="ACTIVA">ACTIVA</option>
                    <option value="BAJA">BAJA</option>
                    <option value="TRASLADO">TRASLADO</option>
                  </select>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="modalOpen.set(false)">Cancelar</button>
              <button type="submit" class="btn btn-telesec">Inscribir Alumno</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class InscripcionesComponent implements OnInit {
  private readonly inscripcionesService = inject(InscripcionesService);
  private readonly alumnosService = inject(AlumnosService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Inscripcion[]>([]);
  readonly alumnos = signal<Alumno[]>([]);
  readonly grupos = signal<Grupo[]>([]);
  readonly ciclos = signal<CicloEscolar[]>([]);
  readonly modalOpen = signal(false);

  filtroCiclo = 0;
  filtroGrupo = 0;

  readonly form = this.fb.nonNullable.group({
    id_alumno: [0, [Validators.required, Validators.min(1)]],
    id_grupo: [0, [Validators.required, Validators.min(1)]],
    fecha_inscripcion: [new Date().toISOString().slice(0, 10), [Validators.required]],
    estado: ['ACTIVA' as 'ACTIVA' | 'BAJA' | 'TRASLADO'],
  });

  ngOnInit(): void {
    this.alumnosService.list(true).subscribe({ next: (res) => this.alumnos.set(res.data.items) });
    this.catalogos.getGrupos(undefined, true).subscribe({ next: (res) => this.grupos.set(res.data.items) });
    this.catalogos.getCiclos().subscribe({ next: (res) => this.ciclos.set(res.data.items) });
    this.load();
  }

  load(): void {
    this.inscripcionesService
      .list({
        id_ciclo: this.filtroCiclo > 0 ? this.filtroCiclo : undefined,
        id_grupo: this.filtroGrupo > 0 ? this.filtroGrupo : undefined,
      })
      .subscribe({ next: (res) => this.items.set(res.data.items) });
  }

  openNew(): void {
    this.form.reset({
      id_alumno: 0,
      id_grupo: 0,
      fecha_inscripcion: new Date().toISOString().slice(0, 10),
      estado: 'ACTIVA',
    });
    this.modalOpen.set(true);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const val = this.form.getRawValue();
    this.inscripcionesService
      .create({
        id_alumno: Number(val.id_alumno),
        id_grupo: Number(val.id_grupo),
        fecha_inscripcion: val.fecha_inscripcion,
        estado: val.estado,
      })
      .subscribe({
        next: (res) => {
          this.notify.success(res.message);
          this.modalOpen.set(false);
          this.load();
        },
        error: (err) => this.notify.error(err.error?.message || 'Error al inscribir.'),
      });
  }

  async remove(item: Inscripcion): Promise<void> {
    const ok = await this.notify.confirm(`¿Eliminar inscripción de "${item.alumno_nombre}"?`);
    if (!ok) return;

    this.inscripcionesService.delete(item.id_inscripcion).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }
}
