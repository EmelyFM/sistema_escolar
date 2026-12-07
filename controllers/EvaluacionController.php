<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Controlador de períodos de evaluación (Admin) y actividades académicas (Docente) (RN-05, RN-09).
 */
final class EvaluacionController extends Controller
{
    private EvaluacionModel $model;
    private CicloEscolarModel $cicloModel;
    private DocenteModel $docenteModel;
    private MateriaModel $materiaModel;

    public function __construct()
    {
        $this->model = new EvaluacionModel();
        $this->cicloModel = new CicloEscolarModel();
        $this->docenteModel = new DocenteModel();
        $this->materiaModel = new MateriaModel();
    }

    public function periodosView(): void
    {
        $this->requireRole('ADMIN');

        $this->render('evaluaciones/periodos', [
            'pageTitle'   => 'Períodos de Evaluación',
            'activeRoute' => 'evaluaciones/periodos',
            'pageScripts' => ['public/js/modules/evaluaciones.js'],
        ]);
    }

    public function listPeriodos(): void
    {
        $this->requireMethod('GET');
        $this->requireRole(['ADMIN', 'DOCENTE']);

        $cicloActivo = $this->cicloModel->getActivo();
        $idCicloActivo = $cicloActivo ? (int) $cicloActivo['id_ciclo'] : null;

        if ($idCicloActivo !== null) {
            $this->model->ensurePeriodosCiclo($idCicloActivo);
        }

        $soloCicloActivo = isset($_GET['solo_ciclo_activo']) && $_GET['solo_ciclo_activo'] === '1';

        if ($soloCicloActivo) {
            $idCiclo = $this->requireCicloActivoId();
        } else {
            $idCiclo = isset($_GET['id_ciclo']) && Validator::isPositiveInt($_GET['id_ciclo'])
                ? (int) $_GET['id_ciclo']
                : null;

            if (Auth::isDocente() && $idCiclo === null) {
                $idCiclo = $idCicloActivo ?? -1;
            }
        }

        $items = $this->model->getPeriodos($idCiclo);
        $this->jsonSuccess('Períodos obtenidos correctamente.', [
            'items'        => $items,
            'ciclo_activo' => $cicloActivo,
        ]);
    }

    public function storePeriodo(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        // El ciclo no se elige: los períodos nuevos pertenecen al ciclo escolar activo
        $idCiclo = $this->requireCicloActivoId();
        $numeroRaw = $payload['numero_periodo'] ?? '';
        $nombre = Validator::cleanString($payload['nombre'] ?? '');
        $fechaInicio = trim((string) ($payload['fecha_inicio'] ?? ''));
        $fechaFin = trim((string) ($payload['fecha_fin'] ?? ''));
        $activo = isset($payload['activo']) ? (int) (bool) $payload['activo'] : 1;

        if ($idCiclo <= 0 || !$this->cicloModel->findById($idCiclo)) {
            $this->jsonError('Selecciona un ciclo escolar válido.', 422);
        }
        if (!Validator::isOnlyDigitsInRange($numeroRaw, 1, 6)) {
            $this->jsonError('El número de período debe ser un número entero entre 1 y 6.', 422);
        }
        $numero = (int) $numeroRaw;

        if (!Validator::isValidDescriptiveText($nombre, 3, 60)) {
            $this->jsonError('El nombre del período debe contener letras (ej. Trimestre 1) y entre 3 y 60 caracteres.', 422);
        }
        if (!Validator::isValidDate($fechaInicio) || !Validator::isValidDate($fechaFin) || $fechaFin < $fechaInicio) {
            $this->jsonError('Verifica que las fechas del período sean válidas y coherentes.', 422);
        }
        if ($this->model->existsNumeroPeriodo($idCiclo, $numero)) {
            $this->jsonError('Ya existe ese número de período en el ciclo seleccionado.', 409);
        }

        $id = $this->model->createPeriodo($idCiclo, $numero, $nombre, $fechaInicio, $fechaFin, $activo);
        $this->jsonSuccess('Período de evaluación registrado correctamente.', ['id_periodo' => $id], 201);
    }

    public function updatePeriodo(): void
    {
        $this->requireMethod(['PUT', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_periodo'] ?? 0);
        $fechaInicio = trim((string) ($payload['fecha_inicio'] ?? ''));
        $fechaFin = trim((string) ($payload['fecha_fin'] ?? ''));
        $activo = isset($payload['activo']) ? (int) (bool) $payload['activo'] : 1;

        $idCicloActivo = $this->requireCicloActivoId();
        $actual = $id > 0 ? $this->model->findPeriodoById($id) : null;
        if (!$actual) {
            $this->jsonError('El período de evaluación especificado no existe.', 404);
        }
        if ((int) $actual['id_ciclo'] !== $idCicloActivo) {
            $this->jsonError('Solo se pueden modificar las fechas y estado de los períodos del ciclo escolar activo.', 422);
        }

        // El número y nombre del período se mantienen fijos en cada ciclo
        $numero = (int) $actual['numero_periodo'];
        $nombre = (string) $actual['nombre'];

        if (!Validator::isValidDate($fechaInicio)
            || !Validator::isValidDate($fechaFin)
            || $fechaInicio < '2000-01-01'
            || $fechaFin < $fechaInicio
        ) {
            $this->jsonError('Ingresa una fecha de inicio y una fecha de fin válidas y coherentes.', 422);
        }

        $this->model->updatePeriodo($id, $numero, $nombre, $fechaInicio, $fechaFin, $activo);
        $this->jsonSuccess('Fechas y estado del período actualizados correctamente.');
    }

    public function deletePeriodo(): void
    {
        $this->requireMethod(['DELETE', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_periodo'] ?? 0);

        if ($id <= 0 || !$this->model->findPeriodoById($id)) {
            $this->jsonError('El período de evaluación especificado no existe.', 404);
        }
        if ($this->model->periodoHasDependencies($id)) {
            $this->jsonError('No se puede eliminar el período porque tiene actividades académicas registradas.', 409);
        }

        $this->model->deletePeriodo($id);
        $this->jsonSuccess('Período de evaluación eliminado correctamente.');
    }

    public function actividadesView(): void
    {
        $this->requireRole('DOCENTE');

        $idDocente = Auth::idDocente();
        $asignacion = $idDocente ? $this->docenteModel->getAsignacionActivaByDocente($idDocente) : null;

        $this->render('evaluaciones/actividades', [
            'pageTitle'   => 'Actividades Académicas',
            'activeRoute' => 'evaluaciones/actividades',
            'asignacion'  => $asignacion,
            'pageScripts' => ['public/js/modules/evaluaciones.js'],
        ]);
    }

    public function listActividades(): void
    {
        $this->requireMethod('GET');
        $this->requireRole(['ADMIN', 'DOCENTE']);

        $filters = [];
        if (!empty($_GET['id_materia']) && Validator::isPositiveInt($_GET['id_materia'])) {
            $filters['id_materia'] = (int) $_GET['id_materia'];
        }
        if (!empty($_GET['id_periodo']) && Validator::isPositiveInt($_GET['id_periodo'])) {
            $filters['id_periodo'] = (int) $_GET['id_periodo'];
        }

        if (Auth::isDocente()) {
            $idDocente = Auth::idDocente();
            $asignacion = $idDocente ? $this->docenteModel->getAsignacionActivaByDocente($idDocente) : null;
            if (!$asignacion) {
                $this->jsonSuccess('Sin grupo titular asignado.', ['items' => [], 'asignacion' => null]);
            }
            $filters['id_asignacion'] = (int) $asignacion['id_asignacion'];
        } else {
            if (!empty($_GET['id_grupo']) && Validator::isPositiveInt($_GET['id_grupo'])) {
                $filters['id_grupo'] = (int) $_GET['id_grupo'];
            }
            if (!empty($_GET['id_ciclo']) && Validator::isPositiveInt($_GET['id_ciclo'])) {
                $filters['id_ciclo'] = (int) $_GET['id_ciclo'];
            }
        }

        $items = $this->model->getActividades($filters);
        $this->jsonSuccess('Actividades obtenidas correctamente.', ['items' => $items]);
    }

    public function storeActividad(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('DOCENTE');
        $this->verifyCsrf();

        $idDocente = Auth::idDocente();
        $asignacion = $idDocente ? $this->docenteModel->getAsignacionActivaByDocente($idDocente) : null;
        if (!$asignacion) {
            $this->jsonError('No tienes un grupo titular asignado en el ciclo activo.', 403);
        }

        $payload = $this->getPayload();
        $idMateria = (int) ($payload['id_materia'] ?? 0);
        $idPeriodo = (int) ($payload['id_periodo'] ?? 0);
        $tipo = strtoupper(trim((string) ($payload['tipo'] ?? '')));
        $titulo = Validator::cleanString($payload['titulo'] ?? '');
        $descripcion = Validator::cleanString($payload['descripcion'] ?? '');
        $ponderacionRaw = $payload['ponderacion'] ?? '';
        $fechaEntrega = trim((string) ($payload['fecha_entrega'] ?? ''));

        // RN-05: La materia debe corresponder al grado del grupo titular del docente
        $materia = $idMateria > 0 ? $this->materiaModel->findById($idMateria) : null;
        if (!$materia || (int) $materia['id_grado'] !== (int) $asignacion['id_grado']) {
            $this->jsonError('La materia seleccionada no corresponde al grado de tu grupo titular (RN-05).', 403);
        }

        // RN-09: Solo capturar dentro de períodos de evaluación autorizados
        $validacionPeriodo = $this->model->validarPeriodoAutorizado($idPeriodo);
        if (!$validacionPeriodo['autorizado']) {
            $this->jsonError($validacionPeriodo['motivo'], 403);
        }

        if (!in_array($tipo, ['ACTIVIDAD', 'TAREA', 'EXAMEN'], true)) {
            $this->jsonError('Selecciona un tipo de evaluación válido (ACTIVIDAD, TAREA o EXAMEN).', 422);
        }
        if (!Validator::isValidDescriptiveText($titulo, 3, 120)) {
            $this->jsonError('El título de la actividad es obligatorio y debe contener letras (entre 3 y 120 caracteres).', 422);
        }
        if (!Validator::isDecimalInRange($ponderacionRaw, 0.0, 100.0)) {
            $this->jsonError('La ponderación debe ser numérica entre 0 y 100.', 422);
        }
        $ponderacion = (float) $ponderacionRaw;
        if (!Validator::isValidDate($fechaEntrega)) {
            $this->jsonError('La fecha de entrega no es válida.', 422);
        }

        $id = $this->model->createActividad([
            'id_asignacion' => (int) $asignacion['id_asignacion'],
            'id_materia'    => $idMateria,
            'id_periodo'    => $idPeriodo,
            'tipo'          => $tipo,
            'titulo'        => $titulo,
            'descripcion'   => $descripcion !== '' ? $descripcion : null,
            'ponderacion'   => round($ponderacion, 2),
            'fecha_entrega' => $fechaEntrega,
        ]);

        $this->jsonSuccess('Actividad académica registrada correctamente.', ['id_actividad' => $id], 201);
    }

    public function updateActividad(): void
    {
        $this->requireMethod(['PUT', 'POST']);
        $this->requireRole('DOCENTE');
        $this->verifyCsrf();

        $idDocente = Auth::idDocente();
        $asignacion = $idDocente ? $this->docenteModel->getAsignacionActivaByDocente($idDocente) : null;
        if (!$asignacion) {
            $this->jsonError('No tienes un grupo titular asignado.', 403);
        }

        $payload = $this->getPayload();
        $idActividad = (int) ($payload['id_actividad'] ?? 0);
        $actual = $idActividad > 0 ? $this->model->findActividadById($idActividad) : null;
        if (!$actual) {
            $this->jsonError('La actividad especificada no existe.', 404);
        }
        if ((int) $actual['id_asignacion'] !== (int) $asignacion['id_asignacion']) {
            $this->jsonError('No tienes permiso para modificar actividades de otro grupo.', 403);
        }

        // RN-09: Validar tanto período actual de la actividad como el nuevo período destino
        $valActual = $this->model->validarPeriodoAutorizado((int) $actual['id_periodo']);
        if (!$valActual['autorizado']) {
            $this->jsonError($valActual['motivo'], 403);
        }

        $idMateria = (int) ($payload['id_materia'] ?? 0);
        $idPeriodo = (int) ($payload['id_periodo'] ?? 0);
        $tipo = strtoupper(trim((string) ($payload['tipo'] ?? '')));
        $titulo = Validator::cleanString($payload['titulo'] ?? '');
        $descripcion = Validator::cleanString($payload['descripcion'] ?? '');
        $ponderacionRaw = $payload['ponderacion'] ?? '';
        $fechaEntrega = trim((string) ($payload['fecha_entrega'] ?? ''));

        $materia = $idMateria > 0 ? $this->materiaModel->findById($idMateria) : null;
        if (!$materia || (int) $materia['id_grado'] !== (int) $asignacion['id_grado']) {
            $this->jsonError('La materia seleccionada no corresponde a tu grado (RN-05).', 403);
        }

        $valNuevo = $this->model->validarPeriodoAutorizado($idPeriodo);
        if (!$valNuevo['autorizado']) {
            $this->jsonError($valNuevo['motivo'], 403);
        }

        if (!in_array($tipo, ['ACTIVIDAD', 'TAREA', 'EXAMEN'], true)) {
            $this->jsonError('Selecciona un tipo de evaluación válido.', 422);
        }
        if (!Validator::isValidDescriptiveText($titulo, 3, 120)) {
            $this->jsonError('El título debe contener letras y tener entre 3 y 120 caracteres.', 422);
        }
        if (!Validator::isDecimalInRange($ponderacionRaw, 0.0, 100.0)) {
            $this->jsonError('La ponderación debe ser numérica entre 0 y 100.', 422);
        }
        $ponderacion = (float) $ponderacionRaw;
        if (!Validator::isValidDate($fechaEntrega)) {
            $this->jsonError('La fecha de entrega no es válida.', 422);
        }

        $this->model->updateActividad($idActividad, [
            'id_materia'    => $idMateria,
            'id_periodo'    => $idPeriodo,
            'tipo'          => $tipo,
            'titulo'        => $titulo,
            'descripcion'   => $descripcion !== '' ? $descripcion : null,
            'ponderacion'   => round($ponderacion, 2),
            'fecha_entrega' => $fechaEntrega,
        ]);

        $this->jsonSuccess('Actividad académica actualizada correctamente.');
    }

    public function deleteActividad(): void
    {
        $this->requireMethod(['DELETE', 'POST']);
        $this->requireRole('DOCENTE');
        $this->verifyCsrf();

        $idDocente = Auth::idDocente();
        $asignacion = $idDocente ? $this->docenteModel->getAsignacionActivaByDocente($idDocente) : null;
        if (!$asignacion) {
            $this->jsonError('No tienes un grupo titular asignado.', 403);
        }

        $payload = $this->getPayload();
        $idActividad = (int) ($payload['id_actividad'] ?? 0);
        $actual = $idActividad > 0 ? $this->model->findActividadById($idActividad) : null;
        if (!$actual) {
            $this->jsonError('La actividad especificada no existe.', 404);
        }
        if ((int) $actual['id_asignacion'] !== (int) $asignacion['id_asignacion']) {
            $this->jsonError('No tienes permiso para eliminar actividades de otro grupo.', 403);
        }

        $valPeriodo = $this->model->validarPeriodoAutorizado((int) $actual['id_periodo']);
        if (!$valPeriodo['autorizado']) {
            $this->jsonError($valPeriodo['motivo'], 403);
        }

        if ($this->model->actividadHasCalificaciones($idActividad)) {
            $this->jsonError('No se puede eliminar la actividad porque ya cuenta con calificaciones capturadas.', 409);
        }

        $this->model->deleteActividad($idActividad);
        $this->jsonSuccess('Actividad académica eliminada correctamente.');
    }
}
