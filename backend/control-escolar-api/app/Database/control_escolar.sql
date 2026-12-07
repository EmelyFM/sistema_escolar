-- ============================================================================
-- SISTEMA WEB DE CONTROL ESCOLAR PARA TELESECUNDARIA
-- Base de datos: sistema_esc
-- Motor: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- Compatible con MariaDB 10.11+ (XAMPP) y MySQL 8.0+
-- ============================================================================


CREATE DATABASE IF NOT EXISTS `sistema_esc`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `sistema_esc`;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `incidencia_participantes`;
DROP TABLE IF EXISTS `incidencias`;
DROP TABLE IF EXISTS `calificaciones`;
DROP TABLE IF EXISTS `actividades`;
DROP TABLE IF EXISTS `periodos_evaluacion`;
DROP TABLE IF EXISTS `asistencias`;
DROP TABLE IF EXISTS `inscripciones`;
DROP TABLE IF EXISTS `asignaciones_docentes`;
DROP TABLE IF EXISTS `materias`;
DROP TABLE IF EXISTS `ciclos_escolares`;
DROP TABLE IF EXISTS `grupos`;
DROP TABLE IF EXISTS `grados`;
DROP TABLE IF EXISTS `docentes`;
DROP TABLE IF EXISTS `alumnos`;
DROP TABLE IF EXISTS `usuarios`;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. TABLA: usuarios
-- ============================================================================
CREATE TABLE `usuarios` (
  `id_usuario` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `rol` ENUM('ADMIN', 'DOCENTE') NOT NULL,
  `nombre_completo` VARCHAR(150) NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_usuario`),
  UNIQUE KEY `uq_usuarios_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. TABLA: alumnos (RN-01, RN-02)
-- ============================================================================
CREATE TABLE `alumnos` (
  `id_alumno` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `curp` CHAR(18) NOT NULL,
  `nombre` VARCHAR(80) NOT NULL,
  `apellido_paterno` VARCHAR(80) NOT NULL,
  `apellido_materno` VARCHAR(80) NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_alumno`),
  UNIQUE KEY `uq_alumnos_curp` (`curp`),
  CONSTRAINT `chk_alumnos_curp_len` CHECK (CHAR_LENGTH(`curp`) = 18)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. TABLA: docentes (RN-02)
-- ============================================================================
CREATE TABLE `docentes` (
  `id_docente` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_usuario` INT UNSIGNED NULL,
  `nombre` VARCHAR(80) NOT NULL,
  `apellido_paterno` VARCHAR(80) NOT NULL,
  `apellido_materno` VARCHAR(80) NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_docente`),
  UNIQUE KEY `uq_docentes_usuario` (`id_usuario`),
  CONSTRAINT `fk_docentes_usuario`
    FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 4. TABLA: grados
-- ============================================================================
CREATE TABLE `grados` (
  `id_grado` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `numero_grado` TINYINT UNSIGNED NOT NULL,
  `nombre` VARCHAR(50) NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id_grado`),
  UNIQUE KEY `uq_grados_numero` (`numero_grado`),
  UNIQUE KEY `uq_grados_nombre` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 5. TABLA: grupos
-- ============================================================================
CREATE TABLE `grupos` (
  `id_grupo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_grado` INT UNSIGNED NOT NULL,
  `nombre` VARCHAR(10) NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id_grupo`),
  UNIQUE KEY `uq_grupos_grado_nombre` (`id_grado`, `nombre`),
  CONSTRAINT `fk_grupos_grado`
    FOREIGN KEY (`id_grado`) REFERENCES `grados` (`id_grado`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 6. TABLA: ciclos_escolares
-- ============================================================================
CREATE TABLE `ciclos_escolares` (
  `id_ciclo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(30) NOT NULL,
  `fecha_inicio` DATE NOT NULL,
  `fecha_fin` DATE NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 0,
  `activo_flag` TINYINT(1) GENERATED ALWAYS AS (IF(`activo` = 1, 1, NULL)) STORED,
  PRIMARY KEY (`id_ciclo`),
  UNIQUE KEY `uq_ciclos_nombre` (`nombre`),
  UNIQUE KEY `uq_ciclos_activo` (`activo_flag`),
  CONSTRAINT `chk_ciclos_fechas` CHECK (`fecha_fin` > `fecha_inicio`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 7. TABLA: materias (RN-05)
-- ============================================================================
CREATE TABLE `materias` (
  `id_materia` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_grado` INT UNSIGNED NOT NULL,
  `clave` VARCHAR(20) NOT NULL,
  `nombre` VARCHAR(120) NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id_materia`),
  UNIQUE KEY `uq_materias_clave` (`clave`),
  UNIQUE KEY `uq_materias_grado_nombre` (`id_grado`, `nombre`),
  CONSTRAINT `fk_materias_grado`
    FOREIGN KEY (`id_grado`) REFERENCES `grados` (`id_grado`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 8. TABLA: asignaciones_docentes (RN-03)
-- ============================================================================
CREATE TABLE `asignaciones_docentes` (
  `id_asignacion` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_docente` INT UNSIGNED NOT NULL,
  `id_grupo` INT UNSIGNED NOT NULL,
  `id_ciclo` INT UNSIGNED NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `activo_flag` TINYINT(1) GENERATED ALWAYS AS (IF(`activo` = 1, 1, NULL)) STORED,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_asignacion`),
  UNIQUE KEY `uq_asignacion_docente_ciclo` (`id_docente`, `id_ciclo`, `activo_flag`),
  UNIQUE KEY `uq_asignacion_grupo_ciclo` (`id_grupo`, `id_ciclo`, `activo_flag`),
  KEY `idx_asignaciones_ciclo` (`id_ciclo`),
  CONSTRAINT `fk_asignaciones_docente`
    FOREIGN KEY (`id_docente`) REFERENCES `docentes` (`id_docente`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_asignaciones_grupo`
    FOREIGN KEY (`id_grupo`) REFERENCES `grupos` (`id_grupo`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_asignaciones_ciclo`
    FOREIGN KEY (`id_ciclo`) REFERENCES `ciclos_escolares` (`id_ciclo`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 9. TABLA: inscripciones (RN-04)
-- ============================================================================
CREATE TABLE `inscripciones` (
  `id_inscripcion` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_alumno` INT UNSIGNED NOT NULL,
  `id_grupo` INT UNSIGNED NOT NULL,
  `id_ciclo` INT UNSIGNED NOT NULL,
  `fecha_inscripcion` DATE NOT NULL,
  `estado` ENUM('ACTIVA', 'BAJA', 'TRASLADO') NOT NULL DEFAULT 'ACTIVA',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_inscripcion`),
  UNIQUE KEY `uq_inscripcion_alumno_ciclo` (`id_alumno`, `id_ciclo`),
  KEY `idx_inscripciones_grupo_ciclo` (`id_grupo`, `id_ciclo`),
  CONSTRAINT `fk_inscripciones_alumno`
    FOREIGN KEY (`id_alumno`) REFERENCES `alumnos` (`id_alumno`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_inscripciones_grupo`
    FOREIGN KEY (`id_grupo`) REFERENCES `grupos` (`id_grupo`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_inscripciones_ciclo`
    FOREIGN KEY (`id_ciclo`) REFERENCES `ciclos_escolares` (`id_ciclo`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 10. TABLA: asistencias (RN-07, RN-08)
-- ============================================================================
CREATE TABLE `asistencias` (
  `id_asistencia` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_inscripcion` INT UNSIGNED NOT NULL,
  `id_docente` INT UNSIGNED NOT NULL,
  `fecha` DATE NOT NULL,
  `estado` ENUM('ASISTENCIA', 'FALTA', 'RETARDO', 'JUSTIFICADA') NOT NULL,
  `bloqueada` TINYINT(1) NOT NULL DEFAULT 1,
  `motivo_justificacion` VARCHAR(255) NULL,
  `justificada_por` INT UNSIGNED NULL,
  `fecha_justificacion` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_asistencia`),
  UNIQUE KEY `uq_asistencias_inscripcion_fecha` (`id_inscripcion`, `fecha`),
  KEY `idx_asistencias_fecha` (`fecha`),
  KEY `idx_asistencias_docente` (`id_docente`),
  CONSTRAINT `fk_asistencias_inscripcion`
    FOREIGN KEY (`id_inscripcion`) REFERENCES `inscripciones` (`id_inscripcion`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_asistencias_docente`
    FOREIGN KEY (`id_docente`) REFERENCES `docentes` (`id_docente`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_asistencias_justificador`
    FOREIGN KEY (`justificada_por`) REFERENCES `usuarios` (`id_usuario`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 11. TABLA: periodos_evaluacion (RN-09)
-- ============================================================================
CREATE TABLE `periodos_evaluacion` (
  `id_periodo` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_ciclo` INT UNSIGNED NOT NULL,
  `numero_periodo` TINYINT UNSIGNED NOT NULL,
  `nombre` VARCHAR(60) NOT NULL,
  `fecha_inicio` DATE NOT NULL,
  `fecha_fin` DATE NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id_periodo`),
  UNIQUE KEY `uq_periodos_ciclo_numero` (`id_ciclo`, `numero_periodo`),
  CONSTRAINT `fk_periodos_ciclo`
    FOREIGN KEY (`id_ciclo`) REFERENCES `ciclos_escolares` (`id_ciclo`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_periodos_fechas` CHECK (`fecha_fin` >= `fecha_inicio`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 12. TABLA: actividades (RN-05, RN-09)
-- ============================================================================
CREATE TABLE `actividades` (
  `id_actividad` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_asignacion` INT UNSIGNED NOT NULL,
  `id_materia` INT UNSIGNED NOT NULL,
  `id_periodo` INT UNSIGNED NOT NULL,
  `tipo` ENUM('ACTIVIDAD', 'TAREA', 'EXAMEN') NOT NULL,
  `titulo` VARCHAR(120) NOT NULL,
  `descripcion` TEXT NULL,
  `ponderacion` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  `fecha_entrega` DATE NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_actividad`),
  KEY `idx_actividades_asignacion_periodo` (`id_asignacion`, `id_periodo`),
  KEY `idx_actividades_materia` (`id_materia`),
  CONSTRAINT `fk_actividades_asignacion`
    FOREIGN KEY (`id_asignacion`) REFERENCES `asignaciones_docentes` (`id_asignacion`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_actividades_materia`
    FOREIGN KEY (`id_materia`) REFERENCES `materias` (`id_materia`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_actividades_periodo`
    FOREIGN KEY (`id_periodo`) REFERENCES `periodos_evaluacion` (`id_periodo`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_actividades_ponderacion` CHECK (`ponderacion` >= 0.00 AND `ponderacion` <= 100.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 13. TABLA: calificaciones (RN-09)
-- ============================================================================
CREATE TABLE `calificaciones` (
  `id_calificacion` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_inscripcion` INT UNSIGNED NOT NULL,
  `id_actividad` INT UNSIGNED NOT NULL,
  `calificacion` DECIMAL(4,2) NOT NULL,
  `observaciones` VARCHAR(255) NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_calificacion`),
  UNIQUE KEY `uq_calificaciones_inscripcion_actividad` (`id_inscripcion`, `id_actividad`),
  KEY `idx_calificaciones_actividad` (`id_actividad`),
  CONSTRAINT `fk_calificaciones_inscripcion`
    FOREIGN KEY (`id_inscripcion`) REFERENCES `inscripciones` (`id_inscripcion`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_calificaciones_actividad`
    FOREIGN KEY (`id_actividad`) REFERENCES `actividades` (`id_actividad`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_calificaciones_rango` CHECK (`calificacion` >= 0.00 AND `calificacion` <= 10.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 14. TABLA: incidencias (RN-10)
-- ============================================================================
CREATE TABLE `incidencias` (
  `id_incidencia` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_ciclo` INT UNSIGNED NOT NULL,
  `modalidad` ENUM('ALUMNO_DOCENTE', 'ALUMNO_ALUMNO') NOT NULL,
  `fecha` DATE NOT NULL,
  `descripcion` TEXT NOT NULL,
  `acuerdos` TEXT NOT NULL,
  `compromisos` TEXT NOT NULL,
  `seguimiento` TEXT NULL,
  `estado` ENUM('ABIERTA', 'EN_SEGUIMIENTO', 'CERRADA') NOT NULL DEFAULT 'ABIERTA',
  `registrado_por` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_incidencia`),
  KEY `idx_incidencias_ciclo_fecha` (`id_ciclo`, `fecha`),
  CONSTRAINT `fk_incidencias_ciclo`
    FOREIGN KEY (`id_ciclo`) REFERENCES `ciclos_escolares` (`id_ciclo`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_incidencias_usuario`
    FOREIGN KEY (`registrado_por`) REFERENCES `usuarios` (`id_usuario`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 15. TABLA: incidencia_participantes (Relación N:M para incidencias)
-- ============================================================================
-- ============================================================================
-- 15. TABLA: incidencia_participantes (Relación N:M para incidencias)
-- ============================================================================
CREATE TABLE `incidencia_participantes` (
  `id_participante` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `id_incidencia` INT UNSIGNED NOT NULL,
  `tipo_participante` ENUM('ALUMNO', 'DOCENTE') NOT NULL,
  `id_alumno` INT UNSIGNED NULL,
  `id_docente` INT UNSIGNED NULL,
  `rol_participacion` VARCHAR(60) NOT NULL DEFAULT 'INVOLUCRADO',
  PRIMARY KEY (`id_participante`),
  UNIQUE KEY `uq_inc_participante_alumno` (`id_incidencia`, `id_alumno`),
  UNIQUE KEY `uq_inc_participante_docente` (`id_incidencia`, `id_docente`),
  CONSTRAINT `fk_inc_part_incidencia`
    FOREIGN KEY (`id_incidencia`) REFERENCES `incidencias` (`id_incidencia`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_inc_part_alumno`
    FOREIGN KEY (`id_alumno`) REFERENCES `alumnos` (`id_alumno`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_inc_part_docente`
    FOREIGN KEY (`id_docente`) REFERENCES `docentes` (`id_docente`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$

CREATE TRIGGER `trg_inc_participante_bi`
BEFORE INSERT ON `incidencia_participantes`
FOR EACH ROW
BEGIN
  IF NOT (
    (NEW.`tipo_participante` = 'ALUMNO' AND NEW.`id_alumno` IS NOT NULL AND NEW.`id_docente` IS NULL)
    OR
    (NEW.`tipo_participante` = 'DOCENTE' AND NEW.`id_docente` IS NOT NULL AND NEW.`id_alumno` IS NULL)
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Violación de chk_participante_coherencia: datos inconsistentes con tipo_participante.';
  END IF;
END$$

CREATE TRIGGER `trg_inc_participante_bu`
BEFORE UPDATE ON `incidencia_participantes`
FOR EACH ROW
BEGIN
  IF NOT (
    (NEW.`tipo_participante` = 'ALUMNO' AND NEW.`id_alumno` IS NOT NULL AND NEW.`id_docente` IS NULL)
    OR
    (NEW.`tipo_participante` = 'DOCENTE' AND NEW.`id_docente` IS NOT NULL AND NEW.`id_alumno` IS NULL)
  ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Violación de chk_participante_coherencia: datos inconsistentes con tipo_participante.';
  END IF;
END$$

DELIMITER ;
-- ============================================================================
-- DATOS DE PRUEBA REALISTAS (TELESECUNDARIA)
-- Contraseñas de prueba:
--   director / docente1 / docente2 / docente3 -> Admin123*
-- ============================================================================

INSERT INTO `usuarios` (`id_usuario`, `username`, `password_hash`, `rol`, `nombre_completo`, `activo`) VALUES
(1, 'director', '$2y$12$JVDLGRSbBLnYD7iNQC4gRezAIZK7DgOF8lDt7nGdNG/9h6x47tjEW', 'ADMIN', 'Mtro. Carlos Eduardo Hernández Pérez', 1),
(2, 'docente1', '$2y$12$JVDLGRSbBLnYD7iNQC4gRezAIZK7DgOF8lDt7nGdNG/9h6x47tjEW', 'DOCENTE', 'Prof. Roberto Ramírez Mendoza', 1),
(3, 'docente2', '$2y$12$JVDLGRSbBLnYD7iNQC4gRezAIZK7DgOF8lDt7nGdNG/9h6x47tjEW', 'DOCENTE', 'Mtra. Patricia Morales Castillo', 1),
(4, 'docente3', '$2y$12$JVDLGRSbBLnYD7iNQC4gRezAIZK7DgOF8lDt7nGdNG/9h6x47tjEW', 'DOCENTE', 'Prof. Alejandro Domínguez Vázquez', 1);

INSERT INTO `docentes` (`id_docente`, `id_usuario`, `nombre`, `apellido_paterno`, `apellido_materno`, `activo`) VALUES
(1, 2, 'Roberto', 'Ramírez', 'Mendoza', 1),
(2, 3, 'Patricia', 'Morales', 'Castillo', 1),
(3, 4, 'Alejandro', 'Domínguez', 'Vázquez', 1),
(4, NULL, 'Elena', 'Soto', 'Aguilar', 1);

INSERT INTO `grados` (`id_grado`, `numero_grado`, `nombre`, `activo`) VALUES
(1, 1, '1° Grado', 1),
(2, 2, '2° Grado', 1),
(3, 3, '3° Grado', 1);

INSERT INTO `grupos` (`id_grupo`, `id_grado`, `nombre`, `activo`) VALUES
(1, 1, 'A', 1),
(2, 1, 'B', 1),
(3, 2, 'A', 1),
(4, 2, 'B', 1),
(5, 3, 'A', 1),
(6, 3, 'B', 1);

INSERT INTO `ciclos_escolares` (`id_ciclo`, `nombre`, `fecha_inicio`, `fecha_fin`, `activo`) VALUES
(1, '2025-2026', '2025-08-25', '2026-07-15', 0),
(2, '2026-2027', '2026-08-24', '2027-07-16', 1);

INSERT INTO `materias` (`id_materia`, `id_grado`, `clave`, `nombre`, `activo`) VALUES
(1, 1, 'ESP-101', 'Español I', 1),
(2, 1, 'MAT-101', 'Matemáticas I', 1),
(3, 1, 'CIE-101', 'Ciencias I (Énfasis en Biología)', 1),
(4, 1, 'HIS-101', 'Historia I', 1),
(5, 1, 'GEO-101', 'Geografía de México y del Mundo', 1),
(6, 1, 'ING-101', 'Lengua Extranjera (Inglés I)', 1),
(7, 2, 'ESP-201', 'Español II', 1),
(8, 2, 'MAT-201', 'Matemáticas II', 1),
(9, 2, 'CIE-201', 'Ciencias II (Énfasis en Física)', 1),
(10, 2, 'HIS-201', 'Historia II', 1),
(11, 2, 'FCE-201', 'Formación Cívica y Ética I', 1),
(12, 2, 'ING-201', 'Lengua Extranjera (Inglés II)', 1),
(13, 3, 'ESP-301', 'Español III', 1),
(14, 3, 'MAT-301', 'Matemáticas III', 1),
(15, 3, 'CIE-301', 'Ciencias III (Énfasis en Química)', 1),
(16, 3, 'HIS-301', 'Historia III', 1),
(17, 3, 'FCE-301', 'Formación Cívica y Ética II', 1),
(18, 3, 'ING-301', 'Lengua Extranjera (Inglés III)', 1);

INSERT INTO `alumnos` (`id_alumno`, `curp`, `nombre`, `apellido_paterno`, `apellido_materno`, `activo`) VALUES
(1, 'GALJ140315HDFRRL01', 'Juan Pablo', 'García', 'López', 1),
(2, 'MAPA140522MMCSRN02', 'Ana Sofía', 'Martínez', 'Pérez', 1),
(3, 'LOHC140810HJCZLM03', 'Carlos', 'López', 'Hernández', 1),
(4, 'ROVS141104MGTNRP04', 'Sofía', 'Rodríguez', 'Vargas', 1),
(5, 'HEGM140128HVZSNT05', 'Mateo', 'Hernández', 'Gómez', 1),
(6, 'SADM130214MPLRRC06', 'María Fernanda', 'Sánchez', 'Díaz', 1),
(7, 'PECA130619HNLBGT07', 'Alejandro', 'Pérez', 'Cruz', 1),
(8, 'TORL130908MCSTVN08', 'Lucía', 'Torres', 'Ruiz', 1),
(9, 'VAZE131221HYNSRD09', 'Emiliano', 'Vázquez', 'Zavala', 1),
(10, 'CAMF130403MDFKLP10', 'Fátima', 'Castro', 'Mendoza', 1),
(11, 'GURD120711HBSMLN11', 'Diego', 'Gutiérrez', 'Reyes', 1),
(12, 'MOJI121030MCHBRC12', 'Isabella', 'Morales', 'Jiménez', 1),
(13, 'FOBL120118HSPCRG13', 'Luis Ángel', 'Flores', 'Bravo', 1),
(14, 'RUEV120825MQRVLT14', 'Valentina', 'Ruiz', 'Estrada', 1),
(15, 'NAVA120509HMCTRN15', 'Ángel Gabriel', 'Navarro', 'Vega', 1);

INSERT INTO `asignaciones_docentes` (`id_asignacion`, `id_docente`, `id_grupo`, `id_ciclo`, `activo`) VALUES
(1, 1, 1, 2, 1),
(2, 2, 3, 2, 1),
(3, 3, 5, 2, 1);

INSERT INTO `inscripciones` (`id_inscripcion`, `id_alumno`, `id_grupo`, `id_ciclo`, `fecha_inscripcion`, `estado`) VALUES
(1, 1, 1, 2, '2026-08-24', 'ACTIVA'),
(2, 2, 1, 2, '2026-08-24', 'ACTIVA'),
(3, 3, 1, 2, '2026-08-24', 'ACTIVA'),
(4, 4, 1, 2, '2026-08-24', 'ACTIVA'),
(5, 5, 1, 2, '2026-08-24', 'ACTIVA'),
(6, 6, 3, 2, '2026-08-24', 'ACTIVA'),
(7, 7, 3, 2, '2026-08-24', 'ACTIVA'),
(8, 8, 3, 2, '2026-08-24', 'ACTIVA'),
(9, 9, 3, 2, '2026-08-24', 'ACTIVA'),
(10, 10, 3, 2, '2026-08-24', 'ACTIVA'),
(11, 11, 5, 2, '2026-08-24', 'ACTIVA'),
(12, 12, 5, 2, '2026-08-24', 'ACTIVA'),
(13, 13, 5, 2, '2026-08-24', 'ACTIVA'),
(14, 14, 5, 2, '2026-08-24', 'ACTIVA'),
(15, 15, 5, 2, '2026-08-24', 'ACTIVA');

INSERT INTO `periodos_evaluacion` (`id_periodo`, `id_ciclo`, `numero_periodo`, `nombre`, `fecha_inicio`, `fecha_fin`, `activo`) VALUES
(1, 1, 1, 'Trimestre 1 (2025-2026)', '2025-08-25', '2025-11-21', 0),
(2, 1, 2, 'Trimestre 2 (2025-2026)', '2025-11-24', '2026-03-20', 0),
(3, 1, 3, 'Trimestre 3 (2025-2026)', '2026-03-23', '2026-07-15', 0),
(4, 2, 1, 'Trimestre 1', '2026-08-24', '2026-11-20', 0),
(5, 2, 2, 'Trimestre 2', '2026-11-23', '2027-03-19', 1),
(6, 2, 3, 'Trimestre 3', '2027-03-22', '2027-07-16', 0);

INSERT INTO `actividades` (`id_actividad`, `id_asignacion`, `id_materia`, `id_periodo`, `tipo`, `titulo`, `descripcion`, `ponderacion`, `fecha_entrega`) VALUES
(1, 1, 1, 4, 'ACTIVIDAD', 'Comprensión lectora y síntesis', 'Lectura guiada de textos informativos.', 30.00, '2026-09-18'),
(2, 1, 1, 4, 'TAREA', 'Ensayo literario breve', 'Redacción de opinión argumentada.', 30.00, '2026-10-16'),
(3, 1, 1, 4, 'EXAMEN', 'Examen Trimestral Español I', 'Evaluación escrita del primer trimestre.', 40.00, '2026-11-13'),
(4, 1, 2, 4, 'ACTIVIDAD', 'Operaciones con fracciones', 'Ejercicios en cuaderno y pizarrón.', 40.00, '2026-09-25'),
(5, 1, 2, 4, 'EXAMEN', 'Examen Trimestral Matemáticas I', 'Evaluación de aritmética básica.', 60.00, '2026-11-16'),
(6, 2, 7, 4, 'TAREA', 'Análisis de textos narrativos', 'Identificación de estructura narrativa.', 40.00, '2026-10-09'),
(7, 2, 7, 4, 'EXAMEN', 'Examen Trimestral Español II', 'Evaluación integral de lectura y redacción.', 60.00, '2026-11-14'),
(8, 2, 8, 4, 'ACTIVIDAD', 'Ecuaciones de primer grado', 'Resolución de problemas algebraicos.', 50.00, '2026-10-23'),
(9, 2, 8, 4, 'EXAMEN', 'Examen Trimestral Matemáticas II', 'Evaluación de álgebra básica.', 50.00, '2026-11-17'),
(10, 3, 13, 4, 'ACTIVIDAD', 'Debate argumentativo en aula', 'Participación oral y postura fundamentada.', 50.00, '2026-10-12'),
(11, 3, 13, 4, 'EXAMEN', 'Examen Trimestral Español III', 'Evaluación de comprensión crítica.', 50.00, '2026-11-15'),
(12, 3, 14, 4, 'TAREA', 'Funciones cuadráticas', 'Graficación de parábolas y análisis.', 40.00, '2026-10-26'),
(13, 3, 14, 4, 'EXAMEN', 'Examen Trimestral Matemáticas III', 'Evaluación de ecuaciones cuadráticas.', 60.00, '2026-11-18'),
(14, 1, 1, 5, 'ACTIVIDAD', 'Lectura crítica de noticias', 'Análisis de fuentes periodísticas locales.', 50.00, '2026-12-04'),
(15, 1, 2, 5, 'TAREA', 'Proporcionalidad directa e inversa', 'Problemas aplicados a la vida cotidiana.', 50.00, '2026-12-08'),
(16, 2, 7, 5, 'ACTIVIDAD', 'Crónica escolar comunitaria', 'Redacción de crónica sobre la comunidad.', 50.00, '2026-12-05'),
(17, 3, 14, 5, 'ACTIVIDAD', 'Teorema de Pitágoras aplicado', 'Resolución geométrica con triángulos rectángulos.', 50.00, '2026-12-07');

INSERT INTO `calificaciones` (`id_inscripcion`, `id_actividad`, `calificacion`, `observaciones`) VALUES
-- 1° A (Español I y Matemáticas I - Trimestre 1)
(1, 1, 9.00, 'Excelente participación'),
(1, 2, 8.50, NULL),
(1, 3, 9.20, NULL),
(1, 4, 8.00, NULL),
(1, 5, 8.50, NULL),
(2, 1, 9.50, 'Muy buena redacción'),
(2, 2, 9.00, NULL),
(2, 3, 9.40, NULL),
(2, 4, 9.00, NULL),
(2, 5, 9.20, NULL),
(3, 1, 5.50, 'Requiere apoyo en lectura'),
(3, 2, 5.00, 'Entrega incompleta'),
(3, 3, 5.20, NULL),
(3, 4, 5.80, NULL),
(3, 5, 4.90, 'Reforzar fracciones'),
(4, 1, 7.80, NULL),
(4, 2, 8.00, NULL),
(4, 3, 7.50, NULL),
(4, 4, 7.00, NULL),
(4, 5, 7.20, NULL),
(5, 1, 8.20, NULL),
(5, 2, 7.90, NULL),
(5, 3, 8.00, NULL),
(5, 4, 6.20, NULL),
(5, 5, 5.50, 'Mejorar cálculo mental'),
-- 2° A (Español II y Matemáticas II - Trimestre 1)
(6, 6, 9.20, NULL),
(6, 7, 9.00, NULL),
(6, 8, 8.80, NULL),
(6, 9, 8.60, NULL),
(7, 6, 5.40, 'Falta entregar actividad completa'),
(7, 7, 5.60, NULL),
(7, 8, 6.00, NULL),
(7, 9, 5.20, NULL),
(8, 6, 8.50, NULL),
(8, 7, 8.70, NULL),
(8, 8, 9.00, NULL),
(8, 9, 9.10, NULL),
(9, 6, 7.20, NULL),
(9, 7, 7.50, NULL),
(9, 8, 6.80, NULL),
(9, 9, 7.00, NULL),
(10, 6, 8.90, NULL),
(10, 7, 9.30, NULL),
(10, 8, 8.50, NULL),
(10, 9, 8.80, NULL),
-- 3° A (Español III y Matemáticas III - Trimestre 1)
(11, 10, 8.40, NULL),
(11, 11, 8.60, NULL),
(11, 12, 8.00, NULL),
(11, 13, 7.90, NULL),
(12, 10, 9.60, 'Desempeño sobresaliente'),
(12, 11, 9.50, NULL),
(12, 12, 9.20, NULL),
(12, 13, 9.40, NULL),
(13, 10, 6.50, NULL),
(13, 11, 6.20, NULL),
(13, 12, 5.50, NULL),
(13, 13, 5.00, 'Asesoría recomendada'),
(14, 10, 9.00, NULL),
(14, 11, 8.80, NULL),
(14, 12, 8.50, NULL),
(14, 13, 8.70, NULL),
(15, 10, 7.50, NULL),
(15, 11, 7.80, NULL),
(15, 12, 7.20, NULL),
(15, 13, 7.40, NULL),
-- Primeras calificaciones Trimestre 2 (activo) en 1° A
(1, 14, 9.00, NULL),
(2, 14, 9.50, NULL),
(3, 14, 6.50, 'Avance positivo'),
(4, 14, 8.00, NULL),
(5, 14, 8.20, NULL);

-- Asistencias históricas (NO incluye el día actual para permitir probar pase de lista diario)
INSERT INTO `asistencias` (`id_inscripcion`, `id_docente`, `fecha`, `estado`, `bloqueada`, `motivo_justificacion`, `justificada_por`, `fecha_justificacion`) VALUES
-- 2026-11-26
(1, 1, '2026-11-26', 'ASISTENCIA', 1, NULL, NULL, NULL),
(2, 1, '2026-11-26', 'ASISTENCIA', 1, NULL, NULL, NULL),
(3, 1, '2026-11-26', 'JUSTIFICADA', 1, 'Consulta médica con receta presentada por tutor', 1, '2026-11-27 09:15:00'),
(4, 1, '2026-11-26', 'RETARDO', 1, NULL, NULL, NULL),
(5, 1, '2026-11-26', 'ASISTENCIA', 1, NULL, NULL, NULL),
(6, 2, '2026-11-26', 'ASISTENCIA', 1, NULL, NULL, NULL),
(7, 2, '2026-11-26', 'FALTA', 1, NULL, NULL, NULL),
(8, 2, '2026-11-26', 'ASISTENCIA', 1, NULL, NULL, NULL),
(9, 2, '2026-11-26', 'ASISTENCIA', 1, NULL, NULL, NULL),
(10, 2, '2026-11-26', 'ASISTENCIA', 1, NULL, NULL, NULL),
-- 2026-11-27
(1, 1, '2026-11-27', 'ASISTENCIA', 1, NULL, NULL, NULL),
(2, 1, '2026-11-27', 'ASISTENCIA', 1, NULL, NULL, NULL),
(3, 1, '2026-11-27', 'ASISTENCIA', 1, NULL, NULL, NULL),
(4, 1, '2026-11-27', 'FALTA', 1, NULL, NULL, NULL),
(5, 1, '2026-11-27', 'ASISTENCIA', 1, NULL, NULL, NULL),
(11, 3, '2026-11-27', 'ASISTENCIA', 1, NULL, NULL, NULL),
(12, 3, '2026-11-27', 'ASISTENCIA', 1, NULL, NULL, NULL),
(13, 3, '2026-11-27', 'RETARDO', 1, NULL, NULL, NULL),
(14, 3, '2026-11-27', 'ASISTENCIA', 1, NULL, NULL, NULL),
(15, 3, '2026-11-27', 'ASISTENCIA', 1, NULL, NULL, NULL),
-- 2026-11-30
(1, 1, '2026-11-30', 'ASISTENCIA', 1, NULL, NULL, NULL),
(2, 1, '2026-11-30', 'RETARDO', 1, NULL, NULL, NULL),
(3, 1, '2026-11-30', 'FALTA', 1, NULL, NULL, NULL),
(4, 1, '2026-11-30', 'ASISTENCIA', 1, NULL, NULL, NULL),
(5, 1, '2026-11-30', 'ASISTENCIA', 1, NULL, NULL, NULL);

INSERT INTO `incidencias` (`id_incidencia`, `id_ciclo`, `modalidad`, `fecha`, `descripcion`, `acuerdos`, `compromisos`, `seguimiento`, `estado`, `registrado_por`) VALUES
(1, 2, 'ALUMNO_ALUMNO', '2026-11-25', 'Discusión verbal entre dos estudiantes durante el receso por uso de material deportivo.', 'Diálogo mediado en dirección con ambos alumnos y notificación a padres de familia.', 'Respetar turnos de juego y mantener trato cordial dentro del plantel.', 'Revisión semanal con el docente titular de 1° A sin reincidencias hasta la fecha.', 'EN_SEGUIMIENTO', 1),
(2, 2, 'ALUMNO_DOCENTE', '2026-11-28', 'Incumplimiento reiterado de indicaciones en clase y falta de entrega de actividades.', 'Entrevista con tutor legal y docente titular para establecer plan de apoyo académico.', 'El alumno entregará actividades atrasadas y asistirá puntualmente a asesorías.', 'Pendiente de evaluación al cierre de la primera quincena de diciembre.', 'ABIERTA', 1);

INSERT INTO `incidencia_participantes` (`id_incidencia`, `tipo_participante`, `id_alumno`, `id_docente`, `rol_participacion`) VALUES
(1, 'ALUMNO', 2, NULL, 'INVOLUCRADO'),
(1, 'ALUMNO', 3, NULL, 'INVOLUCRADO'),
(2, 'ALUMNO', 7, NULL, 'ALUMNO_REPORTADO'),
(2, 'DOCENTE', NULL, 2, 'DOCENTE_REPORTANTE');
