<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Controlador de incidencias escolares (exclusivo Administrador, RF-09, RN-10).
 */
final class IncidenciaController extends Controller
{
    private IncidenciaModel $model;
    private CicloEscolarModel $cicloModel;
    private AlumnoModel $alumnoModel;
    private DocenteModel $docenteModel;

    public function __construct()
    {
        $this->model = new IncidenciaModel();
        $this->cicloModel = new CicloEscolarModel();
        $this->alumnoModel = new AlumnoModel();
        $this->docenteModel = new DocenteModel();
    }

    public function index(): void
    {
        $this->requireRole('ADMIN');

        $this->render('incidencias/index', [
            'pageTitle'   => 'Incidencias Escolares',
            'activeRoute' => 'incidencias/index',
            'pageScripts' => ['public/js/modules/incidencias.js'],
        ]);
    }

    public function list(): void
    {
        $this->requireMethod('GET');
        $this->requireRole('ADMIN');

        $idCiclo = isset($_GET['id_ciclo']) && Validator::isPositiveInt($_GET['id_ciclo'])
            ? (int) $_GET['id_ciclo']
            : null;
        $modalidad = !empty($_GET['modalidad']) ? strtoupper(trim((string) $_GET['modalidad'])) : null;
        if ($modalidad !== null && !in_array($modalidad, ['ALUMNO_DOCENTE', 'ALUMNO_ALUMNO'], true)) {
            $modalidad = null;
        }
        $estado = !empty($_GET['estado']) ? strtoupper(trim((string) $_GET['estado'])) : null;
        if ($estado !== null && !in_array($estado, ['ABIERTA', 'EN_SEGUIMIENTO', 'CERRADA'], true)) {
            $estado = null;
        }

        $items = $this->model->getAll($idCiclo, $modalidad, $estado);
        $this->jsonSuccess('Incidencias obtenidas correctamente.', ['items' => $items]);
    }

    public function show(): void
    {
        $this->requireMethod('GET');
        $this->requireRole('ADMIN');

        $id = isset($_GET['id_incidencia']) ? (int) $_GET['id_incidencia'] : 0;
        $incidencia = $id > 0 ? $this->model->findById($id) : null;
        if (!$incidencia) {
            $this->jsonError('La incidencia solicitada no existe.', 404);
        }

        $this->jsonSuccess('Detalle obtenido correctamente.', ['item' => $incidencia]);
    }

    /**
     * Valida y construye la lista de participantes según modalidad RN-10.
     *
     * @return array<int, array{tipo_participante: string, id_alumno: ?int, id_docente: ?int, rol_participacion: string}>
     */
    private function validateAndBuildPayload(array $payload, int $idCiclo): array
    {
        $modalidad = strtoupper(trim((string) ($payload['modalidad'] ?? '')));
        $fecha = trim((string) ($payload['fecha'] ?? ''));
        $descripcion = Validator::cleanString($payload['descripcion'] ?? '');
        $acuerdos = Validator::cleanString($payload['acuerdos'] ?? '');
        $compromisos = Validator::cleanString($payload['compromisos'] ?? '');
        $seguimiento = Validator::cleanString($payload['seguimiento'] ?? '');
        $estado = strtoupper(trim((string) ($payload['estado'] ?? 'ABIERTA')));

        if ($idCiclo <= 0 || !$this->cicloModel->findById($idCiclo)) {
            $this->jsonError('Selecciona un ciclo escolar válido.', 422);
        }
        if (!in_array($modalidad, ['ALUMNO_DOCENTE', 'ALUMNO_ALUMNO'], true)) {
            $this->jsonError('La modalidad debe ser ALUMNO_DOCENTE o ALUMNO_ALUMNO (RN-10).', 422);
        }
        if (!Validator::isValidDate($fecha)) {
            $this->jsonError('La fecha de la incidencia no es válida.', 422);
        }
        if (!Validator::isValidDescriptiveText($descripcion, 5, 2000)
            || !Validator::isValidDescriptiveText($acuerdos, 5, 2000)
            || !Validator::isValidDescriptiveText($compromisos, 5, 2000)
        ) {
            $this->jsonError('Descripción, acuerdos y compromisos son obligatorios y deben contener texto descriptivo válido.', 422);
        }
        if (!in_array($estado, ['ABIERTA', 'EN_SEGUIMIENTO', 'CERRADA'], true)) {
            $this->jsonError('Estado de incidencia inválido.', 422);
        }

        $alumnosIds = array_values(array_unique(array_filter(
            array_map('intval', (array) ($payload['alumnos'] ?? [])),
            static fn (int $id): bool => $id > 0
        )));
        $docentesIds = array_values(array_unique(array_filter(
            array_map('intval', (array) ($payload['docentes'] ?? [])),
            static fn (int $id): bool => $id > 0
        )));

        $participantes = [];

        if ($modalidad === 'ALUMNO_DOCENTE') {
            if ($alumnosIds === [] || $docentesIds === []) {
                $this->jsonError('La modalidad Alumno-Docente requiere seleccionar al menos un alumno y un docente (RN-10).', 422);
            }
            foreach ($alumnosIds as $idAl) {
                if (!$this->alumnoModel->findById($idAl)) {
                    $this->jsonError('Uno de los alumnos seleccionados no existe.', 422);
                }
                $participantes[] = [
                    'tipo_participante' => 'ALUMNO',
                    'id_alumno'         => $idAl,
                    'id_docente'        => null,
                    'rol_participacion' => 'ALUMNO_INVOLUCRADO',
                ];
            }
            foreach ($docentesIds as $idDoc) {
                if (!$this->docenteModel->findById($idDoc)) {
                    $this->jsonError('Uno de los docentes seleccionados no existe.', 422);
                }
                $participantes[] = [
                    'tipo_participante' => 'DOCENTE',
                    'id_alumno'         => null,
                    'id_docente'        => $idDoc,
                    'rol_participacion' => 'DOCENTE_INVOLUCRADO',
                ];
            }
        } else {
            if (count($alumnosIds) < 2) {
                $this->jsonError('La modalidad Alumno-Alumno requiere seleccionar al menos dos alumnos distintos (RN-10).', 422);
            }
            foreach ($alumnosIds as $idAl) {
                if (!$this->alumnoModel->findById($idAl)) {
                    $this->jsonError('Uno de los alumnos seleccionados no existe.', 422);
                }
                $participantes[] = [
                    'tipo_participante' => 'ALUMNO',
                    'id_alumno'         => $idAl,
                    'id_docente'        => null,
                    'rol_participacion' => 'INVOLUCRADO',
                ];
            }
        }

        return [
            'data' => [
                'id_ciclo'       => $idCiclo,
                'modalidad'      => $modalidad,
                'fecha'          => $fecha,
                'descripcion'    => $descripcion,
                'acuerdos'       => $acuerdos,
                'compromisos'    => $compromisos,
                'seguimiento'    => $seguimiento !== '' ? $seguimiento : null,
                'estado'         => $estado,
                'registrado_por' => (int) Auth::idUsuario(),
            ],
            'participantes' => $participantes,
        ];
    }

    public function store(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        // Las incidencias nuevas siempre se registran en el ciclo escolar activo
        $validated = $this->validateAndBuildPayload($this->getPayload(), $this->requireCicloActivoId());
        $id = $this->model->create($validated['data'], $validated['participantes']);

        $this->jsonSuccess('Incidencia escolar registrada correctamente.', ['id_incidencia' => $id], 201);
    }

    public function update(): void
    {
        $this->requireMethod(['PUT', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_incidencia'] ?? 0);
        $actual = $id > 0 ? $this->model->findById($id) : null;
        if (!$actual) {
            $this->jsonError('La incidencia especificada no existe.', 404);
        }

        // Al editar se conserva el ciclo original de la incidencia (no editable)
        $validated = $this->validateAndBuildPayload($payload, (int) $actual['id_ciclo']);
        $this->model->update($id, $validated['data'], $validated['participantes']);

        $this->jsonSuccess('Incidencia escolar actualizada correctamente.');
    }

    public function delete(): void
    {
        $this->requireMethod(['DELETE', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_incidencia'] ?? 0);
        if ($id <= 0 || !$this->model->findById($id)) {
            $this->jsonError('La incidencia especificada no existe.', 404);
        }

        $this->model->delete($id);
        $this->jsonSuccess('Incidencia escolar eliminada correctamente.');
    }
}
