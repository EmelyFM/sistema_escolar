<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}
?>
<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
    <div>
        <h2 class="h4 fw-bold mb-0">Inscripciones Escolares</h2>
        <small class="text-muted">Un alumno solo puede estar inscrito en un grado, grupo y ciclo escolar a la vez (RN-04)</small>
    </div>
    <div class="d-flex flex-wrap gap-2">
        <button type="button" class="btn btn-accent" id="btnPromoverGrupo">
            <i class="bi bi-arrow-up-right-circle-fill me-1"></i> Promover / Reinscribir Grupo
        </button>
        <button type="button" class="btn btn-inst" id="btnNuevaInscripcion">
            <i class="bi bi-card-checklist me-1"></i> Nueva Inscripción (Lote)
        </button>
    </div>
</div>

<div class="card card-inst mb-3">
    <div class="card-body py-3">
        <div class="row g-2">
            <div class="col-md-4">
                <label for="filtroCicloInsc" class="form-label small fw-semibold mb-1">Ciclo Escolar</label>
                <select id="filtroCicloInsc" class="form-select form-select-sm">
                    <option value="">Todos los ciclos</option>
                </select>
            </div>
            <div class="col-md-4">
                <label for="filtroGradoInsc" class="form-label small fw-semibold mb-1">Grado</label>
                <select id="filtroGradoInsc" class="form-select form-select-sm">
                    <option value="">Todos los grados</option>
                </select>
            </div>
            <div class="col-md-4">
                <label for="filtroGrupoInsc" class="form-label small fw-semibold mb-1">Grupo</label>
                <select id="filtroGrupoInsc" class="form-select form-select-sm">
                    <option value="">Todos los grupos</option>
                </select>
            </div>
        </div>
    </div>
</div>

<div class="card card-inst">
    <div class="card-body">
        <div class="table-responsive">
            <table id="tablaInscripciones" class="table table-hover align-middle w-100">
                <thead>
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
                <tbody></tbody>
            </table>
        </div>
    </div>
</div>

<!-- Modal Nueva / Editar Inscripción (Soporta selección múltiple por casillas) -->
<div class="modal fade" id="modalInscripcion" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-lg">
        <form id="formInscripcion" class="modal-content" data-validate-form novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold" id="modalInscripcionTitle">Nueva Inscripción</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="inscripcionId">

                <div class="mb-3" id="wrapAlumnoCiclo">
                    <div class="mb-3">
                        <label for="inscCiclo" class="form-label fw-semibold">Ciclo Escolar</label>
                        <select class="form-select" id="inscCiclo" required disabled></select>
                        <div class="form-text"><i class="bi bi-lock-fill me-1"></i>Se asigna automáticamente el ciclo escolar activo.</div>
                    </div>

                    <div class="mb-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
                        <label class="form-label fw-semibold mb-0">
                            Alumnos pendientes de inscribir en el ciclo activo
                            <span class="badge bg-primary ms-1" id="contadorSeleccionInsc">0 seleccionados</span>
                        </label>
                        <button type="button" class="btn btn-outline-primary btn-sm" id="btnToggleTodosInsc">
                            <i class="bi bi-check2-all me-1"></i> Seleccionar visibles
                        </button>
                    </div>
                    <div class="input-group input-group-sm mb-2">
                        <span class="input-group-text bg-light"><i class="bi bi-search"></i></span>
                        <input type="search" class="form-control" id="buscarAlumnoInsc" placeholder="Filtrar por apellido, nombre o CURP...">
                    </div>
                    <div id="listaAlumnosDisponibles" class="border rounded p-2 bg-light" style="max-height: 220px; overflow-y: auto;"></div>
                    <div class="form-text">Solo se muestran alumnos activos que aún no tienen grupo asignado en el ciclo escolar activo.</div>
                </div>

                <div class="mb-3 d-none" id="wrapAlumnoReadonly">
                    <label class="form-label fw-semibold">Alumno / Ciclo</label>
                    <input type="text" class="form-control bg-light" id="inscAlumnoInfo" readonly>
                </div>

                <div class="row g-2 mb-3">
                    <div class="col-md-6">
                        <label for="inscGrado" class="form-label fw-semibold">Grado Destino</label>
                        <select class="form-select" id="inscGrado" required></select>
                    </div>
                    <div class="col-md-6">
                        <label for="inscGrupo" class="form-label fw-semibold">Grupo Destino</label>
                        <select class="form-select" id="inscGrupo" required></select>
                    </div>
                </div>

                <div class="row g-2">
                    <div class="col-md-6">
                        <label for="inscFecha" class="form-label fw-semibold">Fecha de Inscripción</label>
                        <input type="date" class="form-control" id="inscFecha" value="<?= date('Y-m-d') ?>" required>
                    </div>
                    <div class="col-md-6">
                        <label for="inscEstado" class="form-label fw-semibold">Estado</label>
                        <select class="form-select" id="inscEstado" required>
                            <option value="ACTIVA">ACTIVA</option>
                            <option value="BAJA">BAJA</option>
                            <option value="TRASLADO">TRASLADO</option>
                        </select>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-inst">Guardar Inscripción</button>
            </div>
        </form>
    </div>
</div>

<!-- Modal Promoción / Reinscripción Masiva de Ciclo y Subida de Grado -->
<div class="modal fade" id="modalPromocion" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-lg">
        <form id="formPromocion" class="modal-content" novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold">
                    <i class="bi bi-arrow-up-right-circle-fill text-primary me-1"></i>
                    Promoción y Reinscripción Masiva al Ciclo Activo
                </h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <div class="alert alert-info py-2 small mb-3">
                    <i class="bi bi-info-circle-fill me-1"></i>
                    Elige el <strong>Grupo del Ciclo Previo</strong>: se listan únicamente los alumnos que <strong>aún no están inscritos en el ciclo activo</strong> y se sugiere automáticamente el siguiente grado (<strong>1° &rarr; 2°</strong>, <strong>2° &rarr; 3°</strong>, o egreso en <strong>3°</strong>).
                </div>

                <div class="row g-2 mb-3">
                    <div class="col-md-4">
                        <label for="promCicloOrigen" class="form-label small fw-semibold mb-1">Ciclo Previo (Origen)</label>
                        <select class="form-select form-select-sm" id="promCicloOrigen" disabled></select>
                    </div>
                    <div class="col-md-4">
                        <label for="promCicloDestino" class="form-label small fw-semibold mb-1">Ciclo Destino (Activo)</label>
                        <select class="form-select form-select-sm" id="promCicloDestino" disabled></select>
                    </div>
                    <div class="col-md-4">
                        <label for="promGrupoOrigen" class="form-label small fw-semibold mb-1">Grupo en el Ciclo Previo</label>
                        <select class="form-select form-select-sm" id="promGrupoOrigen" required></select>
                    </div>
                </div>

                <div id="wrapDestinoPromocion" class="d-none">
                    <div class="card bg-light border mb-3">
                        <div class="card-body py-2">
                            <div class="row g-2 align-items-end">
                                <div class="col-md-4">
                                    <label for="promAccion" class="form-label small fw-semibold mb-1">Acción para seleccionados</label>
                                    <select id="promAccion" class="form-select form-select-sm">
                                        <option value="PROMOVER">Inscribir en grupo destino (Ciclo Activo)</option>
                                        <option value="EGRESAR">Marcar como Egresados (concluyeron 3°)</option>
                                    </select>
                                </div>
                                <div class="col-md-3" id="wrapPromGradoDest">
                                    <label for="promGradoDestino" class="form-label small fw-semibold mb-1">Grado Destino</label>
                                    <select id="promGradoDestino" class="form-select form-select-sm"></select>
                                </div>
                                <div class="col-md-3" id="wrapPromGrupoDest">
                                    <label for="promGrupoDestino" class="form-label small fw-semibold mb-1">Grupo Destino</label>
                                    <select id="promGrupoDestino" class="form-select form-select-sm"></select>
                                </div>
                                <div class="col-md-2" id="wrapPromFecha">
                                    <label for="promFecha" class="form-label small fw-semibold mb-1">Fecha</label>
                                    <input type="date" id="promFecha" class="form-control form-control-sm" value="<?= date('Y-m-d') ?>">
                                </div>
                            </div>
                        </div>
                    </div>

                    <div id="promOcultosAviso" class="small text-muted mb-2 d-none"></div>

                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <div class="form-check mb-0">
                            <input class="form-check-input" type="checkbox" id="chkPromTodos" checked>
                            <label class="form-check-label small fw-semibold" for="chkPromTodos">
                                Seleccionar / desmarcar todos los pendientes
                            </label>
                        </div>
                        <span class="badge bg-primary" id="promResumenBadge">0 seleccionados</span>
                    </div>

                    <div class="table-responsive border rounded" style="max-height: 260px; overflow-y: auto;">
                        <table class="table table-sm table-hover align-middle mb-0">
                            <thead class="table-light sticky-top">
                                <tr>
                                    <th style="width: 38px;"></th>
                                    <th>CURP</th>
                                    <th>Alumno</th>
                                    <th>Grupo Previo</th>
                                    <th class="text-center">Prom. Ciclo Previo</th>
                                </tr>
                            </thead>
                            <tbody id="tbodyCandidatosProm"></tbody>
                        </table>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-inst" id="btnEjecutarPromocion" disabled>
                    <i class="bi bi-check2-circle me-1"></i> Aplicar a Seleccionados
                </button>
            </div>
        </form>
    </div>
</div>
