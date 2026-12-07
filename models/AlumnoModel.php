<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Modelo de acceso a datos para alumnos (RN-01, RN-02).
 */
final class AlumnoModel
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::getConnection();
    }

    /**
     * Lista alumnos junto con su grupo actual en el ciclo escolar activo (si está inscrito).
     */
    public function getAll(bool $onlyActive = false): array
    {
        $sql = "SELECT
                    a.id_alumno,
                    a.curp,
                    a.nombre,
                    a.apellido_paterno,
                    a.apellido_materno,
                    CONCAT_WS(' ', a.nombre, a.apellido_paterno, a.apellido_materno) AS nombre_completo,
                    a.activo,
                    i.id_inscripcion,
                    i.estado AS estado_inscripcion,
                    gr.nombre AS grado_nombre,
                    g.nombre AS grupo_nombre
                FROM alumnos a
                LEFT JOIN ciclos_escolares c ON c.activo = 1
                LEFT JOIN inscripciones i ON i.id_alumno = a.id_alumno AND i.id_ciclo = c.id_ciclo
                LEFT JOIN grupos g ON g.id_grupo = i.id_grupo
                LEFT JOIN grados gr ON gr.id_grado = g.id_grado";

        if ($onlyActive) {
            $sql .= " WHERE a.activo = 1";
        }
        $sql .= " ORDER BY a.apellido_paterno ASC, a.apellido_materno ASC, a.nombre ASC";

        return $this->db->query($sql)->fetchAll();
    }

    /**
     * Obtiene los alumnos inscritos activamente en el grupo titular del docente en el ciclo activo.
     */
    public function getByDocenteGrupoActivo(int $idDocente): array
    {
        $sql = "SELECT
                    a.id_alumno,
                    a.curp,
                    a.nombre,
                    a.apellido_paterno,
                    a.apellido_materno,
                    CONCAT_WS(' ', a.apellido_paterno, a.apellido_materno, a.nombre) AS nombre_ordenado,
                    i.id_inscripcion,
                    i.fecha_inscripcion,
                    i.estado AS estado_inscripcion,
                    gr.id_grado,
                    gr.nombre AS grado_nombre,
                    g.id_grupo,
                    g.nombre AS grupo_nombre,
                    c.id_ciclo,
                    c.nombre AS ciclo_nombre
                FROM asignaciones_docentes ad
                INNER JOIN ciclos_escolares c ON c.id_ciclo = ad.id_ciclo AND c.activo = 1
                INNER JOIN grupos g ON g.id_grupo = ad.id_grupo
                INNER JOIN grados gr ON gr.id_grado = g.id_grado
                INNER JOIN inscripciones i ON i.id_grupo = ad.id_grupo AND i.id_ciclo = ad.id_ciclo AND i.estado = 'ACTIVA'
                INNER JOIN alumnos a ON a.id_alumno = i.id_alumno AND a.activo = 1
                WHERE ad.id_docente = :id_docente
                  AND ad.activo = 1
                ORDER BY a.apellido_paterno ASC, a.apellido_materno ASC, a.nombre ASC";

        $stmt = $this->db->prepare($sql);
        $stmt->execute([':id_docente' => $idDocente]);
        return $stmt->fetchAll();
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            "SELECT id_alumno, curp, nombre, apellido_paterno, apellido_materno, activo
             FROM alumnos WHERE id_alumno = :id LIMIT 1"
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function findByCurp(string $curp): ?array
    {
        $stmt = $this->db->prepare(
            "SELECT id_alumno, curp, nombre, apellido_paterno, apellido_materno, activo
             FROM alumnos WHERE UPPER(curp) = UPPER(:curp) LIMIT 1"
        );
        $stmt->execute([':curp' => $curp]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function activarSiInactivo(int $id): void
    {
        $stmt = $this->db->prepare("UPDATE alumnos SET activo = 1 WHERE id_alumno = :id AND activo = 0");
        $stmt->execute([':id' => $id]);
    }

    public function existsCurp(string $curp, ?int $excludeId = null): bool
    {
        $sql = "SELECT 1 FROM alumnos WHERE UPPER(curp) = UPPER(:curp)";
        $params = [':curp' => $curp];

        if ($excludeId !== null) {
            $sql .= " AND id_alumno <> :exclude_id";
            $params[':exclude_id'] = $excludeId;
        }
        $sql .= " LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return (bool) $stmt->fetchColumn();
    }

    public function create(string $curp, string $nombre, string $apellidoPaterno, string $apellidoMaterno): int
    {
        $stmt = $this->db->prepare(
            "INSERT INTO alumnos (curp, nombre, apellido_paterno, apellido_materno, activo)
             VALUES (:curp, :nombre, :apellido_paterno, :apellido_materno, 1)"
        );
        $stmt->execute([
            ':curp'             => strtoupper($curp),
            ':nombre'           => $nombre,
            ':apellido_paterno' => $apellidoPaterno,
            ':apellido_materno' => $apellidoMaterno,
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function update(
        int $id,
        string $curp,
        string $nombre,
        string $apellidoPaterno,
        string $apellidoMaterno,
        int $activo
    ): bool {
        $stmt = $this->db->prepare(
            "UPDATE alumnos
             SET curp = :curp,
                 nombre = :nombre,
                 apellido_paterno = :apellido_paterno,
                 apellido_materno = :apellido_materno,
                 activo = :activo
             WHERE id_alumno = :id"
        );
        return $stmt->execute([
            ':curp'             => strtoupper($curp),
            ':nombre'           => $nombre,
            ':apellido_paterno' => $apellidoPaterno,
            ':apellido_materno' => $apellidoMaterno,
            ':activo'           => $activo ? 1 : 0,
            ':id'               => $id,
        ]);
    }

    public function hasDependencies(int $id): bool
    {
        $stmt = $this->db->prepare(
            "SELECT
                (SELECT COUNT(*) FROM inscripciones WHERE id_alumno = :id1) +
                (SELECT COUNT(*) FROM incidencia_participantes WHERE id_alumno = :id2)"
        );
        $stmt->execute([':id1' => $id, ':id2' => $id]);
        return ((int) $stmt->fetchColumn()) > 0;
    }

    public function delete(int $id): bool
    {
        $stmt = $this->db->prepare("DELETE FROM alumnos WHERE id_alumno = :id");
        return $stmt->execute([':id' => $id]);
    }
}
