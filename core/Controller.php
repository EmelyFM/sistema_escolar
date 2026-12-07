<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Controlador base con utilidades comunes para sesión, roles, CSRF, vistas y JSON.
 */
abstract class Controller
{
    private ?array $cachedPayload = null;

    protected function requireAuth(): void
    {
        Auth::requireAuth();
    }

    protected function requireRole(string|array $roles): void
    {
        Auth::requireRole($roles);
    }

    /**
     * Valida el método HTTP permitido para el endpoint actual.
     */
    protected function requireMethod(string|array $allowedMethods): void
    {
        $allowed = array_map('strtoupper', is_array($allowedMethods) ? $allowedMethods : [$allowedMethods]);
        $current = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

        if (!in_array($current, $allowed, true)) {
            Response::error('Método HTTP no permitido.', 405);
        }
    }

    /**
     * Devuelve los datos recibidos por JSON o POST cacheando la lectura de php://input.
     */
    protected function getPayload(): array
    {
        if ($this->cachedPayload === null) {
            $this->cachedPayload = Validator::getJsonInput();
        }
        return $this->cachedPayload;
    }

    /**
     * Valida el token CSRF de la petición; detiene con HTTP 403 si falla.
     */
    protected function verifyCsrf(): void
    {
        $payload = $this->getPayload();
        if (!Csrf::verify(null, $payload)) {
            Response::error('Token de seguridad CSRF inválido o expirado. Recarga la página.', 403);
        }
    }

    /**
     * Renderiza una vista HTML dentro de los layouts reutilizables de Bootstrap 5.
     */
    protected function render(string $viewPath, array $data = [], bool $useLayout = true): void
    {
        $viewFile = ROOT_PATH . '/views/' . ltrim($viewPath, '/') . '.php';
        if (!is_file($viewFile)) {
            http_response_code(404);
            $errorCode = 404;
            $errorTitle = 'Vista no encontrada';
            $errorMessage = 'La pantalla solicitada aún no se encuentra disponible.';
            require ROOT_PATH . '/views/layouts/error.php';
            exit;
        }

        if ($useLayout && !array_key_exists('cicloActivo', $data) && class_exists('CicloEscolarModel')) {
            try {
                $data['cicloActivo'] = (new CicloEscolarModel())->getActivo();
            } catch (Throwable $e) {
                $data['cicloActivo'] = null;
            }
        }

        extract($data, EXTR_SKIP);

        if ($useLayout && ($_SERVER['HTTP_X_PARTIAL_VIEW'] ?? '') === '1') {
            ob_start();
            require $viewFile;
            $html = (string) ob_get_clean();

            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

            Response::ok('Vista cargada.', [
                'html'        => $html,
                'pageTitle'   => (string) ($pageTitle ?? 'Panel Principal'),
                'activeRoute' => (string) ($activeRoute ?? ''),
                'cicloNombre' => (string) ($cicloActivo['nombre'] ?? 'Sin ciclo activo'),
                'scripts'     => array_values((array) ($pageScripts ?? [])),
            ]);
        }

        if ($useLayout) {
            require ROOT_PATH . '/views/layouts/header.php';
            require ROOT_PATH . '/views/layouts/sidebar.php';
            require ROOT_PATH . '/views/layouts/navbar.php';
            require $viewFile;
            require ROOT_PATH . '/views/layouts/footer.php';
            return;
        }

        require $viewFile;
    }

    protected function jsonSuccess(string $message, mixed $data = null, int $status = 200): never
    {
        Response::json(true, $message, $data, $status);
    }

    protected function jsonError(string $message, int $status = 400, mixed $data = null): never
    {
        Response::json(false, $message, $data, $status);
    }

    /**
     * Devuelve el id del ciclo escolar activo; los registros nuevos siempre se asocian a él.
     */
    protected function requireCicloActivoId(): int
    {
        $ciclo = (new CicloEscolarModel())->getActivo();
        if (!$ciclo) {
            $this->jsonError('No hay un ciclo escolar activo. La Dirección debe activar un ciclo escolar antes de registrar datos.', 422);
        }

        return (int) $ciclo['id_ciclo'];
    }
}
