-- Additive migration for existing databases.
-- New databases also create this table from DDLBASEObPub.sql.
CREATE TABLE IF NOT EXISTS public.observaciones_obra (
  id_observacion integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  id_obra text,
  poblador_id integer,
  categoria character varying(30) NOT NULL
    CHECK (categoria IN ('COMENTARIO', 'RETRASO', 'CALIDAD', 'SEGURIDAD', 'SUGERENCIA', 'OTRO')),
  comentario text NOT NULL,
  estado character varying(20) NOT NULL DEFAULT 'RECIBIDO'
    CHECK (estado IN ('RECIBIDO', 'EN_REVISION', 'RESPONDIDO', 'CERRADO')),
  respuesta text,
  respuesta_por character varying(100),
  creado_en timestamp with time zone NOT NULL DEFAULT now(),
  actualizado_en timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT observaciones_obra_pkey PRIMARY KEY (id_observacion),
  CONSTRAINT observaciones_obra_id_obra_fkey
    FOREIGN KEY (id_obra) REFERENCES public.obra(id_obra) ON DELETE SET NULL,
  CONSTRAINT observaciones_obra_poblador_id_fkey
    FOREIGN KEY (poblador_id) REFERENCES public.pobladores(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_observaciones_obra_obra
  ON public.observaciones_obra(id_obra);
CREATE INDEX IF NOT EXISTS idx_observaciones_obra_estado_creado
  ON public.observaciones_obra(estado, creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_observaciones_obra_poblador
  ON public.observaciones_obra(poblador_id, creado_en DESC);
