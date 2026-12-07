<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}
?>
<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
    <div>
        <h2 class="h4 fw-bold mb-0">Docentes y Asignaciones Titulares</h2>
        <small class="text-muted">Un docente titular activo por grupo y ciclo escolar (RN-02, RN-03)</small>
    </div>
    <div class="d-flex gap-2">
        <button type="button" class="btn btn-inst" id="btnNuevoDocente">
            <i class="bi bi-person-plus-fill me-1"></i> Nuevo Docente
        </button>
        <button type="button" class="btn btn-accent" id="btnNuevaAsignacion">
            <i class="bi bi-diagram-3-fill me-1"></i> Asignar Grupo
        </button>
    </div>
</div>

<ul class="nav nav-tabs mb-3" id="docentesTabs" role="tablist">
    <li class="nav-item" role="presentation">
        <button class="nav-link active fw-semibold" id="tab-docentes-btn" data-bs-toggle="tab" data-bs-target="#tabDocentes" type="button" role="tab">
            <i class="bi bi-person-badge me-1"></i> Catálogo de Docentes
        </button>
    </li>
    <li class="nav-item" role="presentation">
        <button class="nav-link fw-semibold" id="tab-asignaciones-btn" data-bs-toggle="tab" data-bs-target="#tabAsignaciones" type="button" role="tab">
            <i class="bi bi-link-45deg me-1"></i> Asignaciones por Ciclo
        </button>
    </li>
</ul>

<div class="tab-content">
    <div class="tab-pane fade show active" id="tabDocentes" role="tabpanel">
        <div class="card card-inst">
            <div class="card-body">
                <div class="table-responsive">
                    <table id="tablaDocentes" class="table table-hover align-middle w-100">
                        <thead>
                            <tr>
                                <th>Docente</th>
                                <th>Usuario de Acceso</th>
                                <th>Grupo Titular (Ciclo Activo)</th>
                                <th>Estado</th>
                                <th class="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>

    <div class="tab-pane fade" id="tabAsignaciones" role="tabpanel">
        <div class="card card-inst mb-3">
            <div class="card-body py-3">
                <div class="row g-2 align-items-end">
                    <div class="col-md-4">
                        <label for="filtroCicloAsignacion" class="form-label small fw-semibold mb-1">Filtrar por Ciclo Escolar</label>
                        <select id="filtroCicloAsignacion" class="form-select form-select-sm">
                            <option value="">Todos los ciclos</option>
                        </select>
                    </div>
                </div>
            </div>
        </div>

        <div class="card card-inst">
            <div class="card-body">
                <div class="table-responsive">
                    <table id="tablaAsignaciones" class="table table-hover align-middle w-100">
                        <thead>
                            <tr>
                                <th>Ciclo Escolar</th>
                                <th>Docente Titular</th>
                                <th>Grado y Grupo</th>
                                <th>Estado</th>
                                <th class="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Modal Docente (RN-02: solo nombres y apellidos) -->
<div class="modal fade" id="modalDocente" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
        <form id="formDocente" class="modal-content" data-validate-form novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold" id="modalDocenteTitle">Nuevo Docente</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="docenteId">
                <div class="mb-3">
                    <label for="docenteNombre" class="form-label fw-semibold">Nombre(s)</label>
                    <input type="text" class="form-control" id="docenteNombre" data-validate="letters" minlength="2" maxlength="80" placeholder="Solo letras" required>
                </div>
                <div class="mb-3">
                    <label for="docentePaterno" class="form-label fw-semibold">Apellido Paterno</label>
                    <input type="text" class="form-control" id="docentePaterno" data-validate="letters" minlength="2" maxlength="80" placeholder="Solo letras" required>
                </div>
                <div class="mb-3">
                    <label for="docenteMaterno" class="form-label fw-semibold">Apellido Materno</label>
                    <input type="text" class="form-control" id="docenteMaterno" data-validate="letters" minlength="2" maxlength="80" placeholder="Solo letras" required>
                </div>
                <div class="form-check form-switch d-none" id="docenteActivoWrap">
                    <input class="form-check-input" type="checkbox" id="docenteActivo" checked>
                    <label class="form-check-label" for="docenteActivo">Docente activo</label>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-inst">Guardar</button>
            </div>
        </form>
    </div>
</div>

<!-- Modal Crear Cuenta de Acceso para Docente -->
<div class="modal fade" id="modalCuentaDocente" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
        <form id="formCuentaDocente" class="modal-content" data-validate-form novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold">Crear Cuenta de Acceso</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="cuentaDocenteId">
                <p class="small text-muted mb-3">Docente: <strong id="cuentaDocenteNombre"></strong></p>
                <div class="mb-3">
                    <label for="cuentaUsername" class="form-label fw-semibold">Nombre de Usuario</label>
                    <input type="text" class="form-control" id="cuentaUsername" minlength="4" maxlength="30" placeholder="Ej. docente4" required>
                </div>
                <div class="mb-3">
                    <label for="cuentaPassword" class="form-label fw-semibold">Contraseña Inicial</label>
                    <input type="password" class="form-control" id="cuentaPassword" minlength="6" placeholder="Mínimo 6 caracteres" required>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-inst">Crear Usuario</button>
            </div>
        </form>
    </div>
</div>

<!-- Modal Asignación Titular (RN-03) -->
<div class="modal fade" id="modalAsignacion" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
        <form id="formAsignacion" class="modal-content" data-validate-form novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold">Asignar Docente Titular a Grupo</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <div class="mb-3">
                    <label for="asignacionCiclo" class="form-label fw-semibold">Ciclo Escolar</label>
                    <select class="form-select" id="asignacionCiclo" required disabled></select>
                    <div class="form-text"><i class="bi bi-lock-fill me-1"></i>La asignación se registra en el ciclo escolar activo.</div>
                </div>
                <div class="mb-3">
                    <label for="asignacionDocente" class="form-label fw-semibold">Docente</label>
                    <select class="form-select" id="asignacionDocente" required></select>
                </div>
                <div class="mb-3">
                    <label for="asignacionGrupo" class="form-label fw-semibold">Grado y Grupo</label>
                    <select class="form-select" id="asignacionGrupo" required></select>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-accent">Asignar Grupo</button>
            </div>
        </form>
    </div>
</div>
