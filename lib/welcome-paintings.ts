type WelcomePainting = {
  art: string;
  title: string;
  action: string;
  publishedAt: string;
  // An illustrated welcome for a member whose arrival predates our records.
  memberIds?: readonly string[];
};

export const welcomePaintings: Partial<Record<string, WelcomePainting>> = {
  "bienvenida-2026-12-20-forever-eu-gnome-rezcomenos~forever-eu-paco-meparece": {
    art: "bienvenida-gnomos",
    title: "¡Sujeta el baúl!",
    action: "llegan a La Ganga. Para llamar a la puerta hacen falta los dos y todo el equipaje.",
    publishedAt: "2026-12-22T15:52:02Z",
  },
  "bienvenida-2026-12-03-forever-eu-juanca-vil": {
    art: "bienvenida-juanca",
    title: "Un brujo en el umbral",
    action: "cruza el patio de La Ganga con la manta atada a la maleta y el sombrero bien calado.",
    publishedAt: "2026-12-03T08:55:03Z",
  },
  "bienvenida-2026-11-13-forever-eu-laister-grandwell~forever-eu-maister-grandwell": {
    art: "bienvenida-grandwell",
    title: "Dos más para el desayuno",
    action: "llegan a la casa de huéspedes justo cuando sale el pan. Las maletas pueden esperar.",
    publishedAt: "2026-12-03T08:55:01Z",
  },
  "bienvenida-2026-11-25-forever-eu-shelton-archer": {
    art: "bienvenida-shelton",
    title: "Por la puerta de las caballerizas",
    action: "pasa junto a las caballerizas con la lanza en la mano y el zurrón al hombro.",
    publishedAt: "2026-11-30T15:26:30Z",
  },
  "bienvenida-2026-11-27-forever-eu-miss-kittin": {
    art: "bienvenida-miss",
    title: "Una maleta a la luz del hogar",
    action: "deja su maleta en el banco y se asoma al salón iluminado de La Ganga.",
    publishedAt: "2026-11-30T15:26:30Z",
  },
  "bienvenida-2026-11-28-forever-eu-calvín-klein": {
    art: "bienvenida-calvin",
    title: "A cubierto en La Ganga",
    action: "se levanta la capucha empapada. Desde el portal ya se ve el fuego del hogar.",
    publishedAt: "2026-11-30T15:26:31Z",
  },
  "bienvenida-2026-11-29-forever-eu-yyumma-ttoro~forever-eu-fumar-nomata": {
    art: "bienvenida-yyumma-fumar",
    title: "Un baúl entre dos",
    action: "suben juntos el baúl hasta el porche de la fortaleza.",
    publishedAt: "2026-11-30T15:26:31Z",
  },
  "bienvenida-2026-11-22-forever-eu-miyu-sacerpowah": {
    art: "bienvenida-miyu",
    title: "Un lugar para Miyu",
    action: "cruza el umbral de La Ganga con su equipaje y la bendición de Elune.",
    publishedAt: "2026-11-23T14:25:00Z",
  },
  "bienvenida-2026-11-20-forever-eu-ryuma-senju": {
    art: "bienvenida-ryuma",
    title: "Un hogar para Ryuma",
    action: "cruza las puertas de La Ganga con su equipaje y un nuevo camino por delante.",
    publishedAt: "2026-11-23T14:03:47Z",
  },
  "bienvenida-volkhim": {
    art: "bienvenida-volkhim",
    title: "Volkhim llega a la fortaleza",
    action: "entra en el patio con su bolsa de viaje. La Ganga ya le guarda un lugar junto al fuego.",
    publishedAt: "2026-11-23T14:03:47Z",
    memberIds: ["forever-eu-volkhim-garrasombría"],
  },
  "bienvenida-2026-11-23-forever-eu-zush-ira": {
    art: "bienvenida-zush",
    title: "Los primeros pasos de Zush",
    action: "llega con lo puesto y su equipaje, lista para comenzar sus aventuras con La Ganga.",
    publishedAt: "2026-11-23T14:03:47Z",
  },
  "bienvenida-nightray": {
    art: "bienvenida-nightray",
    title: "Dos Nightray bajo el mismo estandarte",
    action: "cruzan las puertas de La Ganga con su equipaje. Él trae ganas de aventura; ella, por si acaso, las curas.",
    publishedAt: "2026-11-19T08:15:00Z",
    memberIds: ["forever-eu-naisen-nightray", "forever-eu-nerey-nightray"],
  },
  "bienvenida-2026-11-17-forever-eu-chemaxtor-balarota": {
    art: "bienvenida-chemaxtor",
    title: "Aquí cabe otro cazador",
    action: "cruza las puertas de La Ganga con todo su equipaje y ganas de quedarse. Ya hay sitio junto al fuego.",
    publishedAt: "2026-11-18T10:25:07Z",
  },
  "bienvenida-er-manu": {
    art: "bienvenida-er-manu",
    title: "Una insignia para Er Manu",
    action: "cuelga su insignia en la puerta de la fortaleza.",
    publishedAt: "2026-11-12T09:21:12+01:00",
  },
  "bienvenida-2026-11-14-forever-eu-nyxeth-shadowheart": {
    art: "bienvenida-nyxeth",
    title: "Las llaves de Nyxeth",
    action: "llega con su equipaje y estrena la llave de sus nuevos aposentos.",
    publishedAt: "2026-11-16T07:48:00Z",
  },
  "bienvenida-2026-11-15-forever-eu-wondelond-manastorm": {
    art: "bienvenida-wondelond",
    title: "La mudanza arcana de Wondelond",
    action: "se instala en la fortaleza haciendo levitar su baúl de viaje.",
    publishedAt: "2026-11-16T07:48:00Z",
  },
};
