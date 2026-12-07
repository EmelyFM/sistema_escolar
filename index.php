<?php
declare(strict_types=1);

define('APP_ACCESS', true);

require_once __DIR__ . '/config/config.php';
require_once ROOT_PATH . '/vendor/autoload.php';
require_once ROOT_PATH . '/config/Database.php';
require_once ROOT_PATH . '/core/Response.php';
require_once ROOT_PATH . '/core/Csrf.php';
require_once ROOT_PATH . '/core/Auth.php';
require_once ROOT_PATH . '/core/Validator.php';
require_once ROOT_PATH . '/core/Controller.php';

spl_autoload_register(static function (string $className): void {
    if (str_ends_with($className, 'Model')) {
        $file = ROOT_PATH . '/models/' . $className . '.php';
        if (is_file($file)) {
            require_once $file;
        }
        return;
    }

    if (str_ends_with($className, 'Controller')) {
        $file = ROOT_PATH . '/controllers/' . $className . '.php';
        if (is_file($file)) {
            require_once $file;
        }
    }
});

Auth::startSession();

$route = trim((string) ($_GET['route'] ?? ''));
$route = $route === '' ? 'dashboard/index' : $route;

$routes = [
    // Autenticación
    'auth/login'      => [AuthController::class, 'loginView'],
    'api/auth/login'  => [AuthController::class, 'login'],
    'api/auth/logout' => [AuthController::class, 'logout'],
    'api/auth/me'     => [AuthController::class, 'me'],

    // Panel principal
    'dashboard/index' => [DashboardController::class, 'index'],

    // Etapa 3: Grados
    'grados/index'      => [GradoController::class, 'index'],
    'api/grados/list'   => [GradoController::class, 'list'],
    'api/grados/store'  => [GradoController::class, 'store'],
    'api/grados/update' => [GradoController::class, 'update'],
    'api/grados/delete' => [GradoController::class, 'delete'],

    // Etapa 3: Grupos
    'grupos/index'      => [GrupoController::class, 'index'],
    'api/grupos/list'   => [GrupoController::class, 'list'],
    'api/grupos/store'  => [GrupoController::class, 'store'],
    'api/grupos/update' => [GrupoController::class, 'update'],
    'api/grupos/delete' => [GrupoController::class, 'delete'],

    // Etapa 3: Materias
    'materias/index'      => [MateriaController::class, 'index'],
    'api/materias/list'   => [MateriaController::class, 'list'],
    'api/materias/store'  => [MateriaController::class, 'store'],
    'api/materias/update' => [MateriaController::class, 'update'],
    'api/materias/delete' => [MateriaController::class, 'delete'],

    // Etapa 3: Ciclos Escolares
    'ciclos/index'       => [CicloEscolarController::class, 'index'],
    'api/ciclos/list'    => [CicloEscolarController::class, 'list'],
    'api/ciclos/store'   => [CicloEscolarController::class, 'store'],
    'api/ciclos/update'  => [CicloEscolarController::class, 'update'],
    'api/ciclos/activar' => [CicloEscolarController::class, 'activar'],
    'api/ciclos/delete'  => [CicloEscolarController::class, 'delete'],

    // Etapa 3: Alumnos
    'alumnos/index'              => [AlumnoController::class, 'index'],
    'alumnos/mi-grupo'           => [AlumnoController::class, 'miGrupo'],
    'api/alumnos/list'           => [AlumnoController::class, 'list'],
    'api/alumnos/store'          => [AlumnoController::class, 'store'],
    'api/alumnos/update'         => [AlumnoController::class, 'update'],
    'api/alumnos/delete'         => [AlumnoController::class, 'delete'],
    'api/alumnos/exportar-excel'  => [AlumnoController::class, 'exportarExcel'],
    'api/alumnos/exportar-pdf'    => [AlumnoController::class, 'exportarPdf'],
    'api/alumnos/plantilla-excel' => [AlumnoController::class, 'plantillaExcel'],
    'api/alumnos/importar-excel'  => [AlumnoController::class, 'importarExcel'],

    // Etapa 3: Docentes y Asignaciones
    'docentes/index'              => [DocenteController::class, 'index'],
    'api/docentes/list'           => [DocenteController::class, 'list'],
    'api/docentes/store'          => [DocenteController::class, 'store'],
    'api/docentes/update'         => [DocenteController::class, 'update'],
    'api/docentes/delete'         => [DocenteController::class, 'delete'],
    'api/docentes/crear-cuenta'   => [DocenteController::class, 'crearCuenta'],
    'api/asignaciones/list'       => [DocenteController::class, 'listAsignaciones'],
    'api/asignaciones/store'      => [DocenteController::class, 'storeAsignacion'],
    'api/asignaciones/desactivar' => [DocenteController::class, 'desactivarAsignacion'],
    'api/asignaciones/delete'     => [DocenteController::class, 'deleteAsignacion'],

    // Etapa 3: Inscripciones
    'inscripciones/index'      => [InscripcionController::class, 'index'],
    'api/inscripciones/list'   => [InscripcionController::class, 'list'],
    'api/inscripciones/store'                => [InscripcionController::class, 'store'],
    'api/inscripciones/update'               => [InscripcionController::class, 'update'],
    'api/inscripciones/delete'               => [InscripcionController::class, 'delete'],
    'api/inscripciones/candidatos-promocion' => [InscripcionController::class, 'candidatosPromocion'],
    'api/inscripciones/promover'             => [InscripcionController::class, 'promover'],

    // Etapa 4: Asistencias, Justificaciones y Excel
    'asistencias/pase-lista'          => [AsistenciaController::class, 'paseListaView'],
    'asistencias/index'               => [AsistenciaController::class, 'index'],
    'api/asistencias/hoy'             => [AsistenciaController::class, 'hoy'],
    'api/asistencias/pase-lista'      => [AsistenciaController::class, 'guardarPaseLista'],
    'api/asistencias/list'            => [AsistenciaController::class, 'list'],
    'api/asistencias/justificar'      => [AsistenciaController::class, 'justificar'],
    'api/asistencias/exportar-excel'  => [AsistenciaController::class, 'exportarExcel'],
    'api/asistencias/plantilla-excel' => [AsistenciaController::class, 'plantillaExcel'],
    'api/asistencias/importar-excel'  => [AsistenciaController::class, 'importarExcel'],

    // Etapa 5: Evaluaciones, Calificaciones y Boletas PDF
    'evaluaciones/periodos'          => [EvaluacionController::class, 'periodosView'],
    'api/periodos/list'              => [EvaluacionController::class, 'listPeriodos'],
    'api/periodos/store'             => [EvaluacionController::class, 'storePeriodo'],
    'api/periodos/update'            => [EvaluacionController::class, 'updatePeriodo'],
    'api/periodos/delete'            => [EvaluacionController::class, 'deletePeriodo'],
    'evaluaciones/actividades'       => [EvaluacionController::class, 'actividadesView'],
    'api/actividades/list'           => [EvaluacionController::class, 'listActividades'],
    'api/actividades/store'          => [EvaluacionController::class, 'storeActividad'],
    'api/actividades/update'         => [EvaluacionController::class, 'updateActividad'],
    'api/actividades/delete'         => [EvaluacionController::class, 'deleteActividad'],
    'calificaciones/index'           => [CalificacionController::class, 'index'],
    'api/calificaciones/sabana'      => [CalificacionController::class, 'sabana'],
    'api/calificaciones/guardar-sabana' => [CalificacionController::class, 'guardarSabana'],
    'reportes/boletas'               => [ReporteController::class, 'boletasView'],
    'api/reportes/boletas'           => [ReporteController::class, 'listBoletas'],
    'api/reportes/boleta-pdf'        => [ReporteController::class, 'boletaPdf'],

    // Etapa 6: Incidencias, Estadísticas y Dashboard Real
    'api/dashboard/resumen'     => [DashboardController::class, 'resumen'],
    'incidencias/index'         => [IncidenciaController::class, 'index'],
    'api/incidencias/list'      => [IncidenciaController::class, 'list'],
    'api/incidencias/show'      => [IncidenciaController::class, 'show'],
    'api/incidencias/store'     => [IncidenciaController::class, 'store'],
    'api/incidencias/update'    => [IncidenciaController::class, 'update'],
    'api/incidencias/delete'    => [IncidenciaController::class, 'delete'],
    'reportes/estadisticas'     => [ReporteController::class, 'estadisticasView'],
    'api/reportes/estadisticas' => [ReporteController::class, 'estadisticas'],
];

try {
    if (!isset($routes[$route])) {
        if (Response::isAjaxRequest()) {
            Response::error('Ruta o endpoint no encontrado.', 404);
        }

        http_response_code(404);
        $errorCode = 404;
        $errorTitle = 'Página no encontrada';
        $errorMessage = 'La ruta solicitada no existe o aún corresponde a una etapa pendiente de implementación.';
        require ROOT_PATH . '/views/layouts/error.php';
        exit;
    }

    [$controllerClass, $method] = $routes[$route];
    $controller = new $controllerClass();
    $controller->{$method}();
} catch (Throwable $e) {
    error_log('[FrontController] ' . $e->getMessage() . ' en ' . $e->getFile() . ':' . $e->getLine());

    if (Response::isAjaxRequest()) {
        Response::error('Ocurrió un error interno en el servidor.', 500);
    }

    http_response_code(500);
    $errorCode = 500;
    $errorTitle = 'Error interno del servidor';
    $errorMessage = 'No se pudo procesar tu solicitud. Verifica la conexión con la base de datos e inténtalo nuevamente.';
    require ROOT_PATH . '/views/layouts/error.php';
}
