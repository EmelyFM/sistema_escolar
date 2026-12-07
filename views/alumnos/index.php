<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}
?>
<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
    <div>
        <h2 class="h4 fw-bold mb-0">Gestión de Alumnos</h2>
        <small class="text-muted">Registro institucional único por CURP de 18 caracteres sin duplicidad entre ciclos (RN-01, RN-02)</small>
    </div>
    <div class="d-flex flex-wrap gap-2">
        <button type="button" class="btn btn-outline-success" id="btnImportarAlumnosExcel">
            <i class="bi bi-file-earmark-spreadsheet-fill me-1"></i> Importar Excel (Nuevo Ingreso)
        </button>
        <button type="button" class="btn btn-inst" id="btnNuevoAlumno">
            <i class="bi bi-person-plus-fill me-1"></i> Nuevo Alumno
        </button>
    </div>
</div>

<div class="card card-inst">
    <div class="card-body">
        <div class="table-responsive">
            <table id="tablaAlumnos" class="table table-hover align-middle w-100">
                <thead>
                    <tr>
                        <th>CURP</th>
                        <th>Nombre Completo</th>
                        <th>Grupo Actual (Ciclo Activo)</th>
                        <th>Estado</th>
                        <th class="text-end">Acciones</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
    </div>
</div>

<!-- Modal Nuevo / Editar Alumno -->
<div class="modal fade" id="modalAlumno" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
        <form id="formAlumno" class="modal-content" data-validate-form novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold" id="modalAlumnoTitle">Nuevo Alumno</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="alumnoId">
                <div class="mb-3">
                    <div class="d-flex justify-content-between">
                        <label for="alumnoCurp" class="form-label fw-semibold">CURP</label>
                        <small id="curpCounter" class="text-muted">0 / 18</small>
                    </div>
                    <input
                        type="text"
                        class="form-control text-uppercase font-monospace"
                        id="alumnoCurp"
                        data-validate="curp"
                        minlength="18"
                        maxlength="18"
                        placeholder="18 caracteres alfanuméricos"
                        required
                    >
                </div>
                <div class="mb-3">
                    <label for="alumnoNombre" class="form-label fw-semibold">Nombre(s)</label>
                    <input type="text" class="form-control" id="alumnoNombre" data-validate="letters" minlength="2" maxlength="80" placeholder="Solo letras" required>
                </div>
                <div class="row g-2 mb-3">
                    <div class="col-md-6">
                        <label for="alumnoPaterno" class="form-label fw-semibold">Apellido Paterno</label>
                        <input type="text" class="form-control" id="alumnoPaterno" data-validate="letters" minlength="2" maxlength="80" placeholder="Solo letras" required>
                    </div>
                    <div class="col-md-6">
                        <label for="alumnoMaterno" class="form-label fw-semibold">Apellido Materno</label>
                        <input type="text" class="form-control" id="alumnoMaterno" data-validate="letters" minlength="2" maxlength="80" placeholder="Solo letras" required>
                    </div>
                </div>

                <div class="border-top pt-3 mt-2" id="alumnoGrupoDirectoWrap">
                    <label for="alumnoGrupoDirecto" class="form-label fw-semibold">
                        Inscribir de una vez a un grupo <span class="text-muted fw-normal">(opcional)</span>
                    </label>
                    <select class="form-select" id="alumnoGrupoDirecto">
                        <option value="">Sin grupo por ahora (solo registrar en padrón)</option>
                    </select>
                    <div class="form-text"><i class="bi bi-lock-fill me-1"></i>Si eliges un grupo, quedará inscrito automáticamente en el ciclo escolar activo.</div>
                </div>

                <div class="form-check form-switch d-none mt-2" id="alumnoActivoWrap">
                    <input class="form-check-input" type="checkbox" id="alumnoActivo" checked>
                    <label class="form-check-label" for="alumnoActivo">Alumno activo</label>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-inst">Guardar</button>
            </div>
        </form>
    </div>
</div>

<!-- Modal Importar Alumnos por Excel con Inscripción Directa -->
<div class="modal fade" id="modalImportarAlumnos" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
        <form id="formImportarAlumnos" class="modal-content" enctype="multipart/form-data" novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold">
                    <i class="bi bi-file-earmark-spreadsheet-fill text-success me-1"></i>
                    Importar Alumnos desde Excel
                </h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <div class="d-flex justify-content-between align-items-center bg-light border rounded p-2 mb-3">
                    <small class="text-muted">Columnas: <code>CURP, NOMBRE, APELLIDO_PATERNO, APELLIDO_MATERNO, GRADO, GRUPO</code></small>
                    <button type="button" class="btn btn-outline-primary btn-sm text-nowrap ms-2" id="btnPlantillaAlumnosExcel">
                        <i class="bi bi-download me-1"></i> Plantilla
                    </button>
                </div>

                <div class="mb-3">
                    <label for="importAlumnoCiclo" class="form-label fw-semibold">Ciclo Escolar</label>
                    <select class="form-select" id="importAlumnoCiclo" disabled></select>
                    <div class="form-text"><i class="bi bi-lock-fill me-1"></i>Si la CURP ya existe no se duplica el alumno; solo se inscribe al ciclo escolar activo.</div>
                </div>

                <div class="mb-3">
                    <label for="importAlumnoGrupoDefault" class="form-label fw-semibold">
                        Grupo para filas sin columna Grado/Grupo <span class="text-muted fw-normal">(opcional)</span>
                    </label>
                    <select class="form-select" id="importAlumnoGrupoDefault" name="id_grupo_default">
                        <option value="">Usar columnas GRADO y GRUPO del archivo Excel</option>
                    </select>
                </div>

                <div class="mb-2">
                    <label for="importAlumnoArchivo" class="form-label fw-semibold">Archivo Excel (.xlsx o .xls)</label>
                    <input type="file" class="form-control" id="importAlumnoArchivo" name="archivo" accept=".xlsx,.xls" required>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-success" id="btnSubirAlumnosExcel">
                    <i class="bi bi-upload me-1"></i> Importar e Inscribir
                </button>
            </div>
        </form>
    </div>
</div>
