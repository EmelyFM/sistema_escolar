import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Alumno, Docente, Incidencia } from '../../core/models/school.model';
import { AlumnosService } from '../../core/services/alumnos.service';
import { DocentesService } from '../../core/services/docentes.service';
import { IncidenciasService } from '../../core/services/incidencias.service';
import { NotifyService } from '../../core/services/notify.service';

@Component({
  selector: 'app-incidencias',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Incidencias Escolares</h2>
        <small class="text-muted">Registro y seguimiento exclusivo de Dirección (RN-10)</small>
      </div>
      <button type="button" class="btn btn-telesec" (click)="openNew()">
        <i class="bi bi-plus-circle me-1"></i> Nueva Incidencia
      </button>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap gap-2">
        <select class="form-select form-select-sm w-auto" [(ngModel)]="filtroModalidad" (ngModelChange)="load()">
          <option value="">Todas las modalidades</option>
          <option value="ALUMNO_DOCENTE">ALUMNO_DOCENTE</option>
          <option value="ALUMNO_ALUMNO">ALUMNO_ALUMNO</option>
        </select>
        <select class="form-select form-select-sm w-auto" [(ngModel)]="filtroEstado" (ngModelChange)="load()">
          <option value="">Todos los estados</option>
          <option value="ABIERTA">ABIERTA</option>
          <option value="EN_SEGUIMIENTO">EN_SEGUIMIENTO</option>
          <option value="CERRADA">CERRADA</option>
        </select>
      </div>
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-hover align-middle w-100 mb-0">
            <thead class="table-light">
              <tr>
                <th>Fecha</th>
                <th>Modalidad</th>
                <th>Descripción</th>
                <th>Participantes</th>
                <th>Estado</th>
                <th class="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (inc of items(); track inc.id_incidencia) {
                <tr>
                  <td class="text-nowrap">{{ inc.fecha }}</td>
                  <td><span class="badge bg-primary">{{ inc.modalidad }}</span></td>
                  <td class="small">{{ inc.descripcion }}</td>
                  <td class="small">
                    @for (p of inc.participantes; track $index; let last = $last) {
                      {{ p.nombre }} ({{ p.tipo_participante }}){{ last ? '' : ', ' }}
                    }
                  </td>
                  <td>
                    <span class="badge"
                      [class.bg-danger]="inc.estado === 'ABIERTA'"
                      [class.bg-warning]="inc.estado === 'EN_SEGUIMIENTO'"
                      [class.bg-success]="inc.estado === 'CERRADA'">
                      {{ inc.estado }}
                    </span>
                  </td>
                  <td class="text-end text-nowrap">
                    <button class="btn btn-sm btn-outline-primary me-1" (click)="edit(inc)"><i class="bi bi-pencil"></i></button>
                    <button class="btn btn-sm btn-outline-danger" (click)="remove(inc)"><i class="bi bi-trash"></i></button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="text-center text-muted py-4">Sin incidencias registradas.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    @if (modalOpen()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog modal-lg">
          <form [formGroup]="form" (ngSubmit)="save()" class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">{{ editingId() ? 'Editar Incidencia' : 'Nueva Incidencia Escolar' }}</h5>
              <button type="button" class="btn-close" (click)="modalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="row g-2 mb-3">
                <div class="col-md-4">
                  <label class="form-label fw-semibold">Modalidad</label>
                  <select class="form-select" formControlName="modalidad">
                    <option value="ALUMNO_ALUMNO">ALUMNO_ALUMNO</option>
                    <option value="ALUMNO_DOCENTE">ALUMNO_DOCENTE</option>
                  </select>
                </div>
                <div class="col-md-4">
                  <label class="form-label fw-semibold">Fecha</label>
                  <input type="date" class="form-control" formControlName="fecha" />
                </div>
                <div class="col-md-4">
                  <label class="form-label fw-semibold">Estado</label>
                  <select class="form-select" formControlName="estado">
                    <option value="ABIERTA">ABIERTA</option>
                    <option value="EN_SEGUIMIENTO">EN_SEGUIMIENTO</option>
                    <option value="CERRADA">CERRADA</option>
                  </select>
                </div>
              </div>

              <div class="row g-2 mb-3">
                <div [class]="form.controls.modalidad.value === 'ALUMNO_DOCENTE' ? 'col-md-6' : 'col-12'">
                  <label class="form-label fw-semibold">Alumnos Involucrados (Ctrl+clic para varios)</label>
                  <select multiple class="form-select" size="4" [(ngModel)]="selectedAlumnos" [ngModelOptions]="{standalone: true}">
                    @for (a of alumnos(); track a.id_alumno) {
                      <option [ngValue]="a.id_alumno">{{ a.nombre_completo }}</option>
                    }
                  </select>
                </div>
                @if (form.controls.modalidad.value === 'ALUMNO_DOCENTE') {
                  <div class="col-md-6">
                    <label class="form-label fw-semibold">Docentes Involucrados</label>
                    <select multiple class="form-select" size="4" [(ngModel)]="selectedDocentes" [ngModelOptions]="{standalone: true}">
                      @for (d of docentes(); track d.id_docente) {
                        <option [ngValue]="d.id_docente">{{ d.nombre_completo }}</option>
                      }
                    </select>
                  </div>
                }
              </div>

              <div class="mb-2">
                <label class="form-label fw-semibold">Descripción</label>
                <textarea class="form-control" rows="2" formControlName="descripcion"></textarea>
              </div>
              <div class="mb-2">
                <label class="form-label fw-semibold">Acuerdos</label>
                <textarea class="form-control" rows="2" formControlName="acuerdos"></textarea>
              </div>
              <div class="mb-2">
                <label class="form-label fw-semibold">Compromisos</label>
                <textarea class="form-control" rows="2" formControlName="compromisos"></textarea>
              </div>
              <div class="mb-2">
                <label class="form-label fw-semibold">Seguimiento</label>
                <textarea class="form-control" rows="2" formControlName="seguimiento"></textarea>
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
export class IncidenciasComponent implements OnInit {
  private readonly incidenciasService = inject(IncidenciasService);
  private readonly alumnosService = inject(AlumnosService);
  private readonly docentesService = inject(DocentesService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Incidencia[]>([]);
  readonly alumnos = signal<Alumno[]>([]);
  readonly docentes = signal<Docente[]>([]);
  readonly editingId = signal<number | null>(null);
  readonly modalOpen = signal(false);

  filtroModalidad = '';
  filtroEstado = '';
  selectedAlumnos: number[] = [];
  selectedDocentes: number[] = [];

  readonly form = this.fb.nonNullable.group({
    modalidad: ['ALUMNO_ALUMNO' as 'ALUMNO_DOCENTE' | 'ALUMNO_ALUMNO'],
    fecha: [new Date().toISOString().slice(0, 10), [Validators.required]],
    descripcion: ['', [Validators.required, Validators.minLength(5)]],
    acuerdos: ['', [Validators.required, Validators.minLength(5)]],
    compromisos: ['', [Validators.required, Validators.minLength(5)]],
    seguimiento: [''],
    estado: ['ABIERTA' as 'ABIERTA' | 'EN_SEGUIMIENTO' | 'CERRADA'],
  });

  ngOnInit(): void {
    this.alumnosService.list(true).subscribe({ next: (r) => this.alumnos.set(r.data.items) });
    this.docentesService.list(true).subscribe({ next: (r) => this.docentes.set(r.data.items) });
    this.load();
  }

  load(): void {
    this.incidenciasService
      .list({
        modalidad: this.filtroModalidad || undefined,
        estado: this.filtroEstado || undefined,
      })
      .subscribe({ next: (r) => this.items.set(r.data.items) });
  }

  openNew(): void {
    this.editingId.set(null);
    this.selectedAlumnos = [];
    this.selectedDocentes = [];
    this.form.reset({
      modalidad: 'ALUMNO_ALUMNO',
      fecha: new Date().toISOString().slice(0, 10),
      descripcion: '',
      acuerdos: '',
      compromisos: '',
      seguimiento: '',
      estado: 'ABIERTA',
    });
    this.modalOpen.set(true);
  }

  edit(inc: Incidencia): void {
    this.editingId.set(inc.id_incidencia);
    this.form.patchValue({
      modalidad: inc.modalidad,
      fecha: inc.fecha,
      descripcion: inc.descripcion,
      acuerdos: inc.acuerdos,
      compromisos: inc.compromisos,
      seguimiento: inc.seguimiento ?? '',
      estado: inc.estado,
    });
    this.selectedAlumnos = inc.participantes
      .filter((p) => p.tipo_participante === 'ALUMNO' && p.id_alumno)
      .map((p) => Number(p.id_alumno));
    this.selectedDocentes = inc.participantes
      .filter((p) => p.tipo_participante === 'DOCENTE' && p.id_docente)
      .map((p) => Number(p.id_docente));
    this.modalOpen.set(true);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const val = this.form.getRawValue();
    const body = {
      modalidad: val.modalidad,
      fecha: val.fecha,
      descripcion: val.descripcion.trim(),
      acuerdos: val.acuerdos.trim(),
      compromisos: val.compromisos.trim(),
      seguimiento: val.seguimiento.trim(),
      estado: val.estado,
      alumnos: this.selectedAlumnos,
      docentes: val.modalidad === 'ALUMNO_DOCENTE' ? this.selectedDocentes : [],
    };

    const req = this.editingId()
      ? this.incidenciasService.update(this.editingId()!, body)
      : this.incidenciasService.create(body);

    req.subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.modalOpen.set(false);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'Error al guardar incidencia.'),
    });
  }

  async remove(inc: Incidencia): Promise<void> {
    const ok = await this.notify.confirm('¿Eliminar esta incidencia escolar?');
    if (!ok) return;
    this.incidenciasService.delete(inc.id_incidencia).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }
}
