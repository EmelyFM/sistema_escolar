<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}
?>
<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
    <div>
        <h2 class="h4 fw-bold mb-0">Incidencias Escolares</h2>
        <small class="text-muted">Registro exclusivo de Dirección en modalidades Alumno-Docente y Alumno-Alumno (RF-09, RN-10)</small>
    </div>
    <button type="button" class="btn btn-inst" id="btnNuevaIncidencia">
        <i class="bi bi-plus-circle me-1"></i> Registrar Incidencia
    </button>
</div>

<div class="card card-inst mb-3">
    <div class="card-body py-3">
        <div class="row g-2 align-items-end">
            <div class="col-md-4">
                <label for="filtroCicloInc" class="form-label small fw-semibold mb-1">Ciclo Escolar</label>
                <select id="filtroCicloInc" class="form-select form-select-sm">
                    <option value="">Todos los ciclos</option>
                </select>
            </div>
            <div class="col-md-4">
                <label for="filtroModalidadInc" class="form-label small fw-semibold mb-1">Modalidad</label>
                <select id="filtroModalidadInc" class="form-select form-select-sm">
                    <option value="">Todas</option>
                    <option value="ALUMNO_DOCENTE">Alumno - Docente</option>
                    <option value="ALUMNO_ALUMNO">Alumno - Alumno</option>
                </select>
            </div>
            <div class="col-md-4">
                <label for="filtroEstadoInc" class="form-label small fw-semibold mb-1">Estado</label>
                <select id="filtroEstadoInc" class="form-select form-select-sm">
                    <option value="">Todos</option>
                    <option value="ABIERTA">ABIERTA</option>
                    <option value="EN_SEGUIMIENTO">EN SEGUIMIENTO</option>
                    <option value="CERRADA">CERRADA</option>
                </select>
            </div>
        </div>
    </div>
</div>

<div class="card card-inst">
    <div class="card-body">
        <div class="table-responsive">
            <table id="tablaIncidencias" class="table table-hover align-middle w-100">
                <thead>
                    <tr>
                        <th>Fecha</th>
                        <th>Modalidad</th>
                        <th>Participantes</th>
                        <th>Descripción</th>
                        <th>Estado</th>
                        <th class="text-end">Acciones</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
    </div>
</div>

<!-- Modal Registro / Edición de Incidencia -->
<div class="modal fade" id="modalIncidencia" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-lg">
        <form id="formIncidencia" class="modal-content" data-validate-form novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold" id="modalIncidenciaTitle">Registrar Incidencia Escolar</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="incId">

                <div class="row g-2 mb-3">
                    <div class="col-md-4">
                        <label for="incCiclo" class="form-label fw-semibold">Ciclo Escolar</label>
                        <select class="form-select" id="incCiclo" required disabled></select>
                        <div class="form-text"><i class="bi bi-lock-fill me-1"></i>Se asigna automáticamente el ciclo escolar activo.</div>
                    </div>
                    <div class="col-md-4">
                        <label for="incModalidad" class="form-label fw-semibold">Modalidad</label>
                        <select class="form-select" id="incModalidad" required>
                            <option value="ALUMNO_ALUMNO">Alumno - Alumno</option>
                            <option value="ALUMNO_DOCENTE">Alumno - Docente</option>
                        </select>
                    </div>
                    <div class="col-md-4">
                        <label for="incFecha" class="form-label fw-semibold">Fecha</label>
                        <input type="date" class="form-control" id="incFecha" value="<?= date('Y-m-d') ?>" required>
                    </div>
                </div>

                <div class="row g-2 mb-3">
                    <div class="col-md-6" id="wrapIncAlumnos">
                        <label for="incAlumnos" class="form-label fw-semibold" id="lblIncAlumnos">Alumnos Participantes (mínimo 2)</label>
                        <select class="form-select" id="incAlumnos" multiple size="4" data-min-select="2" required></select>
                        <small class="text-muted">Mantén presionado Ctrl para seleccionar varios.</small>
                    </div>
                    <div class="col-md-6 d-none" id="wrapIncDocentes">
                        <label for="incDocentes" class="form-label fw-semibold">Docente(s) Participante(s)</label>
                        <select class="form-select" id="incDocentes" multiple size="4" data-min-select="1"></select>
                        <small class="text-muted">Requerido en modalidad Alumno - Docente.</small>
                    </div>
                </div>

                <div class="mb-3">
                    <label for="incDescripcion" class="form-label fw-semibold">Descripción de los Hechos</label>
                    <textarea class="form-control" id="incDescripcion" data-validate="text-letters" minlength="5" rows="2" required></textarea>
                </div>

                <div class="row g-2 mb-3">
                    <div class="col-md-6">
                        <label for="incAcuerdos" class="form-label fw-semibold">Acuerdos</label>
                        <textarea class="form-control" id="incAcuerdos" data-validate="text-letters" minlength="5" rows="2" required></textarea>
                    </div>
                    <div class="col-md-6">
                        <label for="incCompromisos" class="form-label fw-semibold">Compromisos</label>
                        <textarea class="form-control" id="incCompromisos" data-validate="text-letters" minlength="5" rows="2" required></textarea>
                    </div>
                </div>

                <div class="row g-2">
                    <div class="col-md-8">
                        <label for="incSeguimiento" class="form-label fw-semibold">Seguimiento</label>
                        <textarea class="form-control" id="incSeguimiento" rows="2" placeholder="Avances o notas de seguimiento..."></textarea>
                    </div>
                    <div class="col-md-4">
                        <label for="incEstado" class="form-label fw-semibold">Estado</label>
                        <select class="form-select" id="incEstado" required>
                            <option value="ABIERTA">ABIERTA</option>
                            <option value="EN_SEGUIMIENTO">EN SEGUIMIENTO</option>
                            <option value="CERRADA">CERRADA</option>
                        </select>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-inst">Guardar Incidencia</button>
            </div>
        </form>
    </div>
</div>

<!-- Modal Detalle -->
<div class="modal fade" id="modalDetalleInc" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog modal-lg">
        <div class="modal-content">
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold">Detalle de Incidencia</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body" id="bodyDetalleInc"></div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>
            </div>
        </div>
    </div>
</div>
