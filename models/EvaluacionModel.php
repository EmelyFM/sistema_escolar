<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Modelo de acceso a datos para períodos de evaluación y actividades académicas (RN-05, RN-09).
 */
final class EvaluacionModel
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::getConnection();
    }

    /**
     * Lista los períodos de evaluación con su ciclo y bandera de vigencia actual.
     */
    public function getPeriodos(?int $idCiclo = null): array
    {
        $sql = "SELECT
                    p.id_periodo,
                    p.id_ciclo,
                    p.numero_periodo,
                    p.nombre,
                    p.fecha_inicio,
                    p.fecha_fin,
                    p.activo,
                    c.nombre AS ciclo_nombre,
                    c.activo AS ciclo_activo,
                    (p.fecha_inicio = '1970-01-01') AS fechas_pendientes,
                    (p.activo = 1 AND c.activo = 1 AND p.fecha_inicio <> '1970-01-01' AND CURDATE() BETWEEN p.fecha_inicio AND p.fecha_fin) AS vigente_hoy,
                    (SELECT COUNT(*) FROM actividades a WHERE a.id_periodo = p.id_periodo) AS total_actividades
                FROM periodos_evaluacion p
                INNER JOIN ciclos_escolares c ON c.id_ciclo = p.id_ciclo
                WHERE 1=1";
        $params = [];

        if ($idCiclo !== null) {
            $sql .= " AND p.id_ciclo = :id_ciclo";
            $params[':id_ciclo'] = $idCiclo;
        }
        $sql .= " ORDER BY c.fecha_inicio DESC, p.numero_periodo ASC";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function findPeriodoById(int $idPeriodo): ?array
    {
        $sql = "SELECT
                    p.*,
                    c.nombre AS ciclo_nombre,
                    c.activo AS ciclo_activo,
                    (p.fecha_inicio = '1970-01-01') AS fechas_pendientes,
                    (p.activo = 1 AND c.activo = 1 AND p.fecha_inicio <> '1970-01-01' AND CURDATE() BETWEEN p.fecha_inicio AND p.fecha_fin) AS vigente_hoy
                FROM periodos_evaluacion p
                INNER JOIN ciclos_escolares c ON c.id_ciclo = p.id_ciclo
                WHERE p.id_periodo = :id
                LIMIT 1";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':id' => $idPeriodo]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function existsNumeroPeriodo(int $idCiclo, int $numero, ?int $excludeId = null): bool
    {
        $sql = "SELECT 1 FROM periodos_evaluacion WHERE id_ciclo = :id_ciclo AND numero_periodo = :numero";
        $params = [':id_ciclo' => $idCiclo, ':numero' => $numero];

        if ($excludeId !== null) {
            $sql .= " AND id_periodo <> :exclude_id";
            $params[':exclude_id'] = $excludeId;
        }
        $sql .= " LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return (bool) $stmt->fetchColumn();
    }

    public function createPeriodo(
        int $idCiclo,
        int $numero,
        string $nombre,
        string $fechaInicio,
        string $fechaFin,
        int $activo = 1
    ): int {
        $stmt = $this->db->prepare(
            "INSERT INTO periodos_evaluacion (id_ciclo, numero_periodo, nombre, fecha_inicio, fecha_fin, activo)
             VALUES (:id_ciclo, :numero, :nombre, :fecha_inicio, :fecha_fin, :activo)"
        );
        $stmt->execute([
            ':id_ciclo'     => $idCiclo,
            ':numero'       => $numero,
            ':nombre'       => $nombre,
            ':fecha_inicio' => $fechaInicio,
            ':fecha_fin'    => $fechaFin,
            ':activo'       => $activo ? 1 : 0,
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function updatePeriodo(
        int $idPeriodo,
        int $numero,
        string $nombre,
        string $fechaInicio,
        string $fechaFin,
        int $activo
    ): bool {
        $stmt = $this->db->prepare(
            "UPDATE periodos_evaluacion
             SET numero_periodo = :numero,
                 nombre = :nombre,
                 fecha_inicio = :fecha_inicio,
                 fecha_fin = :fecha_fin,
                 activo = :activo
             WHERE id_periodo = :id"
        );
        return $stmt->execute([
            ':numero'       => $numero,
            ':nombre'       => $nombre,
            ':fecha_inicio' => $fechaInicio,
            ':fecha_fin'    => $fechaFin,
            ':activo'       => $activo ? 1 : 0,
            ':id'           => $idPeriodo,
        ]);
    }

    public function periodoHasDependencies(int $idPeriodo): bool
    {
        $stmt = $this->db->prepare("SELECT COUNT(*) FROM actividades WHERE id_periodo = :id");
        $stmt->execute([':id' => $idPeriodo]);
        return ((int) $stmt->fetchColumn()) > 0;
    }

    public function deletePeriodo(int $idPeriodo): bool
    {
        $stmt = $this->db->prepare("DELETE FROM periodos_evaluacion WHERE id_periodo = :id");
        return $stmt->execute([':id' => $idPeriodo]);
    }

    /**
     * Garantiza que el ciclo indicado tenga los períodos institucionales con los mismos nombres
     * del ciclo anterior, fechas pendientes por definir y 0 actividades al iniciar un ciclo nuevo.
     */
    public function ensurePeriodosCiclo(int $idCiclo): void
    {
        if ($idCiclo <= 0) {
            return;
        }

        $plantilla = [
            1 => 'Trimestre 1',
            2 => 'Trimestre 2',
            3 => 'Trimestre 3',
        ];

        $stmtRefCiclo = $this->db->prepare(
            "SELECT c.id_ciclo
             FROM ciclos_escolares c
             INNER JOIN periodos_evaluacion p ON p.id_ciclo = c.id_ciclo
             WHERE c.id_ciclo <> :id_ciclo
             GROUP BY c.id_ciclo, c.fecha_inicio
             ORDER BY c.fecha_inicio DESC, c.id_ciclo DESC
             LIMIT 1"
        );
        $stmtRefCiclo->execute([':id_ciclo' => $idCiclo]);
        $idCicloRef = (int) ($stmtRefCiclo->fetchColumn() ?: 0);

        if ($idCicloRef > 0) {
            $stmtRef = $this->db->prepare(
                "SELECT numero_periodo, nombre
                 FROM periodos_evaluacion
                 WHERE id_ciclo = :id_ref
                 ORDER BY numero_periodo ASC"
            );
            $stmtRef->execute([':id_ref' => $idCicloRef]);
            $rowsRef = $stmtRef->fetchAll();
            if ($rowsRef !== []) {
                $customPlantilla = [];
                foreach ($rowsRef as $r) {
                    $num = (int) $r['numero_periodo'];
                    $cleanName = trim((string) preg_replace('/\s*\(\d{4}-\d{4}\)\s*$/', '', (string) $r['nombre']));
                    $customPlantilla[$num] = $cleanName !== '' ? $cleanName : "Trimestre {$num}";
                }
                foreach ($plantilla as $defaultNum => $defaultName) {
                    if (!isset($customPlantilla[$defaultNum])) {
                        $customPlantilla[$defaultNum] = $defaultName;
                    }
                }
                ksort($customPlantilla);
                $plantilla = $customPlantilla;
            }
        }

        $stmtActuales = $this->db->prepare(
            "SELECT id_periodo, numero_periodo, nombre
             FROM periodos_evaluacion
             WHERE id_ciclo = :id_ciclo"
        );
        $stmtActuales->execute([':id_ciclo' => $idCiclo]);
        $existentes = [];
        foreach ($stmtActuales->fetchAll() as $row) {
            $existentes[(int) $row['numero_periodo']] = $row;
        }

        $stmtIns = $this->db->prepare(
            "INSERT INTO periodos_evaluacion (id_ciclo, numero_periodo, nombre, fecha_inicio, fecha_fin, activo)
             VALUES (:id_ciclo, :numero, :nombre, '1970-01-01', '1970-01-01', 0)"
        );
        $stmtSyncName = $this->db->prepare(
            "UPDATE periodos_evaluacion SET nombre = :nombre WHERE id_periodo = :id_periodo"
        );

        foreach ($plantilla as $num => $nombreCanonico) {
            if (!isset($existentes[$num])) {
                $stmtIns->execute([
                    ':id_ciclo' => $idCiclo,
                    ':numero'   => $num,
                    ':nombre'   => $nombreCanonico,
                ]);
            } elseif ((string) $existentes[$num]['nombre'] !== $nombreCanonico) {
                $stmtSyncName->execute([
                    ':nombre'     => $nombreCanonico,
                    ':id_periodo' => (int) $existentes[$num]['id_periodo'],
                ]);
            }
        }
    }

    /**
     * Valida en MySQL si el período está autorizado para captura docente hoy (RN-09).
     *
     * @return array{autorizado: bool, motivo: string, periodo: ?array}
     */
    public function validarPeriodoAutorizado(int $idPeriodo): array
    {
        $periodo = $this->findPeriodoById($idPeriodo);
        if (!$periodo) {
            return [
                'autorizado' => false,
                'motivo'     => 'El período de evaluación especificado no existe.',
                'periodo'    => null,
            ];
        }

        if ((int) $periodo['ciclo_activo'] !== 1) {
            return [
                'autorizado' => false,
                'motivo'     => 'El período pertenece a un ciclo escolar inactivo.',
                'periodo'    => $periodo,
            ];
        }

        if ((int) ($periodo['fechas_pendientes'] ?? 0) === 1) {
            return [
                'autorizado' => false,
                'motivo'     => 'La Dirección aún no ha configurado las fechas de inicio y fin de este período para el ciclo activo (RN-09).',
                'periodo'    => $periodo,
            ];
        }

        if ((int) $periodo['activo'] !== 1) {
            return [
                'autorizado' => false,
                'motivo'     => 'Este período de evaluación se encuentra cerrado por Dirección (RN-09).',
                'periodo'    => $periodo,
            ];
        }

        if ((int) $periodo['vigente_hoy'] !== 1) {
            return [
                'autorizado' => false,
                'motivo'     => "La fecha actual está fuera del rango autorizado ({$periodo['fecha_inicio']} al {$periodo['fecha_fin']}) para este período (RN-09).",
                'periodo'    => $periodo,
            ];
        }

        return [
            'autorizado' => true,
            'motivo'     => 'Período abierto y vigente.',
            'periodo'    => $periodo,
        ];
    }

    /**
     * Lista actividades académicas filtradas.
     */
    public function getActividades(array $filters): array
    {
        $clauses = ['1=1'];
        $params = [];

        if (!empty($filters['id_asignacion'])) {
            $clauses[] = 'act.id_asignacion = :id_asignacion';
            $params[':id_asignacion'] = (int) $filters['id_asignacion'];
        }
        if (!empty($filters['id_materia'])) {
            $clauses[] = 'act.id_materia = :id_materia';
            $params[':id_materia'] = (int) $filters['id_materia'];
        }
        if (!empty($filters['id_periodo'])) {
            $clauses[] = 'act.id_periodo = :id_periodo';
            $params[':id_periodo'] = (int) $filters['id_periodo'];
        }
        if (!empty($filters['id_grupo'])) {
            $clauses[] = 'ad.id_grupo = :id_grupo';
            $params[':id_grupo'] = (int) $filters['id_grupo'];
        }
        if (!empty($filters['id_ciclo'])) {
            $clauses[] = 'ad.id_ciclo = :id_ciclo';
            $params[':id_ciclo'] = (int) $filters['id_ciclo'];
        }

        $whereSql = implode(' AND ', $clauses);

        $sql = "SELECT
                    act.id_actividad,
                    act.id_asignacion,
                    act.id_materia,
                    act.id_periodo,
                    act.tipo,
                    act.titulo,
                    act.descripcion,
                    act.ponderacion,
                    act.fecha_entrega,
                    m.clave AS materia_clave,
                    m.nombre AS materia_nombre,
                    p.numero_periodo,
                    p.nombre AS periodo_nombre,
                    p.activo AS periodo_activo,
                    (p.activo = 1 AND c.activo = 1 AND CURDATE() BETWEEN p.fecha_inicio AND p.fecha_fin) AS periodo_vigente,
                    (SELECT COUNT(*) FROM calificaciones cal WHERE cal.id_actividad = act.id_actividad) AS total_calificaciones
                FROM actividades act
                INNER JOIN asignaciones_docentes ad ON ad.id_asignacion = act.id_asignacion
                INNER JOIN ciclos_escolares c ON c.id_ciclo = ad.id_ciclo
                INNER JOIN materias m ON m.id_materia = act.id_materia
                INNER JOIN periodos_evaluacion p ON p.id_periodo = act.id_periodo
                WHERE {$whereSql}
                ORDER BY p.numero_periodo ASC, m.nombre ASC, act.fecha_entrega ASC, act.id_actividad ASC";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function findActividadById(int $idActividad): ?array
    {
        $stmt = $this->db->prepare("SELECT * FROM actividades WHERE id_actividad = :id LIMIT 1");
        $stmt->execute([':id' => $idActividad]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function createActividad(array $data): int
    {
        $stmt = $this->db->prepare(
            "INSERT INTO actividades
                (id_asignacion, id_materia, id_periodo, tipo, titulo, descripcion, ponderacion, fecha_entrega)
             VALUES
                (:id_asignacion, :id_materia, :id_periodo, :tipo, :titulo, :descripcion, :ponderacion, :fecha_entrega)"
        );
        $stmt->execute([
            ':id_asignacion' => (int) $data['id_asignacion'],
            ':id_materia'    => (int) $data['id_materia'],
            ':id_periodo'    => (int) $data['id_periodo'],
            ':tipo'          => $data['tipo'],
            ':titulo'        => $data['titulo'],
            ':descripcion'   => $data['descripcion'],
            ':ponderacion'   => $data['ponderacion'],
            ':fecha_entrega' => $data['fecha_entrega'],
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function updateActividad(int $idActividad, array $data): bool
    {
        $stmt = $this->db->prepare(
            "UPDATE actividades
             SET id_materia = :id_materia,
                 id_periodo = :id_periodo,
                 tipo = :tipo,
                 titulo = :titulo,
                 descripcion = :descripcion,
                 ponderacion = :ponderacion,
                 fecha_entrega = :fecha_entrega
             WHERE id_actividad = :id"
        );
        return $stmt->execute([
            ':id_materia'    => (int) $data['id_materia'],
            ':id_periodo'    => (int) $data['id_periodo'],
            ':tipo'          => $data['tipo'],
            ':titulo'        => $data['titulo'],
            ':descripcion'   => $data['descripcion'],
            ':ponderacion'   => $data['ponderacion'],
            ':fecha_entrega' => $data['fecha_entrega'],
            ':id'            => $idActividad,
        ]);
    }

    public function actividadHasCalificaciones(int $idActividad): bool
    {
        $stmt = $this->db->prepare("SELECT COUNT(*) FROM calificaciones WHERE id_actividad = :id");
        $stmt->execute([':id' => $idActividad]);
        return ((int) $stmt->fetchColumn()) > 0;
    }

    public function deleteActividad(int $idActividad): bool
    {
        $stmt = $this->db->prepare("DELETE FROM actividades WHERE id_actividad = :id");
        return $stmt->execute([':id' => $idActividad]);
    }
}
