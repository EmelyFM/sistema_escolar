<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Controlador del catálogo de ciclos escolares (RN-06).
 */
final class CicloEscolarController extends Controller
{
    private CicloEscolarModel $model;
    private EvaluacionModel $evaluacionModel;

    public function __construct()
    {
        $this->model = new CicloEscolarModel();
        $this->evaluacionModel = new EvaluacionModel();
    }

    public function index(): void
    {
        $this->requireRole('ADMIN');

        $this->render('ciclos/index', [
            'pageTitle'   => 'Ciclos Escolares',
            'activeRoute' => 'ciclos/index',
            'pageScripts' => ['public/js/modules/ciclos.js'],
        ]);
    }

    public function list(): void
    {
        $this->requireMethod('GET');
        $this->requireRole(['ADMIN', 'DOCENTE']);

        $items = $this->model->getAll();
        $this->jsonSuccess('Ciclos escolares obtenidos correctamente.', ['items' => $items]);
    }

    public function store(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $nombre = Validator::cleanString($payload['nombre'] ?? '');
        $fechaInicio = trim((string) ($payload['fecha_inicio'] ?? ''));
        $fechaFin = trim((string) ($payload['fecha_fin'] ?? ''));
        $activo = isset($payload['activo']) ? (int) (bool) $payload['activo'] : 0;

        if (!Validator::isValidCicloNombre($nombre)) {
            $this->jsonError('El nombre del ciclo escolar debe tener formato YYYY-YYYY (ej. 2026-2027) con año final mayor al inicial.', 422);
        }
        if (!Validator::isValidDate($fechaInicio) || !Validator::isValidDate($fechaFin)) {
            $this->jsonError('Fecha de inicio y fecha de fin válidas son obligatorias.', 422);
        }

        if ($fechaFin <= $fechaInicio) {
            $this->jsonError('La fecha de fin debe ser posterior a la fecha de inicio.', 422);
        }

        if ($this->model->existsNombre($nombre)) {
            $this->jsonError('Ya existe un ciclo escolar con ese nombre.', 409);
        }

        $id = $this->model->create($nombre, $fechaInicio, $fechaFin, $activo);
        if ($activo === 1) {
            $this->evaluacionModel->ensurePeriodosCiclo($id);
        }
        $this->jsonSuccess('Ciclo escolar registrado correctamente.', ['id_ciclo' => $id], 201);
    }

    public function update(): void
    {
        $this->requireMethod(['PUT', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_ciclo'] ?? 0);
        $nombre = Validator::cleanString($payload['nombre'] ?? '');
        $fechaInicio = trim((string) ($payload['fecha_inicio'] ?? ''));
        $fechaFin = trim((string) ($payload['fecha_fin'] ?? ''));
        $activo = isset($payload['activo']) ? (int) (bool) $payload['activo'] : 0;

        if ($id <= 0 || !$this->model->findById($id)) {
            $this->jsonError('El ciclo escolar especificado no existe.', 404);
        }

        if (!Validator::isValidCicloNombre($nombre)) {
            $this->jsonError('El nombre del ciclo escolar debe tener formato YYYY-YYYY (ej. 2026-2027) con año final mayor al inicial.', 422);
        }
        if (!Validator::isValidDate($fechaInicio) || !Validator::isValidDate($fechaFin)) {
            $this->jsonError('Fecha de inicio y fecha de fin válidas son obligatorias.', 422);
        }

        if ($fechaFin <= $fechaInicio) {
            $this->jsonError('La fecha de fin debe ser posterior a la fecha de inicio.', 422);
        }

        if ($this->model->existsNombre($nombre, $id)) {
            $this->jsonError('Otro ciclo escolar ya utiliza ese nombre.', 409);
        }

        $this->model->update($id, $nombre, $fechaInicio, $fechaFin, $activo);
        if ($activo === 1) {
            $this->evaluacionModel->ensurePeriodosCiclo($id);
        }
        $this->jsonSuccess('Ciclo escolar actualizado correctamente.');
    }

    public function activar(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_ciclo'] ?? 0);
        $ciclo = $this->model->findById($id);

        if ($id <= 0 || !$ciclo) {
            $this->jsonError('El ciclo escolar especificado no existe.', 404);
        }

        $this->model->activar($id);
        $this->evaluacionModel->ensurePeriodosCiclo($id);
        $this->jsonSuccess('Ciclo escolar activado correctamente.', ['ciclo' => $this->model->findById($id)]);
    }

    public function delete(): void
    {
        $this->requireMethod(['DELETE', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_ciclo'] ?? 0);
        $ciclo = $this->model->findById($id);

        if ($id <= 0 || !$ciclo) {
            $this->jsonError('El ciclo escolar especificado no existe.', 404);
        }

        if ((int) $ciclo['activo'] === 1) {
            $this->jsonError('No puedes eliminar el ciclo escolar actualmente activo.', 409);
        }

        if ($this->model->hasDependencies($id)) {
            $this->jsonError('No se puede eliminar el ciclo porque tiene inscripciones, asignaciones, períodos o incidencias asociadas.', 409);
        }

        $this->model->delete($id);
        $this->jsonSuccess('Ciclo escolar eliminado correctamente.');
    }
}
