--
-- PostgreSQL database dump
--

-- \restrict psUrAf8VjhW3onQlTKPieUUbQlaaaQZJGXlIGQpvbhLN0Y74pvA0yuV4EMubaIo

-- Dumped from database version 16.14 (Ubuntu 16.14-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.14 (Ubuntu 16.14-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: assessment_requirements; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.assessment_requirements (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    project_id bigint NOT NULL,
    title text NOT NULL,
    description text
);


ALTER TABLE public.assessment_requirements OWNER TO postgres;

--
-- Name: assessment_requirements_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.assessment_requirements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.assessment_requirements_id_seq OWNER TO postgres;

--
-- Name: assessment_requirements_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.assessment_requirements_id_seq OWNED BY public.assessment_requirements.id;


--
-- Name: blog_images; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.blog_images (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    blog_id bigint NOT NULL,
    file_name text,
    path text NOT NULL
);


ALTER TABLE public.blog_images OWNER TO postgres;

--
-- Name: blog_images_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.blog_images_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.blog_images_id_seq OWNER TO postgres;

--
-- Name: blog_images_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.blog_images_id_seq OWNED BY public.blog_images.id;


--
-- Name: blog_tags; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.blog_tags (
    tag_id bigint NOT NULL,
    blog_id bigint NOT NULL
);


ALTER TABLE public.blog_tags OWNER TO postgres;

--
-- Name: blogs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.blogs (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    title text NOT NULL,
    slug text NOT NULL,
    description text NOT NULL
);


ALTER TABLE public.blogs OWNER TO postgres;

--
-- Name: blogs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.blogs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.blogs_id_seq OWNER TO postgres;

--
-- Name: blogs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.blogs_id_seq OWNED BY public.blogs.id;


--
-- Name: companies; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.companies (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    name character varying(255) NOT NULL,
    email text,
    phone character varying(20),
    address text,
    website character varying(255),
    tax_id character varying(50),
    industry text,
    is_active boolean DEFAULT true,
    geotech_report boolean DEFAULT false,
    pdf_annotator boolean DEFAULT false
);


ALTER TABLE public.companies OWNER TO postgres;

--
-- Name: companies_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.companies_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.companies_id_seq OWNER TO postgres;

--
-- Name: companies_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.companies_id_seq OWNED BY public.companies.id;


--
-- Name: design_reviews; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.design_reviews (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    owner_id bigint NOT NULL,
    path text,
    output text,
    is_public boolean DEFAULT false
);


ALTER TABLE public.design_reviews OWNER TO postgres;

--
-- Name: design_reviews_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.design_reviews_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.design_reviews_id_seq OWNER TO postgres;

--
-- Name: design_reviews_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.design_reviews_id_seq OWNED BY public.design_reviews.id;


--
-- Name: files; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.files (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    folder_id bigint,
    name text,
    type text NOT NULL,
    path text,
    output text,
    system text,
    asset text,
    is_public boolean DEFAULT false
);


ALTER TABLE public.files OWNER TO postgres;

--
-- Name: files_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.files_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.files_id_seq OWNER TO postgres;

--
-- Name: files_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.files_id_seq OWNED BY public.files.id;


--
-- Name: findings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.findings (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    file_id bigint,
    page_number bigint,
    content text
);


ALTER TABLE public.findings OWNER TO postgres;

--
-- Name: findings_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.findings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.findings_id_seq OWNER TO postgres;

--
-- Name: findings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.findings_id_seq OWNED BY public.findings.id;


--
-- Name: folders; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.folders (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    name text NOT NULL,
    owner_id bigint,
    domain text,
    discipline text,
    is_public boolean DEFAULT false
);


ALTER TABLE public.folders OWNER TO postgres;

--
-- Name: folders_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.folders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.folders_id_seq OWNER TO postgres;

--
-- Name: folders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.folders_id_seq OWNED BY public.folders.id;


--
-- Name: projects; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.projects (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    owner_id bigint,
    client_name text NOT NULL,
    project_address text,
    street_name text,
    latitude numeric DEFAULT 0,
    longitude numeric DEFAULT 0,
    place_id text,
    proposed_development text,
    observation_narrative text,
    compliance_status boolean DEFAULT true,
    deviation_reason text,
    proposal_file_path text,
    proposal_file_summary text,
    template_file_path text,
    supporting_file_summary text,
    supporting_file_path text,
    number_of_boreholes bigint DEFAULT 0,
    targeted_from_depth numeric DEFAULT 0,
    targeted_to_depth numeric DEFAULT 0,
    rig_used text,
    methodology text,
    lead_author text,
    technical_reviewer text,
    site_description text,
    site_image_path text,
    site_inspection_date timestamp without time zone,
    site_image_info text,
    proposal_text_context text
);


ALTER TABLE public.projects OWNER TO postgres;

--
-- Name: projects_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.projects_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.projects_id_seq OWNER TO postgres;

--
-- Name: projects_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.projects_id_seq OWNED BY public.projects.id;


--
-- Name: report_sections; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.report_sections (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    report_id bigint NOT NULL,
    title text NOT NULL,
    "order" bigint DEFAULT 0,
    content_html text
);


ALTER TABLE public.report_sections OWNER TO postgres;

--
-- Name: report_sections_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.report_sections_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.report_sections_id_seq OWNER TO postgres;

--
-- Name: report_sections_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.report_sections_id_seq OWNED BY public.report_sections.id;


--
-- Name: report_settings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.report_settings (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    user_id bigint NOT NULL,
    abn_number character varying(20),
    acn_number character varying(20),
    email character varying(255),
    phone character varying(30),
    fax character varying(30),
    address character varying(500),
    company_name character varying(255),
    website character varying(255),
    logo_path character varying(500)
);


ALTER TABLE public.report_settings OWNER TO postgres;

--
-- Name: report_settings_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.report_settings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.report_settings_id_seq OWNER TO postgres;

--
-- Name: report_settings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.report_settings_id_seq OWNED BY public.report_settings.id;


--
-- Name: report_sub_sections; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.report_sub_sections (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    section_id bigint NOT NULL,
    title text NOT NULL,
    "order" bigint DEFAULT 0,
    content_html text
);


ALTER TABLE public.report_sub_sections OWNER TO postgres;

--
-- Name: report_sub_sections_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.report_sub_sections_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.report_sub_sections_id_seq OWNER TO postgres;

--
-- Name: report_sub_sections_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.report_sub_sections_id_seq OWNED BY public.report_sub_sections.id;


--
-- Name: report_topics; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.report_topics (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    project_id bigint NOT NULL,
    title text NOT NULL,
    "order" bigint DEFAULT 0,
    is_selected boolean DEFAULT true,
    is_custom boolean DEFAULT false
);


ALTER TABLE public.report_topics OWNER TO postgres;

--
-- Name: report_topics_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.report_topics_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.report_topics_id_seq OWNER TO postgres;

--
-- Name: report_topics_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.report_topics_id_seq OWNED BY public.report_topics.id;


--
-- Name: reports; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.reports (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    project_id bigint NOT NULL,
    title text NOT NULL,
    status text DEFAULT 'pending'::text
);


ALTER TABLE public.reports OWNER TO postgres;

--
-- Name: reports_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.reports_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.reports_id_seq OWNER TO postgres;

--
-- Name: reports_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.reports_id_seq OWNED BY public.reports.id;


--
-- Name: sub_topics; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sub_topics (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    topic_id bigint NOT NULL,
    title text NOT NULL,
    "order" bigint DEFAULT 0
);


ALTER TABLE public.sub_topics OWNER TO postgres;

--
-- Name: sub_topics_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.sub_topics_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.sub_topics_id_seq OWNER TO postgres;

--
-- Name: sub_topics_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.sub_topics_id_seq OWNED BY public.sub_topics.id;


--
-- Name: supporting_files; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.supporting_files (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    project_id bigint NOT NULL,
    file_path text NOT NULL,
    file_name text
);


ALTER TABLE public.supporting_files OWNER TO postgres;

--
-- Name: supporting_files_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.supporting_files_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.supporting_files_id_seq OWNER TO postgres;

--
-- Name: supporting_files_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.supporting_files_id_seq OWNED BY public.supporting_files.id;


--
-- Name: tags; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tags (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    title character varying(255) NOT NULL
);


ALTER TABLE public.tags OWNER TO postgres;

--
-- Name: tags_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.tags_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.tags_id_seq OWNER TO postgres;

--
-- Name: tags_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.tags_id_seq OWNED BY public.tags.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id bigint NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    email text NOT NULL,
    full_name character varying(255),
    password_hash text,
    phone_number character varying(20),
    provider text DEFAULT 'email'::text NOT NULL,
    is_verified boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT false,
    company_id bigint,
    terms_accepted_at timestamp with time zone,
    credits bigint DEFAULT 18,
    role text DEFAULT 'user'::text,
    is_admin boolean DEFAULT false,
    geotech_report boolean DEFAULT false,
    pdf_annotator boolean DEFAULT false,
    writing_style_profile text
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: verification_tokens; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.verification_tokens (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    token text,
    type text,
    expires_at timestamp with time zone,
    used boolean
);


ALTER TABLE public.verification_tokens OWNER TO postgres;

--
-- Name: verification_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.verification_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.verification_tokens_id_seq OWNER TO postgres;

--
-- Name: verification_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.verification_tokens_id_seq OWNED BY public.verification_tokens.id;


--
-- Name: assessment_requirements id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.assessment_requirements ALTER COLUMN id SET DEFAULT nextval('public.assessment_requirements_id_seq'::regclass);


--
-- Name: blog_images id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.blog_images ALTER COLUMN id SET DEFAULT nextval('public.blog_images_id_seq'::regclass);


--
-- Name: blogs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.blogs ALTER COLUMN id SET DEFAULT nextval('public.blogs_id_seq'::regclass);


--
-- Name: companies id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.companies ALTER COLUMN id SET DEFAULT nextval('public.companies_id_seq'::regclass);


--
-- Name: design_reviews id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.design_reviews ALTER COLUMN id SET DEFAULT nextval('public.design_reviews_id_seq'::regclass);


--
-- Name: files id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.files ALTER COLUMN id SET DEFAULT nextval('public.files_id_seq'::regclass);


--
-- Name: findings id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.findings ALTER COLUMN id SET DEFAULT nextval('public.findings_id_seq'::regclass);


--
-- Name: folders id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.folders ALTER COLUMN id SET DEFAULT nextval('public.folders_id_seq'::regclass);


--
-- Name: projects id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects ALTER COLUMN id SET DEFAULT nextval('public.projects_id_seq'::regclass);


--
-- Name: report_sections id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_sections ALTER COLUMN id SET DEFAULT nextval('public.report_sections_id_seq'::regclass);


--
-- Name: report_settings id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_settings ALTER COLUMN id SET DEFAULT nextval('public.report_settings_id_seq'::regclass);


--
-- Name: report_sub_sections id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_sub_sections ALTER COLUMN id SET DEFAULT nextval('public.report_sub_sections_id_seq'::regclass);


--
-- Name: report_topics id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_topics ALTER COLUMN id SET DEFAULT nextval('public.report_topics_id_seq'::regclass);


--
-- Name: reports id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reports ALTER COLUMN id SET DEFAULT nextval('public.reports_id_seq'::regclass);


--
-- Name: sub_topics id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sub_topics ALTER COLUMN id SET DEFAULT nextval('public.sub_topics_id_seq'::regclass);


--
-- Name: supporting_files id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.supporting_files ALTER COLUMN id SET DEFAULT nextval('public.supporting_files_id_seq'::regclass);


--
-- Name: tags id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tags ALTER COLUMN id SET DEFAULT nextval('public.tags_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Name: verification_tokens id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.verification_tokens ALTER COLUMN id SET DEFAULT nextval('public.verification_tokens_id_seq'::regclass);


--
-- Name: assessment_requirements assessment_requirements_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.assessment_requirements
    ADD CONSTRAINT assessment_requirements_pkey PRIMARY KEY (id);


--
-- Name: blog_images blog_images_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.blog_images
    ADD CONSTRAINT blog_images_pkey PRIMARY KEY (id);


--
-- Name: blog_tags blog_tags_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.blog_tags
    ADD CONSTRAINT blog_tags_pkey PRIMARY KEY (tag_id, blog_id);


--
-- Name: blogs blogs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.blogs
    ADD CONSTRAINT blogs_pkey PRIMARY KEY (id);


--
-- Name: companies companies_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.companies
    ADD CONSTRAINT companies_pkey PRIMARY KEY (id);


--
-- Name: design_reviews design_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.design_reviews
    ADD CONSTRAINT design_reviews_pkey PRIMARY KEY (id);


--
-- Name: files files_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.files
    ADD CONSTRAINT files_pkey PRIMARY KEY (id);


--
-- Name: findings findings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.findings
    ADD CONSTRAINT findings_pkey PRIMARY KEY (id);


--
-- Name: folders folders_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.folders
    ADD CONSTRAINT folders_pkey PRIMARY KEY (id);


--
-- Name: projects projects_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);


--
-- Name: report_sections report_sections_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_sections
    ADD CONSTRAINT report_sections_pkey PRIMARY KEY (id);


--
-- Name: report_settings report_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_settings
    ADD CONSTRAINT report_settings_pkey PRIMARY KEY (id);


--
-- Name: report_sub_sections report_sub_sections_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_sub_sections
    ADD CONSTRAINT report_sub_sections_pkey PRIMARY KEY (id);


--
-- Name: report_topics report_topics_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_topics
    ADD CONSTRAINT report_topics_pkey PRIMARY KEY (id);


--
-- Name: reports reports_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_pkey PRIMARY KEY (id);


--
-- Name: sub_topics sub_topics_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sub_topics
    ADD CONSTRAINT sub_topics_pkey PRIMARY KEY (id);


--
-- Name: supporting_files supporting_files_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.supporting_files
    ADD CONSTRAINT supporting_files_pkey PRIMARY KEY (id);


--
-- Name: tags tags_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tags
    ADD CONSTRAINT tags_pkey PRIMARY KEY (id);


--
-- Name: users uni_users_email; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT uni_users_email UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: verification_tokens verification_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.verification_tokens
    ADD CONSTRAINT verification_tokens_pkey PRIMARY KEY (id);


--
-- Name: idx_assessment_requirements_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_assessment_requirements_deleted_at ON public.assessment_requirements USING btree (deleted_at);


--
-- Name: idx_assessment_requirements_project_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_assessment_requirements_project_id ON public.assessment_requirements USING btree (project_id);


--
-- Name: idx_blog_images_blog_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_blog_images_blog_id ON public.blog_images USING btree (blog_id);


--
-- Name: idx_blog_images_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_blog_images_deleted_at ON public.blog_images USING btree (deleted_at);


--
-- Name: idx_blogs_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_blogs_deleted_at ON public.blogs USING btree (deleted_at);


--
-- Name: idx_blogs_slug; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX idx_blogs_slug ON public.blogs USING btree (slug);


--
-- Name: idx_companies_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_companies_deleted_at ON public.companies USING btree (deleted_at);


--
-- Name: idx_companies_name; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX idx_companies_name ON public.companies USING btree (name);


--
-- Name: idx_companies_tax_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX idx_companies_tax_id ON public.companies USING btree (tax_id);


--
-- Name: idx_design_reviews_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_design_reviews_deleted_at ON public.design_reviews USING btree (deleted_at);


--
-- Name: idx_files_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_files_deleted_at ON public.files USING btree (deleted_at);


--
-- Name: idx_findings_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_findings_deleted_at ON public.findings USING btree (deleted_at);


--
-- Name: idx_folders_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_folders_deleted_at ON public.folders USING btree (deleted_at);


--
-- Name: idx_projects_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_projects_deleted_at ON public.projects USING btree (deleted_at);


--
-- Name: idx_projects_owner_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_projects_owner_id ON public.projects USING btree (owner_id);


--
-- Name: idx_report_sections_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_report_sections_deleted_at ON public.report_sections USING btree (deleted_at);


--
-- Name: idx_report_sections_report_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_report_sections_report_id ON public.report_sections USING btree (report_id);


--
-- Name: idx_report_settings_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_report_settings_deleted_at ON public.report_settings USING btree (deleted_at);


--
-- Name: idx_report_settings_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX idx_report_settings_user_id ON public.report_settings USING btree (user_id);


--
-- Name: idx_report_sub_sections_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_report_sub_sections_deleted_at ON public.report_sub_sections USING btree (deleted_at);


--
-- Name: idx_report_sub_sections_section_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_report_sub_sections_section_id ON public.report_sub_sections USING btree (section_id);


--
-- Name: idx_report_topics_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_report_topics_deleted_at ON public.report_topics USING btree (deleted_at);


--
-- Name: idx_report_topics_project_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_report_topics_project_id ON public.report_topics USING btree (project_id);


--
-- Name: idx_reports_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_reports_deleted_at ON public.reports USING btree (deleted_at);


--
-- Name: idx_reports_project_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX idx_reports_project_id ON public.reports USING btree (project_id);


--
-- Name: idx_sub_topics_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_sub_topics_deleted_at ON public.sub_topics USING btree (deleted_at);


--
-- Name: idx_sub_topics_topic_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_sub_topics_topic_id ON public.sub_topics USING btree (topic_id);


--
-- Name: idx_supporting_files_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_supporting_files_deleted_at ON public.supporting_files USING btree (deleted_at);


--
-- Name: idx_supporting_files_project_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_supporting_files_project_id ON public.supporting_files USING btree (project_id);


--
-- Name: idx_tags_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_tags_deleted_at ON public.tags USING btree (deleted_at);


--
-- Name: idx_tags_title; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX idx_tags_title ON public.tags USING btree (title);


--
-- Name: idx_users_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_users_deleted_at ON public.users USING btree (deleted_at);


--
-- Name: idx_verification_tokens_token; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX idx_verification_tokens_token ON public.verification_tokens USING btree (token);


--
-- Name: idx_verification_tokens_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_verification_tokens_type ON public.verification_tokens USING btree (type);


--
-- Name: blog_tags fk_blog_tags_blog; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.blog_tags
    ADD CONSTRAINT fk_blog_tags_blog FOREIGN KEY (blog_id) REFERENCES public.blogs(id);


--
-- Name: blog_tags fk_blog_tags_tag; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.blog_tags
    ADD CONSTRAINT fk_blog_tags_tag FOREIGN KEY (tag_id) REFERENCES public.tags(id);


--
-- Name: blog_images fk_blogs_images; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.blog_images
    ADD CONSTRAINT fk_blogs_images FOREIGN KEY (blog_id) REFERENCES public.blogs(id);


--
-- Name: design_reviews fk_design_reviews_user; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.design_reviews
    ADD CONSTRAINT fk_design_reviews_user FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: findings fk_files_findings; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.findings
    ADD CONSTRAINT fk_files_findings FOREIGN KEY (file_id) REFERENCES public.files(id);


--
-- Name: files fk_folders_file; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.files
    ADD CONSTRAINT fk_folders_file FOREIGN KEY (folder_id) REFERENCES public.folders(id);


--
-- Name: folders fk_folders_user; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.folders
    ADD CONSTRAINT fk_folders_user FOREIGN KEY (owner_id) REFERENCES public.users(id);


--
-- Name: assessment_requirements fk_projects_assessment_requirements; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.assessment_requirements
    ADD CONSTRAINT fk_projects_assessment_requirements FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: reports fk_projects_report; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT fk_projects_report FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: supporting_files fk_projects_supporting_files; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.supporting_files
    ADD CONSTRAINT fk_projects_supporting_files FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: report_topics fk_projects_topics; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_topics
    ADD CONSTRAINT fk_projects_topics FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: report_sub_sections fk_report_sections_sub_sections; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_sub_sections
    ADD CONSTRAINT fk_report_sections_sub_sections FOREIGN KEY (section_id) REFERENCES public.report_sections(id);


--
-- Name: sub_topics fk_report_topics_sub_topics; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sub_topics
    ADD CONSTRAINT fk_report_topics_sub_topics FOREIGN KEY (topic_id) REFERENCES public.report_topics(id);


--
-- Name: report_sections fk_reports_sections; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.report_sections
    ADD CONSTRAINT fk_reports_sections FOREIGN KEY (report_id) REFERENCES public.reports(id);


--
-- Name: users fk_users_company; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT fk_users_company FOREIGN KEY (company_id) REFERENCES public.companies(id);


--
-- PostgreSQL database dump complete
--

-- \unrestrict psUrAf8VjhW3onQlTKPieUUbQlaaaQZJGXlIGQpvbhLN0Y74pvA0yuV4EMubaIo

