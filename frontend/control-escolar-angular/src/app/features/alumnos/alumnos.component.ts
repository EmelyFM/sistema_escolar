import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Alumno, Grupo } from '../../core/models/school.model';
import { AlumnosService } from '../../core/services/alumnos.service';
import { CatalogosService } from '../../core/services/catalogos.service';
import { NotifyService } from '../../core/services/notify.service';
import { triggerBlobDownload } from '../../core/utils/download.util';

@Component({
  selector: 'app-alumnos',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Gestión de Alumnos</h2>
        <small class="text-muted">Registro institucional único por CURP de 18 caracteres sin duplicidad entre ciclos (RN-01, RN-02)</small>
      </div>
      <div class="d-flex flex-wrap gap-2">
        <button type="button" class="btn btn-outline-success" (click)="openImportModal()">
          <i class="bi bi-file-earmark-spreadsheet-fill me-1"></i> Importar Excel (Nuevo Ingreso)
        </button>
        <button type="button" class="btn btn-telesec" (click)="openNew()">
          <i class="bi bi-person-plus-fill me-1"></i> Nuevo Alumno
        </button>
      </div>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex justify-content-between align-items-center">
        <span class="fw-semibold">Padrón de Alumnos ({{ filtered().length }})</span>
        <input
          type="search"
          class="form-control form-control-sm w-auto"
          placeholder="Buscar CURP o nombre..."
          [(ngModel)]="searchTerm"
        />
      </div>
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-hover align-middle w-100 mb-0">
            <thead class="table-light">
              <tr>
                <th>CURP</th>
                <th>Nombre Completo</th>
                <th>Grupo Actual (Ciclo Activo)</th>
                <th>Estado</th>
                <th class="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filtered(); track item.id_alumno) {
                <tr>
                  <td class="font-monospace small">{{ item.curp }}</td>
                  <td>{{ item.nombre_completo }}</td>
                  <td>
                    @if (item.grado_nombre) {
                      <span class="badge bg-info-subtle text-info-emphasis">
                        {{ item.grado_nombre }} "{{ item.grupo_nombre }}"
                      </span>
                    } @else {
                      <span class="text-muted small">Sin grupo asignado</span>
                    }
                  </td>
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
                <tr><td colspan="5" class="text-center text-muted py-4">No se encontraron alumnos.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Modal Nuevo / Editar Alumno -->
    @if (modalOpen()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog">
          <form [formGroup]="form" (ngSubmit)="save()" class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">{{ editingId() ? 'Editar Alumno' : 'Nuevo Alumno' }}</h5>
              <button type="button" class="btn-close" (click)="modalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <div class="d-flex justify-content-between">
                  <label class="form-label fw-semibold">CURP</label>
                  <small class="text-muted">{{ form.controls.curp.value.length }} / 18</small>
                </div>
                <input
                  type="text"
                  class="form-control text-uppercase font-monospace"
                  formControlName="curp"
                  minlength="18"
                  maxlength="18"
                  placeholder="18 caracteres alfanuméricos"
                />
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">Nombre(s)</label>
                <input type="text" class="form-control" formControlName="nombre" maxlength="80" placeholder="Solo letras" />
              </div>
              <div class="row g-2 mb-3">
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Apellido Paterno</label>
                  <input type="text" class="form-control" formControlName="apellido_paterno" maxlength="80" placeholder="Solo letras" />
                </div>
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Apellido Materno</label>
                  <input type="text" class="form-control" formControlName="apellido_materno" maxlength="80" placeholder="Solo letras" />
                </div>
              </div>

              @if (!editingId()) {
                <div class="border-top pt-3 mt-2">
                  <label class="form-label fw-semibold">
                    Inscribir de una vez a un grupo <span class="text-muted fw-normal">(opcional)</span>
                  </label>
                  <select class="form-select" formControlName="id_grupo">
                    <option [ngValue]="0">Sin grupo por ahora (solo registrar en padrón)</option>
                    @for (g of grupos(); track g.id_grupo) {
                      <option [ngValue]="g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
                    }
                  </select>
                  <div class="form-text"><i class="bi bi-lock-fill me-1"></i>Si eliges un grupo, quedará inscrito automáticamente en el ciclo escolar activo.</div>
                </div>
              } @else {
                <div class="form-check form-switch mt-2">
                  <input class="form-check-input" type="checkbox" formControlName="activo" id="alumnoActivo" />
                  <label class="form-check-label" for="alumnoActivo">Alumno activo</label>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="modalOpen.set(false)">Cancelar</button>
              <button type="submit" class="btn btn-telesec">Guardar</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal Importar Alumnos por Excel -->
    @if (importModalOpen()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog">
          <div class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">
                <i class="bi bi-file-earmark-spreadsheet-fill text-success me-1"></i>
                Importar Alumnos desde Excel
              </h5>
              <button type="button" class="btn-close" (click)="importModalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="d-flex justify-content-between align-items-center bg-light border rounded p-2 mb-3">
                <small class="text-muted">Columnas: <code>CURP, NOMBRE, APELLIDO_PATERNO, APELLIDO_MATERNO, GRADO, GRUPO</code></small>
                <button type="button" class="btn btn-outline-primary btn-sm text-nowrap ms-2" (click)="descargarPlantilla()">
                  <i class="bi bi-download me-1"></i> Plantilla
                </button>
              </div>
              <div class="mb-3">
                <label class="form-label fw-semibold">
                  Grupo para filas sin columna Grado/Grupo <span class="text-muted fw-normal">(opcional)</span>
                </label>
                <select class="form-select" [(ngModel)]="importGrupoDefault">
                  <option [ngValue]="0">Usar columnas GRADO y GRUPO del archivo Excel</option>
                  @for (g of grupos(); track g.id_grupo) {
                    <option [ngValue]="g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
                  }
                </select>
              </div>
              <div class="mb-2">
                <label class="form-label fw-semibold">Archivo Excel (.xlsx o .xls)</label>
                <input type="file" class="form-control" accept=".xlsx,.xls" (change)="onFileChange($event)" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="importModalOpen.set(false)">Cancelar</button>
              <button type="button" class="btn btn-success" [disabled]="!selectedFile" (click)="subirExcel()">
                <i class="bi bi-upload me-1"></i> Importar e Inscribir
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class AlumnosComponent implements OnInit {
  private readonly alumnosService = inject(AlumnosService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notify = inject(NotifyService);
  private readonly fb = inject(FormBuilder);

  readonly items = signal<Alumno[]>([]);
  readonly grupos = signal<Grupo[]>([]);
  readonly editingId = signal<number | null>(null);
  readonly modalOpen = signal(false);
  readonly importModalOpen = signal(false);

  searchTerm = '';
  importGrupoDefault = 0;
  selectedFile: File | null = null;

  readonly filtered = computed(() => {
    const q = this.searchTerm.trim().toLowerCase();
    if (!q) return this.items();
    return this.items().filter(
      (a) =>
        a.curp.toLowerCase().includes(q) ||
        (a.nombre_completo ?? '').toLowerCase().includes(q)
    );
  });

  readonly form = this.fb.nonNullable.group({
    curp: ['', [Validators.required, Validators.minLength(18), Validators.maxLength(18)]],
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    apellido_paterno: ['', [Validators.required, Validators.minLength(2)]],
    apellido_materno: ['', [Validators.required, Validators.minLength(2)]],
    id_grupo: [0],
    activo: [true],
  });

  ngOnInit(): void {
    this.catalogos.getGrupos(undefined, true).subscribe({ next: (res) => this.grupos.set(res.data.items) });
    this.load();
  }

  load(): void {
    this.alumnosService.list().subscribe({ next: (res) => this.items.set(res.data.items) });
  }

  openNew(): void {
    this.editingId.set(null);
    this.form.reset({ curp: '', nombre: '', apellido_paterno: '', apellido_materno: '', id_grupo: 0, activo: true });
    this.modalOpen.set(true);
  }

  edit(item: Alumno): void {
    this.editingId.set(item.id_alumno);
    this.form.patchValue({
      curp: item.curp,
      nombre: item.nombre,
      apellido_paterno: item.apellido_paterno,
      apellido_materno: item.apellido_materno,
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
    if (this.editingId()) {
      this.alumnosService
        .update(this.editingId()!, {
          curp: val.curp.trim().toUpperCase(),
          nombre: val.nombre.trim(),
          apellido_paterno: val.apellido_paterno.trim(),
          apellido_materno: val.apellido_materno.trim(),
          activo: val.activo ? 1 : 0,
        })
        .subscribe({
          next: (res) => {
            this.notify.success(res.message);
            this.modalOpen.set(false);
            this.load();
          },
          error: (err) => this.notify.error(err.error?.message || 'Error al actualizar alumno.'),
        });
      return;
    }

    this.alumnosService
      .create({
        curp: val.curp.trim().toUpperCase(),
        nombre: val.nombre.trim(),
        apellido_paterno: val.apellido_paterno.trim(),
        apellido_materno: val.apellido_materno.trim(),
        id_grupo: val.id_grupo > 0 ? Number(val.id_grupo) : null,
      })
      .subscribe({
        next: (res) => {
          this.notify.success(res.message);
          this.modalOpen.set(false);
          this.load();
        },
        error: (err) => this.notify.error(err.error?.message || 'Error al registrar alumno.'),
      });
  }

  async remove(item: Alumno): Promise<void> {
    const ok = await this.notify.confirm(`¿Eliminar al alumno "${item.nombre_completo}"?`);
    if (!ok) return;

    this.alumnosService.delete(item.id_alumno).subscribe({
      next: (res) => {
        this.notify.success(res.message);
        this.load();
      },
      error: (err) => this.notify.error(err.error?.message || 'No se pudo eliminar.'),
    });
  }

  openImportModal(): void {
    this.selectedFile = null;
    this.importGrupoDefault = 0;
    this.importModalOpen.set(true);
  }

  descargarPlantilla(): void {
    this.alumnosService.plantillaExcel().subscribe({
      next: (blob) => triggerBlobDownload(blob, 'plantilla_alumnos_ingreso.xlsx'),
      error: () => this.notify.error('No se pudo descargar la plantilla.'),
    });
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] ?? null;
  }

  subirExcel(): void {
    if (!this.selectedFile) return;
    this.alumnosService
      .importarExcel(this.selectedFile, this.importGrupoDefault > 0 ? this.importGrupoDefault : null)
      .subscribe({
        next: (res) => {
          this.notify.success(res.message);
          this.importModalOpen.set(false);
          this.load();
        },
        error: (err) => this.notify.error(err.error?.message || 'Error al importar Excel.'),
      });
  }
}
