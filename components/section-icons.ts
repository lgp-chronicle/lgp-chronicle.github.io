import type { GuildSection } from "@/lib/guild-navigation";
import type { GuildIconName } from "./guild-icon";

export const guildSectionIcons = {
  overview: "tabard",
  activity: "campfire",
  composicion: "shield",
  raids: "swords",
  expediciones: "compass",
  collections: "crate",
  race: "boot",
  history: "steps",
  awards: "crown",
  news: "dispatch",
  movimientos: "tabard",
  cronicas: "journal",
  compare: "swords",
  logs: "journal",
  gallery: "painting",
  videos: "spyglass",
  creations: "engineering",
  keen: "keen",
  diario: "journal",
  wallpaper: "keep",
} satisfies Record<GuildSection, GuildIconName>;
