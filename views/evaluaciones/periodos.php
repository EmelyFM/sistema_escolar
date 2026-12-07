<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}
?>
<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
    <div>
        <h2 class="h4 fw-bold mb-0">Períodos de Evaluación</h2>
        <small class="text-muted">Los períodos mantienen su nombre en cada nuevo ciclo activo; configura aquí sus fechas de vigencia y estado (RN-09)</small>
    </div>
</div>

<div class="card card-inst mb-3">
    <div class="card-body py-3">
        <div class="row g-2 align-items-center">
            <div class="col-md-4">
                <label for="filtroCicloPeriodo" class="form-label small fw-semibold mb-1">Ciclo Escolar Vigente</label>
                <select id="filtroCicloPeriodo" class="form-select form-select-sm" disabled></select>
            </div>
            <div class="col-md-8">
                <div class="small text-muted mt-md-3">
                    <i class="bi bi-lock-fill me-1"></i>
                    Vista fija en el <strong>ciclo escolar activo</strong>. En cada ciclo nuevo se conservan los nombres de los períodos, las actividades inician en <strong>0</strong> y únicamente se definen las fechas de inicio/fin y su estado.
                </div>
            </div>
        </div>
    </div>
</div>

<div class="card card-inst">
    <div class="card-body">
        <div class="table-responsive">
            <table id="tablaPeriodos" class="table table-hover align-middle w-100">
                <thead>
                    <tr>
                        <th>Ciclo</th>
                        <th>#</th>
                        <th>Nombre del Período</th>
                        <th>Fecha Inicio</th>
                        <th>Fecha Fin</th>
                        <th>Actividades</th>
                        <th>Estado / Vigencia Hoy</th>
                        <th class="text-end">Acciones</th>
                    </tr>
                </thead>
                <tbody></tbody>
            </table>
        </div>
    </div>
</div>

<div class="modal fade" id="modalPeriodo" tabindex="-1" aria-hidden="true">
    <div class="modal-dialog">
        <form id="formPeriodo" class="modal-content" data-validate-form novalidate>
            <div class="modal-header bg-light">
                <h5 class="modal-title fw-semibold" id="modalPeriodoTitle">Configurar Fechas y Vigencia</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body">
                <input type="hidden" id="periodoId">
                <div class="mb-3" id="wrapPeriodoCiclo">
                    <label for="periodoCiclo" class="form-label fw-semibold">Ciclo Escolar</label>
                    <select class="form-select" id="periodoCiclo" disabled></select>
                </div>
                <div class="row g-2 mb-3">
                    <div class="col-md-4">
                        <label for="periodoNumero" class="form-label fw-semibold">Número</label>
                        <input type="text" class="form-control bg-light" id="periodoNumero" readonly>
                    </div>
                    <div class="col-md-8">
                        <label for="periodoNombre" class="form-label fw-semibold">Nombre del Período</label>
                        <input type="text" class="form-control bg-light" id="periodoNombre" readonly>
                    </div>
                    <div class="col-12">
                        <div class="form-text"><i class="bi bi-lock-fill me-1"></i>El número y nombre del período se mantienen fijos en todos los ciclos escolares.</div>
                    </div>
                </div>
                <div class="row g-2 mb-3">
                    <div class="col-md-6">
                        <label for="periodoInicio" class="form-label fw-semibold">Fecha Inicio</label>
                        <input type="date" class="form-control" id="periodoInicio" required>
                    </div>
                    <div class="col-md-6">
                        <label for="periodoFin" class="form-label fw-semibold">Fecha Fin</label>
                        <input type="date" class="form-control" id="periodoFin" required>
                    </div>
                </div>
                <div class="form-check form-switch">
                    <input class="form-check-input" type="checkbox" id="periodoActivo" checked>
                    <label class="form-check-label" for="periodoActivo">Período autorizado (abierto para captura en sus fechas)</label>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
                <button type="submit" class="btn btn-inst">Guardar Fechas y Estado</button>
            </div>
        </form>
    </div>
</div>
