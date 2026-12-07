<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

$baseUrl = Validator::escape(BASE_URL);
?>
<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
    <div>
        <h2 class="h4 fw-bold mb-0">Consulta y Control de Asistencias</h2>
        <small class="text-muted">
            <?php if ($isAdmin): ?>
                Consulta por alumno, grupo, fecha o mes; justificación de faltas e importación/exportación Excel
            <?php elseif (!empty($asignacion)): ?>
                Historial de asistencias de tu grupo titular: <strong><?= Validator::escape($asignacion['grado_nombre']) ?> &ldquo;<?= Validator::escape($asignacion['grupo_nombre']) ?>&rdquo;</strong>
            <?php else: ?>
                Sin grupo titular asignado en el ciclo escolar activo
            <?php endif; ?>
        </small>
    </div>

    <div class="d-flex flex-wrap gap-2">
        <button type="button" class="btn btn-outline-success btn-sm" id="btnExportarExcel">
            <i class="bi bi-file-earmark-excel-fill me-1"></i> Exportar Excel
        </button>
        <?php if ($isAdmin): ?>
            <button type="button" class="btn btn-outline-secondary btn-sm" id="btnPlantillaExcel">
                <i class="bi bi-download me-1"></i> Plantilla Excel
            </button>
            <button type="button" class="btn btn-inst btn-sm" id="btnAbrirImportarExcel">
                <i class="bi bi-upload me-1"></i> Importar Excel
            </button>
        <?php endif; ?>
    </div>
</div>

<!-- Tarjetas resumen -->
<div class="row g-2 mb-3">
    <div class="col-6 col-md">
        <div class="card card-inst p-2 text-center">
            <div class="small text-muted">Total</div>
            <div class="h5 fw-bold mb-0" id="kpiTotal">0</div>
        </div>
    </div>
    <div class="col-6 col-md">
        <div class="card card-inst p-2 text-center border-success border-opacity-50">
            <div class="small text-success">Asistencias</div>
            <div class="h5 fw-bold text-success mb-0" id="kpiAsistencias">0</div>
        </div>
    </div>
    <div class="col-6 col-md">
        <div class="card card-inst p-2 text-center border-danger border-opacity-50">
            <div class="small text-danger">Faltas</div>
            <div class="h5 fw-bold text-danger mb-0" id="kpiFaltas">0</div>
        </div>
    </div>
    <div class="col-6 col-md">
        <div class="card card-inst p-2 text-center border-warning border-opacity-50">
            <div class="small text-warning">Retardos</div>
            <div class="h5 fw-bold text-warning mb-0" id="kpiRetardos">0</div>
        </div>
    </div>
    <div class="col-12 col-md">
        <div class="card card-inst p-2 text-center border-info border-opacity-50">
            <div class="small text-info">Justificadas</div>
            <div class="h5 fw-bold text-info mb-0" id="kpiJustificadas">0</div>
        </div>
    </div>
</div>

<!-- Filtros -->
<div class="card card-inst mb-3">
    <div class="card-body py-3">
        <form id="formFiltrosAsistencia" class="row g-2 align-items-end">
            <?php if ($isAdmin): ?>
                <div class="col-sm-6 col-lg-2">
                    <label for="filtroCicloAsist" class="form-label small fw-semibold mb-1">Ciclo</label>
                    <select id="filtroCicloAsist" class="form-select form-select-sm">
                        <option value="">Todos</option>
                    </select>
                </div>
                <div class="col-sm-6 col-lg-2">
                    <label for="filtroGrupoAsist" class="form-label small fw-semibold mb-1">Grupo</label>
                    <select id="filtroGrupoAsist" class="form-select form-select-sm">
                        <option value="">Todos</option>
                    </select>
                </div>
            <?php endif; ?>
            <div class="col-sm-6 col-lg-3">
                <label for="filtroAlumnoAsist" class="form-label small fw-semibold mb-1">Alumno</label>
                <select id="filtroAlumnoAsist" class="form-select form-select-sm">
                    <option value="">Todos los alumnos</option>
                </select>
            </div>
            <div class="col-sm-6 col-lg-2">
                <label for="filtroFechaAsist" class="form-label small fw-semibold mb-1">Fecha exacta</label>
                <input type="date" id="filtroFechaAsist" class="form-control form-control-sm">
            </div>
            <div class="col-sm-6 col-lg-2">
                <label for="filtroMesAsist" class="form-label small fw-semibold mb-1">Mes</label>
                <input type="month" id="filtroMesAsist" class="form-control form-control-sm">
            </div>
            <div class="col-sm-6 col-lg-2">
                <label for="filtroEstadoAsist" class="form-label small fw-semibold mb-1">Estado</label>
                <select id="filtroEstadoAsist" class="form-select form-select-sm">
                    <option value="">Todos</option>
                    <option value="ASISTENCIA">ASISTENCIA</option>
                    <option value="FALTA">FALTA</option>
                    <option value="RETARDO">RETARDO</option>
                    <option value="JUSTIFICADA">JUSTIFICADA</option>
                </select>
            </div>
            <div class="col-12 col-lg-auto d-flex gap-1">
                <button type="submit" class="btn btn-inst btn-sm">
                    <i class="bi bi-funnel-fill me-1"></i> Filtrar
                </button>
                <button type="button" id="btnLimpiarFiltrosAsist" class="btn btn-outline-secondary btn-sm">
                    Limpiar
                </button>
            </div>
        </form>
    </div>
</div>

<!-- Tabla -->
<div class="card card-inst" id="cardTablaAsistencias" data-is-admin="<?= $isAdmin ? '1' : '0' ?>">
    <div class="card-body">
        <div class="table-responsive">
            <table id="tablaAsistencias" class="table table-hover align-middle w-100">
                <thead>
                    <tr>
                        <th>Fecha</th>
                        <th>CURP</th>
                        <th>Alumno</th>
                        <th>Grado / Grupo</th>
                        <th>Estado</th>
                        <th>Detalle / Justificación</th>
                        <?php if ($isAdmin): ?>
                            <th class="text-end">Acción</th>
                        <?php endif; ?>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
    </div>
</div>

<?php if ($isAdmin): ?>
<!-- Modal Justificar Falta (RN-08) -->
<div class="modal fade" id="modalJustificar" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
        <form id="formJustificar" class="modal-content" data-validate-form novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold">Justificar Inasistencia</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="justificarId">
                <div class="mb-3">
                    <label class="form-label small text-muted mb-1">Alumno / Fecha</label>
                    <input type="text" class="form-control bg-light" id="justificarInfo" readonly>
                </div>
                <div class="mb-3">
                    <label for="justificarMotivo" class="form-label fw-semibold">Motivo de Justificación</label>
                    <textarea class="form-control" id="justificarMotivo" data-validate="text-letters" rows="3" minlength="5" maxlength="255" placeholder="Ej. Justificante médico presentado por padre o tutor" required></textarea>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-inst">Confirmar Justificación</button>
            </div>
        </form>
    </div>
</div>

<!-- Modal Importar Excel -->
<div class="modal fade" id="modalImportarExcel" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
        <form id="formImportarExcel" class="modal-content" enctype="multipart/form-data">
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold">Importar Asistencias desde Excel</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <p class="small text-muted">
                    Utiliza la plantilla oficial con columnas: <code>CURP</code>, <code>FECHA</code> (YYYY-MM-DD), <code>ESTADO</code> y <code>MOTIVO_JUSTIFICACION</code>.
                </p>
                <div class="mb-3">
                    <label for="importCiclo" class="form-label fw-semibold">Ciclo Escolar</label>
                    <select class="form-select" id="importCiclo" name="id_ciclo" required disabled></select>
                    <div class="form-text"><i class="bi bi-lock-fill me-1"></i>Los registros se importan al ciclo escolar activo.</div>
                </div>
                <div class="mb-3">
                    <label for="importArchivo" class="form-label fw-semibold">Archivo Excel (.xlsx / .xls)</label>
                    <input type="file" class="form-control" id="importArchivo" name="archivo" accept=".xlsx,.xls" required>
                </div>
                <div id="resultadoImportacion" class="d-none"></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>
                <button type="submit" class="btn btn-inst" id="btnSubirExcel">Importar Archivo</button>
            </div>
        </form>
    </div>
</div>
<?php endif; ?>
