<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Modelo de acceso a datos para el catálogo de grupos escolares.
 */
final class GrupoModel
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::getConnection();
    }

    /**
     * Lista grupos con su grado y conteo de alumnos inscritos en el ciclo activo.
     */
    public function getAll(?int $idGrado = null, bool $onlyActive = false): array
    {
        $sql = "SELECT
                    g.id_grupo,
                    g.id_grado,
                    g.nombre,
                    g.activo,
                    gr.numero_grado,
                    gr.nombre AS grado_nombre,
                    (
                        SELECT COUNT(*)
                        FROM inscripciones i
                        INNER JOIN ciclos_escolares c ON c.id_ciclo = i.id_ciclo AND c.activo = 1
                        WHERE i.id_grupo = g.id_grupo AND i.estado = 'ACTIVA'
                    ) AS total_alumnos
                FROM grupos g
                INNER JOIN grados gr ON gr.id_grado = g.id_grado
                WHERE 1=1";
        $params = [];

        if ($idGrado !== null) {
            $sql .= " AND g.id_grado = :id_grado";
            $params[':id_grado'] = $idGrado;
        }
        if ($onlyActive) {
            $sql .= " AND g.activo = 1";
        }
        $sql .= " ORDER BY gr.numero_grado ASC, g.nombre ASC";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt->fetchAll();
    }

    public function findById(int $id): ?array
    {
        $sql = "SELECT g.id_grupo, g.id_grado, g.nombre, g.activo, gr.numero_grado, gr.nombre AS grado_nombre
                FROM grupos g
                INNER JOIN grados gr ON gr.id_grado = g.id_grado
                WHERE g.id_grupo = :id
                LIMIT 1";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function findByNumeroGradoYNombre(int $numeroGrado, string $nombreGrupo): ?array
    {
        $sql = "SELECT g.id_grupo, g.id_grado, g.nombre, g.activo, gr.numero_grado, gr.nombre AS grado_nombre
                FROM grupos g
                INNER JOIN grados gr ON gr.id_grado = g.id_grado
                WHERE gr.numero_grado = :numero_grado
                  AND UPPER(g.nombre) = UPPER(:nombre)
                  AND g.activo = 1
                LIMIT 1";
        $stmt = $this->db->prepare($sql);
        $stmt->execute([
            ':numero_grado' => $numeroGrado,
            ':nombre'       => $nombreGrupo,
        ]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function existsInGrado(int $idGrado, string $nombre, ?int $excludeId = null): bool
    {
        $sql = "SELECT 1 FROM grupos WHERE id_grado = :id_grado AND UPPER(nombre) = UPPER(:nombre)";
        $params = [':id_grado' => $idGrado, ':nombre' => $nombre];

        if ($excludeId !== null) {
            $sql .= " AND id_grupo <> :exclude_id";
            $params[':exclude_id'] = $excludeId;
        }
        $sql .= " LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return (bool) $stmt->fetchColumn();
    }

    public function create(int $idGrado, string $nombre, int $activo = 1): int
    {
        $stmt = $this->db->prepare(
            "INSERT INTO grupos (id_grado, nombre, activo) VALUES (:id_grado, :nombre, :activo)"
        );
        $stmt->execute([
            ':id_grado' => $idGrado,
            ':nombre'   => $nombre,
            ':activo'   => $activo ? 1 : 0,
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function update(int $id, int $idGrado, string $nombre, int $activo): bool
    {
        $stmt = $this->db->prepare(
            "UPDATE grupos SET id_grado = :id_grado, nombre = :nombre, activo = :activo WHERE id_grupo = :id"
        );
        return $stmt->execute([
            ':id_grado' => $idGrado,
            ':nombre'   => $nombre,
            ':activo'   => $activo ? 1 : 0,
            ':id'       => $id,
        ]);
    }

    public function hasDependencies(int $id): bool
    {
        $stmt = $this->db->prepare(
            "SELECT
                (SELECT COUNT(*) FROM inscripciones WHERE id_grupo = :id1) +
                (SELECT COUNT(*) FROM asignaciones_docentes WHERE id_grupo = :id2)"
        );
        $stmt->execute([':id1' => $id, ':id2' => $id]);
        return ((int) $stmt->fetchColumn()) > 0;
    }

    public function delete(int $id): bool
    {
        $stmt = $this->db->prepare("DELETE FROM grupos WHERE id_grupo = :id");
        return $stmt->execute([':id' => $id]);
    }
}
