export const archiveGroups = [
  {
    label: "Hermandad",
    sections: [
      ["overview", "Miembros"],
      ["activity", "Actividad"],
      ["composicion", "Composición"],
      ["raids", "Planificador de raids"],
      ["collections", "Colecciones"],
      ["awards", "Salón de la fama"],
      ["compare", "Cara a cara"],
      ["gallery", "Galería"],
    ],
  },
  {
    label: "Progreso",
    sections: [
      ["expediciones", "Libro de expediciones"],
      ["history", "Evolución"],
      ["logs", "Warcraft Logs"],
      ["race", "Carrera al 60"],
    ],
  },
  {
    label: "El Heraldo",
    sections: [
      ["news", "El Heraldo"],
      ["movimientos", "Altas y bajas"],
      ["cronicas", "Historial de crónicas"],
    ],
  },
  {
    label: "Creaciones",
    sections: [
      ["creations", "De la hermandad"],
      ["keen", "Keen"],
      ["diario", "El diario de Ferrogard"],
      ["videos", "Las historias de Vincie"],
      ["wallpaper", "Wallpaper Engine"],
    ],
  },
] as const;

export type GuildSection =
  (typeof archiveGroups)[number]["sections"][number][0];
export const guildSections = archiveGroups.flatMap<
  readonly [GuildSection, string]
>((group) => group.sections);
export const groupForSection = (section?: GuildSection) =>
  archiveGroups.find((group) => group.sections.some(([id]) => id === section));
export const archivePath = (section: GuildSection) => "/archivo/" + section;
export function galleryBasePath(path: string) {
  const [base, query] = path.split("?");
  const params = new URLSearchParams(query);
  params.delete("escena");
  params.delete("video");
  return params.size ? base + "?" + params : base;
}
export function withGalleryScene(path: string, scene: string | null) {
  const [base, query] = path.split("?");
  const params = new URLSearchParams(query);
  if (scene) params.set("escena", scene);
  else if (params.has("escena")) params.delete("escena");
  else return path;
  return params.size ? base + "?" + params : base;
}
export const sectionFromPath = (path: string) =>
  guildSections.find(([id]) => archivePath(id) === path.split("?")[0])?.[0];

export const searchable = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es").trim();

export function duelPath(left: string, right: string) {
  return archivePath("compare") + "?" + new URLSearchParams({ left, right });
}
