-- Table: lone_schema.vacaciones_emp

-- DROP TABLE IF EXISTS lone_schema.vacaciones_emp;

CREATE TABLE IF NOT EXISTS lone_schema.vacaciones_emp
(
    id serial NOT NULL,
    id_usuario integer NOT NULL,
    fecha_solicitud timestamp with time zone NOT NULL DEFAULT now(),
    fecha_inicio date NOT NULL,
    fecha_termina date NOT NULL,
    id_usuario_revoca integer,
    fecha_revocacion timestamp with time zone,
    motivo_revocacion character varying(200) COLLATE pg_catalog."default",
    id_usuario_aprueba integer,
    fecha_aprobacion timestamp with time zone,
    CONSTRAINT pk_vaca_empl PRIMARY KEY (id),
    CONSTRAINT id_usuario_aprueba FOREIGN KEY (id_usuario_aprueba)
        REFERENCES admin_schema.usuarios (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE NO ACTION,
    CONSTRAINT id_usuario_revoca FOREIGN KEY (id_usuario_revoca)
        REFERENCES admin_schema.usuarios (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE NO ACTION,
    CONSTRAINT id_usuario_solicita FOREIGN KEY (id_usuario)
        REFERENCES admin_schema.usuarios (id) MATCH SIMPLE
        ON UPDATE NO ACTION
        ON DELETE NO ACTION
)

TABLESPACE pg_default;

ALTER TABLE IF EXISTS lone_schema.vacaciones_emp
    OWNER to postgres;

COMMENT ON TABLE lone_schema.vacaciones_emp
    IS 'Tabla para registrar y gestionar las vacaciones de los empleados de telemasur';

COMMENT ON CONSTRAINT id_usuario_aprueba ON lone_schema.vacaciones_emp
    IS 'identificaion del usuario que aprueba la solicitud de vacaciones';