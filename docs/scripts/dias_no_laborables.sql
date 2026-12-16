-- Table: lone_schema.dias_no_laborables

-- DROP TABLE IF EXISTS lone_schema.dias_no_laborables;

CREATE TABLE IF NOT EXISTS lone_schema.dias_no_laborables
(
    id serial NOT NULL,
    ano smallint NOT NULL,
    mes smallint NOT NULL,
    dia smallint NOT NULL,
    tipo_dia character varying(2) COLLATE pg_catalog."default" NOT NULL,
    CONSTRAINT pk_dinol PRIMARY KEY (id),
    CONSTRAINT chk_dinol_tipo CHECK (tipo_dia::text = ANY (ARRAY['S'::character varying, 'D'::character varying, 'F'::character varying]::text[]))
)

TABLESPACE pg_default;

ALTER TABLE IF EXISTS lone_schema.dias_no_laborables
    OWNER to postgres;

COMMENT ON TABLE lone_schema.dias_no_laborables
    IS 'tabla con las dias que no son laborables, sabado, domingos, festivos';