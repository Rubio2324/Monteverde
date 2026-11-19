--
-- PostgreSQL database dump
--

\restrict K5xcbo7MNYJQlqYVWcP0R4m3eVnPNcb1ixrcXpNpXWd9MwuvK3xquF9ghcjovwK

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: estado_persona_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_persona_enum AS ENUM (
    'activo',
    'inactivo'
);


--
-- Name: estado_proceso_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_proceso_enum AS ENUM (
    'aspirante',
    'admitido',
    'no_admitido',
    'matriculado',
    'egresado',
    'retirado'
);


--
-- Name: localidad_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.localidad_enum AS ENUM (
    'Usaquen',
    'Chapinero',
    'Santa_Fe',
    'San_Cristobal',
    'Usme',
    'Tunjuelito',
    'Bosa',
    'Kennedy',
    'Fontibon',
    'Engativa',
    'Suba',
    'Barrios_Unidos',
    'Teusaquillo',
    'Los_Martires',
    'Antonio_Narino',
    'Puente_Aranda',
    'La_Candelaria',
    'Rafael_Uribe_Uribe',
    'Ciudad_Bolivar',
    'Sumapaz'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: acudiente; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.acudiente (
    numero_identificacion character varying(20) NOT NULL,
    ocupacion character varying(120),
    estado_civil character varying(30),
    telefono character varying(30),
    correo character varying(150),
    direccion character varying(200),
    id_barrio integer,
    nivel_escolar character varying(50)
);


--
-- Name: acudiente_persona; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.acudiente_persona (
    id_acudiente character varying(20) NOT NULL,
    numero_identificacion_persona character varying(20) NOT NULL,
    vinculo character varying(50) NOT NULL
);


--
-- Name: administrador; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.administrador (
    numero_identificacion character varying(20) NOT NULL
);


--
-- Name: alembic_version; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alembic_version (
    version_num character varying(32) NOT NULL
);


--
-- Name: asistencia; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.asistencia (
    id_asistencia integer NOT NULL,
    fecha date NOT NULL,
    numero_identificacion_persona character varying(20) NOT NULL,
    id_curso integer NOT NULL
);


--
-- Name: asistencia_id_asistencia_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.asistencia_id_asistencia_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: asistencia_id_asistencia_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.asistencia_id_asistencia_seq OWNED BY public.asistencia.id_asistencia;


--
-- Name: asociacion_institucion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.asociacion_institucion (
    id_asociacion integer NOT NULL,
    nombre character varying(150) NOT NULL
);


--
-- Name: asociacion_institucion_id_asociacion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.asociacion_institucion_id_asociacion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: asociacion_institucion_id_asociacion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.asociacion_institucion_id_asociacion_seq OWNED BY public.asociacion_institucion.id_asociacion;


--
-- Name: auditoria; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auditoria (
    id_auditoria integer NOT NULL,
    fecha timestamp with time zone DEFAULT now() NOT NULL,
    numero_identificacion character varying(20),
    accion character varying(50) NOT NULL,
    recurso character varying(200),
    resultado character varying(20) NOT NULL,
    ip character varying(45),
    detalle text
);


--
-- Name: auditoria_id_auditoria_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.auditoria_id_auditoria_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: auditoria_id_auditoria_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.auditoria_id_auditoria_seq OWNED BY public.auditoria.id_auditoria;


--
-- Name: barrio; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.barrio (
    id_barrio integer NOT NULL,
    nombre character varying(120) NOT NULL,
    localidad public.localidad_enum
);


--
-- Name: barrio_id_barrio_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.barrio_id_barrio_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: barrio_id_barrio_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.barrio_id_barrio_seq OWNED BY public.barrio.id_barrio;


--
-- Name: contactos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contactos (
    id_contacto integer NOT NULL,
    id_institucion integer NOT NULL,
    nombre character varying(150) NOT NULL,
    cargo character varying(100),
    telefono character varying(30),
    correo character varying(150)
);


--
-- Name: contactos_id_contacto_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.contactos_id_contacto_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: contactos_id_contacto_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.contactos_id_contacto_seq OWNED BY public.contactos.id_contacto;


--
-- Name: curso; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.curso (
    id_curso integer NOT NULL,
    nombre character varying(150) NOT NULL,
    id_programa integer NOT NULL,
    numero_identificacion_profesor character varying(20) NOT NULL,
    dia character varying(20),
    hora_inicio time without time zone,
    hora_fin time without time zone,
    fecha_inicio date,
    fecha_fin date,
    es_calificable boolean DEFAULT false NOT NULL
);


--
-- Name: curso_id_curso_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.curso_id_curso_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: curso_id_curso_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.curso_id_curso_seq OWNED BY public.curso.id_curso;


--
-- Name: curso_persona; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.curso_persona (
    id_matricula integer NOT NULL,
    id_curso integer NOT NULL,
    numero_identificacion_persona character varying(20) NOT NULL,
    numero_asistencias integer DEFAULT 0 NOT NULL,
    aprobo boolean,
    nota_definitiva numeric(5,2)
);


--
-- Name: curso_persona_id_matricula_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.curso_persona_id_matricula_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: curso_persona_id_matricula_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.curso_persona_id_matricula_seq OWNED BY public.curso_persona.id_matricula;


--
-- Name: entregable; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.entregable (
    id_entregable integer NOT NULL,
    id_curso integer NOT NULL,
    numero_identificacion_persona character varying(20) NOT NULL,
    nombre character varying(150) NOT NULL,
    fecha_entrega date,
    nota numeric(5,2),
    porcentaje_entregable numeric(5,2)
);


--
-- Name: entregable_id_entregable_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.entregable_id_entregable_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: entregable_id_entregable_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.entregable_id_entregable_seq OWNED BY public.entregable.id_entregable;


--
-- Name: eps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.eps (
    id_eps integer NOT NULL,
    nombre character varying(120) NOT NULL
);


--
-- Name: eps_id_eps_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.eps_id_eps_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: eps_id_eps_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.eps_id_eps_seq OWNED BY public.eps.id_eps;


--
-- Name: estado_persona; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.estado_persona (
    id_estado integer NOT NULL,
    numero_identificacion character varying(20) NOT NULL,
    estado public.estado_proceso_enum NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    fecha_estado date NOT NULL,
    observaciones text
);


--
-- Name: estado_persona_id_estado_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.estado_persona_id_estado_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: estado_persona_id_estado_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.estado_persona_id_estado_seq OWNED BY public.estado_persona.id_estado;


--
-- Name: inscripcion_formulario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inscripcion_formulario (
    id integer NOT NULL,
    id_respuesta character varying(100) NOT NULL,
    fecha_respuesta timestamp with time zone,
    datos jsonb NOT NULL,
    estado_procesamiento character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    error text,
    numero_identificacion character varying(20),
    fecha_importacion timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: inscripcion_formulario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.inscripcion_formulario_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: inscripcion_formulario_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.inscripcion_formulario_id_seq OWNED BY public.inscripcion_formulario.id;


--
-- Name: institucion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.institucion (
    id_institucion integer NOT NULL,
    nombre character varying(150) NOT NULL,
    direccion character varying(200),
    id_barrio integer,
    id_asociacion integer
);


--
-- Name: institucion_id_institucion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.institucion_id_institucion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: institucion_id_institucion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.institucion_id_institucion_seq OWNED BY public.institucion.id_institucion;


--
-- Name: permisos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permisos (
    id_permiso integer NOT NULL,
    nombre character varying(100) NOT NULL,
    descripcion character varying(200)
);


--
-- Name: permisos_id_permiso_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.permisos_id_permiso_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: permisos_id_permiso_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.permisos_id_permiso_seq OWNED BY public.permisos.id_permiso;


--
-- Name: persona; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.persona (
    numero_identificacion character varying(20) NOT NULL,
    fecha_nacimiento date,
    direccion character varying(200),
    id_barrio integer,
    correo character varying(150),
    telefono character varying(30),
    estrato_socioeconomico integer,
    id_eps integer,
    id_religion integer,
    bautizado boolean,
    primera_comunion boolean,
    id_institucion integer,
    grado character varying(30),
    subgrupo character varying(30),
    observaciones text,
    activo public.estado_persona_enum DEFAULT 'activo'::public.estado_persona_enum NOT NULL,
    foto_url character varying(500),
    boletin_url character varying(500),
    autoriza_tratamiento_datos boolean DEFAULT false NOT NULL
);


--
-- Name: preceptor_persona; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.preceptor_persona (
    numero_identificacion_persona character varying(20) NOT NULL,
    id_preceptor character varying(20) NOT NULL,
    fecha_inicio date NOT NULL,
    fecha_fin date
);


--
-- Name: profesiones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profesiones (
    id_profesion integer NOT NULL,
    nombre character varying(120) NOT NULL
);


--
-- Name: profesiones_id_profesion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.profesiones_id_profesion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: profesiones_id_profesion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.profesiones_id_profesion_seq OWNED BY public.profesiones.id_profesion;


--
-- Name: profesor; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profesor (
    numero_identificacion character varying(20) NOT NULL,
    correo character varying(150),
    id_profesion integer,
    universidad_graduacion character varying(150),
    grado_profesion character varying(100),
    es_preceptor boolean DEFAULT false NOT NULL,
    estado character varying(20) DEFAULT 'activo'::character varying NOT NULL
);


--
-- Name: programa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programa (
    id_programa integer NOT NULL,
    nombre character varying(120) NOT NULL,
    fecha_inicio date,
    fecha_fin date
);


--
-- Name: programa_id_programa_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.programa_id_programa_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: programa_id_programa_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.programa_id_programa_seq OWNED BY public.programa.id_programa;


--
-- Name: programa_persona; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programa_persona (
    id_programa_persona integer NOT NULL,
    id_programa integer NOT NULL,
    numero_identificacion_persona character varying(20) NOT NULL
);


--
-- Name: programa_persona_id_programa_persona_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.programa_persona_id_programa_persona_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: programa_persona_id_programa_persona_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.programa_persona_id_programa_persona_seq OWNED BY public.programa_persona.id_programa_persona;


--
-- Name: redes_sociales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.redes_sociales (
    id_red_social integer NOT NULL,
    numero_identificacion_persona character varying(20) NOT NULL,
    plataforma character varying(50) NOT NULL,
    usuario_o_url character varying(300) NOT NULL
);


--
-- Name: redes_sociales_id_red_social_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.redes_sociales_id_red_social_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: redes_sociales_id_red_social_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.redes_sociales_id_red_social_seq OWNED BY public.redes_sociales.id_red_social;


--
-- Name: refresh_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.refresh_tokens (
    id integer NOT NULL,
    token_hash character varying(64) NOT NULL,
    numero_identificacion character varying(20) NOT NULL,
    vencimiento timestamp with time zone NOT NULL,
    revocado boolean DEFAULT false NOT NULL
);


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.refresh_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.refresh_tokens_id_seq OWNED BY public.refresh_tokens.id;


--
-- Name: religion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.religion (
    id_religion integer NOT NULL,
    nombre character varying(80) NOT NULL
);


--
-- Name: religion_id_religion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.religion_id_religion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: religion_id_religion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.religion_id_religion_seq OWNED BY public.religion.id_religion;


--
-- Name: rol_permiso; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rol_permiso (
    id_rol integer NOT NULL,
    id_permiso integer NOT NULL
);


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id_rol integer NOT NULL,
    nombre character varying(50) NOT NULL
);


--
-- Name: roles_id_rol_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.roles_id_rol_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: roles_id_rol_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.roles_id_rol_seq OWNED BY public.roles.id_rol;


--
-- Name: usuario_rol; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuario_rol (
    numero_identificacion character varying(20) NOT NULL,
    id_rol integer NOT NULL
);


--
-- Name: usuarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuarios (
    numero_identificacion character varying(20) NOT NULL,
    tipo_identificacion character varying(20) NOT NULL,
    nombres character varying(120) NOT NULL,
    apellidos character varying(120) NOT NULL,
    password_hash character varying(255),
    estado character varying(20) DEFAULT 'activo'::character varying NOT NULL,
    intentos_fallidos integer DEFAULT 0 NOT NULL,
    bloqueado_hasta timestamp with time zone
);


--
-- Name: asistencia id_asistencia; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia ALTER COLUMN id_asistencia SET DEFAULT nextval('public.asistencia_id_asistencia_seq'::regclass);


--
-- Name: asociacion_institucion id_asociacion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asociacion_institucion ALTER COLUMN id_asociacion SET DEFAULT nextval('public.asociacion_institucion_id_asociacion_seq'::regclass);


--
-- Name: auditoria id_auditoria; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditoria ALTER COLUMN id_auditoria SET DEFAULT nextval('public.auditoria_id_auditoria_seq'::regclass);


--
-- Name: barrio id_barrio; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.barrio ALTER COLUMN id_barrio SET DEFAULT nextval('public.barrio_id_barrio_seq'::regclass);


--
-- Name: contactos id_contacto; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactos ALTER COLUMN id_contacto SET DEFAULT nextval('public.contactos_id_contacto_seq'::regclass);


--
-- Name: curso id_curso; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curso ALTER COLUMN id_curso SET DEFAULT nextval('public.curso_id_curso_seq'::regclass);


--
-- Name: curso_persona id_matricula; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curso_persona ALTER COLUMN id_matricula SET DEFAULT nextval('public.curso_persona_id_matricula_seq'::regclass);


--
-- Name: entregable id_entregable; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entregable ALTER COLUMN id_entregable SET DEFAULT nextval('public.entregable_id_entregable_seq'::regclass);


--
-- Name: eps id_eps; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.eps ALTER COLUMN id_eps SET DEFAULT nextval('public.eps_id_eps_seq'::regclass);


--
-- Name: estado_persona id_estado; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estado_persona ALTER COLUMN id_estado SET DEFAULT nextval('public.estado_persona_id_estado_seq'::regclass);


--
-- Name: inscripcion_formulario id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inscripcion_formulario ALTER COLUMN id SET DEFAULT nextval('public.inscripcion_formulario_id_seq'::regclass);


--
-- Name: institucion id_institucion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.institucion ALTER COLUMN id_institucion SET DEFAULT nextval('public.institucion_id_institucion_seq'::regclass);


--
-- Name: permisos id_permiso; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permisos ALTER COLUMN id_permiso SET DEFAULT nextval('public.permisos_id_permiso_seq'::regclass);


--
-- Name: profesiones id_profesion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profesiones ALTER COLUMN id_profesion SET DEFAULT nextval('public.profesiones_id_profesion_seq'::regclass);


--
-- Name: programa id_programa; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programa ALTER COLUMN id_programa SET DEFAULT nextval('public.programa_id_programa_seq'::regclass);


--
-- Name: programa_persona id_programa_persona; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programa_persona ALTER COLUMN id_programa_persona SET DEFAULT nextval('public.programa_persona_id_programa_persona_seq'::regclass);


--
-- Name: redes_sociales id_red_social; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.redes_sociales ALTER COLUMN id_red_social SET DEFAULT nextval('public.redes_sociales_id_red_social_seq'::regclass);


--
-- Name: refresh_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens ALTER COLUMN id SET DEFAULT nextval('public.refresh_tokens_id_seq'::regclass);


--
-- Name: religion id_religion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.religion ALTER COLUMN id_religion SET DEFAULT nextval('public.religion_id_religion_seq'::regclass);


--
-- Name: roles id_rol; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles ALTER COLUMN id_rol SET DEFAULT nextval('public.roles_id_rol_seq'::regclass);


--
-- Name: acudiente_persona acudiente_persona_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acudiente_persona
    ADD CONSTRAINT acudiente_persona_pkey PRIMARY KEY (id_acudiente, numero_identificacion_persona);


--
-- Name: acudiente acudiente_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acudiente
    ADD CONSTRAINT acudiente_pkey PRIMARY KEY (numero_identificacion);


--
-- Name: administrador administrador_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.administrador
    ADD CONSTRAINT administrador_pkey PRIMARY KEY (numero_identificacion);


--
-- Name: alembic_version alembic_version_pkc; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alembic_version
    ADD CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num);


--
-- Name: asistencia asistencia_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia
    ADD CONSTRAINT asistencia_pkey PRIMARY KEY (id_asistencia);


--
-- Name: asociacion_institucion asociacion_institucion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asociacion_institucion
    ADD CONSTRAINT asociacion_institucion_pkey PRIMARY KEY (id_asociacion);


--
-- Name: auditoria auditoria_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditoria
    ADD CONSTRAINT auditoria_pkey PRIMARY KEY (id_auditoria);


--
-- Name: barrio barrio_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.barrio
    ADD CONSTRAINT barrio_pkey PRIMARY KEY (id_barrio);


--
-- Name: contactos contactos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactos
    ADD CONSTRAINT contactos_pkey PRIMARY KEY (id_contacto);


--
-- Name: curso_persona curso_persona_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curso_persona
    ADD CONSTRAINT curso_persona_pkey PRIMARY KEY (id_matricula);


--
-- Name: curso curso_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curso
    ADD CONSTRAINT curso_pkey PRIMARY KEY (id_curso);


--
-- Name: entregable entregable_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entregable
    ADD CONSTRAINT entregable_pkey PRIMARY KEY (id_entregable);


--
-- Name: eps eps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.eps
    ADD CONSTRAINT eps_pkey PRIMARY KEY (id_eps);


--
-- Name: estado_persona estado_persona_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estado_persona
    ADD CONSTRAINT estado_persona_pkey PRIMARY KEY (id_estado);


--
-- Name: inscripcion_formulario inscripcion_formulario_id_respuesta_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inscripcion_formulario
    ADD CONSTRAINT inscripcion_formulario_id_respuesta_key UNIQUE (id_respuesta);


--
-- Name: inscripcion_formulario inscripcion_formulario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inscripcion_formulario
    ADD CONSTRAINT inscripcion_formulario_pkey PRIMARY KEY (id);


--
-- Name: institucion institucion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.institucion
    ADD CONSTRAINT institucion_pkey PRIMARY KEY (id_institucion);


--
-- Name: permisos permisos_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permisos
    ADD CONSTRAINT permisos_nombre_key UNIQUE (nombre);


--
-- Name: permisos permisos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permisos
    ADD CONSTRAINT permisos_pkey PRIMARY KEY (id_permiso);


--
-- Name: persona persona_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.persona
    ADD CONSTRAINT persona_pkey PRIMARY KEY (numero_identificacion);


--
-- Name: preceptor_persona preceptor_persona_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preceptor_persona
    ADD CONSTRAINT preceptor_persona_pkey PRIMARY KEY (numero_identificacion_persona, id_preceptor, fecha_inicio);


--
-- Name: profesiones profesiones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profesiones
    ADD CONSTRAINT profesiones_pkey PRIMARY KEY (id_profesion);


--
-- Name: profesor profesor_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profesor
    ADD CONSTRAINT profesor_pkey PRIMARY KEY (numero_identificacion);


--
-- Name: programa programa_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programa
    ADD CONSTRAINT programa_nombre_key UNIQUE (nombre);


--
-- Name: programa_persona programa_persona_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programa_persona
    ADD CONSTRAINT programa_persona_pkey PRIMARY KEY (id_programa_persona);


--
-- Name: programa programa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programa
    ADD CONSTRAINT programa_pkey PRIMARY KEY (id_programa);


--
-- Name: redes_sociales redes_sociales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.redes_sociales
    ADD CONSTRAINT redes_sociales_pkey PRIMARY KEY (id_red_social);


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: religion religion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.religion
    ADD CONSTRAINT religion_pkey PRIMARY KEY (id_religion);


--
-- Name: rol_permiso rol_permiso_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rol_permiso
    ADD CONSTRAINT rol_permiso_pkey PRIMARY KEY (id_rol, id_permiso);


--
-- Name: roles roles_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_nombre_key UNIQUE (nombre);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id_rol);


--
-- Name: barrio uq_barrio_nombre_localidad; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.barrio
    ADD CONSTRAINT uq_barrio_nombre_localidad UNIQUE (nombre, localidad);


--
-- Name: usuario_rol usuario_rol_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario_rol
    ADD CONSTRAINT usuario_rol_pkey PRIMARY KEY (numero_identificacion, id_rol);


--
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (numero_identificacion);


--
-- Name: acudiente acudiente_id_barrio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acudiente
    ADD CONSTRAINT acudiente_id_barrio_fkey FOREIGN KEY (id_barrio) REFERENCES public.barrio(id_barrio);


--
-- Name: acudiente acudiente_numero_identificacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acudiente
    ADD CONSTRAINT acudiente_numero_identificacion_fkey FOREIGN KEY (numero_identificacion) REFERENCES public.usuarios(numero_identificacion);


--
-- Name: acudiente_persona acudiente_persona_id_acudiente_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acudiente_persona
    ADD CONSTRAINT acudiente_persona_id_acudiente_fkey FOREIGN KEY (id_acudiente) REFERENCES public.acudiente(numero_identificacion);


--
-- Name: acudiente_persona acudiente_persona_numero_identificacion_persona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.acudiente_persona
    ADD CONSTRAINT acudiente_persona_numero_identificacion_persona_fkey FOREIGN KEY (numero_identificacion_persona) REFERENCES public.persona(numero_identificacion);


--
-- Name: administrador administrador_numero_identificacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.administrador
    ADD CONSTRAINT administrador_numero_identificacion_fkey FOREIGN KEY (numero_identificacion) REFERENCES public.usuarios(numero_identificacion);


--
-- Name: asistencia asistencia_id_curso_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia
    ADD CONSTRAINT asistencia_id_curso_fkey FOREIGN KEY (id_curso) REFERENCES public.curso(id_curso);


--
-- Name: asistencia asistencia_numero_identificacion_persona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia
    ADD CONSTRAINT asistencia_numero_identificacion_persona_fkey FOREIGN KEY (numero_identificacion_persona) REFERENCES public.persona(numero_identificacion);


--
-- Name: contactos contactos_id_institucion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contactos
    ADD CONSTRAINT contactos_id_institucion_fkey FOREIGN KEY (id_institucion) REFERENCES public.institucion(id_institucion);


--
-- Name: curso curso_id_programa_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curso
    ADD CONSTRAINT curso_id_programa_fkey FOREIGN KEY (id_programa) REFERENCES public.programa(id_programa);


--
-- Name: curso curso_numero_identificacion_profesor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curso
    ADD CONSTRAINT curso_numero_identificacion_profesor_fkey FOREIGN KEY (numero_identificacion_profesor) REFERENCES public.profesor(numero_identificacion);


--
-- Name: curso_persona curso_persona_id_curso_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curso_persona
    ADD CONSTRAINT curso_persona_id_curso_fkey FOREIGN KEY (id_curso) REFERENCES public.curso(id_curso);


--
-- Name: curso_persona curso_persona_numero_identificacion_persona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.curso_persona
    ADD CONSTRAINT curso_persona_numero_identificacion_persona_fkey FOREIGN KEY (numero_identificacion_persona) REFERENCES public.persona(numero_identificacion);


--
-- Name: entregable entregable_id_curso_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entregable
    ADD CONSTRAINT entregable_id_curso_fkey FOREIGN KEY (id_curso) REFERENCES public.curso(id_curso);


--
-- Name: entregable entregable_numero_identificacion_persona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entregable
    ADD CONSTRAINT entregable_numero_identificacion_persona_fkey FOREIGN KEY (numero_identificacion_persona) REFERENCES public.persona(numero_identificacion);


--
-- Name: estado_persona estado_persona_numero_identificacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.estado_persona
    ADD CONSTRAINT estado_persona_numero_identificacion_fkey FOREIGN KEY (numero_identificacion) REFERENCES public.persona(numero_identificacion);


--
-- Name: institucion institucion_id_asociacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.institucion
    ADD CONSTRAINT institucion_id_asociacion_fkey FOREIGN KEY (id_asociacion) REFERENCES public.asociacion_institucion(id_asociacion);


--
-- Name: institucion institucion_id_barrio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.institucion
    ADD CONSTRAINT institucion_id_barrio_fkey FOREIGN KEY (id_barrio) REFERENCES public.barrio(id_barrio);


--
-- Name: persona persona_id_barrio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.persona
    ADD CONSTRAINT persona_id_barrio_fkey FOREIGN KEY (id_barrio) REFERENCES public.barrio(id_barrio);


--
-- Name: persona persona_id_eps_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.persona
    ADD CONSTRAINT persona_id_eps_fkey FOREIGN KEY (id_eps) REFERENCES public.eps(id_eps);


--
-- Name: persona persona_id_institucion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.persona
    ADD CONSTRAINT persona_id_institucion_fkey FOREIGN KEY (id_institucion) REFERENCES public.institucion(id_institucion);


--
-- Name: persona persona_id_religion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.persona
    ADD CONSTRAINT persona_id_religion_fkey FOREIGN KEY (id_religion) REFERENCES public.religion(id_religion);


--
-- Name: persona persona_numero_identificacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.persona
    ADD CONSTRAINT persona_numero_identificacion_fkey FOREIGN KEY (numero_identificacion) REFERENCES public.usuarios(numero_identificacion);


--
-- Name: preceptor_persona preceptor_persona_id_preceptor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preceptor_persona
    ADD CONSTRAINT preceptor_persona_id_preceptor_fkey FOREIGN KEY (id_preceptor) REFERENCES public.profesor(numero_identificacion);


--
-- Name: preceptor_persona preceptor_persona_numero_identificacion_persona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.preceptor_persona
    ADD CONSTRAINT preceptor_persona_numero_identificacion_persona_fkey FOREIGN KEY (numero_identificacion_persona) REFERENCES public.persona(numero_identificacion);


--
-- Name: profesor profesor_id_profesion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profesor
    ADD CONSTRAINT profesor_id_profesion_fkey FOREIGN KEY (id_profesion) REFERENCES public.profesiones(id_profesion);


--
-- Name: profesor profesor_numero_identificacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profesor
    ADD CONSTRAINT profesor_numero_identificacion_fkey FOREIGN KEY (numero_identificacion) REFERENCES public.usuarios(numero_identificacion);


--
-- Name: programa_persona programa_persona_id_programa_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programa_persona
    ADD CONSTRAINT programa_persona_id_programa_fkey FOREIGN KEY (id_programa) REFERENCES public.programa(id_programa);


--
-- Name: programa_persona programa_persona_numero_identificacion_persona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programa_persona
    ADD CONSTRAINT programa_persona_numero_identificacion_persona_fkey FOREIGN KEY (numero_identificacion_persona) REFERENCES public.persona(numero_identificacion);


--
-- Name: redes_sociales redes_sociales_numero_identificacion_persona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.redes_sociales
    ADD CONSTRAINT redes_sociales_numero_identificacion_persona_fkey FOREIGN KEY (numero_identificacion_persona) REFERENCES public.persona(numero_identificacion);


--
-- Name: refresh_tokens refresh_tokens_numero_identificacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_numero_identificacion_fkey FOREIGN KEY (numero_identificacion) REFERENCES public.usuarios(numero_identificacion);


--
-- Name: rol_permiso rol_permiso_id_permiso_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rol_permiso
    ADD CONSTRAINT rol_permiso_id_permiso_fkey FOREIGN KEY (id_permiso) REFERENCES public.permisos(id_permiso);


--
-- Name: rol_permiso rol_permiso_id_rol_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rol_permiso
    ADD CONSTRAINT rol_permiso_id_rol_fkey FOREIGN KEY (id_rol) REFERENCES public.roles(id_rol);


--
-- Name: usuario_rol usuario_rol_id_rol_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario_rol
    ADD CONSTRAINT usuario_rol_id_rol_fkey FOREIGN KEY (id_rol) REFERENCES public.roles(id_rol);


--
-- Name: usuario_rol usuario_rol_numero_identificacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario_rol
    ADD CONSTRAINT usuario_rol_numero_identificacion_fkey FOREIGN KEY (numero_identificacion) REFERENCES public.usuarios(numero_identificacion);


--
-- PostgreSQL database dump complete
--

\unrestrict K5xcbo7MNYJQlqYVWcP0R4m3eVnPNcb1ixrcXpNpXWd9MwuvK3xquF9ghcjovwK

