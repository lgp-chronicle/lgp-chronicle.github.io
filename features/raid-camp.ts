import { searchable } from "../lib/guild-navigation.ts";
import {
  buffs,
  providers,
  paladinOrder,
  blessingFor,
  type Pick,
  type Raider,
  type Spell,
} from "./raid-plan.ts";

export type CampItem = {
  profession: string;
  label: string;
  item: string;
  stat: string;
  replaces: Spell[];
  audience?: "mana" | "melee";
};
// The camp features substitute a stat, not the spell itself. Effects are for level 60.
export const campItems: CampItem[] = [
  {
    profession: "First Aid",
    label: "Primeros auxilios",
    item: "Equipo de primeros auxilios",
    stat: "+56 de aguante",
    replaces: ["Prayer of Fortitude"],
  },
  {
    profession: "Fishing",
    label: "Pesca",
    item: "Cuenco con pescado",
    stat: "+8 % a las estadísticas",
    replaces: ["Greater Blessing of Kings"],
  },
  {
    profession: "Enchanting",
    label: "Encantamiento",
    item: "Laúd encantado",
    stat: "Armadura, estadísticas y resistencias",
    replaces: ["Gift of the Wild"],
  },
  {
    profession: "Skinning",
    label: "Desuello",
    item: "Silla de campamento",
    stat: "+2 % de crítico",
    replaces: ["Leader of the Pack", "Moonkin Aura"],
  },
  {
    profession: "Herbalism",
    label: "Herboristería",
    item: "Vela de incienso",
    stat: "+25 de intelecto",
    replaces: ["Arcane Brilliance"],
    audience: "mana",
  },
  {
    profession: "Alchemy",
    label: "Alquimia",
    item: "Pozo de maná",
    stat: "+29 de maná cada 5 s",
    replaces: ["Greater Blessing of Wisdom"],
    audience: "mana",
  },
  {
    profession: "Mining",
    label: "Minería",
    item: "Magnetita",
    stat: "+90 de poder de ataque cuerpo a cuerpo",
    replaces: ["Greater Blessing of Might"],
    audience: "melee",
  },
  {
    profession: "Blacksmithing",
    label: "Herrería",
    item: "Rueda de afilar",
    stat: "+34 de fuerza",
    replaces: ["Strength of Earth Totem"],
    audience: "melee",
  },
  {
    profession: "Tailoring",
    label: "Sastrería",
    item: "Estandarte de facción",
    stat: "+32 de espíritu",
    replaces: ["Prayer of Spirit"],
    audience: "mana",
  },
];

export function campOptions(team: Raider[], plan: Pick[]) {
  const paladins = paladinOrder(team);
  return campItems.map((item) => {
    const makers = team.filter((c) =>
      c.professions.some(
        (p) =>
          (p.skill ?? 0) >= 20 &&
          [item.profession, item.label].some(
            (n) => searchable(n) === searchable(p.name),
          ),
      ),
    );
    const equivalent = buffs.filter((b) => item.replaces.includes(b.name));
    const covered = equivalent.some(
      (b) => b.scope === "raid" && providers(team, b, 0).length,
    );
    const targets = covered
      ? []
      : team.filter((c) => {
          const melee = c.role === "Melees" || c.role === "Tanks";
          if (item.audience === "melee" && !melee) return false;
          if (item.audience === "mana" && (melee || [1, 4].includes(c.cls)))
            return false;
          return !paladins.some((paladin, i) => {
            const blessing = blessingFor(
              plan.find((p) => p.id === paladin.id)!,
              c.cls,
              i,
            );
            return equivalent.some(
              (b) =>
                b.scope === "class" &&
                b.name === "Greater Blessing of " + blessing,
            );
          });
        });
    return { ...item, makers, targets };
  });
}
type CampOption = ReturnType<typeof campOptions>[number];
// Highest number of useful recipients first. Reassign an earlier maker when
// the only crafter for another feature can also make the first one.
export function recommendCamp(options: CampOption[]) {
  const picks = new Map<string, { item: CampOption; maker: Raider }>();
  function place(item: CampOption, seen: Set<string>): boolean {
    for (const maker of item.makers) {
      if (seen.has(maker.id)) continue;
      seen.add(maker.id);
      const previous = picks.get(maker.id);
      if (!previous || place(previous.item, seen)) {
        picks.set(maker.id, { item, maker });
        return true;
      }
    }
    return false;
  }
  const ranked = options
    .filter((o) => o.targets.length)
    .sort((a, b) => b.targets.length - a.targets.length);
  for (const item of ranked) {
    if (picks.size === 3) break;
    place(item, new Set());
  }
  return [...picks.values()].sort(
    (a, b) => ranked.indexOf(a.item) - ranked.indexOf(b.item),
  );
}
