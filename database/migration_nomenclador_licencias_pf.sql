-- ============================================================================
-- MIGRACIÓN: NOMENCLADOR UNIFICADO DE LICENCIAS DE PLANTA FUNCIONAL (CPEM N° 25)
-- Agrega columnas PF + nombre sencillo para agentes + visibilidad en
-- public.tipos_licencias sin borrar ni romper solicitudes históricas (FK).
-- Idempotente: seguro ejecutar más de una vez en Supabase SQL Editor.
-- ============================================================================

ALTER TABLE public.tipos_licencias
  ALTER COLUMN codigo TYPE VARCHAR(30);

ALTER TABLE public.tipos_licencias
  ADD COLUMN IF NOT EXISTS pf_tramite_cod VARCHAR(30),
  ADD COLUMN IF NOT EXISTS pf_tipotramnro VARCHAR(10),
  ADD COLUMN IF NOT EXISTS pf_leyenda TEXT,
  ADD COLUMN IF NOT EXISTS nombre_agente VARCHAR(180),
  ADD COLUMN IF NOT EXISTS habilitado_agente BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS es_oficial_pf BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS siso_cod_equivalentes TEXT[] NOT NULL DEFAULT '{}'::text[];

CREATE INDEX IF NOT EXISTS idx_tipos_licencias_pf_cod
  ON public.tipos_licencias (LOWER(pf_tramite_cod));

-- Primera ejecución: conservar visibles las licencias que ya estaban activas
-- para no dejar vacío el formulario del agente hasta que administración revise.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.tipos_licencias WHERE habilitado_agente = true)
     AND NOT EXISTS (SELECT 1 FROM public.tipos_licencias WHERE es_oficial_pf = true) THEN
    UPDATE public.tipos_licencias
    SET habilitado_agente = true
    WHERE activo = true;
  END IF;
END $$;

-- Resincronizar la secuencia de tipo_licencia_id para evitar error de clave duplicada
DO $$
DECLARE
  v_seq text;
  v_max bigint;
BEGIN
  v_seq := pg_get_serial_sequence('public.tipos_licencias', 'tipo_licencia_id');
  SELECT COALESCE(MAX(tipo_licencia_id), 0) INTO v_max FROM public.tipos_licencias;
  IF v_seq IS NOT NULL AND v_max > 0 THEN
    PERFORM setval(v_seq, v_max, true);
  END IF;
END $$;

-- Tabla temporal con las 202 licencias oficiales LI (tipotramnro = '3')
WITH pf_li(codigo, descripcion, tipotramnro, categoria) AS (
VALUES
  ('201JP', 'Jurado Popular-Carga Pública-Articulo 225 Constitución Provincial - Art. 201 Cód', '3', 'Especial'),
  ('21016', 'Docente- Por designación Jefatura de Departamento Materias afines - Dto. 1016.', '3', 'Larga duración'),
  ('21028', 'Licencia por Adopción hasta 6 años de Edad - Ley 3358 - Art 4º - Inc a)', '3', 'Larga duración'),
  ('21029', 'Licencia por Adopción entre 6 y 10 años de Edad - Ley 3358 - Art 4º - Inc b)', '3', 'Larga duración'),
  ('21030', 'Licencia Adopción Adolescente entre 10 y 18 años de Edad - Ley 3358 - Art 4º -', '3', 'Larga duración'),
  ('21031', 'Extensión Licencia Adopción Múltiple - Ley 3358 - Art 4º - Inc d)', '3', 'Larga duración'),
  ('21032', 'Licencia Adopción con Discapacidad o Enfermedad Crónica - Ley 3358- Art 4º - Inc', '3', 'Larga duración'),
  ('21033', 'Licencia Adopcion Coadoptante - Ley 3358 - Artículo 4º - Inciso h)', '3', 'Larga duración'),
  ('21034', 'Extensión Licencia Adopcion Coadoptante dentro del año - Ley 3358 art 4º inc h.', '3', 'Larga duración'),
  ('21035', 'Licencia Pareja Parental en caso de Fallecimiento Adoptante - Ley 3358', '3', 'Corta duración'),
  ('21036', 'Licencia Adopción Período de Vinculación - Ley 3358', '3', 'Larga duración'),
  ('21039', 'Docente- Para ocupar cargo como asesor docente o de gestión administrativa.', '3', 'Larga duración'),
  ('2109c', 'CPE-Cambio de funciones transit. personal de riesgo COVID19', '3', 'Especial'),
  ('2111d', 'EPCAPP- Por aplicación art. 111 inc.d - Suspensión grave hasta 30 días.', '3', 'Especial'),
  ('21237', 'Docente- Licencia por designación Jefatura Educación Física (Dto.1237/91).', '3', 'Larga duración'),
  ('21324', 'Licencia Decreto 1324/2017', '3', 'Especial'),
  ('21399', 'Licencia por designación como Coordinador de Àrea', '3', 'Larga duración'),
  ('21405', 'CPE- Licencia Especial deportiva con Goce de Haberes.', '3', 'Especial'),
  ('21553', 'Docente- Licencia x desig. en cargos electivos c/ Funcionarios y/o Asesores.', '3', 'Larga duración'),
  ('21811', 'Docente- Licencia x designación como miembro J. Clasificación -Ley 1811.', '3', 'Larga duración'),
  ('21913', 'CPE- Licencia Gremial c/sueldo - Ley 1913.', '3', 'Larga duración'),
  ('21914', 'CPE- Licencia Gremial LSS - Ley 1913 C/Recupero.', '3', 'Larga duración'),
  ('21915', 'CPE- No cómputo de inasistencia por asistencia a Congresos y Plenarios.', '3', 'Corta duración'),
  ('21916', 'CPE- Licencia Gremial LSS -Ley 1913', '3', 'Larga duración'),
  ('21946', 'EPCAPP- Por designación Decreto N° 1946/96 - LSS', '3', 'Especial'),
  ('2194J', 'EPCAPP- Por designación Decreto 1946/96(Jef.Dpto)- LSS', '3', 'Especial'),
  ('2238a', 'Licencia no gestante, conyuge, conviviente o acopañante - Ley 3358 -Art.3º Inc.a', '3', 'Especial'),
  ('223a1', 'Licencia por Nacimiento - Ley 3358 - Art.3º Inciso a)', '3', 'Larga duración'),
  ('2252', 'EPCAPP- licencia anual', '3', 'Especial'),
  ('2252f', 'Licencia anual devengada en categoría superior fuera de CCT', '3', 'Especial'),
  ('2252g', 'EPCAPP- Días de viaje por uso de licencia anual.', '3', 'Especial'),
  ('2258b', 'Nacimiento Pretérmino - Ley 3358 - Ley 3358 - Artículo 3º - Inciso b)', '3', 'Larga duración'),
  ('2261', 'EPCAPP- Licencia por enfermedad (corto tratamiento)', '3', 'Corta duración'),
  ('2261a', 'EPCAPP- Licencia por enfermedad corto tratamiento EXCED. SIN SUELDO', '3', 'Corta duración'),
  ('2261c', 'EPCAPP- Licencia enfermedad corto tratamiento No Justificados Sin Sueldo', '3', 'Corta duración'),
  ('2261d', 'Prolongación Tratamiento de la Salud - Corto tratamiento - Ley 2890 Título II.', '3', 'Larga duración'),
  ('2262', 'EPCAPP-Licencia por enfermedad (largo tratamiento)', '3', 'Larga duración'),
  ('2262a', 'EPCAPP- Prolongación de Licencia por largo tratamiento (3er año al 50%)', '3', 'Larga duración'),
  ('2262c', 'Prolongación Largo Tratamiento - Ley 2890 - Titulo II - 5.3.1.b', '3', 'Larga duración'),
  ('2268', 'EPCAPP- Licencia por enfermedad en Abandono de tratamiento S/S', '3', 'Especial'),
  ('2273h', 'Nacmiento Prematuro - Gestación Superior a 32 semanas - Ley 3358 - Artículo 3º -', '3', 'Especial'),
  ('2273i', 'Nacmiento Prematuro - Gestación Inferior a 32 semanas-Ley 3358 - Artículo 3º - I', '3', 'Especial'),
  ('2273j', 'Parto Múltiple a termino - Ley 3358-Ley 3358 - Artículo 3º - Inciso c)', '3', 'Larga duración'),
  ('2273k', 'Parto Múltiple Pretérmino - Ley 3358 - Ley 3358 - Artículo 3º - Inciso c)', '3', 'Larga duración'),
  ('2273L', 'Parto Múltiple Prematuro - Gestación Superior a 32 semanas-Ley 3358 - Artículo 3', '3', 'Larga duración'),
  ('2273m', 'Parto Múltiple Prematuro - Gestación Inferior a 32 semanas-Ley 3358 - Artículo 3', '3', 'Larga duración'),
  ('2273n', 'Licencia por Embarazo de Alto Riesgo - Ley 3358 art 5º', '3', 'Larga duración'),
  ('2273o', 'Licencia por Interrupción de Embarazo - Ley 3358 art 6º', '3', 'Larga duración'),
  ('2273p', 'Nacimiento con malformaciones congénitas certificadas por autoridad médica para', '3', 'Larga duración'),
  ('2275', 'EPCAPP- Franquicia por lactancia', '3', 'Especial'),
  ('2275a', 'Licencia por período de Franquicia para atención del Lactante Ley 3358 art8º', '3', 'Especial'),
  ('2275b', 'Licencia por Franquicia para la atención del Lactante en Guarda Legal Ley 3358', '3', 'Especial'),
  ('2276a', 'Licencia Franquicia Adaptación Escolar Hijo/a - Ley 3358', '3', 'Corta duración'),
  ('2276b', 'Licencia por Franquicia por acto Escolar del/la hijo/a - Ley 2276b', '3', 'Especial'),
  ('2277A', 'EPCAPP- Lic. p/asumir cargos electivos o polit. en orden Nac, Prov. o Munic. LSS', '3', 'Larga duración'),
  ('2278A', 'EPCAPP - Licencia por matrimonio del agente', '3', 'Corta duración'),
  ('2278B', 'EPCAPP-Lic. por matrimonio de hijos del agente', '3', 'Corta duración'),
  ('2278C', 'EPCAPP-Lic. por nacimiento hijos del agente varón', '3', 'Larga duración'),
  ('2278D', 'EPCAPP-Licencia por fallecimiento conyugue o parientes consanguineos de 1er. gdo', '3', 'Corta duración'),
  ('2278E', 'EPCAPP - Lic. por fallecimiento de parientes afines consang. 2º grado', '3', 'Corta duración'),
  ('2278F', 'EPCAPP- Licencia por enfermedad Integrante del grupo fliar.', '3', 'Especial'),
  ('2278g', 'EPCAPP- Lic. por enfermedad Integ. del grupo fliar. Exced. Desc. Lic. anual', '3', 'Especial'),
  ('2278h', 'EPCAPP- Licencia por enfermedad integ. del grupo fliar. Exced. sin sueldo', '3', 'Especial'),
  ('2278i', 'Lic.Responsabe/co-responsable con el difunto de hijos menores-Ley', '3', 'Especial'),
  ('2278j', 'EPCAPP- Licencia por enfermedad Integ. del grupo fliar. No Justif. sin sueldo', '3', 'Especial'),
  ('2278k', 'EPCAPP- Licencia por Fallecimiento de hermanos', '3', 'Corta duración'),
  ('2278l', 'Lic Días de Viaje- mas de 400km - por Fallecimiento Familiar - Ley 2890 - Cap.5.', '3', 'Corta duración'),
  ('2278m', 'Lic Días de Viaje- mas de 400km - por Fallecimiento Familiar - Afines 1º y 2º gr', '3', 'Corta duración'),
  ('2278p', 'Licencia persona no gestante - Sin Goce de Haberes (75 días) - Ley 3358 - Artícu', '3', 'Especial'),
  ('2278q', 'Licencia no gestante / Pretérmino - Prematuro - 80 días - Ley 3358-Ley 3358 - Ar', '3', 'Larga duración'),
  ('2278t', 'Licencia no gestante / Multiple a Término - 60 días - Ley 3358 - inciso c)', '3', 'Especial'),
  ('2278w', 'Licencia no gestante/Multiple a Pretérmino/Prematuro-Ley 3358 - Artículo 3 - Inc', '3', 'Larga duración'),
  ('2278z', 'Licencia por Nacimiento Transferida al No Gestante - Ley 3358Ley 3358 - Artículo', '3', 'Larga duración'),
  ('2278z1', 'Licencia No Gestante para uso dentro del año de vida del/la Hijo/a-Art 3 - Inc f', '3', 'Especial'),
  ('2278z2', 'Licencia Tecnicas Reproducción Asistida-Acomp. Cónyuge o Conviviente - Ley 3358', '3', 'Especial'),
  ('2278z3', 'Nacimiento con malformaciones congénitas certificadas por autoridad médica para', '3', 'Larga duración'),
  ('2279', 'EPCAPP- Licencia por asuntos particulares especiales s/sueldo', '3', 'Especial'),
  ('2279a', 'EPCAPP- Licencia por razones de fuerza mayor o familiares sin sueldo', '3', 'Especial'),
  ('2280', 'EPCAPP - Licencia extraordinaria por razones particulares', '3', 'Corta duración'),
  ('2281', 'EPCAPP - Licencia para rendir exámen-Capacitación sin auspicio oficial', '3', 'Especial'),
  ('2281a', 'EPCAPP- Licencia para rendir exámen - Capacitación con auspicio oficial', '3', 'Especial'),
  ('2282', 'EPCAPP- Permiso para asistir a clases o cursos prácticos', '3', 'Corta duración'),
  ('2283', 'EPCAPP- Licencia p/ realizar estudios o act. cultural (Sin auspicio oficial)', '3', 'Corta duración'),
  ('2284', 'EPCAPP- Licencia p/ realizar estudios o act. cultural (con auspicio oficial)', '3', 'Corta duración'),
  ('22911', 'CPE- Permiso Gremial - por día - Ley 1913.', '3', 'Larga duración'),
  ('22912', 'CPE- No cómputo de inasist. x días de viaje, por asistir a Congresos y Plenarios', '3', 'Corta duración'),
  ('22913', 'CPE- Licencia x integrar lista oficializada - Ley 1913 -', '3', 'Especial'),
  ('22914', 'CPE- Licencia Gremial para apoderados de listas oficializadas - Ley 1913 -', '3', 'Larga duración'),
  ('22915', 'CPE- Franquicia gremial - por hora - Ley 1913 -', '3', 'Larga duración'),
  ('2296a', 'EPCAPP- Inasistencia sin encuadre - descuenta licencia anual', '3', 'Especial'),
  ('2296b', 'EPCAPP- Inasistencia sin encuadre - descuento de haberes', '3', 'Especial'),
  ('2306L', 'Docente- Por estudio con sueldo.', '3', 'Especial'),
  ('2309b', 'Docente- Por integrar Junta Electoral Docente', '3', 'Especial'),
  ('23114', 'Docente- Justif.Aus.Supl. (Matr,Adop,Don,Fallec y Nac.hijo varón)Med,Tec,Sup,Esp', '3', 'Especial'),
  ('23117', 'Docente- Lic. x aplicación Ley l66l p/ designación en cargo jerárq.- Dcto.3174', '3', 'Especial'),
  ('23180', 'Lic. CS para desemp. funciones como aut. Asoc. Mutual - Ley 3180', '3', 'Especial'),
  ('2318a', 'Lic. SS para desemp. funciones como aut. Asoc. Mutual - Ley 3180', '3', 'Especial'),
  ('2323', 'Docente- Lic. p/ cursos de perfec. y becas sin ausp.of, autor. por Rs con sueldo', '3', 'Especial'),
  ('23493', 'Docente- Licencia para ocupar cargos en Puestos de Capacitación LSS', '3', 'Larga duración'),
  ('2354c', 'Docente- Suspensión hasta cinco días sin sueldo, con resolución.', '3', 'Especial'),
  ('2354d', 'CPE-Suspensión desde 6 hasta 90 días sin sueldo, con resolución.', '3', 'Especial'),
  ('2354e', 'Docente- Postergación de Ascenso.', '3', 'Especial'),
  ('2354f', 'Docente- Retrogradación de Jerarquía.', '3', 'Especial'),
  ('2358b', 'Nacimiento Pretérmino - Ley 3358 - Ley 3358 - Artículo 3º - Inciso b)', '3', 'Larga duración'),
  ('2367a', 'CPE- Licencia p/ precandidato tit. lista oficializada- sin sueldo- Dcto.1367/93', '3', 'Especial'),
  ('2367b', 'CPE- Licencia p/ candidato tit. lista oficializada- con sueldo- Dcto.1367/93', '3', 'Especial'),
  ('2388', 'Año Nuevo Mapuche 23/24 de Junio', '3', 'Corta duración'),
  ('23951', 'Docente- Lic. x desig.en cargo no direct.mayor jerarq. dentro del mismo Esc. LSS', '3', 'Larga duración'),
  ('23952', 'Docente- Lic.x desig.como personal directivo sup.c/Cargo u Horas cát. c/Lic.1661', '3', 'Especial'),
  ('23953', 'Docente- Lic.x desig. p/ocupar cargos de Prosecretarios o Secretarios x Sup. LSS', '3', 'Especial'),
  ('23954', 'Docente- Lic.x desig. como Asesor Pedagógico o Aux. de Asesor Pedagógico. LSS', '3', 'Larga duración'),
  ('23955', 'Docente-Lic.x desig.en cargo no direct.de mayor jerarq.c/1 cargo o 12 hs = Est.', '3', 'Larga duración'),
  ('23956', 'Docente- Lic.x desig. en cargo de Prosec.o Secretario con 1 cargo o 12 hs-LSS', '3', 'Especial'),
  ('23957', 'Docente- Lic.x ocupar cargo de Jefe de Area I.F.D. - Res.1019/92- LSS', '3', 'Especial'),
  ('24029', 'Licencia por Adopción entre 6 y 10 años de Edad - Ley 3358 - Art 4º - Inc b)', '3', 'Larga duración'),
  ('2403', 'Docente- Licencia anual.', '3', 'Especial'),
  ('24030', 'Licencia Adopción Adolescente entre 10 y 18 años de Edad - Ley 3358 - Art 4º -', '3', 'Larga duración'),
  ('24031', 'Extensión Licencia Adopción Múltiple - Ley 3358 - Art 4º - Inc d)', '3', 'Larga duración'),
  ('24032', 'Licencia Adopción con Discapacidad o Enfermedad Crónica - Ley 3358- Art 4º - Inc', '3', 'Larga duración'),
  ('24033', 'Licencia Adopcion Coadoptante - Ley 3358 - Artículo 4º - Inciso h)', '3', 'Larga duración'),
  ('24034', 'Extensión Licencia Adopcion Coadoptante dentro del año - Ley 3358 art 4º inc h.', '3', 'Larga duración'),
  ('24035', 'Licencia Pareja Parental en caso de Fallecimiento Adoptante - Ley 3358', '3', 'Corta duración'),
  ('2403a', 'Docente- Licencia anual previo a la Jubilación', '3', 'Larga duración'),
  ('2404a', 'Docente- Licencia por Enfermedad (Corto tratamiento)', '3', 'Corta duración'),
  ('2404b', 'Docente- Licencia por Enfermedad (Largo tratamiento).', '3', 'Larga duración'),
  ('2404e', 'Docente- Licencia por Familiar enfermo.', '3', 'Corta duración'),
  ('2406a', 'Docente- Licencia por Ejercicio en cargo de representación política. LSS', '3', 'Larga duración'),
  ('2406c', 'Docente- Para por estudio sin auspicio oficial.', '3', 'Especial'),
  ('2406d', 'Docente- Licencia por razones particulares. LSS', '3', 'Corta duración'),
  ('2406e', 'Docente- Licencia x razones de estudio - LSS', '3', 'Especial'),
  ('2406f', 'Docente- Licencia p/ realizar estudios en el país o en el extranjero c/ Ausp. Of', '3', 'Corta duración'),
  ('2406h', 'Docente- Licencia por Actividades deportivas no rentables.', '3', 'Especial'),
  ('2406i', 'Docente- Licencia x ausentarse del país acompañando a su cónyuge - LSS', '3', 'Especial'),
  ('2408a', 'Docente- Licencia x nacimiento de hijos del agente varón.', '3', 'Larga duración'),
  ('2408c', 'Docente- Licencia x Fenómenos meteorológicos y causas de fuerza mayor.', '3', 'Corta duración'),
  ('2408d', 'Docente- Falta justificada por Razones particulares.', '3', 'Corta duración'),
  ('2408e', 'Docente- Permiso x Donación de sangre.', '3', 'Corta duración'),
  ('2408g', 'Docente- Lic. p/integrar mesas examinadoras en turnos oficiales de exámenes.', '3', 'Corta duración'),
  ('2408p', 'Licencia persona no gestante - Sin Goce de Haberes (75 días) - Ley 3358 - Artícu', '3', 'Especial'),
  ('2408q', 'Licencia no gestante / Multiple a Término - 60 días - Ley 3358 - inciso c', '3', 'Especial'),
  ('2408r', 'Licencia no gestante/Multiple a Pretérmino/Prematuro-Ley 3358 - Artículo 3 - Inc', '3', 'Larga duración'),
  ('2409c', 'Docente- Cambio de funciones.', '3', 'Especial'),
  ('2413b', 'EPCAPP- Franquicia x Donación de sangre', '3', 'Corta duración'),
  ('2434a', 'Licencia por Adopción hasta 6 años de Edad - Ley 3358 - Art 4º - Inc a)', '3', 'Larga duración'),
  ('2438a', 'Licencia no gestante, conyuge, conviviente o acopañante - Ley 3358 -Art.3º Inc.a', '3', 'Especial'),
  ('243a1', 'Licencia por Nacimiento - Ley 3358 - Art.3º inc.a)', '3', 'Larga duración'),
  ('243a2', 'Parto Múltiple a termino - Ley 3358-Ley 3358 - Artículo 3º - Inciso c)', '3', 'Larga duración'),
  ('243c1', 'Parto Múltiple Pretérmino - Ley 3358 - Ley 3358 - Artículo 3º - Inciso c)', '3', 'Larga duración'),
  ('243c2', 'Parto Múltiple Prematuro - Gestación Superior a 32 semanas-Ley 3358 - Artículo 3', '3', 'Larga duración'),
  ('243c3', 'Parto Múltiple Prematuro - Gestación Inferior a 32 semanas-Ley 3358 - Artículo 3', '3', 'Larga duración'),
  ('243cz', 'Licencia por Nacimiento Transferida al No Gestante - Ley 3358Ley 3358 - Artículo', '3', 'Larga duración'),
  ('243d1', 'Nacimiento con malformaciones congénitas certificadas por autoridad médica para', '3', 'Larga duración'),
  ('243d2', 'Nacimiento con malformaciones congénitas certificadas por autoridad médica para', '3', 'Larga duración'),
  ('244a1', 'Docente- Licencia x Enfermedad (Corto tratamiento) LSS', '3', 'Corta duración'),
  ('244b1', 'Docente- Prolongación de Licencia por largo tratamiento (3er año al 50%)', '3', 'Larga duración'),
  ('244c1', 'CPE- Prolongación del accidente de trabajo a partir del tercer año (50% Sueldo).', '3', 'Larga duración'),
  ('244d5', 'Licencia por interrupción de embarazo o alumbramiento sin vida - Res. 1103/19', '3', 'Larga duración'),
  ('244e1', 'Docente- Licencia x atención de familiar enfermo. LSS', '3', 'Corta duración'),
  ('244e2', 'Ampliación Llicencia por atención de familiar enfermo (crónica/grave/postración)', '3', 'Corta duración'),
  ('24553', 'Docente- Licencia por aplicación Dto. 553/00. LSS', '3', 'Especial'),
  ('24557', 'CPE- Licencia x Accidente de trabajo - Ley 24557.', '3', 'Especial'),
  ('24558', 'CPE- Licencia por Enfermedad Profesional', '3', 'Especial'),
  ('246e1', 'Docente- Prorroga segundo año de la licencia 6 e). LSS', '3', 'Larga duración'),
  ('246g1', 'Docente- Licencia x Matrimonio del agente.', '3', 'Corta duración'),
  ('246g2', 'Docente- Licencia x Matrimonio de los hijos del agente.', '3', 'Corta duración'),
  ('2473f', 'Licencia por Interrupción de Embarazo - Ley 3358 art 6º', '3', 'Larga duración'),
  ('2475', 'Licencia por período de Franquicia para atención del Lactante Ley 3358 art8º', '3', 'Especial'),
  ('2475b', 'Licencia por Franquicia para la atención del Lactante en Guarda Legal Ley 3358', '3', 'Especial'),
  ('2478z2', 'Licencia Tecnicas Reproducción Asistida-Acomp. Cónyuge o Conviviente - Ley 3358', '3', 'Especial'),
  ('248b1', 'Docente- Licencia x Fallecimiento de cónyuge o pariente consanguíneo de 1º grado', '3', 'Corta duración'),
  ('248b2', 'Docente- Licencia por fallecimiento de Hermanos.', '3', 'Corta duración'),
  ('248b3', 'Docente- Licencia x Fallecimiento de parientes afines de 2º grado.', '3', 'Corta duración'),
  ('248z1', 'Licencia No Gestante para uso dentro del año de vida del/la Hijo/a-Art 3 - Inc f', '3', 'Especial'),
  ('249c1', 'Docente- Cambio de funciones permanente.', '3', 'Larga duración'),
  ('249c2', 'Docente- Cambio de Funciones devenido de un Accidente de Trabajo', '3', 'Especial'),
  ('249c3', 'Docente- Cambio de Funciones devenido de una Enfermedad Profesional.', '3', 'Especial'),
  ('258b1', 'Nacmiento Prematuro - Gestación Superior a 32 semanas - Ley 3358 - Artículo 3º -', '3', 'Especial'),
  ('258b2', 'Nacmiento Prematuro - Gestación Inferior a 32 semanas-Ley 3358 - Artículo 3º - I', '3', 'Especial'),
  ('258b3', 'Licencia no gestante / Pretérmino - Prematuro - 80 días - Ley 3358-Ley 3358 - Ar', '3', 'Larga duración'),
  ('26017', 'Licencia Gremial sin Goce de Haberes autorizadas con Norma Legal', '3', 'Larga duración'),
  ('26103', 'Docente- Relevo de funciones para Prof. de Ed. Física embarazadas.', '3', 'Especial'),
  ('26107', 'Docente- Justificación de inasistencias para perfec. docente Rs. 039/93', '3', 'Especial'),
  ('26108', 'Docente- No comp. de inasist.p/ Prof.de Ed.Fís.a/c alumnos en camp.-Rs.830/93', '3', 'Especial'),
  ('26109', 'Docente- Lic. p/doc. embarazadas c/riesgo de contraer rubeola y/o sit. epidémica', '3', 'Especial'),
  ('26110', 'Docente- Lic. p/ docentes que tramitan traslado Interj. definitivo-Rs 548/94.LSS', '3', 'Especial'),
  ('26111', 'CPE- Justificación Inasistencia para agentes que sean requeridos x Defensa Civil', '3', 'Corta duración'),
  ('26112', 'Docente- Justificación Inasist. p/docentes acomp.en Viajes Educativos-Rs 2126/89', '3', 'Corta duración'),
  ('26114', 'Docente- Licencia para la realización Residencia-Rs.2197/99- Rs.1498/05', '3', 'Especial'),
  ('26115', 'Docente- Justif. inasist.p/doc.afectados particip. Prog.Encuentro y Juegos Rec,', '3', 'Especial'),
  ('26116', 'CPE- No cómputo de inasistencias para Consejeros Escolares-Rs. 1320/04', '3', 'Corta duración'),
  ('26117', 'Docente- Licencia p/docentes afectados a horas de Tiempo Institucional', '3', 'Especial'),
  ('26305', 'Licencia por Embarazo de Alto Riesgo - Ley 3358 art 5º', '3', 'Larga duración'),
  ('26703', 'Cambio de Tareas o destino agentes embarazadas CEPI- Res. 703/22', '3', 'Especial'),
  ('26751', 'Docente- Lic. x designación en cargo docente no dependiente del CPE. LSS', '3', 'Especial'),
  ('26752', 'Docente- Licencia x designación en horas cátedra de nivel terciario. LSS', '3', 'Especial'),
  ('26754', 'Docente- Lic. x designación en horas cátedra que superan las 24 Hs - LSS', '3', 'Especial'),
  ('2826', 'CPE- Compensación p/pte de mesa convoc.por la Just. Elect.Nac/Prov.-Dcto 2108/99', '3', 'Corta duración'),
  ('2839', 'CPE- Licencia por Festividad judía', '3', 'Corta duración'),
  ('340080', 'Licencia trabajador de reemplazo temporario - Ley 3400 - Art.80º', '3', 'Especial'),
  ('34054e', 'Licencia para asistir a turnos medicos - Ley 3400 - Art.54º', '3', 'Corta duración'),
  ('34054f', 'Ley 3400, Titulo III, Cap. 5°, Art. 54°-inciso f)', '3', 'Especial'),
  ('34054h', 'Relevo de funciones para Guardavidas Gestantes - Ley 3400 - Art.54', '3', 'Especial')
),
actualizadas AS (
  UPDATE public.tipos_licencias t
  SET
    pf_tramite_cod = p.codigo,
    pf_tipotramnro = p.tipotramnro,
    pf_leyenda = p.descripcion,
    es_oficial_pf = true
  FROM pf_li p
  WHERE LOWER(COALESCE(t.pf_tramite_cod, '')) = LOWER(p.codigo)
     OR LOWER(COALESCE(t.codigo, '')) = LOWER(p.codigo)
  RETURNING t.tipo_licencia_id, p.codigo
)
INSERT INTO public.tipos_licencias (
  codigo,
  nombre,
  categoria,
  sin_limite,
  max_dias_anio,
  dias_mensuales,
  tipo_dias,
  max_dias_seguidos,
  max_usos_anio,
  requiere_justificacion,
  requiere_obligaciones,
  descripccion,
  activo,
  pf_tramite_cod,
  pf_tipotramnro,
  pf_leyenda,
  nombre_agente,
  habilitado_agente,
  es_oficial_pf,
  siso_cod_equivalentes
)
SELECT
  p.codigo,
  LEFT(p.descripcion, 150),
  p.categoria,
  true,
  NULL,
  NULL,
  'continuos',
  NULL,
  NULL,
  true,
  false,
  p.descripcion,
  true,
  p.codigo,
  p.tipotramnro,
  p.descripcion,
  NULL,
  false,
  true,
  '{}'::text[]
FROM pf_li p
WHERE NOT EXISTS (
  SELECT 1 FROM public.tipos_licencias t
  WHERE LOWER(COALESCE(t.pf_tramite_cod, '')) = LOWER(p.codigo)
     OR LOWER(COALESCE(t.codigo, '')) = LOWER(p.codigo)
);

-- Resumen de control
SELECT
  es_oficial_pf,
  habilitado_agente,
  COUNT(*) AS cantidad
FROM public.tipos_licencias
GROUP BY es_oficial_pf, habilitado_agente
ORDER BY es_oficial_pf DESC, habilitado_agente DESC;
