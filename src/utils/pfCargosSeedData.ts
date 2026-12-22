// Listado oficial de cargos de Planta Funcional (CPEM N° 25 - escnro 466)
// Columnas: Categoría, Secuencia, Turno, Grado, Sección, Materia (9 dígitos con ceros), Descripción, Materia Horas, Estado, Figura
export interface PfCargoSeedRow {
  categoria: string;
  secuencia: string;
  turno: string;
  grado: string;
  seccion: string;
  materiaCod: string;
  descripcion: string;
  horas: string;
  estado: string;
  figura: string;
}

export const PF_CARGOS_SEED_CSV = `Categoría,Secuencia,Turno,Grado,Sección,Materia,Descripción,Materia Horas,Estado,Figura
DAA6,11,M,1,C,005680004,Acompañamiento a la Trayectoria,04,Y,V
DAA6,51,M,3,A,005680004,Acompañamiento a la Trayectoria,04,Y,V
DAA6,139,M,5,B,000200511,Apreciación Musical,02,L,V
DAA6,217,T,5,A,000200511,Apreciación Musical,02,O,V
DAA6,53,M,4,A,746060407,Arte,03,O,V
DAA6,118,M,4,B,746070407,Arte,03,L,V
DAA6,134,T,4,C,746070407,Arte,03,O,V
DAA6,276,T,4,DD,746060407,Arte,03,O,V
DAA6,220,M,1,A,007460111,Artes Visuales,03,O,V
DAA6,249,M,1,B,007460111,Artes Visuales,03,O,V
DAA6,304,M,1,C,007460111,Artes Visuales,03,O,V
DAA6,322,T,1,D,007460111,Artes Visuales,03,O,V
DAA6,340,T,1,E,007460111,Artes Visuales,03,O,T
DAA6,70,M,2,A,007460211,Artes Visuales,03,O,V
DAA6,148,M,2,B,007460211,Artes Visuales,03,L,V
DAA6,188,T,2,EE,007460211,Artes Visuales,03,O,V
DAA6,258,T,2,C,007460211,Artes Visuales,03,O,T
DAA6,351,T,2,D,007460211,Artes Visuales,03,O,V
DAA6,95,M,3,A,007460309,Artes Visuales,03,O,V
DAA6,173,M,3,B,007460309,Artes Visuales,03,O,V
DAA6,278,T,3,C,007460309,Artes Visuales,03,O,V
DAA6,388,T,3,D,007460309,Artes Visuales,03,O,V
DBC2,103,I,2,AP,000004003,Asesor Pedagógico,00,O,T
DBA2,101,I,5,AP,000004003,Asesor Pedagógico,00,O,T
DBC2,101,I,5,AU,000004003,Auxiliar Asesor Pedagógico,00,O,T
DEH2,101,T,2,AR,000004003,Auxiliar de Secretaría Ens. Media/Téc,00,O,T
DEH2,102,M,2,AR,000004003,Auxiliar de Secretaría Ens. Media/Téc,00,O,V
DEH2,103,T,2,AR,000004003,Auxiliar de Secretaría Ens. Media/Téc,00,O,V
DEH2,105,M,2,AR,000004003,Auxiliar de Secretaría Ens. Media/Téc,00,O,V
XUX1,7,T,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
XUX1,8,T,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
XUX1,9,T,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
XUX2,7,T,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
XUX2,8,M,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
XUX3,2,M,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
XUX3,3,M,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
XUX3,4,M,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
XUX3,5,M,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
XUX4,1,M,3,P,000000003,AUXILIAR DE SERVICIOS,?,O,P
DUN2,101,M,2,AY,000004003,Ayudante de Clases Prácticas,00,O,V
DUN2,102,E,2,AY,000004003,Ayudante de Clases Prácticas,00,O,T
DEE2,102,M,5,AY,000004003,Ayudante de Clases Prácticas,00,O,T
DUN2,103,T,A,AY,000004003,Ayudante de Clases Prácticas,00,O,V
DDA2,101,M,5,B,000004003,Bibliotecario,00,O,T
DDA2,102,T,5,B,000004003,Bibliotecario,00,O,T
DAA6,221,M,1,A,007460112,Biología,04,O,T
DAA6,250,M,1,B,007460112,Biología,04,O,T
DAA6,305,M,1,C,007460112,Biología,04,O,V
DAA6,323,T,1,D,007460112,Biología,04,O,V
DAA6,341,T,1,E,007460112,Biología,04,O,V
DAA6,78,M,2,A,007460212,Biología,04,O,T
DAA6,149,M,2,B,007460212,Biología,04,L,V
DAA6,192,T,2,EE,007460212,Biología,04,O,V
DAA6,270,T,2,C,007460212,Biología,04,O,V
DAA6,352,T,2,D,007460212,Biología,04,O,T
DAA6,97,M,3,A,007460310,Biología,04,L,V
DAA6,174,M,3,B,007460310,Biología,04,O,V
DAA6,279,T,3,C,007460310,Biología,04,O,V
DAA6,389,T,3,D,007460310,Biología,04,L,V
DAA6,802,M,1,C,000000001,CF permanente,01,L,V
DEF2,801,T,2,C,000900011,CF PERMANENTE,00,O,E
DAA6,235,T,2,D,000080204,Ciencias Biológicas,03,O,V
DAA6,59,M,4,A,746060410,Ciencias Biológicas,03,O,T
DAA6,120,M,4,B,746070409,Ciencias Biológicas,03,O,T
DAA6,136,T,4,C,746070409,Ciencias Biológicas,03,L,V
DAA6,405,T,4,DD,746060410,Ciencias Biológicas,03,L,V
DAA6,107,M,3,A,007460315,Comunicación y Medios,03,O,V
DAA6,235,M,3,B,007460315,Comunicación y Medios,03,O,V
DAA6,377,T,3,C,007460315,Comunicación y Medios,03,O,V
DAA6,394,T,3,D,007460315,Comunicación y Medios,03,O,V
DAA6,36,M,1,A,007460104,Construcción de Ciudadanías,04,O,T
DAA6,231,M,1,B,007460104,Construcción de Ciudadanías,04,O,V
DAA6,297,M,1,C,007460104,Construcción de Ciudadanías,04,O,T
DAA6,315,T,1,D,007460104,Construcción de Ciudadanías,04,O,V
DAA6,333,T,1,E,007460104,Construcción de Ciudadanías,04,O,V
DAA6,15,M,2,A,007460204,Construcción de Ciudadanías,04,O,V
DAA6,106,M,2,B,007460204,Construcción de Ciudadanías,04,O,V
DAA6,164,T,2,EE,007460204,Construcción de Ciudadanías,04,O,V
DAA6,207,T,2,C,007460204,Construcción de Ciudadanías,04,O,T
DAA6,289,T,2,D,007460204,Construcción de Ciudadanías,04,O,T
DAA6,80,M,3,A,007460304,Construcción de Ciudadanías,04,O,V
DAA6,144,M,3,B,007460304,Construcción de Ciudadanías,04,O,V
DAA6,241,T,3,C,007460304,Construcción de Ciudadanías,04,O,V
DAA6,383,T,3,D,007460304,Construcción de Ciudadanías,04,O,V
DAA6,178,M,5,A,001880509,Contabilidad,06,O,V
DAA6,2,E,1,A,006000183,Coord. de CO CFE Bachiller Economía y Administración,06,O,V
DAA6,3,E,1,A,006000184,Coord. de CO CFE Bachiller Educación,06,L,V
DAA6,73,E,1,A,006000173,Coordinación de Área Ciencias Naturales,06,L,V
DAA6,4,E,1,A,006000170,"Coordinación de Área Ciencias Sociales, Políticas y Económicas",06,O,V
DAA6,71,E,1,A,006000171,Coordinación de Área Lenguajes y Producción Cultural,06,O,V
DAA6,72,E,1,A,006000172,Coordinación de Área Matemática e Informática,06,O,V
DAA6,1,E,1,A,006000177,Coordinación de Espacios Interáreas,06,L,V
DAA6,43,M,2,A,007460209,Danza,03,O,V
DAA6,145,M,2,B,007460209,Danza,03,O,V
DAA6,185,T,2,EE,007460209,Danza,03,L,V
DAA6,213,T,2,C,007460209,Danza,03,O,T
DAA6,294,T,2,D,007460209,Danza,03,O,T
DAA6,152,M,5,A,001880506,Derecho Administrativo,02,O,V
DAA6,151,M,5,A,001880505,Derecho Comercial,03,O,V
DAF2,101,C,1,D,000004001,Director Ens. Media/Técnica,00,O,V
DAA6,420,E,1,AC,004000160,EAP Situado,06,O,V
DAA6,421,E,2,AC,004000160,EAP Situado,06,O,V
DAA6,422,E,3,AC,004000160,EAP Situado,06,O,V
DAA6,423,E,4,AC,004000160,EAP Situado,06,O,V
DAA6,424,E,5,AC,004000180,EAPP CO Bachiller Economia y Administración,06,O,V
DAA6,425,E,6,AC,004000181,EAPP CO CFE Bachiller Educación,06,L,V
DAA6,32,M,1,A,007460103,Economía,04,L,V
DAA6,230,M,1,B,007460103,Economía,04,O,V
DAA6,296,M,1,C,007460103,Economía,04,O,T
DAA6,314,T,1,D,007460103,Economía,04,O,T
DAA6,332,T,1,E,007460103,Economía,04,O,T
DAA6,13,M,2,A,007460203,Economía,04,O,V
DAA6,104,M,2,B,007460203,Economía,04,O,V
DAA6,161,T,2,EE,007460203,Economía,04,O,V
DAA6,206,T,2,C,007460203,Economía,04,L,T
DAA6,288,T,2,D,007460203,Economía,04,O,T
DAA6,79,M,3,A,007460303,Economía,04,O,V
DAA6,114,M,3,B,007460303,Economía,04,O,V
DAA6,240,T,3,C,007460303,Economía,04,O,V
DAA6,382,T,3,D,007460303,Economía,04,O,T
DAA6,177,M,5,A,001880508,Economia Politica,02,O,V
DAA6,83,M,4,A,746060416,Economías,06,O,T
DAA6,411,T,4,DD,746060416,Economías,06,O,V
DAA6,86,M,1,A,000080108,Educación Cívica,02,O,V
DAA6,33,M,5,B,000200506,Educación Cívica,03,O,V
DAA6,201,T,5,A,000200506,Educación Cívica,03,O,V
DAD6,3,T,1,A,007460116,Educación Física Integral,04,O,V
DAD6,4,T,1,C,007460116,Educación Física Integral,04,O,V
DAD6,5,M,1,D,007460116,Educación Física Integral,04,O,V
DAD6,258,M,1,B,007460116,Educación Física Integral,04,O,V
DAD6,345,T,1,E,007460116,Educación Física Integral,04,L,V
DAD6,94,T,2,A,007460216,Educación Física Integral,04,O,V
DAD6,184,T,2,B,007460216,Educación Física Integral,04,L,T
DAD6,221,E,2,EE,007460216,Educación Física Integral,04,O,V
DAD6,283,M,2,C,007460216,Educación Física Integral,04,O,V
DAD6,356,M,2,D,007460216,Educación Física Integral,04,O,T
DAD6,357,T,3,B,007460316,Educación Física Integral,04,O,V
DAD6,358,T,3,A,007460316,Educación Física Integral,04,O,V
DAD6,359,M,3,C,007460316,Educación Física Integral,04,O,V
DAD6,360,M,3,D,007460316,Educación Física Integral,04,L,V
DAD6,361,T,4,A,746060404,Educación Física Integral,04,L,V
DAD6,362,T,4,B,746070404,Educación Física Integral,04,O,V
DAD6,363,M,4,C,746070404,Educación Física Integral,04,L,V
DAD6,364,M,4,DD,746060404,Educación Física Integral,04,O,V
DAA6,277,M,3,B,000080315,Educación Práctica - Taller II,04,O,V
DAA6,226,M,1,A,007460117,Educación Sexual Integral,03,O,V
DAA6,259,M,1,B,007460117,Educación Sexual Integral,03,O,V
DAA6,310,M,1,C,007460117,Educación Sexual Integral,03,L,V
DAA6,328,T,1,D,007460117,Educación Sexual Integral,03,L,V
DAA6,346,T,1,E,007460117,Educación Sexual Integral,03,O,V
DAA6,96,M,2,A,007460217,Educación Sexual Integral,03,O,V
DAA6,189,M,2,B,007460217,Educación Sexual Integral,03,O,V
DAA6,257,T,2,EE,007460217,Educación Sexual Integral,03,O,V
DAA6,284,T,2,C,007460217,Educación Sexual Integral,03,O,T
DAA6,357,T,2,D,007460217,Educación Sexual Integral,03,L,T
DAA6,67,M,4,A,746060414,"Estado, Políticas y Legislaciones",04,O,V
DAA6,409,T,4,DD,746060414,"Estado, Políticas y Legislaciones",04,O,V
DAA6,180,M,1,A,007460105,Filosofía,03,O,V
DAA6,243,M,1,B,007460105,Filosofía,03,O,V
DAA6,298,M,1,C,007460105,Filosofía,03,O,V
DAA6,316,T,1,D,007460105,Filosofía,03,O,V
DAA6,334,T,1,E,007460105,Filosofía,03,O,V
DAA6,17,M,2,A,007460205,Filosofía,03,O,V
DAA6,108,M,2,B,007460205,Filosofía,03,O,V
DAA6,170,T,2,EE,007460205,Filosofía,03,O,V
DAA6,208,T,2,C,007460205,Filosofía,03,L,V
DAA6,290,T,2,D,007460205,Filosofía,03,L,V
DAA6,125,M,4,B,746070414,Filosofía de la Educación,03,O,V
DAA6,157,T,4,C,746070414,Filosofía de la Educación,03,O,V
DAA6,101,M,3,A,007460312,Física,03,O,T
DAA6,232,M,3,B,007460312,Física,03,O,T
DAA6,309,T,3,C,007460312,Física,03,O,V
DAA6,391,T,3,D,007460312,Física,03,O,T
DAA6,54,M,4,A,746060408,Física,03,O,V
DAA6,119,M,4,B,746070408,Física,04,L,V
DAA6,135,T,4,C,746070408,Física,04,O,T
DAA6,327,T,4,DD,746060408,Física,03,O,V
DAA6,222,M,1,A,007460113,Físico Química,04,O,V
DAA6,251,M,1,B,007460113,Físico Química,04,O,V
DAA6,306,M,1,C,007460113,Físico Química,04,O,T
DAA6,324,T,1,D,007460113,Físico Química,04,O,V
DAA6,342,T,1,E,007460113,Físico Química,04,O,V
DAA6,82,M,2,A,007460213,Físico Química,04,O,V
DAA6,150,M,2,B,007460213,Físico Química,04,L,T
DAA6,197,T,2,EE,007460213,Físico Química,04,L,V
DAA6,271,T,2,C,007460213,Físico Química,04,O,V
DAA6,353,T,2,D,007460213,Físico Química,04,L,V
DAA6,24,M,1,A,007460102,Geografía,04,O,V
DAA6,229,M,1,B,007460102,Geografía,04,O,V
DAA6,295,M,1,C,007460102,Geografía,04,O,V
DAA6,313,T,1,D,007460102,Geografía,04,O,V
DAA6,331,T,1,E,007460102,Geografía,04,O,V
DAA6,9,M,2,A,007460202,Geografía,04,O,V
DAA6,94,T,2,EE,007460202,Geografía,04,O,V
DAA6,102,M,2,B,007460202,Geografía,04,O,T
DAA6,205,T,2,C,007460202,Geografía,04,O,T
DAA6,287,T,2,D,007460202,Geografía,04,O,T
DAA6,77,M,3,A,007460302,Geografía,04,L,V
DAA6,112,M,3,B,007460302,Geografía,04,L,V
DAA6,239,T,3,C,007460302,Geografía,04,O,V
DAA6,381,T,3,D,007460302,Geografía,04,O,V
DAA6,12,M,4,A,746060402,Geografía,03,L,T
DAA6,89,M,4,B,746070402,Geografía,03,O,V
DAA6,130,T,4,C,746070402,Geografía,03,O,V
DAA6,194,T,4,DD,746060402,Geografía,03,O,V
DAA6,35,M,5,B,000200507,Geografía,03,L,V
DAA6,143,M,5,A,001880504,Geografia,02,L,V
DAA6,202,T,5,A,000200507,Geografía,03,O,V
DAD6,46,F,G,01,000000003,Grupos de Educación Física,03,O,V
DAD6,58,F,G,05,000000003,Grupos de Educación Física,03,O,V
DAD6,62,F,G,06,000000003,Grupos de Educación Física,03,L,V
DAA6,23,M,1,A,007460101,Historia,04,O,T
DAA6,228,M,1,B,007460101,Historia,04,O,V
DAA6,273,M,1,C,007460101,Historia,04,O,V
DAA6,312,T,1,D,007460101,Historia,04,O,V
DAA6,330,T,1,E,007460101,Historia,04,O,V
DAA6,8,M,2,A,007460201,Historia,04,O,T
DAA6,75,T,2,EE,007460201,Historia,04,O,V
DAA6,100,M,2,B,007460201,Historia,04,O,V
DAA6,204,T,2,C,007460201,Historia,04,O,V
DAA6,286,T,2,D,007460201,Historia,04,O,V
DAA6,76,M,3,A,007460301,Historia,04,O,T
DAA6,111,M,3,B,007460301,Historia,04,L,V
DAA6,238,T,3,C,007460301,Historia,04,O,V
DAA6,380,T,3,D,007460301,Historia,04,O,V
DAA6,5,M,4,A,746060401,Historia,04,O,V
DAA6,87,M,4,B,746070401,Historia,03,L,T
DAA6,129,T,4,C,746070401,Historia,03,O,V
DAA6,190,T,4,DD,746060401,Historia,04,O,V
DAA6,37,M,5,B,000200508,Historia Social de la Educación,03,L,V
DAA6,203,T,5,A,000200508,Historia Social de la Educación,03,L,V
DAA6,57,M,5,A,001880501,Idioma Extranjero (Inglés),03,O,V
DAA6,25,T,5,A,000200502,Idioma Extranjero Idem Ciclo Básico,03,O,V
DAA6,27,M,5,B,000200502,Idioma Extranjero Idem Ciclo Básico,03,O,V
DAA6,224,M,1,A,007460115,Informática,03,O,V
DAA6,253,M,1,B,007460115,Informática,03,O,V
DAA6,308,M,1,C,007460115,Informática,03,O,V
DAA6,326,T,1,D,007460115,Informática,03,O,V
DAA6,344,T,1,E,007460115,Informática,03,O,V
DAA6,92,M,2,A,007460215,Informática,03,O,V
DAA6,182,M,2,B,007460215,Informática,03,O,V
DAA6,256,T,2,EE,007460215,Informática,03,O,V
DAA6,282,T,2,C,007460215,Informática,03,O,V
DAA6,355,T,2,D,007460215,Informática,03,O,V
DAA6,105,M,3,A,007460314,Informática,04,O,V
DAA6,234,M,3,B,007460314,Informática,04,O,V
DAA6,374,T,3,C,007460314,Informática,04,O,V
DAA6,393,T,3,D,007460314,Informática,04,O,V
DAA6,63,M,4,A,746060412,Informática,04,O,V
DAA6,122,M,4,B,746070411,Informática,04,O,V
DAA6,154,T,4,C,746070411,Informática,04,O,V
DAA6,407,T,4,DD,746060412,Informática,04,O,V
DAA6,21,T,5,A,002340501,Informatica V,04,L,V
DAA6,65,M,4,A,746060413,Integración Curricular: Análisis y Evaluación de Proyectos,03,O,V
DAA6,408,T,4,DD,746060413,Integración Curricular: Análisis y Evaluación de Proyectos,03,O,V
DAA6,123,M,4,B,746070412,Integración Curricular: Proyectos Educativos Sociocomunitarios,03,O,V
DAA6,155,T,4,C,746070412,Integración Curricular: Proyectos Educativos Sociocomunitarios,03,O,V
DAA6,227,T,1,A,007460118,Integración Tecnológica,04,O,T
DAA6,260,M,1,B,007460118,Integración Tecnológica,04,L,V
DAA6,311,M,1,C,007460118,Integración Tecnológica,04,O,V
DAA6,329,T,1,D,007460118,Integración Tecnológica,04,L,V
DAA6,347,T,1,E,007460118,Integración Tecnológica,04,O,V
DAA6,98,M,2,A,007460218,Integración Tecnológica,04,O,V
DAA6,193,M,2,B,007460218,Integración Tecnológica,04,O,V
DAA6,283,T,2,EE,007460218,Integración Tecnológica,04,O,V
DAA6,285,T,2,C,007460218,Integración Tecnológica,04,O,V
DAA6,358,T,2,D,007460218,Integración Tecnológica,04,O,V
DAA6,109,M,3,A,007460317,Integración Tecnológica,05,O,V
DAA6,236,M,3,B,007460317,Integración Tecnológica,05,L,V
DAA6,378,T,3,C,007460317,Integración Tecnológica,05,O,V
DAA6,395,T,3,D,007460317,Integración Tecnológica,05,O,V
DAA6,124,M,4,B,746070413,Introducción a las Pedagogías,04,O,T
DAA6,156,T,4,C,746070413,Introducción a las Pedagogías,04,L,T
DAA6,127,M,4,B,746070416,Introducción a las Problematicas Educativas,04,O,V
DAA6,159,T,4,C,746070416,Introducción a las Problematicas Educativas,04,O,V
DAA6,126,M,4,B,746070415,Introducción a las Teorías de las Enseñanzas y de los Aprendizajes,04,O,V
DAA6,158,T,4,C,746070415,Introducción a las Teorías de las Enseñanzas y de los Aprendizajes,04,O,V
DAA6,110,M,3,A,007460318,Investigación de las Orientaciones,03,O,V
DAA6,237,M,3,B,007460318,Investigación de las Orientaciones,03,O,V
DAA6,379,T,3,C,007460318,Investigación de las Orientaciones,03,O,V
DAA6,396,T,3,D,007460318,Investigación de las Orientaciones,03,L,V
DJB4,101,C,1B,J,000004008,Jefe de Dpto Ed. Fisica N.Medio,00,O,V
DEC2,101,M,2,PJ,000004003,Jefe de Preceptores Ens. Media/Técnica,00,L,V
DAA6,209,M,1,A,007460108,Leguas Otras (Inglés/Frances),04,O,T
DAA6,246,M,1,B,007460108,Leguas Otras (Inglés/Frances),04,O,T
DAA6,301,M,1,C,007460108,Leguas Otras (Inglés/Frances),04,O,V
DAA6,319,T,1,D,007460108,Leguas Otras (Inglés/Frances),04,O,V
DAA6,337,T,1,E,007460108,Leguas Otras (Inglés/Frances),04,O,V
DAA6,187,M,1,A,007460106,Lengua,03,O,T
DAA6,244,M,1,B,007460106,Lengua,03,O,V
DAA6,299,M,1,C,007460106,Lengua,03,O,T
DAA6,317,T,1,D,007460106,Lengua,03,O,T
DAA6,335,T,1,E,007460106,Lengua,03,O,T
DAA6,20,M,2,A,007460206,Lengua,04,O,T
DAA6,113,M,2,B,007460206,Lengua,04,L,T
DAA6,181,T,2,EE,007460206,Lengua,04,O,V
DAA6,210,T,2,C,007460206,Lengua,04,O,T
DAA6,291,T,2,D,007460206,Lengua,04,O,V
DAA6,84,M,3,A,007460305,Lengua,04,O,V
DAA6,160,M,3,B,007460305,Lengua,04,O,V
DAA6,242,T,3,C,007460305,Lengua,04,O,V
DAA6,384,T,3,D,007460305,Lengua,04,O,V
DAA6,141,M,5,B,000200501,Lengua,03,O,V
DAA6,348,T,5,A,000200501,Lengua,03,O,V
DAA6,19,M,4,A,746060405,Lengua y Literatura,04,O,V
DAA6,116,M,4,B,746070405,Lengua y Literatura,04,O,V
DAA6,132,T,4,C,746070405,Lengua y Literatura,04,O,V
DAA6,196,T,4,DD,746060405,Lengua y Literatura,04,O,V
DAA6,50,M,4,A,746060406,Lenguas Otras,03,O,T
DAA6,117,M,4,B,746070406,Lenguas Otras,03,L,T
DAA6,133,T,4,C,746070406,Lenguas Otras,03,O,T
DAA6,275,T,4,DD,746060406,Lenguas Otras,03,O,V
DAA6,41,M,2,A,007460208,Lenguas Otras (Inglés/Frances),04,O,T
DAA6,140,M,2,B,007460208,Lenguas Otras (Inglés/Frances),04,O,T
DAA6,184,T,2,EE,007460208,Lenguas Otras (Inglés/Frances),04,L,V
DAA6,212,T,2,C,007460208,Lenguas Otras (Inglés/Frances),04,O,V
DAA6,293,T,2,D,007460208,Lenguas Otras (Inglés/Frances),04,O,V
DAA6,91,M,3,A,007460307,Lenguas Otras (Inglés/Frances),04,O,V
DAA6,163,M,3,B,007460307,Lenguas Otras (Inglés/Frances),04,O,T
DAA6,255,T,3,C,007460307,Lenguas Otras (Inglés/Frances),04,O,T
DAA6,386,T,3,D,007460307,Lenguas Otras (Inglés/Frances),04,O,V
DAA6,93,M,3,A,007460308,Lenguas Preexistentes,03,L,V
DAA6,165,M,3,B,007460308,Lenguas Preexistentes,03,O,V
DAA6,272,T,3,C,007460308,Lenguas Preexistentes,03,O,V
DAA6,387,T,3,D,007460308,Lenguas Preexistentes,03,O,V
DAA6,191,M,1,A,007460107,Literatura,03,O,T
DAA6,245,M,1,B,007460107,Literatura,03,O,V
DAA6,300,M,1,C,007460107,Literatura,03,O,T
DAA6,318,T,1,D,007460107,Literatura,03,O,T
DAA6,336,T,1,E,007460107,Literatura,03,O,T
DAA6,28,M,2,A,007460207,Literatura,02,O,T
DAA6,137,M,2,B,007460207,Literatura,02,O,T
DAA6,183,T,2,EE,007460207,Literatura,02,O,V
DAA6,211,T,2,C,007460207,Literatura,02,O,T
DAA6,292,T,2,D,007460207,Literatura,02,O,V
DAA6,88,M,3,A,007460306,Literatura,02,O,V
DAA6,162,M,3,B,007460306,Literatura,02,O,V
DAA6,254,T,3,C,007460306,Literatura,02,O,V
DAA6,385,T,3,D,007460306,Literatura,02,O,V
DAA6,172,M,5,B,000200510,Lógica y Metodología de la Ciencia,03,O,V
DAA6,216,T,5,A,000200510,Lógica y Metodología de la Ciencia,03,O,V
DAA6,223,M,1,A,007460114,Matemática,05,O,T
DAA6,252,M,1,B,007460114,Matemática,05,O,T
DAA6,307,M,1,C,007460114,Matemática,05,O,T
DAA6,325,T,1,D,007460114,Matemática,05,O,T
DAA6,343,T,1,E,007460114,Matemática,05,O,T
DAA6,90,M,2,A,007460214,Matemática,05,O,V
DAA6,176,M,2,B,007460214,Matemática,05,O,T
DAA6,198,T,2,EE,007460214,Matemática,05,L,V
DAA6,274,T,2,C,007460214,Matemática,05,O,T
DAA6,354,T,2,D,007460214,Matemática,05,O,V
DAA6,103,M,3,A,007460313,Matemática,05,O,T
DAA6,233,M,3,B,007460313,Matemática,05,O,T
DAA6,356,T,3,C,007460313,Matemática,05,O,V
DAA6,392,T,3,D,007460313,Matemática,05,O,V
DAA6,61,M,4,A,746060411,Matemática,05,O,T
DAA6,121,M,4,B,746070410,Matemática,04,O,T
DAA6,142,T,4,C,746070410,Matemática,04,O,V
DAA6,406,T,4,DD,746060411,Matemática,05,O,V
DAA6,29,M,5,B,000200503,Matemática,03,O,V
DAA6,199,T,5,A,000200503,Matemática,03,O,V
DAA6,58,M,5,A,001880502,Matem tica Financiera,03,O,V
DAA6,62,M,5,A,001880503,Merceologia,04,L,V
DAA6,219,M,1,A,007460110,Música,03,L,T
DAA6,248,M,1,B,007460110,Música,03,L,T
DAA6,303,M,1,C,007460110,Música,03,L,T
DAA6,321,T,1,D,007460110,Música,03,O,V
DAA6,339,T,1,E,007460110,Música,03,O,V
DAA6,66,M,2,A,007460210,Música,03,L,T
DAA6,147,M,2,B,007460210,Música,03,L,T
DAA6,186,T,2,EE,007460210,Música,03,L,V
DAA6,214,T,2,C,007460210,Música,03,O,V
DAA6,350,T,2,D,007460210,Música,03,O,V
DAA6,171,M,5,A,001880507,Organizacion Del Comercio Y De La Empresas,03,O,V
DAA6,179,M,5,A,001880510,Organizacion Y Procesamientos De La Informacion,04,O,V
DAA6,85,M,4,A,746060417,Organizaciones y Administraciones,04,O,V
DAA6,412,T,4,DD,746060417,Organizaciones y Administraciones,04,O,V
DEF2,112,T,2,P,000200012,PRECEPTOR,?,O,V
DEF2,101,M,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,V
DEF2,102,M,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,T
DEF2,103,T,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,T
DEF2,104,M,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,V
DEF2,105,T,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,T
DEF2,106,T,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,T
DEF2,108,M,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,T
DEF2,109,M,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,V
DEF2,110,M,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,T
DEF2,111,T,2,PM,000004003,Preceptor Ens. Media/Técnica,00,O,V
DAU2,102,T,2,R,000200001,PROSECRETARIO,?,L,V
DAV2,101,M,2,P,000004002,Prosecretario Ens. Media/Técnica,00,O,V
DAA6,39,M,5,B,000200509,Psicología Educacional,03,O,V
DAA6,215,T,5,A,000200509,Psicología Educacional,03,O,V
DAA6,99,M,3,A,007460311,Química,04,L,V
DAA6,225,M,3,B,007460311,Química,04,L,T
DAA6,280,T,3,C,007460311,Química,04,O,V
DAA6,390,T,3,D,007460311,Química,04,L,V
DAA6,55,M,4,A,746060409,Química,03,O,V
DAA6,345,T,4,DD,746060409,Química,03,O,V
DAA6,31,M,5,B,000200505,Química,05,L,V
DAA6,200,T,5,A,000200505,Química,05,L,V
DAA6,349,T,5,A,000200505,Química,05,L,V
DAY2,101,C,2,S,000004002,Secretario Ens. Media/Técnica,00,O,T
DAA6,74,M,4,A,746060415,Sistemas de Información Contable,06,O,V
DAA6,410,T,4,DD,746060415,Sistemas de Información Contable,06,O,V
DAA6,16,M,4,A,746060403,"Sociedades, Políticas y Subjetividades",03,O,V
DAA6,115,M,4,B,746070403,"Sociedades, Políticas y Subjetividades",03,L,V
DAA6,131,T,4,C,746070403,"Sociedades, Políticas y Subjetividades",03,O,V
DAA6,195,T,4,DD,746060403,"Sociedades, Políticas y Subjetividades",03,O,V
DUO2,102,T,3,SJ,000004003,Subjefe de Preceptores Ens. Media/Técnica,00,O,V
DAA6,128,M,4,B,746070417,Sujetos y Construcción de Subjetividades,04,O,T
DAA6,175,T,4,C,746070417,Sujetos y Construcción de Subjetividades,04,O,T
DAA6,218,M,1,A,007460109,Teatro,03,O,T
DAA6,247,M,1,B,007460109,Teatro,03,O,T
DAA6,302,M,1,C,007460109,Teatro,03,O,T
DAA6,320,T,1,D,007460109,Teatro,03,O,V
DAA6,338,T,1,E,007460109,Teatro,03,O,T
DAJ2,101,C,1,V,000004001,Vicedirector Ens. Media /Técnica,00,O,V
DAJ2,102,C,1,V,000004001,Vicedirector Ens. Media /Técnica,00,O,V`;

function splitCsvRow(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function normText(s?: string | null): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

function normSecuencia(s?: string | number | null): string {
  const num = parseInt(String(s || '').replace(/\D/g, ''), 10);
  return Number.isNaN(num) ? String(s || '').trim() : String(num);
}

function normTurno(s?: string | null): string {
  const raw = normText(s);
  if (!raw) return '';
  if (raw === 'TM' || raw === 'M' || raw.startsWith('MAN')) return 'M';
  if (raw === 'TT' || raw === 'T' || raw.startsWith('TAR')) return 'T';
  if (raw === 'TV' || raw === 'V' || raw.startsWith('VES')) return 'V';
  if (raw === 'TC' || raw === 'C' || raw.startsWith('CEN') || raw.startsWith('COM')) return 'C';
  if (raw === 'TE' || raw === 'E' || raw.startsWith('EXT')) return 'E';
  if (raw === 'TI' || raw === 'I' || raw.startsWith('INT')) return 'I';
  if (raw === 'TN' || raw === 'N' || raw.startsWith('NOC')) return 'N';
  if (raw === 'F') return 'F';
  return raw.slice(0, 1);
}

function normCurso(s?: string | null): string {
  return String(s || '')
    .toUpperCase()
    .replace(/°|º/g, '')
    .trim();
}

function normSeccion(s?: string | null): string {
  return String(s || '')
    .toUpperCase()
    .replace(/^DIV\.?\s*/i, '')
    .replace(/°|º/g, '')
    .trim();
}

export function parsePfCargosSeedCsv(rawCsv: string = PF_CARGOS_SEED_CSV): PfCargoSeedRow[] {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows: PfCargoSeedRow[] = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = splitCsvRow(lines[i]);
    if (cols.length < 7) continue;
    // Saltar cabecera
    if (i === 0 && normText(cols[0]).includes('CATEGORIA')) continue;
    const categoria = cols[0].toUpperCase().trim();
    const secuencia = cols[1].trim();
    const turno = cols[2].toUpperCase().trim();
    const grado = cols[3].toUpperCase().trim();
    const seccion = cols[4].toUpperCase().trim();
    const materiaCod = cols[5].trim();
    const descripcion = cols[6].trim();
    const horas = (cols[7] || '').trim();
    const estado = (cols[8] || '').trim();
    const figura = (cols[9] || '').trim();
    if (!categoria || !secuencia) continue;
    rows.push({
      categoria,
      secuencia,
      turno,
      grado,
      seccion,
      materiaCod,
      descripcion,
      horas,
      estado,
      figura,
    });
  }
  return rows;
}

export const PF_CARGOS_SEED_ROWS: PfCargoSeedRow[] = parsePfCargosSeedCsv();

// Índices rápidos en memoria para autocompletar instantáneamente cada cargo local
const seedByExactKey = new Map<string, PfCargoSeedRow>();
const seedBySecTurnoDesc = new Map<string, PfCargoSeedRow>();
const seedBySecTurno = new Map<string, PfCargoSeedRow[]>();

for (const row of PF_CARGOS_SEED_ROWS) {
  const sec = normSecuencia(row.secuencia);
  const tur = normTurno(row.turno);
  const cur = normCurso(row.grado);
  const secDiv = normSeccion(row.seccion);
  const exactKey = `${sec}|${tur}|${cur}|${secDiv}`;
  if (!seedByExactKey.has(exactKey)) seedByExactKey.set(exactKey, row);

  const descKey = `${sec}|${tur}|${normText(row.descripcion)}`;
  if (!seedBySecTurnoDesc.has(descKey)) seedBySecTurnoDesc.set(descKey, row);

  const stKey = `${sec}|${tur}`;
  const list = seedBySecTurno.get(stKey) || [];
  list.push(row);
  seedBySecTurno.set(stKey, list);
}

/**
 * Busca la fila exacta de Planta Funcional correspondiente a un cargo local.
 * Prioridad:
 * 1. Coincidencia exacta: secuencia + turno + curso/grado + sección
 * 2. Secuencia + turno + descripción normalizada (cubre casos como DD vs D, EE vs E, 1B vs 1, PM vs P)
 * 3. Secuencia + turno única (si solo hay 1 fila con esa secuencia y turno y descripción similar)
 */
export function matchCargoToPfSeed(cargo: {
  secuencia?: string | number | null;
  turno?: string | null;
  turno_codigo?: string | null;
  curso?: string | null;
  curso_raw?: string | null;
  seccion?: string | null;
  seccion_raw?: string | null;
  descripcion?: string | null;
}): PfCargoSeedRow | null {
  const sec = normSecuencia(cargo.secuencia);
  if (!sec) return null;
  const tur = normTurno(cargo.turno_codigo || cargo.turno);
  const cur = normCurso(cargo.curso_raw || cargo.curso);
  const secDiv = normSeccion(cargo.seccion_raw || cargo.seccion);
  const desc = normText(cargo.descripcion);

  // 1. Exacto
  const exact = seedByExactKey.get(`${sec}|${tur}|${cur}|${secDiv}`);
  if (exact) return exact;

  // 1b. Variación DD->D o EE->E en sección (común en el export provincial)
  if (secDiv.length === 1) {
    const doubled = seedByExactKey.get(`${sec}|${tur}|${cur}|${secDiv}${secDiv}`);
    if (doubled) return doubled;
  } else if (secDiv.length === 2 && secDiv[0] === secDiv[1]) {
    const single = seedByExactKey.get(`${sec}|${tur}|${cur}|${secDiv[0]}`);
    if (single) return single;
  }

  // 2. Secuencia + turno + descripción normalizada
  if (desc) {
    const byDesc = seedBySecTurnoDesc.get(`${sec}|${tur}|${desc}`);
    if (byDesc) return byDesc;
  }

  // 3. Coincidencia única por secuencia + turno + prefijo/inclusión de descripción
  const candidates = seedBySecTurno.get(`${sec}|${tur}`) || [];
  if (candidates.length === 1) {
    const cDesc = normText(candidates[0].descripcion);
    if (!desc || !cDesc || cDesc.includes(desc) || desc.includes(cDesc)) {
      return candidates[0];
    }
  } else if (candidates.length > 1 && desc) {
    const byPartial = candidates.filter((c) => {
      const cDesc = normText(c.descripcion);
      return cDesc.includes(desc) || desc.includes(cDesc);
    });
    if (byPartial.length === 1) return byPartial[0];
  }

  return null;
}

// Códigos internos confirmados directamente desde el HTML real de editor24.html
export const CONFIRMED_PF_INTERNAL_IDS = {
  categoriaNro: {
    DAA6: '430',
  } as Record<string, string>,
  turnoNro: {
    M: '1',
  } as Record<string, string>,
  gradoNro: {
    '4': '5',
  } as Record<string, string>,
  seccionNro: {
    A: '1',
  } as Record<string, string>,
  materiaNro: {
    '746060405': '16541',
  } as Record<string, string>,
};
