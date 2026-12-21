import spells from "../config/raid-spells.json" with { type: "json" };
import { characterAlts } from "../config/character-alts.ts";
import { searchable } from "../lib/guild-navigation.ts";
import { classNames, type Member } from "./types.ts";
import { fullName } from "./member-name.ts";
import { isCurrentMember } from "./membership.ts";

export const raids = {
  barrow: { name: "Barrow Deeps", size: 10 },
  hyjal: { name: "Hyjal", size: 20 },
  onyxia: { name: "Onyxia", size: 40 },
} as const;
export type Raid = keyof typeof raids;
export const roles = ["Tanks", "Heals", "Melees", "Casters"] as const;
export type Role = (typeof roles)[number];
const specs: Record<number, Record<string, Role>> = {
  1: { Armas: "Melees", Furia: "Melees", Protección: "Tanks" },
  2: { Sagrado: "Heals", Protección: "Tanks", Reprensión: "Melees" },
  3: {
    "Dominio de bestias": "Casters",
    Puntería: "Casters",
    Supervivencia: "Casters",
  },
  4: { Asesinato: "Melees", Combate: "Melees", Sutileza: "Melees" },
  5: { Disciplina: "Heals", Sagrado: "Heals", "Magia sombría": "Casters" },
  7: {
    "Combate elemental": "Casters",
    Mejora: "Melees",
    Recuperación: "Heals",
  },
  8: { Arcano: "Casters", Fuego: "Casters", Escarcha: "Casters" },
  9: { Aflicción: "Casters", Demonología: "Casters", Destrucción: "Casters" },
  11: {
    Equilibrio: "Casters",
    "Combate feral": "Melees",
    Recuperación: "Heals",
  },
};
export const specLabel = (spec: string) =>
  spec === "Equilibrio" ? "Equilibrio (Moonkin)" : spec || "Por definir";
export const specializations = (cls: number) => Object.keys(specs[cls] || {});
export const roleFor = (cls: number, spec: string) =>
  specs[cls]?.[spec] ?? Object.values(specs[cls])[0];
export const player = (id: string) => characterAlts[id]?.id ?? id;
export const groupOf = (slot: number) => Math.floor(slot / 5);
export const blessings = ["Kings", "Might", "Wisdom"] as const;
type Blessing = (typeof blessings)[number] | "";
export type Pick = {
  id: string;
  slot: number;
  spec?: string;
  role?: Role;
  choices?: Record<string, string>;
  blessings?: Record<number, Blessing>;
};
export type Plans = Record<Raid, Pick[]>;
export const emptyPlans = (): Plans => ({ barrow: [], hyjal: [], onyxia: [] });

export type Spell = keyof typeof spells;
// Priority is independent of reach. Keep the recommended use next to each
// situational spell so the planner can explain when to bring it.
export const situationalUse: Partial<Record<Spell, string>> = {
  "Aspect of the Pack": "Desplazamientos entre combates",
  "Aspect of the Wild": "Daño de Naturaleza",
  "Nature Resistance Totem": "Daño de Naturaleza",
  "Fire Resistance Aura": "Daño de Fuego",
  "Fire Resistance Totem": "Daño de Fuego",
  "Frost Resistance Aura": "Daño de Escarcha",
  "Frost Resistance Totem": "Daño de Escarcha",
  "Shadow Resistance Aura": "Daño de las Sombras",
  "Prayer of Shadow Protection": "Daño de las Sombras",
  "Tremor Totem": "Miedo, sueño o embelesamiento",
  "Grounding Totem": "Hechizos dirigidos a un aliado",
  "Windwall Totem": "Ataques a distancia",
  "Stoneskin Totem": "Golpes físicos frecuentes",
  "Concentration Aura": "Lanzamientos bajo daño continuo",
  "Retribution Aura": "Varios enemigos golpeando al grupo",
  "Healing Stream Totem": "Daño sostenido al grupo",
  "Flametongue Totem": "Alternativa de daño de Fuego para melees",
};
export type BuffPriority = "important" | "situational";
export const buffPriority = (name: Spell): BuffPriority =>
  situationalUse[name] ? "situational" : "important";

export type Buff = {
  name: Spell;
  cls: number;
  scope: "raid" | "group" | "class";
  spec?: string;
  pet?: string;
  talent?: { ids: number[]; match: RegExp };
};
const fixed = (cls: number, scope: Buff["scope"], ...names: Spell[]): Buff[] =>
  names.map((name) => ({ name, cls, scope }));
export const buffs: Buff[] = [
  ...fixed(1, "raid", "Battle Shout"),
  ...fixed(11, "raid", "Gift of the Wild"),
  ...fixed(8, "raid", "Arcane Brilliance"),
  ...fixed(
    5,
    "raid",
    "Prayer of Fortitude",
    "Prayer of Spirit",
    "Prayer of Shadow Protection",
  ),
  {
    cls: 3,
    name: "Trueshot Aura",
    spec: "Puntería",
    scope: "raid",
    talent: {
      ids: [1299346, 1299348, 19506, 20905, 20906],
      match: /disparo certero|trueshot/,
    },
  },
  { cls: 11, name: "Leader of the Pack", spec: "Combate feral", scope: "raid" },
  { cls: 11, name: "Moonkin Aura", spec: "Equilibrio", scope: "raid" },
  {
    cls: 5,
    name: "Vampiric Embrace",
    spec: "Magia sombría",
    scope: "group",
    talent: {
      ids: [15286],
      match: /unirse a vampirica|abrazo vampirico|vampiric embrace/,
    },
  },
  {
    cls: 5,
    name: "Dark Inspiration",
    spec: "Magia sombría",
    scope: "group",
    talent: { ids: [1326159], match: /inspiracion macabra|dark inspiration/ },
  },
  { cls: 3, name: "Furious Howl", scope: "raid", pet: "Lobo" },
  { cls: 9, name: "Blood Pact", scope: "group", pet: "Diablillo" },
  ...fixed(
    2,
    "group",
    "Devotion Aura",
    "Retribution Aura",
    "Concentration Aura",
  ),
  ...fixed(
    2,
    "raid",
    "Fire Resistance Aura",
    "Frost Resistance Aura",
    "Shadow Resistance Aura",
  ),
  ...fixed(
    2,
    "class",
    "Greater Blessing of Kings",
    "Greater Blessing of Might",
    "Greater Blessing of Wisdom",
  ),
  ...fixed(3, "raid", "Aspect of the Wild"),
  ...fixed(3, "group", "Aspect of the Pack"),
  ...fixed(
    7,
    "raid",
    "Strength of Earth Totem",
    "Grace of Air Totem",
    "Windfury Totem",
    "Flametongue Totem",
    "Fire Resistance Totem",
    "Frost Resistance Totem",
    "Nature Resistance Totem",
  ),
  ...fixed(
    7,
    "group",
    "Mana Spring Totem",
    "Healing Stream Totem",
    "Stoneskin Totem",
    "Windwall Totem",
    "Grounding Totem",
    "Tremor Totem",
  ),
  {
    cls: 7,
    name: "Mana Tide Totem",
    scope: "group",
    spec: "Recuperación",
    talent: { ids: [16190, 17354, 17359], match: /marea de mana|mana tide/ },
  },
];
export const petFor = (cls: number) =>
  buffs.find((b) => b.cls === cls && b.pet);

export function candidates(members: Member[]) {
  return members
    .flatMap((m) => {
      const level = m.data.level ?? 0;
      const cls =
        m.data.classId ??
        Number(
          Object.keys(classNames).find(
            (id) => classNames[Number(id)] === m.data.className,
          ),
        );
      if (!isCurrentMember(m) || level < 1 || level > 60 || !specs[cls])
        return [];
      const alias: Record<string, string> = {
        sombra: "Magia sombría",
        feral: "Combate feral",
        restauracion: "Recuperación",
        elemental: "Combate elemental",
        moonkin: "Equilibrio",
      };
      const key = searchable((m.data.spec ?? "").split("/")[0]);
      const spec =
        specializations(cls).find((s) => searchable(s) === key) ??
        (specializations(cls).includes(alias[key]) ? alias[key] : undefined) ??
        "";
      const known = (m.data.talents ?? []).flatMap((t) =>
        typeof t === "string"
          ? [{ name: t, spellId: 0 }]
          : t.rank === 0
            ? []
            : [{ name: t.name, spellId: t.spellId ?? 0 }],
      );
      const tank =
        spec === "Combate feral" &&
        known.some(
          (t) =>
            t.spellId === 1328613 ||
            /mordisco primigenio|pellejo grueso/.test(searchable(t.name)),
        ) &&
        !known.some((t) => /disciplina depredadora/.test(searchable(t.name)));
      const role: Role = tank ? "Tanks" : roleFor(cls, spec);
      return [
        {
          id: m.id,
          name: fullName(m),
          level,
          cls,
          spec,
          role,
          known,
          professions: m.data.professions ?? [],
        },
      ];
    })
    .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name, "es"));
}
export type Candidate = ReturnType<typeof candidates>[number];
export function assign(p: Pick, c: Candidate) {
  const spec =
    p.spec && specializations(c.cls).includes(p.spec) ? p.spec : c.spec;
  const role =
    p.role && roles.includes(p.role)
      ? p.role
      : spec === c.spec
        ? c.role
        : roleFor(c.cls, spec);
  // Older plans stored hand-picked auras and totems. Only pets are manual now.
  const pet = petFor(c.cls);
  const companion = pet && p.choices?.pet === pet.name ? pet.name : "";
  return { ...c, slot: p.slot, spec, role, companion, armory: c.spec };
}
export type Raider = ReturnType<typeof assign>;
export function setSpec(p: Pick, spec: string): Pick {
  return { ...p, spec: spec || undefined, role: undefined };
}
export function cleanPlan(
  value: unknown,
  roster: Candidate[],
  size: number,
): Pick[] {
  const list: Pick[] = [];
  if (!Array.isArray(value)) return list;
  for (const p of value) {
    if (
      !p ||
      !Number.isInteger(p.slot) ||
      p.slot < 0 ||
      p.slot >= size ||
      !roster.some((c) => c.id === p.id)
    )
      continue;
    if (list.some((x) => x.slot === p.slot || player(x.id) === player(p.id)))
      continue;
    list.push(p);
  }
  return list.sort((a, b) => a.slot - b.slot);
}
export function move(plan: Pick[], from: number, to: number) {
  return plan.map((p) =>
    p.slot === from
      ? { ...p, slot: to }
      : p.slot === to
        ? { ...p, slot: from }
        : p,
  );
}
export function providers(team: Raider[], b: Buff, group: number) {
  return team.filter((c) => {
    if (c.cls !== b.cls || (b.scope === "group" && groupOf(c.slot) !== group))
      return false;
    if (b.pet) return c.companion === b.name;
    if (!b.spec || b.spec === c.spec) return true;
    return !!secondaryTalent(c, b);
  });
}
// Use the learned talent's own name and the same predicate in the roster
// and coverage views. A planned respec replaces the armory build.
export function secondaryTalent(c: Raider, b: Buff) {
  const talent = b.talent;
  if (!talent || c.cls !== b.cls || c.armory !== c.spec || b.spec === c.spec)
    return;
  return c.known.find(
    (t) =>
      talent.ids.includes(t.spellId) || talent.match.test(searchable(t.name)),
  );
}
export function coverage(
  team: Raider[],
  scope: Buff["scope"],
  group = 0,
  priority?: BuffPriority,
) {
  return buffs
    .filter(
      (b) =>
        b.scope === scope && (!priority || buffPriority(b.name) === priority),
    )
    .map((b) => ({ b, sources: providers(team, b, group) }))
    .sort(
      (a, b) =>
        Number(!!b.sources.length) - Number(!!a.sources.length) ||
        a.b.name.localeCompare(b.b.name),
    );
}
export function paladinOrder(team: Raider[]) {
  return team
    .filter((c) => c.cls === 2)
    .sort((a, b) => a.id.localeCompare(b.id));
}
export function blessingFor(p: Pick, cls: number, index: number): Blessing {
  const b = p.blessings?.[cls];
  if (b === "" || blessings.some((v) => v === b)) return b!;
  return blessings[index] ?? "";
}
