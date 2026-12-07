<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Shared\Date as ExcelDate;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Controlador de pase de lista diario, consulta, justificación y Excel (RF-05, RF-06, RN-07, RN-08).
 */
final class AsistenciaController extends Controller
{
    private AsistenciaModel $model;
    private DocenteModel $docenteModel;
    private CicloEscolarModel $cicloModel;

    public function __construct()
    {
        $this->model = new AsistenciaModel();
        $this->docenteModel = new DocenteModel();
        $this->cicloModel = new CicloEscolarModel();
    }

    public function paseListaView(): void
    {
        $this->requireRole('DOCENTE');

        $idDocente = Auth::idDocente();
        $asignacion = $idDocente ? $this->docenteModel->getAsignacionActivaByDocente($idDocente) : null;

        $this->render('asistencias/pase_lista', [
            'pageTitle'     => 'Pase de Lista Diario',
            'activeRoute'   => 'asistencias/pase-lista',
            'asignacion'    => $asignacion,
            'fechaServidor' => date('Y-m-d'),
            'pageScripts'   => ['public/js/modules/asistencias.js'],
        ]);
    }

    public function index(): void
    {
        $this->requireRole(['ADMIN', 'DOCENTE']);

        $asignacion = null;
        if (Auth::isDocente() && Auth::idDocente()) {
            $asignacion = $this->docenteModel->getAsignacionActivaByDocente(Auth::idDocente());
        }

        $this->render('asistencias/index', [
            'pageTitle'   => 'Consulta de Asistencias',
            'activeRoute' => 'asistencias/index',
            'isAdmin'     => Auth::isAdmin(),
            'asignacion'  => $asignacion,
            'pageScripts' => ['public/js/modules/asistencias.js'],
        ]);
    }

    /**
     * Devuelve los alumnos del grupo titular del docente y si la lista de hoy ya está bloqueada.
     */
    public function hoy(): void
    {
        $this->requireMethod('GET');
        $this->requireRole('DOCENTE');

        $idDocente = Auth::idDocente();
        if (!$idDocente) {
            $this->jsonError('Tu cuenta no tiene un perfil docente vinculado.', 403);
        }

        $asignacion = $this->docenteModel->getAsignacionActivaByDocente($idDocente);
        if (!$asignacion) {
            $this->jsonSuccess('Sin grupo titular asignado en el ciclo activo.', [
                'fecha_servidor' => date('Y-m-d'),
                'asignacion'     => null,
                'bloqueada'      => true,
                'alumnos'        => [],
            ]);
        }

        $hoy = date('Y-m-d');
        $idGrupo = (int) $asignacion['id_grupo'];
        $idCiclo = (int) $asignacion['id_ciclo'];

        $bloqueada = $this->model->grupoTieneListaEnFecha($idGrupo, $idCiclo, $hoy);
        $alumnos = $this->model->getListaGrupoConEstadoFecha($idGrupo, $idCiclo, $hoy);

        $this->jsonSuccess('Lista diaria cargada correctamente.', [
            'fecha_servidor' => $hoy,
            'asignacion'     => $asignacion,
            'bloqueada'      => $bloqueada,
            'alumnos'        => $alumnos,
        ]);
    }

    /**
     * Guarda el pase de lista únicamente para el día actual del servidor y lo bloquea (RN-07).
     */
    public function guardarPaseLista(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('DOCENTE');
        $this->verifyCsrf();

        $idDocente = Auth::idDocente();
        if (!$idDocente) {
            $this->jsonError('Tu cuenta no tiene un perfil docente vinculado.', 403);
        }

        $asignacion = $this->docenteModel->getAsignacionActivaByDocente($idDocente);
        if (!$asignacion) {
            $this->jsonError('No tienes un grupo titular asignado en el ciclo escolar activo.', 403);
        }

        $payload = $this->getPayload();
        $hoy = date('Y-m-d');

        // RN-07: Solo permitir fecha actual del servidor
        if (!empty($payload['fecha']) && trim((string) $payload['fecha']) !== $hoy) {
            $this->jsonError('Solo está permitido registrar asistencia durante la fecha actual del servidor (' . $hoy . ').', 403);
        }

        $idGrupo = (int) $asignacion['id_grupo'];
        $idCiclo = (int) $asignacion['id_ciclo'];

        // RN-07: Impedir modificaciones si ya fue guardada la lista de hoy
        if ($this->model->grupoTieneListaEnFecha($idGrupo, $idCiclo, $hoy)) {
            $this->jsonError('La lista de asistencia de hoy ya fue guardada y se encuentra bloqueada (RN-07).', 409);
        }

        $registros = $payload['registros'] ?? null;
        if (!is_array($registros) || $registros === []) {
            $this->jsonError('No se recibieron registros de asistencia para guardar.', 422);
        }

        $inscripcionesValidas = $this->model->getInscripcionesActivasIdsPorGrupo($idGrupo, $idCiclo);
        if ($inscripcionesValidas === []) {
            $this->jsonError('No existen alumnos inscritos activamente en tu grupo.', 422);
        }

        $estadosPermitidos = ['ASISTENCIA', 'FALTA', 'RETARDO'];
        $limpios = [];
        $vistos = [];

        foreach ($registros as $item) {
            $idInsc = (int) ($item['id_inscripcion'] ?? 0);
            $estado = strtoupper(trim((string) ($item['estado'] ?? '')));

            if (!in_array($idInsc, $inscripcionesValidas, true)) {
                $this->jsonError('Se detectó una inscripción que no pertenece a tu grupo activo.', 403);
            }
            if (isset($vistos[$idInsc])) {
                $this->jsonError('Se recibieron registros duplicados en el pase de lista.', 422);
            }
            if (!in_array($estado, $estadosPermitidos, true)) {
                $this->jsonError('Estado de asistencia inválido. Solo se permite ASISTENCIA, FALTA o RETARDO.', 422);
            }

            $vistos[$idInsc] = true;
            $limpios[] = [
                'id_inscripcion' => $idInsc,
                'estado'         => $estado,
            ];
        }

        if (count($limpios) !== count($inscripcionesValidas)) {
            $this->jsonError('Debes registrar la asistencia de todos los alumnos activos de tu grupo.', 422);
        }

        $totalGuardados = $this->model->registrarPaseLista($idDocente, $hoy, $limpios);
        $this->jsonSuccess('Pase de lista guardado y bloqueado correctamente.', [
            'fecha'     => $hoy,
            'guardados' => $totalGuardados,
        ], 201);
    }

    /**
     * Extrae filtros seguros desde $_GET aislando al docente a su propio grupo.
     */
    private function extractFiltersFromRequest(): array
    {
        $filters = [];

        if (!empty($_GET['id_ciclo']) && Validator::isPositiveInt($_GET['id_ciclo'])) {
            $filters['id_ciclo'] = (int) $_GET['id_ciclo'];
        }
        if (!empty($_GET['id_grupo']) && Validator::isPositiveInt($_GET['id_grupo'])) {
            $filters['id_grupo'] = (int) $_GET['id_grupo'];
        }
        if (!empty($_GET['id_alumno']) && Validator::isPositiveInt($_GET['id_alumno'])) {
            $filters['id_alumno'] = (int) $_GET['id_alumno'];
        }
        if (!empty($_GET['fecha']) && Validator::isValidDate((string) $_GET['fecha'])) {
            $filters['fecha'] = trim((string) $_GET['fecha']);
        }
        if (!empty($_GET['mes']) && preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', trim((string) $_GET['mes']))) {
            $filters['mes'] = trim((string) $_GET['mes']);
        }
        if (!empty($_GET['estado'])) {
            $estado = strtoupper(trim((string) $_GET['estado']));
            if (in_array($estado, ['ASISTENCIA', 'FALTA', 'RETARDO', 'JUSTIFICADA'], true)) {
                $filters['estado'] = $estado;
            }
        }

        if (Auth::isDocente()) {
            $idDocente = Auth::idDocente();
            $asignacion = $idDocente ? $this->docenteModel->getAsignacionActivaByDocente($idDocente) : null;
            if (!$asignacion) {
                $filters['docente_grupo_id'] = -1;
                $filters['docente_ciclo_id'] = -1;
            } else {
                unset($filters['id_grupo'], $filters['id_ciclo']);
                $filters['docente_grupo_id'] = (int) $asignacion['id_grupo'];
                $filters['docente_ciclo_id'] = (int) $asignacion['id_ciclo'];
            }
        }

        return $filters;
    }

    public function list(): void
    {
        $this->requireMethod('GET');
        $this->requireRole(['ADMIN', 'DOCENTE']);

        $filters = $this->extractFiltersFromRequest();
        $items = $this->model->getAsistenciasFiltradas($filters);
        $resumen = $this->model->getResumenAsistencias($filters);

        $this->jsonSuccess('Asistencias obtenidas correctamente.', [
            'items'   => $items,
            'resumen' => $resumen,
        ]);
    }

    /**
     * Justifica una falta existente (exclusivo de administrador, RN-08).
     */
    public function justificar(): void
    {
        $this->requireMethod(['POST', 'PUT']);
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        $payload = $this->getPayload();
        $id = (int) ($payload['id_asistencia'] ?? 0);
        $motivo = Validator::cleanString($payload['motivo_justificacion'] ?? '');

        $registro = $id > 0 ? $this->model->findById($id) : null;
        if (!$registro) {
            $this->jsonError('El registro de asistencia especificado no existe.', 404);
        }

        if ($registro['estado'] !== 'FALTA') {
            $this->jsonError('Únicamente se pueden justificar registros con estado FALTA.', 409);
        }

        if (!Validator::isValidDescriptiveText($motivo, 5, 255)) {
            $this->jsonError('Ingresa un motivo de justificación descriptivo con letras (entre 5 y 255 caracteres).', 422);
        }

        $ok = $this->model->justificarFalta($id, $motivo, (int) Auth::idUsuario());
        if (!$ok) {
            $this->jsonError('No fue posible justificar la falta.', 409);
        }

        $this->jsonSuccess('Inasistencia justificada correctamente.');
    }

    /**
     * Exporta las asistencias filtradas a Excel (.xlsx) mediante PhpSpreadsheet.
     */
    public function exportarExcel(): void
    {
        $this->requireMethod('GET');
        $this->requireRole(['ADMIN', 'DOCENTE']);

        $filters = $this->extractFiltersFromRequest();
        $items = $this->model->getAsistenciasFiltradas($filters);

        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Asistencias');

        $sheet->setCellValue('A1', 'TELESECUNDARIA - REPORTE DE ASISTENCIAS');
        $sheet->mergeCells('A1:K1');
        $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(13);
        $sheet->getStyle('A1')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        $sheet->setCellValue('A2', 'Generado el: ' . date('d/m/Y H:i'));
        $sheet->mergeCells('A2:K2');
        $sheet->getStyle('A2')->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        $headers = [
            'Fecha', 'CURP', 'Alumno', 'Grado', 'Grupo', 'Ciclo Escolar',
            'Estado', 'Docente que registró', 'Motivo Justificación',
            'Justificada Por', 'Fecha Justificación'
        ];
        $sheet->fromArray($headers, null, 'A4');

        $headerStyle = $sheet->getStyle('A4:K4');
        $headerStyle->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
        $headerStyle->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('1B396A');
        $headerStyle->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        $rowNum = 5;
        foreach ($items as $item) {
            $sheet->fromArray([
                $item['fecha'],
                $item['curp'],
                $item['alumno_nombre'],
                $item['grado_nombre'],
                $item['grupo_nombre'],
                $item['ciclo_nombre'],
                $item['estado'],
                $item['docente_nombre'],
                $item['motivo_justificacion'] ?? '',
                $item['justificada_por_nombre'] ?? '',
                $item['fecha_justificacion'] ?? '',
            ], null, 'A' . $rowNum);
            $rowNum++;
        }

        $lastRow = max(4, $rowNum - 1);
        $sheet->getStyle("A4:K{$lastRow}")->getBorders()->getAllBorders()
            ->setBorderStyle(Border::BORDER_THIN);

        foreach (range('A', 'K') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        if (ob_get_length()) {
            ob_end_clean();
        }

        $filename = 'asistencias_' . date('Ymd_His') . '.xlsx';
        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('Cache-Control: max-age=0');

        $writer = new Xlsx($spreadsheet);
        $writer->save('php://output');
        exit;
    }

    /**
     * Descarga una plantilla Excel válida para importación masiva de asistencias.
     */
    public function plantillaExcel(): void
    {
        $this->requireMethod('GET');
        $this->requireRole('ADMIN');

        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Plantilla_Asistencias');

        $headers = ['CURP', 'FECHA', 'ESTADO', 'MOTIVO_JUSTIFICACION'];
        $sheet->fromArray($headers, null, 'A1');
        $sheet->getStyle('A1:D1')->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
        $sheet->getStyle('A1:D1')->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('1B396A');

        $sheet->fromArray([
            'GALJ140315HDFRRL01',
            date('Y-m-d'),
            'ASISTENCIA',
            '',
        ], null, 'A2');

        foreach (range('A', 'D') as $col) {
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        if (ob_get_length()) {
            ob_end_clean();
        }

        header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        header('Content-Disposition: attachment; filename="plantilla_asistencias.xlsx"');
        header('Cache-Control: max-age=0');

        $writer = new Xlsx($spreadsheet);
        $writer->save('php://output');
        exit;
    }

    /**
     * Importa registros de asistencia desde un archivo Excel (.xlsx/.xls) validado (RF-06).
     */
    public function importarExcel(): void
    {
        $this->requireMethod('POST');
        $this->requireRole('ADMIN');
        $this->verifyCsrf();

        if (!isset($_FILES['archivo'])) {
            $this->jsonError('Selecciona un archivo Excel para importar.', 422);
        }

        $check = Validator::validateExcelUpload($_FILES['archivo']);
        if (!$check['valid']) {
            $this->jsonError((string) $check['error'], 422);
        }

        // El ciclo no se elige: la importación siempre se asocia al ciclo escolar activo
        $idCiclo = $this->requireCicloActivoId();

        $tmpPath = (string) $_FILES['archivo']['tmp_name'];
        $ext = strtolower(pathinfo((string) ($_FILES['archivo']['name'] ?? ''), PATHINFO_EXTENSION));
        $readerType = $ext === 'xls' ? 'Xls' : 'Xlsx';

        try {
            $reader = IOFactory::createReader($readerType);
            $reader->setReadDataOnly(true);
            $spreadsheet = $reader->load($tmpPath);
            $rows = $spreadsheet->getActiveSheet()->toArray(null, true, true, false);
        } catch (Throwable $e) {
            error_log('[ExcelImport] ' . $e->getMessage());
            $this->jsonError('No fue posible leer el archivo Excel. Verifica que no esté dañado.', 422);
        }

        if (count($rows) < 2) {
            $this->jsonError('El archivo Excel no contiene filas de datos después del encabezado.', 422);
        }

        $insertados = 0;
        $omitidos = 0;
        $errores = [];
        $estadosPermitidos = ['ASISTENCIA', 'FALTA', 'RETARDO', 'JUSTIFICADA'];

        foreach ($rows as $index => $row) {
            if ($index === 0) {
                continue; // Cabecera
            }
            $numFila = $index + 1;

            $curpRaw = strtoupper(trim((string) ($row[0] ?? '')));
            $fechaRaw = $row[1] ?? '';
            $estadoRaw = strtoupper(trim((string) ($row[2] ?? '')));
            $motivoRaw = Validator::cleanString($row[3] ?? '');

            if ($curpRaw === '' && trim((string) $fechaRaw) === '' && $estadoRaw === '') {
                continue;
            }

            if (!Validator::isValidCurp($curpRaw)) {
                $errores[] = "Fila {$numFila}: CURP inválida ({$curpRaw}).";
                continue;
            }

            $fecha = $this->parseExcelDateValue($fechaRaw);
            if ($fecha === null) {
                $errores[] = "Fila {$numFila}: Fecha inválida ({$fechaRaw}). Usa formato YYYY-MM-DD.";
                continue;
            }

            if (!in_array($estadoRaw, $estadosPermitidos, true)) {
                $errores[] = "Fila {$numFila}: Estado inválido ({$estadoRaw}).";
                continue;
            }

            $insc = $this->model->findInscripcionYDocentePorCurp($curpRaw, $idCiclo);
            if (!$insc) {
                $errores[] = "Fila {$numFila}: El alumno {$curpRaw} no tiene inscripción activa en el ciclo seleccionado.";
                continue;
            }

            if (empty($insc['id_docente'])) {
                $errores[] = "Fila {$numFila}: El grupo del alumno {$curpRaw} no tiene un docente titular asignado.";
                continue;
            }

            $idInscripcion = (int) $insc['id_inscripcion'];
            if ($this->model->existeRegistro($idInscripcion, $fecha)) {
                $omitidos++;
                continue;
            }

            $motivo = null;
            $justificadaPor = null;
            if ($estadoRaw === 'JUSTIFICADA') {
                $motivo = $motivoRaw !== '' ? mb_substr($motivoRaw, 0, 255) : 'Justificada mediante importación Excel';
                $justificadaPor = Auth::idUsuario();
            }

            $this->model->insertarIndividual(
                $idInscripcion,
                (int) $insc['id_docente'],
                $fecha,
                $estadoRaw,
                $motivo,
                $justificadaPor
            );
            $insertados++;
        }

        $this->jsonSuccess(
            "Importación finalizada: {$insertados} insertado(s), {$omitidos} omitido(s) por duplicado, " . count($errores) . ' error(es).',
            [
                'insertados' => $insertados,
                'omitidos'   => $omitidos,
                'errores'    => $errores,
            ]
        );
    }

    /**
     * Convierte fechas seriales de Excel o cadenas YYYY-MM-DD / DD/MM/YYYY a formato Y-m-d.
     */
    private function parseExcelDateValue(mixed $raw): ?string
    {
        if (is_numeric($raw) && (float) $raw > 0) {
            try {
                return ExcelDate::excelToDateTimeObject((float) $raw)->format('Y-m-d');
            } catch (Throwable $e) {
                return null;
            }
        }

        $text = trim((string) $raw);
        if ($text === '') {
            return null;
        }
        if (Validator::isValidDate($text, 'Y-m-d')) {
            return $text;
        }
        if (Validator::isValidDate($text, 'd/m/Y')) {
            $dt = DateTimeImmutable::createFromFormat('d/m/Y', $text);
            return $dt ? $dt->format('Y-m-d') : null;
        }

        return null;
    }
}
