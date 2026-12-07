<?php

declare(strict_types=1);

namespace App\Commands;

use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;
use Config\Database;
use mysqli;

/**
 * Importa database/control_escolar.sql de forma idempotente en la BD configurada.
 */
final class InitSchema extends BaseCommand
{
    protected $group       = 'Database';
    protected $name        = 'db:init-schema';
    protected $description = 'Importa el esquema inicial de 15 tablas, triggers y datos si la BD está vacía.';

    public function run(array $params): void
    {
        $db = Database::connect();
        $exists = $db->query("SHOW TABLES LIKE 'usuarios'")->getRowArray();

        if ($exists) {
            CLI::write('La tabla usuarios ya existe; se omite importación inicial.', 'yellow');
            return;
        }

        $sqlFile = APPPATH . 'Database/control_escolar.sql';
        if (!is_file($sqlFile)) {
            CLI::error('No se encontró app/Database/control_escolar.sql');
            return;
        }

        $raw = (string) file_get_contents($sqlFile);
        $statements = $this->parseSqlStatements($raw);

        $cfg = config('Database')->default;
        $mysqli = new mysqli(
            (string) $cfg['hostname'],
            (string) $cfg['username'],
            (string) $cfg['password'],
            (string) $cfg['database'],
            (int) $cfg['port']
        );

        if ($mysqli->connect_errno) {
            CLI::error('Error conectando MySQLi: ' . $mysqli->connect_error);
            return;
        }

        $mysqli->set_charset('utf8mb4');
        $executed = 0;

        foreach ($statements as $stmt) {
            if (!$mysqli->query($stmt)) {
                CLI::error('Error SQL: ' . $mysqli->error . ' | Sentencia: ' . substr($stmt, 0, 120));
                $mysqli->close();
                return;
            }
            $executed++;
        }

        $mysqli->close();
        CLI::write("Esquema importado correctamente ({$executed} sentencias ejecutadas).", 'green');
    }

    /**
     * Separa sentencias SQL soportando bloques DELIMITER $$ ... END$$.
     *
     * @return list<string>
     */
    private function parseSqlStatements(string $raw): array
    {
        $lines = preg_split('/\R/', $raw) ?: [];
        $delimiter = ';';
        $buffer = '';
        $statements = [];

        foreach ($lines as $line) {
            $trimmed = trim($line);
            if ($trimmed === '' || str_starts_with($trimmed, '--')) {
                continue;
            }

            if (preg_match('/^DELIMITER\s+(\S+)$/i', $trimmed, $m)) {
                $delimiter = $m[1];
                continue;
            }

            // Omitir CREATE DATABASE / USE sistema_esc para usar la BD asignada por Railway
            if (preg_match('/^(CREATE\s+DATABASE|USE\s+`?sistema_esc`?)/i', $trimmed)) {
                continue;
            }
            if (str_starts_with(strtoupper($trimmed), 'CHARACTER SET ') || str_starts_with(strtoupper($trimmed), 'COLLATE ')) {
                continue;
            }

            $buffer .= $line . "\n";

            if (str_ends_with(rtrim($buffer), $delimiter)) {
                $sql = substr(rtrim($buffer), 0, -strlen($delimiter));
                $sql = trim($sql);
                if ($sql !== '') {
                    $statements[] = $sql;
                }
                $buffer = '';
            }
        }

        if (trim($buffer) !== '') {
            $statements[] = trim($buffer);
        }

        return $statements;
    }
}
