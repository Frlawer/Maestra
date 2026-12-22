// Listado oficial de motivos de Planta Funcional (CPEM N° 25 - ws.neuquen.gov.ar/web/)
// Tipos: AL=1 (Altas), TP=2 (Tomas de posesión), LI=3 (Licencias), SE=4 (Situaciones Especiales), CE=5 (Ceses)
export type PfMotivoTipo = 'AL' | 'TP' | 'LI' | 'SE' | 'CE';

export interface PfMotivoSeedRow {
  codigo: string;
  descripcion: string;
  tipo: PfMotivoTipo;
  tipotramnro: string;
}

export const PF_MOTIVOS_SEED_ROWS: PfMotivoSeedRow[] = [
  {
    "codigo": "1",
    "descripcion": "Altas Definitivas.",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "100",
    "descripcion": "Designación docente Interino.",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "101",
    "descripcion": "ALDG - Designación Titular o Aux. Servicio",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "102",
    "descripcion": "ALDG - Reincorporación",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "103",
    "descripcion": "ALDG - Traslado Jurisdiccional",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "104",
    "descripcion": "ALDG - Traslado Interj. Definitivo",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "105",
    "descripcion": "ALDG - Permuta Jurisdiccional",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "106",
    "descripcion": "ALDG - Traslado Disciplinario",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "107",
    "descripcion": "ALDG - Reubicación",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "108",
    "descripcion": "ALDG - Permuta Interjuridiccional",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "110",
    "descripcion": "Inherentes al cargo sin sueldo - Ley l661.",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "1101",
    "descripcion": "Jubilación Ordinaria.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1101a",
    "descripcion": "Jubilacion Ordinaria Secuencia 1600 - Cbio. De Func. Perm. Rs. 33/23",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1102",
    "descripcion": "Jubilación por Invalidez.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1102a",
    "descripcion": "Jubilacion por Invalidez Secuencia 1600 -Cbio. De Func. Perm. Rs. 33/23",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1103",
    "descripcion": "Retiro Voluntario (Dcto. /91).",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1104",
    "descripcion": "Razones Particulares.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1105",
    "descripcion": "Retiro Voluntario Ley 2025.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1106",
    "descripcion": "Jubilación anticipada Ley 2025 Art.3º.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1107",
    "descripcion": "Jubilación voluntaria Ley 2025 Art.7º.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1108",
    "descripcion": "Jubilación por edad avanzada.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "111",
    "descripcion": "Interino a término - Rs Nº 2077/16",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "112",
    "descripcion": "Alta Doc.Nivel Medio Reubicación Diseño Curricular Res. 692/23",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "1200",
    "descripcion": "Por determinación CPE.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1200x",
    "descripcion": "Cese CT Ley 2890",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1200z",
    "descripcion": "Cese AL 408 - Res. 888/21",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1201",
    "descripcion": "Cesantía.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1201a",
    "descripcion": "Cesantía Secuencia 1600 - Cbio. De Func. Perm. Rs. 33/23",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1202",
    "descripcion": "Exoneración.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1203",
    "descripcion": "Limitación de Servicios.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1205",
    "descripcion": "Jubilación de Oficio.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1206",
    "descripcion": "Fallecimiento.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1206a",
    "descripcion": "Fallecimiento Secuencia 1600 - Cbio. De Func. Perm. Rs. 33/23",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1207",
    "descripcion": "Finalización de Incompatibilidad.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1208",
    "descripcion": "Finalización de Cuatrimestre.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1209",
    "descripcion": "Término de Designación en Planta Temporaria.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1210",
    "descripcion": "Cese Principe Consorte (OFA-5).",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1212",
    "descripcion": "Cierre de Organismo.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1213",
    "descripcion": "Cierre de Curso/ Baja del Cargo",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1214",
    "descripcion": "Anulación, Cambio de Asignatura.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1215",
    "descripcion": "Baja de Suplente por reintegro del titular - interino - suplente.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1215a",
    "descripcion": "Baja del suplente-AL 402-, por reintegro del Tit.-Int.- Suplente",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1215B",
    "descripcion": "Baja de Suplentes en cargos Directivos",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1216",
    "descripcion": "Baja de Interino por designación del titular.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1217",
    "descripcion": "Cese Docente y no docente por finalización de contrato (EMETA).",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1218",
    "descripcion": "Cese Docente Artística - Res. 2094/92- concepto menor a muy bueno.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1220",
    "descripcion": "Baja por carga erronea",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1221",
    "descripcion": "Baja por cambio de Categoría Escalafonaria .",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1222",
    "descripcion": "En disponibilidad con sueldo.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1223",
    "descripcion": "Definitivo por situación especial.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1224.",
    "descripcion": "Disponible sin sueldo - Art. 20º Estatuto Docente",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1225a",
    "descripcion": "Por poseer otro cargo en igual Nivel-Ley 1633",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1225b",
    "descripcion": "Por no reunir los requisitos de Título -Ley 1633",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1225c",
    "descripcion": "Por no contar 1 año residencia (reserva) -Ley 1633",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1225d",
    "descripcion": "Doc.con continuidad condicionada (S/Tit)-Ley 1633",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1225e",
    "descripcion": "Cese de docentes que no solicitan la continuidad -Ley 1633",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1226",
    "descripcion": "Baja definitiva por finalización Disponibilidad C/sueldo.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1227",
    "descripcion": "Finalización Disponibilidad S/sueldo.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1228",
    "descripcion": "Aplic. Art 3º Dto 2637/91 (Doc. que acceden a un cargo Tit. y tenía otro cont.)",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1229",
    "descripcion": "Finalización de designación en Jefatura Departamento.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1230",
    "descripcion": "Cese docente de I.F.D. por aplicación Art. 20 y 22 del Reglamento oficial interino (Resolución 341/84).",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1231",
    "descripcion": "Cese en cargo Directivo por aplicación Res 1061/88",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1232",
    "descripcion": "Aplicación del Decreto 565/93.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1233",
    "descripcion": "Cambio de situación de revista de suplente a interino.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1234",
    "descripcion": "Por Orden o Sentencia Judicial",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1235",
    "descripcion": "Cese de funciones del Personal docente en Secretaría",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1236",
    "descripcion": "Finalización curso de especialización.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1237",
    "descripcion": "Cese por aplicación de trámite de AL 403",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1238",
    "descripcion": "Por licencia vencida del reemplazado.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1239",
    "descripcion": "BAJA POR DESIG. EN PTA.PTE.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1240",
    "descripcion": "Baja del suplente de Est. Privados",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1241",
    "descripcion": "Cese Director Interino Suplente Res.1623/01",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1242",
    "descripcion": "Baja por ascenso de jerarquìa",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1243",
    "descripcion": "Cese de Suplente por Vacante Reservada - Dto.632/91",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1245",
    "descripcion": "Cese suplente Sit. Especial Decreto Nº735/10",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1301",
    "descripcion": "Traslado Disciplinario.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1302",
    "descripcion": "Traslados Interjurisdiccional Definitivo.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1303",
    "descripcion": "Traslado Jurisdiccional Definitivo.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1304",
    "descripcion": "Permuta Jurisdiccional.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1305",
    "descripcion": "Permuta Interjurisdiccional.",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1306",
    "descripcion": "Reubicación fuera del CPE",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1307",
    "descripcion": "Reubicación dentro del C.P.E",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1600",
    "descripcion": "Baja Docentes p/reasignación Cambio de Funciones Permanente Rs. 33/23",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1601",
    "descripcion": "BAJA DE MENSUALIZADOS",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1602",
    "descripcion": "Finalización de Contrato Administrativo a término",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1603",
    "descripcion": "Rescinción Contrato Administrativo",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1611",
    "descripcion": "REUBICACION MENSUALIZADOS",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1621",
    "descripcion": "BAJA POR CAMBIO DE CAT. ESCALAFONARIA-MENSUALIZADOS",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "1631",
    "descripcion": "Cese de Mensualizado por finalizacion de contrato",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "2",
    "descripcion": "Altas Transitorias.",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "201JP",
    "descripcion": "Jurado Popular-Carga Pública-Articulo 225 Constitución Provincial - Art. 201 Cód",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "203",
    "descripcion": "ALDG - Adscripción",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "205",
    "descripcion": "ALDG - Ubicación Transitoria",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "206",
    "descripcion": "ALDG - Traslado Interj. Transitorio",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "207",
    "descripcion": "ALDG - Cambio de Funciones",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "208",
    "descripcion": "Cambio de turno cargos de Enseñanza Media, Tec. y Sup.",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "209",
    "descripcion": "Reasignación de Grado y Sección",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "210",
    "descripcion": "ALDG - Incompatibilidad Autorizada",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "2100a",
    "descripcion": "Artículo 1º - Resolución Nº 52-2020 - COVID-19",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2100b",
    "descripcion": "Artículo 7º - Resolución Nº 52-2020 - COVID-19",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2100c",
    "descripcion": "Artículo 8º - Resolución Nº 52-2020 - COVID-19",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "21016",
    "descripcion": "Docente- Por designación Jefatura de Departamento Materias afines - Dto. 1016.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21028",
    "descripcion": "Licencia por Adopción hasta 6 años de Edad - Ley 3358 - Art 4º - Inc a)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21029",
    "descripcion": "Licencia por Adopción entre 6 y 10 años de Edad - Ley 3358 - Art 4º - Inc b)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2102a",
    "descripcion": "CPE- Comisión inherente a la función (10 días max).",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "21030",
    "descripcion": "Licencia Adopción Adolescente entre 10 y 18 años de Edad - Ley 3358 - Art 4º -",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21031",
    "descripcion": "Extensión Licencia Adopción Múltiple - Ley 3358 - Art 4º - Inc d)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21032",
    "descripcion": "Licencia Adopción con Discapacidad o Enfermedad Crónica - Ley 3358- Art 4º - Inc",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21033",
    "descripcion": "Licencia Adopcion Coadoptante - Ley 3358 - Artículo 4º - Inciso h)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21034",
    "descripcion": "Extensión Licencia Adopcion Coadoptante dentro del año - Ley 3358 art 4º inc h.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21035",
    "descripcion": "Licencia Pareja Parental en caso de Fallecimiento Adoptante - Ley 3358",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21036",
    "descripcion": "Licencia Adopción Período de Vinculación - Ley 3358",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21039",
    "descripcion": "Docente- Para ocupar cargo como asesor docente o de gestión administrativa.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2104",
    "descripcion": "Docente- Traslado Interjurisdiccional Provisorio.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2105",
    "descripcion": "CPE- Presunto abandono de cargo.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2106",
    "descripcion": "CPE- Falta Injustificada.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2107",
    "descripcion": "CPE- Adhesión a Medida de Fuerza - Por Día -",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2107a",
    "descripcion": "CPE- Descuento de horas por retiro sin justificar (Razones part.).",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2108a",
    "descripcion": "Docente - Lic. en Cargo base p/asumir transitoriamente en cargo de Secret",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2109",
    "descripcion": "CPE- Falta de Puntualidad Injustificada menor a 60 min.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2109c",
    "descripcion": "CPE-Cambio de funciones transit. personal de riesgo COVID19",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "211",
    "descripcion": "Relevo de funciones para Prof. de Ed. Física embarazadas.",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "2110",
    "descripcion": "CPE- Falta de puntualidad injustificada mayor a 60 min.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2111",
    "descripcion": "Docente- Reserva de puesto.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2111a",
    "descripcion": "Docente- Reserva de cargo en secretaría",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2111c",
    "descripcion": "EPCAPP- Por aplicación art. 111 inc.d - Suspensión leve hasta 5 días.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2111d",
    "descripcion": "EPCAPP- Por aplicación art. 111 inc.d - Suspensión grave hasta 30 días.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2113a",
    "descripcion": "EPCAPP- Separación preventiva por sumario CON prestación de serv. hasta 30 días.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2113b",
    "descripcion": "EPCAPP- Separación preventiva por sumario SIN prestación de serv. hasta 30 días.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2113c",
    "descripcion": "EPCAPP- Separación preventiva por sumario CON prestación de serv. hasta 90 díaS.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2114",
    "descripcion": "Docente- Justificación de inasistencias sin sueldo para interinos y suplentes.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2116",
    "descripcion": "CPE- Reducción horaria por razones de salud",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2116a",
    "descripcion": "Docente- Afect. de tareas con concent. en otro cargo y Reduc. Horaria",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2116b",
    "descripcion": "Docente- Afect. de tareas con concent. horaria en otro establecimiento",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2116c",
    "descripcion": "CPE- Afectación inherente a la función.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2117",
    "descripcion": "Docente - Descuento de días por licencia/ franquicia no autorizada.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "212",
    "descripcion": "Reasignación en Secretaria (Inicial y Primaria).",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "2120",
    "descripcion": "Docente- Cambio de Turno cargos de Enseñanza Media, Tec. y Sup.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2121",
    "descripcion": "Docente- Descuento de día x falta injustificada a reunión de personal.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2123",
    "descripcion": "Docente- Desc. de día por Adhesión a Jornada Institucional de Protesta Gremial",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "21237",
    "descripcion": "Docente- Licencia por designación Jefatura Educación Física (Dto.1237/91).",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2123d",
    "descripcion": "EPCAPP- Separación Preventiva por sumario SIN prestación de serv. hasta 90 días",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2124",
    "descripcion": "Docente- Descuento por Falta injustificada a Jornada Instituc. de 4 hs.reloj",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2125",
    "descripcion": "Docente- Descuento por Falta injustificada a Jornada Instituc. de 2 hs.reloj",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2126",
    "descripcion": "Docente- Descuento por Falta injustificada a Actividad Institucional Prog.",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2127",
    "descripcion": "EPCAPP - Franco compensatorio",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2128",
    "descripcion": "Docente- Lic. por Jornada Inst. especial obligatoria c/suspensión de actividades",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2129",
    "descripcion": "CPE- Medida Cautelar por Orden Judicial",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "213",
    "descripcion": "Cambio de turno - CCT Ley 2890",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "2130",
    "descripcion": "CPE- Licencia para el donante de Organos -Ley 24193 (Res. 726/01)",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2131",
    "descripcion": "Docente- Cambio de Tareas por complicación de embarazo",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2132",
    "descripcion": "Docente- Separación preventiva durante tramitación de sumario s/sueldo",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "21324",
    "descripcion": "Licencia Decreto 1324/2017",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2133",
    "descripcion": "Docente- Separación preventiva durante tramitación de sumario c/sueldo",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "21399",
    "descripcion": "Licencia por designación como Coordinador de Àrea",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21405",
    "descripcion": "CPE- Licencia Especial deportiva con Goce de Haberes.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2149",
    "descripcion": "Suspensión Preventiva por Privación de Libertad-Dcto 2772/92",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "21553",
    "descripcion": "Docente- Licencia x desig. en cargos electivos c/ Funcionarios y/o Asesores.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21735",
    "descripcion": "Situación Especial Decreto Nº735/10",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "21811",
    "descripcion": "Docente- Licencia x designación como miembro J. Clasificación -Ley 1811.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2190",
    "descripcion": "EPCAPP- Franco Compensatorio - capacitador interno - Dcto. 1990/02",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "21913",
    "descripcion": "CPE- Licencia Gremial c/sueldo - Ley 1913.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21914",
    "descripcion": "CPE- Licencia Gremial LSS - Ley 1913 C/Recupero.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21915",
    "descripcion": "CPE- No cómputo de inasistencia por asistencia a Congresos y Plenarios.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21916",
    "descripcion": "CPE- Licencia Gremial LSS -Ley 1913",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "21946",
    "descripcion": "EPCAPP- Por designación Decreto N° 1946/96 - LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2194J",
    "descripcion": "EPCAPP- Por designación Decreto 1946/96(Jef.Dpto)- LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2238a",
    "descripcion": "Licencia no gestante, conyuge, conviviente o acopañante - Ley 3358 -Art.3º Inc.a",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "223a1",
    "descripcion": "Licencia por Nacimiento - Ley 3358 - Art.3º Inciso a)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2252",
    "descripcion": "EPCAPP- licencia anual",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2252f",
    "descripcion": "Licencia anual devengada en categoría superior fuera de CCT",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2252g",
    "descripcion": "EPCAPP- Días de viaje por uso de licencia anual.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2258b",
    "descripcion": "Nacimiento Pretérmino - Ley 3358 - Ley 3358 - Artículo 3º - Inciso b)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2261",
    "descripcion": "EPCAPP- Licencia por enfermedad (corto tratamiento)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2261a",
    "descripcion": "EPCAPP- Licencia por enfermedad corto tratamiento EXCED. SIN SUELDO",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2261c",
    "descripcion": "EPCAPP- Licencia enfermedad corto tratamiento No Justificados Sin Sueldo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2261d",
    "descripcion": "Prolongación Tratamiento de la Salud - Corto tratamiento - Ley 2890 Título II.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2262",
    "descripcion": "EPCAPP-Licencia por enfermedad (largo tratamiento)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2262a",
    "descripcion": "EPCAPP- Prolongación de Licencia por largo tratamiento (3er año al 50%)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2262c",
    "descripcion": "Prolongación Largo Tratamiento - Ley 2890 - Titulo II - 5.3.1.b",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2263",
    "descripcion": "EPCAPP- Adecuacion de Tareas Transitorias",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2263a",
    "descripcion": "EPCAPP- Adecuacion de Tareas Permanentes",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2268",
    "descripcion": "EPCAPP- Licencia por enfermedad en Abandono de tratamiento S/S",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2273h",
    "descripcion": "Nacmiento Prematuro - Gestación Superior a 32 semanas - Ley 3358 - Artículo 3º -",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2273i",
    "descripcion": "Nacmiento Prematuro - Gestación Inferior a 32 semanas-Ley 3358 - Artículo 3º - I",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2273j",
    "descripcion": "Parto Múltiple a termino - Ley 3358-Ley 3358 - Artículo 3º - Inciso c)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2273k",
    "descripcion": "Parto Múltiple Pretérmino - Ley 3358 - Ley 3358 - Artículo 3º - Inciso c)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2273L",
    "descripcion": "Parto Múltiple Prematuro - Gestación Superior a 32 semanas-Ley 3358 - Artículo 3",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2273m",
    "descripcion": "Parto Múltiple Prematuro - Gestación Inferior a 32 semanas-Ley 3358 - Artículo 3",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2273n",
    "descripcion": "Licencia por Embarazo de Alto Riesgo - Ley 3358 art 5º",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2273o",
    "descripcion": "Licencia por Interrupción de Embarazo - Ley 3358 art 6º",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2273p",
    "descripcion": "Nacimiento con malformaciones congénitas certificadas por autoridad médica para",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2275",
    "descripcion": "EPCAPP- Franquicia por lactancia",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2275a",
    "descripcion": "Licencia por período de Franquicia para atención del Lactante Ley 3358 art8º",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2275b",
    "descripcion": "Licencia por Franquicia para la atención del Lactante en Guarda Legal Ley 3358",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2276a",
    "descripcion": "Licencia Franquicia Adaptación Escolar Hijo/a - Ley 3358",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2276b",
    "descripcion": "Licencia por Franquicia por acto Escolar del/la hijo/a - Ley 2276b",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2277A",
    "descripcion": "EPCAPP- Lic. p/asumir cargos electivos o polit. en orden Nac, Prov. o Munic. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278A",
    "descripcion": "EPCAPP - Licencia por matrimonio del agente",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278B",
    "descripcion": "EPCAPP-Lic. por matrimonio de hijos del agente",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278C",
    "descripcion": "EPCAPP-Lic. por nacimiento hijos del agente varón",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278D",
    "descripcion": "EPCAPP-Licencia por fallecimiento conyugue o parientes consanguineos de 1er. gdo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278E",
    "descripcion": "EPCAPP - Lic. por fallecimiento de parientes afines consang. 2º grado",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278F",
    "descripcion": "EPCAPP- Licencia por enfermedad Integrante del grupo fliar.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278g",
    "descripcion": "EPCAPP- Lic. por enfermedad Integ. del grupo fliar. Exced. Desc. Lic. anual",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278h",
    "descripcion": "EPCAPP- Licencia por enfermedad integ. del grupo fliar. Exced. sin sueldo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278i",
    "descripcion": "Lic.Responsabe/co-responsable con el difunto de hijos menores-Ley",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278j",
    "descripcion": "EPCAPP- Licencia por enfermedad Integ. del grupo fliar. No Justif. sin sueldo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278k",
    "descripcion": "EPCAPP- Licencia por Fallecimiento de hermanos",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278l",
    "descripcion": "Lic Días de Viaje- mas de 400km - por Fallecimiento Familiar - Ley 2890 - Cap.5.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278m",
    "descripcion": "Lic Días de Viaje- mas de 400km - por Fallecimiento Familiar - Afines 1º y 2º gr",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278p",
    "descripcion": "Licencia persona no gestante - Sin Goce de Haberes (75 días) - Ley 3358 - Artícu",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278q",
    "descripcion": "Licencia no gestante / Pretérmino - Prematuro - 80 días - Ley 3358-Ley 3358 - Ar",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278t",
    "descripcion": "Licencia no gestante / Multiple a Término - 60 días - Ley 3358 - inciso c)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278w",
    "descripcion": "Licencia no gestante/Multiple a Pretérmino/Prematuro-Ley 3358 - Artículo 3 - Inc",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278z",
    "descripcion": "Licencia por Nacimiento Transferida al No Gestante - Ley 3358Ley 3358 - Artículo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278z1",
    "descripcion": "Licencia No Gestante para uso dentro del año de vida del/la Hijo/a-Art 3 - Inc f",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278z2",
    "descripcion": "Licencia Tecnicas Reproducción Asistida-Acomp. Cónyuge o Conviviente - Ley 3358",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2278z3",
    "descripcion": "Nacimiento con malformaciones congénitas certificadas por autoridad médica para",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2279",
    "descripcion": "EPCAPP- Licencia por asuntos particulares especiales s/sueldo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2279a",
    "descripcion": "EPCAPP- Licencia por razones de fuerza mayor o familiares sin sueldo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2280",
    "descripcion": "EPCAPP - Licencia extraordinaria por razones particulares",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2281",
    "descripcion": "EPCAPP - Licencia para rendir exámen-Capacitación sin auspicio oficial",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2281a",
    "descripcion": "EPCAPP- Licencia para rendir exámen - Capacitación con auspicio oficial",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2282",
    "descripcion": "EPCAPP- Permiso para asistir a clases o cursos prácticos",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2283",
    "descripcion": "EPCAPP- Licencia p/ realizar estudios o act. cultural (Sin auspicio oficial)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2284",
    "descripcion": "EPCAPP- Licencia p/ realizar estudios o act. cultural (con auspicio oficial)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "22911",
    "descripcion": "CPE- Permiso Gremial - por día - Ley 1913.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "22912",
    "descripcion": "CPE- No cómputo de inasist. x días de viaje, por asistir a Congresos y Plenarios",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "22913",
    "descripcion": "CPE- Licencia x integrar lista oficializada - Ley 1913 -",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "22914",
    "descripcion": "CPE- Licencia Gremial para apoderados de listas oficializadas - Ley 1913 -",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "22915",
    "descripcion": "CPE- Franquicia gremial - por hora - Ley 1913 -",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2296a",
    "descripcion": "EPCAPP- Inasistencia sin encuadre - descuenta licencia anual",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2296b",
    "descripcion": "EPCAPP- Inasistencia sin encuadre - descuento de haberes",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2302",
    "descripcion": "Ley 2302 - Niño y adolescente",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "2306L",
    "descripcion": "Docente- Por estudio con sueldo.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2309b",
    "descripcion": "Docente- Por integrar Junta Electoral Docente",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23114",
    "descripcion": "Docente- Justif.Aus.Supl. (Matr,Adop,Don,Fallec y Nac.hijo varón)Med,Tec,Sup,Esp",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23117",
    "descripcion": "Docente- Lic. x aplicación Ley l66l p/ designación en cargo jerárq.- Dcto.3174",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23180",
    "descripcion": "Lic. CS para desemp. funciones como aut. Asoc. Mutual - Ley 3180",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2318a",
    "descripcion": "Lic. SS para desemp. funciones como aut. Asoc. Mutual - Ley 3180",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2323",
    "descripcion": "Docente- Lic. p/ cursos de perfec. y becas sin ausp.of, autor. por Rs con sueldo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23493",
    "descripcion": "Docente- Licencia para ocupar cargos en Puestos de Capacitación LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2354c",
    "descripcion": "Docente- Suspensión hasta cinco días sin sueldo, con resolución.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2354d",
    "descripcion": "CPE-Suspensión desde 6 hasta 90 días sin sueldo, con resolución.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2354e",
    "descripcion": "Docente- Postergación de Ascenso.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2354f",
    "descripcion": "Docente- Retrogradación de Jerarquía.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2358b",
    "descripcion": "Nacimiento Pretérmino - Ley 3358 - Ley 3358 - Artículo 3º - Inciso b)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2367a",
    "descripcion": "CPE- Licencia p/ precandidato tit. lista oficializada- sin sueldo- Dcto.1367/93",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2367b",
    "descripcion": "CPE- Licencia p/ candidato tit. lista oficializada- con sueldo- Dcto.1367/93",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2388",
    "descripcion": "Año Nuevo Mapuche 23/24 de Junio",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23951",
    "descripcion": "Docente- Lic. x desig.en cargo no direct.mayor jerarq. dentro del mismo Esc. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23952",
    "descripcion": "Docente- Lic.x desig.como personal directivo sup.c/Cargo u Horas cát. c/Lic.1661",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23953",
    "descripcion": "Docente- Lic.x desig. p/ocupar cargos de Prosecretarios o Secretarios x Sup. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23954",
    "descripcion": "Docente- Lic.x desig. como Asesor Pedagógico o Aux. de Asesor Pedagógico. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23955",
    "descripcion": "Docente-Lic.x desig.en cargo no direct.de mayor jerarq.c/1 cargo o 12 hs = Est.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23956",
    "descripcion": "Docente- Lic.x desig. en cargo de Prosec.o Secretario con 1 cargo o 12 hs-LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "23957",
    "descripcion": "Docente- Lic.x ocupar cargo de Jefe de Area I.F.D. - Res.1019/92- LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24029",
    "descripcion": "Licencia por Adopción entre 6 y 10 años de Edad - Ley 3358 - Art 4º - Inc b)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2403",
    "descripcion": "Docente- Licencia anual.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24030",
    "descripcion": "Licencia Adopción Adolescente entre 10 y 18 años de Edad - Ley 3358 - Art 4º -",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24031",
    "descripcion": "Extensión Licencia Adopción Múltiple - Ley 3358 - Art 4º - Inc d)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24032",
    "descripcion": "Licencia Adopción con Discapacidad o Enfermedad Crónica - Ley 3358- Art 4º - Inc",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24033",
    "descripcion": "Licencia Adopcion Coadoptante - Ley 3358 - Artículo 4º - Inciso h)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24034",
    "descripcion": "Extensión Licencia Adopcion Coadoptante dentro del año - Ley 3358 art 4º inc h.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24035",
    "descripcion": "Licencia Pareja Parental en caso de Fallecimiento Adoptante - Ley 3358",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2403a",
    "descripcion": "Docente- Licencia anual previo a la Jubilación",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2404a",
    "descripcion": "Docente- Licencia por Enfermedad (Corto tratamiento)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2404b",
    "descripcion": "Docente- Licencia por Enfermedad (Largo tratamiento).",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2404e",
    "descripcion": "Docente- Licencia por Familiar enfermo.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2406a",
    "descripcion": "Docente- Licencia por Ejercicio en cargo de representación política. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2406c",
    "descripcion": "Docente- Para por estudio sin auspicio oficial.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2406d",
    "descripcion": "Docente- Licencia por razones particulares. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2406e",
    "descripcion": "Docente- Licencia x razones de estudio - LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2406f",
    "descripcion": "Docente- Licencia p/ realizar estudios en el país o en el extranjero c/ Ausp. Of",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2406h",
    "descripcion": "Docente- Licencia por Actividades deportivas no rentables.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2406i",
    "descripcion": "Docente- Licencia x ausentarse del país acompañando a su cónyuge - LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2408a",
    "descripcion": "Docente- Licencia x nacimiento de hijos del agente varón.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2408c",
    "descripcion": "Docente- Licencia x Fenómenos meteorológicos y causas de fuerza mayor.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2408d",
    "descripcion": "Docente- Falta justificada por Razones particulares.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2408e",
    "descripcion": "Docente- Permiso x Donación de sangre.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2408g",
    "descripcion": "Docente- Lic. p/integrar mesas examinadoras en turnos oficiales de exámenes.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2408p",
    "descripcion": "Licencia persona no gestante - Sin Goce de Haberes (75 días) - Ley 3358 - Artícu",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2408q",
    "descripcion": "Licencia no gestante / Multiple a Término - 60 días - Ley 3358 - inciso c",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2408r",
    "descripcion": "Licencia no gestante/Multiple a Pretérmino/Prematuro-Ley 3358 - Artículo 3 - Inc",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2409c",
    "descripcion": "Docente- Cambio de funciones.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2413b",
    "descripcion": "EPCAPP- Franquicia x Donación de sangre",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2434a",
    "descripcion": "Licencia por Adopción hasta 6 años de Edad - Ley 3358 - Art 4º - Inc a)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2438a",
    "descripcion": "Licencia no gestante, conyuge, conviviente o acopañante - Ley 3358 -Art.3º Inc.a",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "243a1",
    "descripcion": "Licencia por Nacimiento - Ley 3358 - Art.3º inc.a)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "243a2",
    "descripcion": "Parto Múltiple a termino - Ley 3358-Ley 3358 - Artículo 3º - Inciso c)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "243c1",
    "descripcion": "Parto Múltiple Pretérmino - Ley 3358 - Ley 3358 - Artículo 3º - Inciso c)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "243c2",
    "descripcion": "Parto Múltiple Prematuro - Gestación Superior a 32 semanas-Ley 3358 - Artículo 3",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "243c3",
    "descripcion": "Parto Múltiple Prematuro - Gestación Inferior a 32 semanas-Ley 3358 - Artículo 3",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "243cz",
    "descripcion": "Licencia por Nacimiento Transferida al No Gestante - Ley 3358Ley 3358 - Artículo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "243d1",
    "descripcion": "Nacimiento con malformaciones congénitas certificadas por autoridad médica para",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "243d2",
    "descripcion": "Nacimiento con malformaciones congénitas certificadas por autoridad médica para",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "244a1",
    "descripcion": "Docente- Licencia x Enfermedad (Corto tratamiento) LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "244b1",
    "descripcion": "Docente- Prolongación de Licencia por largo tratamiento (3er año al 50%)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "244c1",
    "descripcion": "CPE- Prolongación del accidente de trabajo a partir del tercer año (50% Sueldo).",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "244d5",
    "descripcion": "Licencia por interrupción de embarazo o alumbramiento sin vida - Res. 1103/19",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "244e1",
    "descripcion": "Docente- Licencia x atención de familiar enfermo. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "244e2",
    "descripcion": "Ampliación Llicencia por atención de familiar enfermo (crónica/grave/postración)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24553",
    "descripcion": "Docente- Licencia por aplicación Dto. 553/00. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24557",
    "descripcion": "CPE- Licencia x Accidente de trabajo - Ley 24557.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "24558",
    "descripcion": "CPE- Licencia por Enfermedad Profesional",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "246e1",
    "descripcion": "Docente- Prorroga segundo año de la licencia 6 e). LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "246g1",
    "descripcion": "Docente- Licencia x Matrimonio del agente.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "246g2",
    "descripcion": "Docente- Licencia x Matrimonio de los hijos del agente.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2473f",
    "descripcion": "Licencia por Interrupción de Embarazo - Ley 3358 art 6º",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2475",
    "descripcion": "Licencia por período de Franquicia para atención del Lactante Ley 3358 art8º",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2475b",
    "descripcion": "Licencia por Franquicia para la atención del Lactante en Guarda Legal Ley 3358",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2478z2",
    "descripcion": "Licencia Tecnicas Reproducción Asistida-Acomp. Cónyuge o Conviviente - Ley 3358",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "248b1",
    "descripcion": "Docente- Licencia x Fallecimiento de cónyuge o pariente consanguíneo de 1º grado",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "248b2",
    "descripcion": "Docente- Licencia por fallecimiento de Hermanos.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "248b3",
    "descripcion": "Docente- Licencia x Fallecimiento de parientes afines de 2º grado.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "248z1",
    "descripcion": "Licencia No Gestante para uso dentro del año de vida del/la Hijo/a-Art 3 - Inc f",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "249c1",
    "descripcion": "Docente- Cambio de funciones permanente.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "249c2",
    "descripcion": "Docente- Cambio de Funciones devenido de un Accidente de Trabajo",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "249c3",
    "descripcion": "Docente- Cambio de Funciones devenido de una Enfermedad Profesional.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "258b1",
    "descripcion": "Nacmiento Prematuro - Gestación Superior a 32 semanas - Ley 3358 - Artículo 3º -",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "258b2",
    "descripcion": "Nacmiento Prematuro - Gestación Inferior a 32 semanas-Ley 3358 - Artículo 3º - I",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "258b3",
    "descripcion": "Licencia no gestante / Pretérmino - Prematuro - 80 días - Ley 3358-Ley 3358 - Ar",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26017",
    "descripcion": "Licencia Gremial sin Goce de Haberes autorizadas con Norma Legal",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26103",
    "descripcion": "Docente- Relevo de funciones para Prof. de Ed. Física embarazadas.",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26107",
    "descripcion": "Docente- Justificación de inasistencias para perfec. docente Rs. 039/93",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26108",
    "descripcion": "Docente- No comp. de inasist.p/ Prof.de Ed.Fís.a/c alumnos en camp.-Rs.830/93",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26109",
    "descripcion": "Docente- Lic. p/doc. embarazadas c/riesgo de contraer rubeola y/o sit. epidémica",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26110",
    "descripcion": "Docente- Lic. p/ docentes que tramitan traslado Interj. definitivo-Rs 548/94.LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26111",
    "descripcion": "CPE- Justificación Inasistencia para agentes que sean requeridos x Defensa Civil",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26112",
    "descripcion": "Docente- Justificación Inasist. p/docentes acomp.en Viajes Educativos-Rs 2126/89",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26114",
    "descripcion": "Docente- Licencia para la realización Residencia-Rs.2197/99- Rs.1498/05",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26115",
    "descripcion": "Docente- Justif. inasist.p/doc.afectados particip. Prog.Encuentro y Juegos Rec,",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26116",
    "descripcion": "CPE- No cómputo de inasistencias para Consejeros Escolares-Rs. 1320/04",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26117",
    "descripcion": "Docente- Licencia p/docentes afectados a horas de Tiempo Institucional",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26305",
    "descripcion": "Licencia por Embarazo de Alto Riesgo - Ley 3358 art 5º",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26703",
    "descripcion": "Cambio de Tareas o destino agentes embarazadas CEPI- Res. 703/22",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26751",
    "descripcion": "Docente- Lic. x designación en cargo docente no dependiente del CPE. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26752",
    "descripcion": "Docente- Licencia x designación en horas cátedra de nivel terciario. LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "26754",
    "descripcion": "Docente- Lic. x designación en horas cátedra que superan las 24 Hs - LSS",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2826",
    "descripcion": "CPE- Compensación p/pte de mesa convoc.por la Just. Elect.Nac/Prov.-Dcto 2108/99",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "2839",
    "descripcion": "CPE- Licencia por Festividad judía",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "3",
    "descripcion": "Toma de Posesión.",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "301",
    "descripcion": "Designación Titular o Aux. de Servicio",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "302",
    "descripcion": "Reincorporación",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "303",
    "descripcion": "Traslado jurisdiccional",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "304",
    "descripcion": "Traslado interjurisdiccional definitivo.",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "305",
    "descripcion": "Permuta jurisdiccional",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "306",
    "descripcion": "Traslado disciplinario",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "307",
    "descripcion": "Reubicación",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "308",
    "descripcion": "Permuta interjurisdiccional",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "309",
    "descripcion": "Traslado interjurisdiccional transitorio",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "310",
    "descripcion": "Ubicación transitoria",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "311",
    "descripcion": "Reintegro luego de Licencia o Sit. Especial c/sueldo del Titular, Interino o Suplente.",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "312",
    "descripcion": "Adscripción",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "313",
    "descripcion": "Cambio de funciones",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "313p",
    "descripcion": "Alta docentes p/reasignación Cambio de Funciones Permanentes Res. 33/23",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "314",
    "descripcion": "Incompatibilidad autorizada",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "315",
    "descripcion": "Comisión de Servicios",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "316",
    "descripcion": "Designación Interino de Adulto - Ley 1429",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "319",
    "descripcion": "Reintegro luego de Licencia con 50 % de Sueldo.",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "320",
    "descripcion": "Reintegro luego de una Licencia sin Sueldo.",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "320a",
    "descripcion": "Reintegro despues de Alta Dto.1946",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "321",
    "descripcion": "Reintegro luego de una Licencia con Sueldo en Cargo u Horas Incompatibles.",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "322",
    "descripcion": "Designación en Jefatura de Departamento",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "3230",
    "descripcion": "SE convocado por M.Salud-Emergencia Sanitaria Ley 3230-D.1114/20",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "324",
    "descripcion": "Reintegro de Licencia Política -Dcto 553/00",
    "tipo": "TP",
    "tipotramnro": "2"
  },
  {
    "codigo": "3288",
    "descripcion": "Ley 3288 - Decreto Nº 822/2021",
    "tipo": "SE",
    "tipotramnro": "4"
  },
  {
    "codigo": "340080",
    "descripcion": "Licencia trabajador de reemplazo temporario - Ley 3400 - Art.80º",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "34054e",
    "descripcion": "Licencia para asistir a turnos medicos - Ley 3400 - Art.54º",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "34054f",
    "descripcion": "Ley 3400, Titulo III, Cap. 5°, Art. 54°-inciso f)",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "34054h",
    "descripcion": "Relevo de funciones para Guardavidas Gestantes - Ley 3400 - Art.54",
    "tipo": "LI",
    "tipotramnro": "3"
  },
  {
    "codigo": "401",
    "descripcion": "Designación docente suplente (cuando el docente reemplazado está con licencia con sueldo).",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "402",
    "descripcion": "Designación docente suplente (cuando el docente reemplazado está con licencia sin sueldo).",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "403",
    "descripcion": "De aplicación p/docentes con Lic., que cesan por reintegro del Tit., Int. o Supl",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "404",
    "descripcion": "Suplente a término - Rs Nº 2077/16",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "405",
    "descripcion": "Alta Doc. Suplente Nivel Medio - Diseño Curricular Res.692/23",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "407",
    "descripcion": "Desig. Supl. Aux. de Servicios",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "408",
    "descripcion": "Prórroga Desig. Reemplazo - Res. 888/21",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "501",
    "descripcion": "Alta por aplicacion cese automático",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "502",
    "descripcion": "Alta de suplente por Vacante Reservada - Dto.632/91",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "503",
    "descripcion": "Alta suplente Sit. Especial Decreto Nº735/10",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "601",
    "descripcion": "Designación de Mensualizado",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "602",
    "descripcion": "Alta Contratos Administrativos a término",
    "tipo": "AL",
    "tipotramnro": "1"
  },
  {
    "codigo": "91",
    "descripcion": "Cese Vol. por TLV",
    "tipo": "CE",
    "tipotramnro": "5"
  },
  {
    "codigo": "9989",
    "descripcion": "Aplicación Ley 3102",
    "tipo": "CE",
    "tipotramnro": "5"
  }
];

const motivoByLowerCode = new Map<string, PfMotivoSeedRow>();
for (const row of PF_MOTIVOS_SEED_ROWS) {
  motivoByLowerCode.set(row.codigo.toLowerCase(), row);
  const noDot = row.codigo.replace(/\.$/, '').toLowerCase();
  if (!motivoByLowerCode.has(noDot)) motivoByLowerCode.set(noDot, row);
}

export function findPfMotivoByCode(codigo?: string | null): PfMotivoSeedRow | null {
  const clean = String(codigo || '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  return (
    motivoByLowerCode.get(lower) ||
    motivoByLowerCode.get(lower.replace(/\.$/, '')) ||
    null
  );
}

/**
 * Extrae automáticamente el código RRHH de un texto SISO como:
 * "4A - CORTO TRATAM.DOCENTE (Cód.RRHH: 2404A)" -> motivo 2404a (LI / tipotramnro=3)
 */
export function extractPfMotivoFromSiso(codLicencia?: string | null): PfMotivoSeedRow | null {
  const raw = String(codLicencia || '').trim();
  if (!raw) return null;

  // 1) Buscar patrón explícito "Cód.RRHH: XXXX" o "RRHH: XXXX"
  const rrhhMatch = raw.match(/RRHH\s*:?\s*([A-Za-z0-9.]+)/i);
  if (rrhhMatch?.[1]) {
    const found = findPfMotivoByCode(rrhhMatch[1]);
    if (found) return found;
  }

  // 2) Buscar código exacto antes del guión o cualquier token que exista en el catálogo
  const direct = findPfMotivoByCode(raw);
  if (direct) return direct;

  const tokens = raw.split(/[^A-Za-z0-9.]+/).filter((t) => t.length >= 2);
  for (const t of tokens) {
    const found = findPfMotivoByCode(t);
    if (found) return found;
  }

  return null;
}
