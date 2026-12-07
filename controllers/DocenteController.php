<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Controlador de docentes y asignaciones titulares por ciclo escolar (RN-02, RN-03, RN-06).
 */
final class DocenteController extends Controller
{
    private DocenteModel $model;
    private GrupoModel $grupoModel;
    private CicloEscolarModel $cicloModel;
    private UsuarioModel $usuarioModel;

    public function __construct()
    {
        $this->model = new DocenteModel();
        $this->grupoModel = new GrupoModel();
        $this->cicloModel = new CicloEscolarModel();
        $this->usuarioModel = new UsuarioModel();
    }

    public function index(): void
    {
        $this->requireRole('ADMIN');

        $this->render('docentes/index', [
            'pageTitle'   => 'Docentes y Asignaciones',
            'activeRoute' => 'docentes/index',
            'pageScripts' => ['public/js/modules/docentes.js'],
        ]);
    }

    public function list(): void
    {
        $this->requireMethod('GET');
        $this->requireRole('ADMIN');

        $onlyActive = isset($_GET['activos']) && $_GET['activos'] === '1';
        $items = $this->model->getAll($onlyActive);
        $this->jsonSuccess('Docentes obtenidos correctamente.', ['items' => $items]);
    }

    public function store(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        // RN-02: El registro de docentes solicita únicamente nombres y apellidos
        $payload = $this->getPayload();
        $nombre = Validator::cleanString($payload['nombre'] ?? '');
        $apellidoPaterno = Validator::cleanString($payload['apellido_paterno'] ?? '');
        $apellidoMaterno = Validator::cleanString($payload['apellido_materno'] ?? '');

        if (!Validator::isOnlyLetters($nombre, 2, 80)
            || !Validator::isOnlyLetters($apellidoPaterno, 2, 80)
            || !Validator::isOnlyLetters($apellidoMaterno, 2, 80)
        ) {
            $this->jsonError('Nombre y apellidos son obligatorios y deben contener únicamente letras (RN-02).', 422);
        }

        $id = $this->model->create($nombre, $apellidoPaterno, $apellidoMaterno);
        $this->jsonSuccess('Docente registrado correctamente.', ['id_docente' => $id], 201);
    }

    public function update(): void
    {
        $this->requireMethod(['PUT', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_docente'] ?? 0);
        $nombre = Validator::cleanString($payload['nombre'] ?? '');
        $apellidoPaterno = Validator::cleanString($payload['apellido_paterno'] ?? '');
        $apellidoMaterno = Validator::cleanString($payload['apellido_materno'] ?? '');
        $activo = isset($payload['activo']) ? (int) (bool) $payload['activo'] : 1;

        if ($id <= 0 || !$this->model->findById($id)) {
            $this->jsonError('El docente especificado no existe.', 404);
        }

        if (!Validator::isOnlyLetters($nombre, 2, 80)
            || !Validator::isOnlyLetters($apellidoPaterno, 2, 80)
            || !Validator::isOnlyLetters($apellidoMaterno, 2, 80)
        ) {
            $this->jsonError('Nombre y apellidos son obligatorios y deben contener únicamente letras.', 422);
        }

        $this->model->update($id, $nombre, $apellidoPaterno, $apellidoMaterno, $activo);
        $this->jsonSuccess('Docente actualizado correctamente.');
    }

    public function delete(): void
    {
        $this->requireMethod(['DELETE', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_docente'] ?? 0);

        if ($id <= 0 || !$this->model->findById($id)) {
            $this->jsonError('El docente especificado no existe.', 404);
        }

        if ($this->model->hasDependencies($id)) {
            $this->jsonError('No se puede eliminar el docente porque tiene asignaciones, asistencias o incidencias registradas.', 409);
        }

        $this->model->delete($id);
        $this->jsonSuccess('Docente eliminado correctamente.');
    }

    /**
     * Crea y vincula una cuenta de acceso al sistema para un docente existente.
     */
    public function crearCuenta(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $idDocente = (int) ($payload['id_docente'] ?? 0);
        $username = strtolower(Validator::cleanString($payload['username'] ?? ''));
        $password = (string) ($payload['password'] ?? '');

        $docente = $idDocente > 0 ? $this->model->findById($idDocente) : null;
        if (!$docente) {
            $this->jsonError('El docente especificado no existe.', 404);
        }

        if (!empty($docente['id_usuario'])) {
            $this->jsonError('Este docente ya cuenta con un usuario vinculado.', 409);
        }

        if (!preg_match('/^[a-z0-9._-]{4,30}$/', $username)) {
            $this->jsonError('El nombre de usuario debe tener entre 4 y 30 caracteres alfanuméricos sin espacios.', 422);
        }

        if (strlen($password) < 6) {
            $this->jsonError('La contraseña debe tener al menos 6 caracteres.', 422);
        }

        if ($this->usuarioModel->findByUsername($username)) {
            $this->jsonError('El nombre de usuario ya está en uso.', 409);
        }

        $nombreCompleto = trim($docente['nombre'] . ' ' . $docente['apellido_paterno'] . ' ' . $docente['apellido_materno']);
        $idUsuario = $this->usuarioModel->create([
            'username'        => $username,
            'password'        => $password,
            'rol'             => 'DOCENTE',
            'nombre_completo' => $nombreCompleto,
            'activo'          => 1,
        ]);

        $this->model->vincularUsuario($idDocente, $idUsuario);
        $this->jsonSuccess('Cuenta de acceso creada y vinculada al docente.', ['id_usuario' => $idUsuario], 201);
    }

    public function listAsignaciones(): void
    {
        $this->requireMethod('GET');
        $this->requireRole('ADMIN');

        $idCiclo = isset($_GET['id_ciclo']) && Validator::isPositiveInt($_GET['id_ciclo'])
            ? (int) $_GET['id_ciclo']
            : null;

        $items = $this->model->getAsignaciones($idCiclo);
        $this->jsonSuccess('Asignaciones obtenidas correctamente.', ['items' => $items]);
    }

    public function storeAsignacion(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $idDocente = (int) ($payload['id_docente'] ?? 0);
        $idGrupo = (int) ($payload['id_grupo'] ?? 0);
        // El ciclo no se elige: la asignación siempre corresponde al ciclo escolar activo
        $idCiclo = $this->requireCicloActivoId();

        $docente = $idDocente > 0 ? $this->model->findById($idDocente) : null;
        $grupo = $idGrupo > 0 ? $this->grupoModel->findById($idGrupo) : null;
        $ciclo = $idCiclo > 0 ? $this->cicloModel->findById($idCiclo) : null;

        if (!$docente || (int) $docente['activo'] !== 1) {
            $this->jsonError('Selecciona un docente activo válido.', 422);
        }
        if (!$grupo || (int) $grupo['activo'] !== 1) {
            $this->jsonError('Selecciona un grupo activo válido.', 422);
        }
        if (!$ciclo) {
            $this->jsonError('Selecciona un ciclo escolar válido.', 422);
        }

        // RN-03: Un docente solo puede tener un grupo titular activo por ciclo
        if ($this->model->docenteTieneGrupoActivo($idDocente, $idCiclo)) {
            $this->jsonError('Este docente ya tiene un grado y grupo titular activo en el ciclo seleccionado (RN-03).', 409);
        }

        // RN-03: No se permiten dos docentes titulares en el mismo grupo y ciclo
        if ($this->model->grupoTieneDocenteActivo($idGrupo, $idCiclo)) {
            $this->jsonError('El grupo seleccionado ya tiene un docente titular asignado en este ciclo escolar (RN-03).', 409);
        }

        $id = $this->model->crearAsignacion($idDocente, $idGrupo, $idCiclo);
        $this->jsonSuccess('Docente asignado al grupo correctamente.', ['id_asignacion' => $id], 201);
    }

    public function desactivarAsignacion(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_asignacion'] ?? 0);

        if ($id <= 0 || !$this->model->findAsignacionById($id)) {
            $this->jsonError('La asignación especificada no existe.', 404);
        }

        $this->model->desactivarAsignacion($id);
        $this->jsonSuccess('Asignación desactivada correctamente.');
    }

    public function deleteAsignacion(): void
    {
        $this->requireMethod(['DELETE', 'POST']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_asignacion'] ?? 0);

        if ($id <= 0 || !$this->model->findAsignacionById($id)) {
            $this->jsonError('La asignación especificada no existe.', 404);
        }

        if ($this->model->asignacionHasDependencies($id)) {
            $this->jsonError('No se puede eliminar la asignación porque tiene actividades académicas asociadas. Puedes desactivarla en su lugar.', 409);
        }

        $this->model->eliminarAsignacion($id);
        $this->jsonSuccess('Asignación eliminada correctamente.');
    }
}
