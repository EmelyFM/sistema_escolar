import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Alumno, CicloEscolar, Grado, Grupo, Inscripcion } from '../../core/models/school.model';
import { AlumnosService } from '../../core/services/alumnos.service';
import { CatalogosService } from '../../core/services/catalogos.service';
import { InscripcionesService } from '../../core/services/inscripciones.service';
import { NotifyService } from '../../core/services/notify.service';

interface CandidatoPromocion {
  id_alumno: number;
  curp: string;
  nombre_completo: string;
  promedio_referencia: number | null;
}

@Component({
  selector: 'app-inscripciones',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  template: `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <div>
        <h2 class="h4 fw-bold mb-0" style="color: #1B396A;">Inscripciones Escolares</h2>
        <small class="text-muted">Un alumno solo puede estar inscrito en un grado, grupo y ciclo escolar a la vez (RN-04)</small>
      </div>
      <div class="d-flex flex-wrap gap-2">
        <button type="button" class="btn btn-telesec-accent" (click)="openPromo()">
          <i class="bi bi-arrow-up-right-circle me-1"></i> Promover / Reinscribir Grupo
        </button>
        <button type="button" class="btn btn-telesec" (click)="openNew()">
          <i class="bi bi-card-checklist me-1"></i> Nueva Inscripción (Lote)
        </button>
      </div>
    </div>

    <div class="card border-0 shadow-sm mb-3">
      <div class="card-body py-2">
        <div class="row g-2 align-items-end">
          <div class="col-md-4">
            <label class="form-label small fw-semibold mb-1">Ciclo Escolar</label>
            <select class="form-select form-select-sm" [(ngModel)]="filtroCiclo" (ngModelChange)="load()">
              <option [ngValue]="0">Todos los ciclos</option>
              @for (c of ciclos(); track c.id_ciclo) {
                <option [ngValue]="+c.id_ciclo">{{ c.nombre }}{{ +c.activo === 1 ? ' (Activo)' : '' }}</option>
              }
            </select>
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold mb-1">Grado</label>
            <select class="form-select form-select-sm" [(ngModel)]="filtroGrado" (ngModelChange)="onGradoFilterChange()">
              <option [ngValue]="0">Todos los grados</option>
              @for (gr of grados(); track gr.id_grado) {
                <option [ngValue]="+gr.id_grado">{{ gr.nombre }}</option>
              }
            </select>
          </div>
          <div class="col-md-4">
            <label class="form-label small fw-semibold mb-1">Grupo</label>
            <select class="form-select form-select-sm" [(ngModel)]="filtroGrupo" (ngModelChange)="load()">
              <option [ngValue]="0">Todos los grupos</option>
              @for (g of filteredGrupos(); track g.id_grupo) {
                <option [ngValue]="+g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
              }
            </select>
          </div>
        </div>
      </div>
    </div>

    <div class="card border-0 shadow-sm">
      <div class="card-header bg-white d-flex flex-wrap gap-2 justify-content-between align-items-center">
        <span class="fw-semibold">Inscripciones Registradas ({{ filteredItems().length }})</span>
        <div class="d-flex align-items-center gap-2">
          <label class="small text-muted mb-0">Buscar:</label>
          <input
            type="search"
            class="form-control form-control-sm w-auto"
            placeholder="CURP, alumno o grupo..."
            [(ngModel)]="searchTerm"
          />
        </div>
      </div>
      <div class="card-body">
        <div class="table-responsive">
          <table class="table table-hover align-middle w-100 mb-0">
            <thead class="table-light">
              <tr>
                <th>Ciclo</th>
                <th>CURP</th>
                <th>Alumno</th>
                <th>Grado y Grupo</th>
                <th>Fecha</th>
                <th>Estado</th>
                <th class="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              @for (item of filteredItems(); track item.id_inscripcion) {
                <tr>
                  <td>{{ item.ciclo_nombre }}</td>
                  <td class="font-monospace small">{{ item.curp }}</td>
                  <td>{{ item.alumno_nombre }}</td>
                  <td>{{ item.grado_nombre }} "{{ item.grupo_nombre }}"</td>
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
                    <button type="button" class="btn btn-sm btn-outline-primary me-1" title="Editar" (click)="openEdit(item)">
                      <i class="bi bi-pencil"></i>
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-danger" title="Eliminar" (click)="remove(item)">
                      <i class="bi bi-trash"></i>
                    </button>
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

    <!-- Modal Nueva Inscripción (Lote) -->
    @if (modalOpen()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog modal-lg">
          <form [formGroup]="form" (ngSubmit)="saveLote()" class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">Nueva Inscripción en Lote (Ciclo Activo)</h5>
              <button type="button" class="btn-close" (click)="modalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="row g-2 mb-3">
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Grupo Destino</label>
                  <select class="form-select" formControlName="id_grupo">
                    <option [ngValue]="0">Selecciona grupo...</option>
                    @for (g of grupos(); track g.id_grupo) {
                      <option [ngValue]="+g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
                    }
                  </select>
                </div>
                <div class="col-md-3">
                  <label class="form-label fw-semibold">Fecha Inscripción</label>
                  <input type="date" class="form-control" formControlName="fecha_inscripcion" />
                </div>
                <div class="col-md-3">
                  <label class="form-label fw-semibold">Estado</label>
                  <select class="form-select" formControlName="estado">
                    <option value="ACTIVA">ACTIVA</option>
                    <option value="BAJA">BAJA</option>
                    <option value="TRASLADO">TRASLADO</option>
                  </select>
                </div>
              </div>

              <div class="d-flex justify-content-between align-items-center mb-2">
                <label class="form-label fw-semibold mb-0">
                  Alumnos Activos ({{ selectedAlumnos().length }} seleccionados)
                </label>
                <div class="d-flex gap-2 align-items-center">
                  <input
                    type="search"
                    class="form-control form-control-sm w-auto"
                    placeholder="Filtrar alumno..."
                    [(ngModel)]="loteSearch"
                    [ngModelOptions]="{ standalone: true }"
                  />
                  <button type="button" class="btn btn-sm btn-outline-secondary" (click)="toggleAllLote(true)">Todos</button>
                  <button type="button" class="btn btn-sm btn-outline-secondary" (click)="toggleAllLote(false)">Ninguno</button>
                </div>
              </div>
              <div class="border rounded p-2" style="max-height: 260px; overflow-y: auto;">
                @for (a of filteredLoteAlumnos(); track a.id_alumno) {
                  <div class="form-check py-1 border-bottom">
                    <input
                      class="form-check-input"
                      type="checkbox"
                      [id]="'al-' + a.id_alumno"
                      [checked]="selectedAlumnos().includes(+a.id_alumno)"
                      (change)="toggleAlumno(+a.id_alumno)"
                    />
                    <label class="form-check-label w-100 d-flex justify-content-between" [for]="'al-' + a.id_alumno">
                      <span>{{ a.nombre_completo }}</span>
                      <span class="font-monospace small text-muted">{{ a.curp }}</span>
                    </label>
                  </div>
                } @empty {
                  <div class="text-center text-muted py-3 small">No hay alumnos disponibles.</div>
                }
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="modalOpen.set(false)">Cancelar</button>
              <button type="submit" class="btn btn-telesec">Inscribir Seleccionados</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal Editar Inscripción -->
    @if (editModalOpen()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog">
          <form [formGroup]="editForm" (ngSubmit)="saveEdit()" class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">Editar Inscripción</h5>
              <button type="button" class="btn-close" (click)="editModalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <p class="small text-muted mb-3">
                Alumno: <strong>{{ editingItem()?.alumno_nombre }}</strong> ({{ editingItem()?.curp }})
              </p>
              <div class="mb-3">
                <label class="form-label fw-semibold">Grado y Grupo</label>
                <select class="form-select" formControlName="id_grupo">
                  @for (g of grupos(); track g.id_grupo) {
                    <option [ngValue]="+g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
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
              <button type="button" class="btn btn-outline-secondary" (click)="editModalOpen.set(false)">Cancelar</button>
              <button type="submit" class="btn btn-telesec">Guardar Cambios</button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Modal Promover / Reinscribir Grupo -->
    @if (promoModalOpen()) {
      <div class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.5);">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header bg-light">
              <h5 class="modal-title fw-semibold">Promover / Reinscribir Grupo (Ciclo Anterior → Activo)</h5>
              <button type="button" class="btn-close" (click)="promoModalOpen.set(false)"></button>
            </div>
            <div class="modal-body">
              <div class="row g-2 align-items-end mb-3">
                <div class="col-md-6">
                  <label class="form-label fw-semibold">Grupo Origen (Ciclo Anterior)</label>
                  <select class="form-select" [(ngModel)]="promoGrupoOrigen" (ngModelChange)="loadCandidatos()">
                    <option [ngValue]="0">Selecciona grupo origen...</option>
                    @for (g of grupos(); track g.id_grupo) {
                      <option [ngValue]="+g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
                    }
                  </select>
                </div>
                @if (promoData() && !promoData()!.es_ultimo_grado) {
                  <div class="col-md-6">
                    <label class="form-label fw-semibold">Grupo Destino (Ciclo Activo)</label>
                    <select class="form-select" [(ngModel)]="promoGrupoDestino">
                      <option [ngValue]="0">Selecciona grupo destino...</option>
                      @for (g of grupos(); track g.id_grupo) {
                        <option [ngValue]="+g.id_grupo">{{ g.grado_nombre }} "{{ g.nombre }}"</option>
                      }
                    </select>
                  </div>
                }
              </div>

              @if (promoLoading()) {
                <div class="text-center text-muted py-4">Cargando candidatos...</div>
              } @else if (promoData()) {
                <div class="alert alert-info py-2 small mb-2">
                  Ciclo previo: <strong>{{ promoData()!.ciclo_previo.nombre }}</strong> ·
                  Grupo origen: <strong>{{ promoData()!.grupo_origen.grado_nombre }} "{{ promoData()!.grupo_origen.nombre }}"</strong>
                  @if (promoData()!.ya_inscritos_ocultos > 0) {
                    · <span class="text-muted">{{ promoData()!.ya_inscritos_ocultos }} alumno(s) ya inscritos en el ciclo activo ocultos.</span>
                  }
                  @if (promoData()!.es_ultimo_grado) {
                    · <strong class="text-danger">Último grado: los alumnos seleccionados pasarán a EGRESADOS.</strong>
                  }
                </div>

                <div class="table-responsive border rounded" style="max-height: 260px; overflow-y: auto;">
                  <table class="table table-sm table-hover align-middle mb-0">
                    <thead class="table-light">
                      <tr>
                        <th style="width: 36px;">
                          <input
                            type="checkbox"
                            class="form-check-input"
                            [checked]="allPromoSelected()"
                            (change)="toggleAllPromo($any($event.target).checked)"
                          />
                        </th>
                        <th>CURP</th>
                        <th>Alumno</th>
                        <th class="text-end">Promedio Ref.</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (c of promoData()!.items; track c.id_alumno) {
                        <tr>
                          <td>
                            <input
                              type="checkbox"
                              class="form-check-input"
                              [checked]="promoSelectedIds().includes(+c.id_alumno)"
                              (change)="togglePromoAlumno(+c.id_alumno)"
                            />
                          </td>
                          <td class="font-monospace small">{{ c.curp }}</td>
                          <td>{{ c.nombre_completo }}</td>
                          <td class="text-end">
                            {{ c.promedio_referencia !== null ? c.promedio_referencia : '—' }}
                          </td>
                        </tr>
                      } @empty {
                        <tr>
                          <td colspan="4" class="text-center text-muted py-3">
                            No hay candidatos pendientes de promoción o egreso en este grupo.
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline-secondary" (click)="promoModalOpen.set(false)">Cerrar</button>
              @if (promoData()?.items?.length) {
                <button type="button" class="btn btn-telesec-accent" (click)="submitPromo()">
                  {{ promoData()!.es_ultimo_grado ? 'Egresar Seleccionados' : 'Promover Seleccionados' }}
                  ({{ promoSelectedIds().length }})
                </button>
              }
            </div>
          </div>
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
  readonly grados = signal<Grado[]>([]);
  readonly grupos = signal<Grupo[]>([]);
  readonly ciclos = signal<CicloEscolar[]>([]);

  readonly modalOpen = signal(false);
  readonly editModalOpen = signal(false);
  readonly promoModalOpen = signal(false);
  readonly editingItem = signal<Inscripcion | null>(null);

  readonly selectedAlumnos = signal<number[]>([]);
  readonly promoLoading = signal(false);
  readonly promoSelectedIds = signal<number[]>([]);
  readonly promoData = signal<{
    items: CandidatoPromocion[];
    ya_inscritos_ocultos: number;
    ciclo_previo: { id_ciclo: number; nombre: string };
    grupo_origen: { id_grupo: number; nombre: string; id_grado: number; grado_nombre: string; nivel: number };
    es_ultimo_grado: boolean;
    id_grado_sugerido: number | null;
    id_grupo_sugerido: number | null;
    grupo_sugerido_desc: string | null;
  } | null>(null);

  filtroCiclo = 0;
  filtroGrado = 0;
  filtroGrupo = 0;
  searchTerm = '';
  loteSearch = '';
  promoGrupoOrigen = 0;
  promoGrupoDestino = 0;

  readonly filteredGrupos = computed(() => {
    const fg = Number(this.filtroGrado);
    return fg > 0 ? this.grupos().filter((g) => +g.id_grado === fg) : this.grupos();
  });

  readonly filteredItems = computed(() => {
    const q = this.searchTerm.trim().toLowerCase();
    const fg = Number(this.filtroGrado);
    return this.items().filter((item) => {
      if (fg > 0) {
        const g = this.grupos().find((gr) => +gr.id_grupo === +item.id_grupo);
        if (g && +g.id_grado !== fg) return false;
      }
      if (!q) return true;
      return (
        item.curp.toLowerCase().includes(q) ||
        item.alumno_nombre.toLowerCase().includes(q) ||
        `${item.grado_nombre} ${item.grupo_nombre}`.toLowerCase().includes(q)
      );
    });
  });

  readonly filteredLoteAlumnos = computed(() => {
    const q = this.loteSearch.trim().toLowerCase();
    return this.alumnos().filter((a) => {
      if (+a.activo !== 1) return false;
      if (!q) return true;
      return (a.nombre_completo ?? '').toLowerCase().includes(q) || a.curp.toLowerCase().includes(q);
    });
  });

  readonly allPromoSelected = computed(() => {
    const list = this.promoData()?.items ?? [];
    return list.length > 0 && list.every((c) => this.promoSelectedIds().includes(+c.id_alumno));
  });

  readonly form = this.fb.nonNullable.group({
    id_grupo: [0, [Validators.required, Validators.min(1)]],
    fecha_inscripcion: [new Date().toISOString().slice(0, 10), [Validators.required]],
    estado: ['ACTIVA' as 'ACTIVA' | 'BAJA' | 'TRASLADO'],
  });

  readonly editForm = this.fb.nonNullable.group({
    id_grupo: [0, [Validators.required, Validators.min(1)]],
    fecha_inscripcion: ['', [Validators.required]],
    estado: ['ACTIVA' as 'ACTIVA' | 'BAJA' | 'TRASLADO'],
  });

  ngOnInit(): void {
    this.alumnosService.list(true).subscribe({ next: (res) => this.alumnos.set(res.data.items) });
    this.catalogos.getGrados(true).subscribe({ next: (res) => this.grados.set(res.data.items) });
    this.catalogos.getGrupos(undefined, true).subscribe({ next: (res) => this.grupos.set(res.data.items) });
    this.catalogos.getCiclos().subscribe({ next: (res) => this.ciclos.set(res.data.items) });
    this.load();
  }

  onGradoFilterChange(): void {
    this.filtroGrupo = 0;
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
    this.loteSearch = '';
    this.selectedAlumnos.set([]);
    this.form.reset({
      id_grupo: 0,
      fecha_inscripcion: new Date().toISOString().slice(0, 10),
      estado: 'ACTIVA',
    });
    this.modalOpen.set(true);
  }

  toggleAlumno(id: number): void {
    const curr = this.selectedAlumnos();
    this.selectedAlumnos.set(curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]);
  }

  toggleAllLote(checked: boolean): void {
    this.selectedAlumnos.set(checked ? this.filteredLoteAlumnos().map((a) => +a.id_alumno) : []);
  }

  saveLote(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.selectedAlumnos().length === 0) {
      this.notify.error('Selecciona al menos un alumno.');
      return;
    }
    const val = this.form.getRawValue();
    this.inscripcionesService
      .create({
        alumnos: this.selectedAlumnos(),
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

  openEdit(item: Inscripcion): void {
    this.editingItem.set(item);
    this.editForm.reset({
      id_grupo: +item.id_grupo,
      fecha_inscripcion: item.fecha_inscripcion,
      estado: item.estado,
    });
    this.editModalOpen.set(true);
  }

  saveEdit(): void {
    const item = this.editingItem();
    if (!item || this.editForm.invalid) return;
    const val = this.editForm.getRawValue();
    this.inscripcionesService
      .update(item.id_inscripcion, {
        id_grupo: Number(val.id_grupo),
        fecha_inscripcion: val.fecha_inscripcion,
        estado: val.estado,
      })
      .subscribe({
        next: (res) => {
          this.notify.success(res.message);
          this.editModalOpen.set(false);
          this.load();
        },
        error: (err) => this.notify.error(err.error?.message || 'No se pudo actualizar la inscripción.'),
      });
  }

  openPromo(): void {
    this.promoGrupoOrigen = 0;
    this.promoGrupoDestino = 0;
    this.promoData.set(null);
    this.promoSelectedIds.set([]);
    this.promoModalOpen.set(true);
  }

  loadCandidatos(): void {
    if (!this.promoGrupoOrigen) {
      this.promoData.set(null);
      this.promoSelectedIds.set([]);
      return;
    }
    this.promoLoading.set(true);
    this.inscripcionesService.candidatosPromocion(this.promoGrupoOrigen).subscribe({
      next: (res) => {
        this.promoData.set(res.data);
        this.promoGrupoDestino = res.data.id_grupo_sugerido ? +res.data.id_grupo_sugerido : 0;
        this.promoSelectedIds.set(res.data.items.map((c: CandidatoPromocion) => +c.id_alumno));
        this.promoLoading.set(false);
      },
      error: (err) => {
        this.promoLoading.set(false);
        this.promoData.set(null);
        this.notify.error(err.error?.message || 'No se pudieron cargar los candidatos.');
      },
    });
  }

  togglePromoAlumno(id: number): void {
    const curr = this.promoSelectedIds();
    this.promoSelectedIds.set(curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id]);
  }

  toggleAllPromo(checked: boolean): void {
    const list = this.promoData()?.items ?? [];
    this.promoSelectedIds.set(checked ? list.map((c) => +c.id_alumno) : []);
  }

  submitPromo(): void {
    const data = this.promoData();
    const ids = this.promoSelectedIds();
    if (!data || ids.length === 0) {
      this.notify.error('Selecciona al menos un alumno.');
      return;
    }
    if (!data.es_ultimo_grado && !this.promoGrupoDestino) {
      this.notify.error('Selecciona el grupo destino.');
      return;
    }
    this.inscripcionesService
      .promover({
        accion: data.es_ultimo_grado ? 'EGRESAR' : 'PROMOVER',
        alumnos: ids,
        id_grupo_destino: data.es_ultimo_grado ? undefined : Number(this.promoGrupoDestino),
        fecha_inscripcion: new Date().toISOString().slice(0, 10),
      })
      .subscribe({
        next: (res) => {
          this.notify.success(res.message);
          this.promoModalOpen.set(false);
          this.load();
        },
        error: (err) => this.notify.error(err.error?.message || 'Error al procesar promoción.'),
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
