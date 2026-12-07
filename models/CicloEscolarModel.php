<?php
declare(strict_types=1);

if (!defined('APP_ACCESS')) {
    http_response_code(403);
    exit('Acceso denegado');
}

/**
 * Modelo de acceso a datos para ciclos escolares.
 */
final class CicloEscolarModel
{
    private PDO $db;

    public function __construct(?PDO $db = null)
    {
        $this->db = $db ?? Database::getConnection();
    }

    public function getAll(): array
    {
        $sql = "SELECT
                    c.id_ciclo,
                    c.nombre,
                    c.fecha_inicio,
                    c.fecha_fin,
                    c.activo,
                    (SELECT COUNT(*) FROM inscripciones i WHERE i.id_ciclo = c.id_ciclo) AS total_inscripciones
                FROM ciclos_escolares c
                ORDER BY c.fecha_inicio DESC";
        return $this->db->query($sql)->fetchAll();
    }

    public function getActivo(): ?array
    {
        $stmt = $this->db->query(
            "SELECT id_ciclo, nombre, fecha_inicio, fecha_fin, activo FROM ciclos_escolares WHERE activo = 1 LIMIT 1"
        );
        $row = $stmt->fetch();
        return $row ?: null;
    }

    /**
     * Obtiene el ciclo escolar inmediato previo al ciclo escolar activo.
     */
    public function getPrevioAlActivo(): ?array
    {
        $activo = $this->getActivo();
        if (!$activo) {
            return null;
        }

        $stmt = $this->db->prepare(
            "SELECT id_ciclo, nombre, fecha_inicio, fecha_fin, activo
             FROM ciclos_escolares
             WHERE id_ciclo <> :id_activo
               AND fecha_inicio < :fecha_inicio
             ORDER BY fecha_inicio DESC, id_ciclo DESC
             LIMIT 1"
        );
        $stmt->execute([
            ':id_activo'    => (int) $activo['id_ciclo'],
            ':fecha_inicio' => $activo['fecha_inicio'],
        ]);
        $row = $stmt->fetch();
        if ($row) {
            return $row;
        }

        $stmtFallback = $this->db->prepare(
            "SELECT id_ciclo, nombre, fecha_inicio, fecha_fin, activo
             FROM ciclos_escolares
             WHERE id_ciclo <> :id_activo
             ORDER BY fecha_inicio DESC, id_ciclo DESC
             LIMIT 1"
        );
        $stmtFallback->execute([':id_activo' => (int) $activo['id_ciclo']]);
        $fallback = $stmtFallback->fetch();
        return $fallback ?: null;
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            "SELECT id_ciclo, nombre, fecha_inicio, fecha_fin, activo FROM ciclos_escolares WHERE id_ciclo = :id LIMIT 1"
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function existsNombre(string $nombre, ?int $excludeId = null): bool
    {
        $sql = "SELECT 1 FROM ciclos_escolares WHERE LOWER(nombre) = LOWER(:nombre)";
        $params = [':nombre' => $nombre];

        if ($excludeId !== null) {
            $sql .= " AND id_ciclo <> :exclude_id";
            $params[':exclude_id'] = $excludeId;
        }
        $sql .= " LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return (bool) $stmt->fetchColumn();
    }

    public function create(string $nombre, string $fechaInicio, string $fechaFin, int $activo = 0): int
    {
        $this->db->beginTransaction();
        try {
            if ($activo === 1) {
                $this->db->exec("UPDATE ciclos_escolares SET activo = 0 WHERE activo = 1");
            }

            $stmt = $this->db->prepare(
                "INSERT INTO ciclos_escolares (nombre, fecha_inicio, fecha_fin, activo)
                 VALUES (:nombre, :fecha_inicio, :fecha_fin, :activo)"
            );
            $stmt->execute([
                ':nombre'       => $nombre,
                ':fecha_inicio' => $fechaInicio,
                ':fecha_fin'    => $fechaFin,
                ':activo'       => $activo ? 1 : 0,
            ]);
            $id = (int) $this->db->lastInsertId();
            $this->db->commit();
            return $id;
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function update(int $id, string $nombre, string $fechaInicio, string $fechaFin, int $activo): bool
    {
        $this->db->beginTransaction();
        try {
            if ($activo === 1) {
                $stmtOff = $this->db->prepare("UPDATE ciclos_escolares SET activo = 0 WHERE activo = 1 AND id_ciclo <> :id");
                $stmtOff->execute([':id' => $id]);
            }

            $stmt = $this->db->prepare(
                "UPDATE ciclos_escolares
                 SET nombre = :nombre, fecha_inicio = :fecha_inicio, fecha_fin = :fecha_fin, activo = :activo
                 WHERE id_ciclo = :id"
            );
            $ok = $stmt->execute([
                ':nombre'       => $nombre,
                ':fecha_inicio' => $fechaInicio,
                ':fecha_fin'    => $fechaFin,
                ':activo'       => $activo ? 1 : 0,
                ':id'           => $id,
            ]);
            $this->db->commit();
            return $ok;
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function activar(int $id): bool
    {
        $this->db->beginTransaction();
        try {
            $this->db->exec("UPDATE ciclos_escolares SET activo = 0 WHERE activo = 1");
            $stmt = $this->db->prepare("UPDATE ciclos_escolares SET activo = 1 WHERE id_ciclo = :id");
            $ok = $stmt->execute([':id' => $id]);
            $this->db->commit();
            return $ok;
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    public function hasDependencies(int $id): bool
    {
        $stmt = $this->db->prepare(
            "SELECT
                (SELECT COUNT(*) FROM inscripciones WHERE id_ciclo = :id1) +
                (SELECT COUNT(*) FROM asignaciones_docentes WHERE id_ciclo = :id2) +
                (SELECT COUNT(*) FROM periodos_evaluacion WHERE id_ciclo = :id3) +
                (SELECT COUNT(*) FROM incidencias WHERE id_ciclo = :id4)"
        );
        $stmt->execute([':id1' => $id, ':id2' => $id, ':id3' => $id, ':id4' => $id]);
        return ((int) $stmt->fetchColumn()) > 0;
    }

    public function delete(int $id): bool
    {
        $stmt = $this->db->prepare("DELETE FROM ciclos_escolares WHERE id_ciclo = :id");
        return $stmt->execute([':id' => $id]);
    }
}
