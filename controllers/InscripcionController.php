<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Controlador de inscripciones estudiantiles (RN-04, RN-06).
 */
final class InscripcionController extends Controller
{
    private InscripcionModel $model;
    private AlumnoModel $alumnoModel;
    private GrupoModel $grupoModel;
    private CicloEscolarModel $cicloModel;

    public function __construct()
    {
        $this->model = new InscripcionModel();
        $this->alumnoModel = new AlumnoModel();
        $this->grupoModel = new GrupoModel();
        $this->cicloModel = new CicloEscolarModel();
    }

    public function index(): void
    {
        $this->requireRole('ADMIN');

        $this->render('inscripciones/index', [
            'pageTitle'   => 'Gestión de Inscripciones',
            'activeRoute' => 'inscripciones/index',
            'pageScripts' => ['public/js/modules/inscripciones.js'],
        ]);
    }

    public function list(): void
    {
        $this->requireMethod('GET');
        $this->requireRole('ADMIN');

        $idCiclo = isset($_GET['id_ciclo']) && Validator::isPositiveInt($_GET['id_ciclo'])
            ? (int) $_GET['id_ciclo']
            : null;
        $idGrado = isset($_GET['id_grado']) && Validator::isPositiveInt($_GET['id_grado'])
            ? (int) $_GET['id_grado']
            : null;
        $idGrupo = isset($_GET['id_grupo']) && Validator::isPositiveInt($_GET['id_grupo'])
            ? (int) $_GET['id_grupo']
            : null;

        $items = $this->model->getAll($idCiclo, $idGrupo, $idGrado);
        $this->jsonSuccess('Inscripciones obtenidas correctamente.', ['items' => $items]);
    }

    public function store(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $idGrupo = (int) ($payload['id_grupo'] ?? 0);
        // El ciclo no se elige: siempre se usa el ciclo escolar activo
        $idCiclo = $this->requireCicloActivoId();
        $fecha = trim((string) ($payload['fecha_inscripcion'] ?? date('Y-m-d')));
        $estado = strtoupper(trim((string) ($payload['estado'] ?? 'ACTIVA')));

        $rawAlumnos = $payload['alumnos'] ?? null;
        if (is_array($rawAlumnos)) {
            $idsAlumnos = array_values(array_unique(array_filter(
                array_map('intval', $rawAlumnos),
                static fn (int $id): bool => $id > 0
            )));
        } else {
            $singleId = (int) ($payload['id_alumno'] ?? 0);
            $idsAlumnos = $singleId > 0 ? [$singleId] : [];
        }

        if ($idsAlumnos === []) {
            $this->jsonError('Selecciona al menos un alumno activo para inscribir.', 422);
        }

        $grupo = $idGrupo > 0 ? $this->grupoModel->findById($idGrupo) : null;
        $ciclo = $idCiclo > 0 ? $this->cicloModel->findById($idCiclo) : null;

        if (!$grupo || (int) $grupo['activo'] !== 1) {
            $this->jsonError('Selecciona un grupo activo válido.', 422);
        }
        if (!$ciclo) {
            $this->jsonError('Selecciona un ciclo escolar válido.', 422);
        }
        if (!Validator::isValidDate($fecha)) {
            $this->jsonError('La fecha de inscripción no es válida.', 422);
        }
        if (!in_array($estado, ['ACTIVA', 'BAJA', 'TRASLADO'], true)) {
            $this->jsonError('Estado de inscripción no válido.', 422);
        }

        foreach ($idsAlumnos as $idAl) {
            $al = $this->alumnoModel->findById($idAl);
            if (!$al || (int) $al['activo'] !== 1) {
                $this->jsonError('Uno de los alumnos seleccionados no existe o se encuentra inactivo.', 422);
            }
        }

        if (count($idsAlumnos) === 1) {
            $idAlumno = $idsAlumnos[0];
            if ($this->model->alumnoInscritoEnCiclo($idAlumno, $idCiclo)) {
                $this->jsonError('El alumno ya se encuentra inscrito en este ciclo escolar (RN-04).', 409);
            }
            $id = $this->model->create($idAlumno, $idGrupo, $idCiclo, $fecha, $estado);
            $this->jsonSuccess('Inscripción registrada correctamente.', [
                'id_inscripcion' => $id,
                'insertados'     => 1,
                'omitidos'       => 0,
            ], 201);
        }

        $resultado = $this->model->createMasivo($idsAlumnos, $idGrupo, $idCiclo, $fecha, $estado);
        if ($resultado['insertados'] === 0) {
            $this->jsonError('Todos los alumnos seleccionados ya estaban inscritos en el ciclo escolar activo (RN-04).', 409);
        }

        $msg = "Se inscribieron {$resultado['insertados']} alumno(s) correctamente en {$grupo['grado_nombre']} \"{$grupo['nombre']}\".";
        if ($resultado['omitidos'] > 0) {
            $msg .= " ({$resultado['omitidos']} omitido(s) por ya tener inscripción en el ciclo activo).";
        }

        $this->jsonSuccess($msg, $resultado, 201);
    }

    /**
     * Obtiene los alumnos pendientes de inscribir al ciclo activo provenientes de un grupo del ciclo inmediato previo.
     */
    public function candidatosPromocion(): void
    {
        $this->requireMethod('GET');
        $this->requireRole('ADMIN');

        $idCicloActivo = $this->requireCicloActivoId();
        $cicloPrevio = $this->cicloModel->getPrevioAlActivo();
        if (!$cicloPrevio) {
            $this->jsonError('No existe un ciclo escolar previo al ciclo activo para realizar la promoción.', 422);
        }

        $idCicloOrigen = (int) $cicloPrevio['id_ciclo'];
        $idGrupoOrigen = isset($_GET['id_grupo_origen']) && Validator::isPositiveInt($_GET['id_grupo_origen'])
            ? (int) $_GET['id_grupo_origen']
            : 0;

        $grupoOrigen = $idGrupoOrigen > 0 ? $this->grupoModel->findById($idGrupoOrigen) : null;
        if (!$grupoOrigen) {
            $this->jsonError('Selecciona un grupo origen válido.', 422);
        }

        $siguienteNumeroGrado = ((int) $grupoOrigen['numero_grado']) + 1;
        $gruposActivos = $this->grupoModel->getAll(null, true);
        $gruposSiguienteGrado = array_values(array_filter(
            $gruposActivos,
            static fn (array $g): bool => (int) $g['numero_grado'] === $siguienteNumeroGrado
        ));

        $esUltimoGrado = $gruposSiguienteGrado === [];
        $grupoSugerido = null;
        if (!$esUltimoGrado) {
            foreach ($gruposSiguienteGrado as $g) {
                if (strtoupper((string) $g['nombre']) === strtoupper((string) $grupoOrigen['nombre'])) {
                    $grupoSugerido = $g;
                    break;
                }
            }
            if ($grupoSugerido === null) {
                $grupoSugerido = $gruposSiguienteGrado[0];
            }
        }

        $items = $this->model->getCandidatosPromocion($idCicloOrigen, $idGrupoOrigen, $idCicloActivo);
        $yaInscritosOcultos = $this->model->countYaInscritosDeGrupoOrigen($idCicloOrigen, $idGrupoOrigen, $idCicloActivo);

        $this->jsonSuccess('Candidatos obtenidos correctamente.', [
            'items'                => $items,
            'ya_inscritos_ocultos' => $yaInscritosOcultos,
            'ciclo_previo'         => $cicloPrevio,
            'grupo_origen'         => $grupoOrigen,
            'es_ultimo_grado'      => $esUltimoGrado,
            'id_grado_sugerido'    => $grupoSugerido ? (int) $grupoSugerido['id_grado'] : null,
            'id_grupo_sugerido'    => $grupoSugerido ? (int) $grupoSugerido['id_grupo'] : null,
            'grupo_sugerido_desc'  => $grupoSugerido ? "{$grupoSugerido['grado_nombre']} \"{$grupoSugerido['nombre']}\"" : null,
        ]);
    }

    /**
     * Ejecuta la promoción masiva al ciclo activo (subida de grado o repetición) o el egreso de 3° grado.
     */
    public function promover(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $idCicloActivo = $this->requireCicloActivoId();
        $accion = strtoupper(trim((string) ($payload['accion'] ?? 'PROMOVER')));
        $fecha = trim((string) ($payload['fecha_inscripcion'] ?? date('Y-m-d')));

        $idsAlumnos = array_values(array_unique(array_filter(
            array_map('intval', (array) ($payload['alumnos'] ?? [])),
            static fn (int $id): bool => $id > 0
        )));

        if ($idsAlumnos === []) {
            $this->jsonError('Selecciona al menos un alumno de la lista.', 422);
        }

        if (!in_array($accion, ['PROMOVER', 'EGRESAR'], true)) {
            $this->jsonError('Acción de promoción no válida.', 422);
        }

        if ($accion === 'EGRESAR') {
            $egresados = $this->model->egresarAlumnosMasivo($idsAlumnos, $idCicloActivo);
            $this->jsonSuccess(
                "Egreso procesado correctamente: {$egresados} alumno(s) dados de baja por conclusión de estudios.",
                ['egresados' => $egresados]
            );
        }

        $idGrupoDestino = (int) ($payload['id_grupo_destino'] ?? 0);
        $grupoDestino = $idGrupoDestino > 0 ? $this->grupoModel->findById($idGrupoDestino) : null;
        if (!$grupoDestino || (int) $grupoDestino['activo'] !== 1) {
            $this->jsonError('Selecciona un grupo destino activo válido.', 422);
        }
        if (!Validator::isValidDate($fecha)) {
            $this->jsonError('La fecha de reinscripción no es válida.', 422);
        }

        foreach ($idsAlumnos as $idAl) {
            $al = $this->alumnoModel->findById($idAl);
            if (!$al || (int) $al['activo'] !== 1) {
                $this->jsonError('Uno de los alumnos seleccionados no existe o está inactivo.', 422);
            }
        }

        $res = $this->model->createMasivo($idsAlumnos, $idGrupoDestino, $idCicloActivo, $fecha, 'ACTIVA');
        if ($res['insertados'] === 0) {
            $this->jsonError('Los alumnos seleccionados ya contaban con inscripción en el ciclo escolar activo.', 409);
        }

        $msg = "Promoción completada: {$res['insertados']} alumno(s) inscritos en {$grupoDestino['grado_nombre']} \"{$grupoDestino['nombre']}\" para el ciclo activo.";
        if ($res['omitidos'] > 0) {
            $msg .= " ({$res['omitidos']} ya estaban inscritos y se omitieron sin duplicar).";
        }

        $this->jsonSuccess($msg, $res, 201);
    }

    public function update(): void
    {
        $this->requireMethod(['PUT', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_inscripcion'] ?? 0);
        $idGrupo = (int) ($payload['id_grupo'] ?? 0);
        $fecha = trim((string) ($payload['fecha_inscripcion'] ?? ''));
        $estado = strtoupper(trim((string) ($payload['estado'] ?? 'ACTIVA')));

        $actual = $id > 0 ? $this->model->findById($id) : null;
        if (!$actual) {
            $this->jsonError('La inscripción especificada no existe.', 404);
        }

        $grupo = $idGrupo > 0 ? $this->grupoModel->findById($idGrupo) : null;
        if (!$grupo || (int) $grupo['activo'] !== 1) {
            $this->jsonError('Selecciona un grupo activo válido.', 422);
        }
        if (!Validator::isValidDate($fecha)) {
            $this->jsonError('La fecha de inscripción no es válida.', 422);
        }
        if (!in_array($estado, ['ACTIVA', 'BAJA', 'TRASLADO'], true)) {
            $this->jsonError('Estado de inscripción no válido.', 422);
        }

        $this->model->update($id, $idGrupo, $fecha, $estado);
        $this->jsonSuccess('Inscripción actualizada correctamente.');
    }

    public function delete(): void
    {
        $this->requireMethod(['DELETE', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_inscripcion'] ?? 0);

        if ($id <= 0 || !$this->model->findById($id)) {
            $this->jsonError('La inscripción especificada no existe.', 404);
        }

        if ($this->model->hasDependencies($id)) {
            $this->jsonError('No se puede eliminar la inscripción porque tiene asistencias o calificaciones registradas. Puedes cambiar su estado a BAJA o TRASLADO.', 409);
        }

        $this->model->delete($id);
        $this->jsonSuccess('Inscripción eliminada correctamente.');
    }
}
