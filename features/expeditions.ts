import { player, type Raid, raids } from "./raid-plan.ts";
import { isCurrentMember } from "./membership.ts";
import { fullName } from "./member-name.ts";
import { searchable } from "../lib/guild-navigation.ts";
import type { Member, LegacyProgress, Profile } from "./types.ts";

export const raidIds = Object.keys(raids) as Raid[];
export const raidFrom = (value: string | null): Raid =>
  raidIds.find((id) => id === value) ?? "barrow";

// Encounter order follows the open section, then the last three behind the
// door. Blizzard returns the same Legacy achievement under two different IDs.
// Use the named criteria from Game Data, never the order of the API array.
export const expeditions = {
  barrow: {
    legacy: [62035, 64020],
    title: "Conquistador de las cavernas",
    name: "Conqueror of the Deeps",
    bosses: [
      ["Chillhowl", "Aullido Gélido"],
      ["Elder Tangleclaw", "Anciano Garranudo"],
      ["Khalith the Dreadspinner", "Khalith la Tejepavor"],
      ["Well of Sorrow", "Pozo de las Penas"],
      ["Amethrax", "Amethrax"],
      ["Del'lynar Songwood", "Del'lynar Melomadera"],
      ["Ravus and Darlissa", "Ravus y Darlissa"],
      ["Sonya Darkhallow", "Sonya Sombrasanto"],
    ],
  },
  hyjal: {
    legacy: [62034, 64019],
    title: "Conquistador de las tierras salvajes",
    name: "Conqueror of the Wilds",
    bosses: [
      ["Bandalar", "Bandalar"],
      ["Time-Lost Battalion", "Batallón Perdido en el Tiempo"],
      ["Old Gloomlurker", "Viejo Acechapenumbras"],
      ["Kathris the Haunted", "Kathris el Embrujado"],
      ["Elder Minderel", "Anciano Minderel"],
      ["Council of Thorns", "Consejo de Espinas"],
      ["The Wild King", "El Rey Salvaje"],
      ["Ancient of Decay", "Anciano de la Descomposición"],
      ["Sylvestris Dusksong", "Sylvestris Cantocaso"],
      ["Gharalis the Abyssal", "Gharalis el Abisal"],
      ["Anara Chillwind", "Anara Viento Gélido"],
      ["Tracker Stillwind", "Rastreador Ventoleve"],
      ["Nythus the Dreambound", "Nythus el Vinculasueño"],
    ],
  },
  onyxia: {
    legacy: [684, 64030],
    title: "Conquistador de la guarida",
    name: "Conqueror of the Lair",
    bosses: [["Onyxia", "Onyxia"]],
  },
} as const;

export type Page = {
  date?: string;
  attempts?: number;
  attendees?: string[];
  loot?: string;
  moment?: string;
  photo?: string;
  video?: string;
  report?: string;
};
// Only curated, guild-confirmed victories belong here. The nine known names
// are the expedition's roster, not a per-fight attendance log.
export const victories: Record<Raid, Record<string, Page>> = {
  barrow: {
    Chillhowl: {},
    "Elder Tangleclaw": {},
    "Khalith the Dreadspinner": {},
    "Well of Sorrow": {},
    Amethrax: {},
  },
  hyjal: {},
  onyxia: {},
};
export const barrowParty = [
  "naisen-grandwell",
  "alexion-grandwell",
  "vincie-quickhands",
  "rast-puñotormenta",
  "franz-martel",
  "rompecraneos-roman",
  "ferrogard-escudoferreo",
  "jukkz-shelby",
  "miss-kittin",
].map((slug) => "forever-eu-" + slug);
export function guildCount(raid: Raid) {
  return expeditions[raid].bosses.filter(([boss]) =>
    Object.hasOwn(victories[raid], boss),
  ).length;
}
export function readyCount(members: Member[]) {
  return new Set(
    members
      .filter((m) => isCurrentMember(m) && m.data.level === 60)
      .map((m) => player(m.id)),
  ).size;
}
const normalize = (name: string) =>
  searchable(name)
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function bossKey(raid: Raid, label?: string) {
  if (!label) return;
  const key = normalize(label);
  return expeditions[raid].bosses.find((pair) =>
    pair.some((name) => {
      const term = normalize(name);
      return (
        key === term ||
        key === term + " defeated" ||
        key === "defeat " + term ||
        key === term + " slain" ||
        key === term + " killed" ||
        key === "derrota a " + term
      );
    }),
  )?.[0];
}
function matches(a: LegacyProgress, raid: Raid) {
  const book = expeditions[raid];
  return a.id !== undefined
    ? book.legacy.some((id) => id === a.id)
    : a.name === book.name || a.name === book.title;
}
export function progress(member: Member, raid: Raid) {
  return profileProgress(member.data, raid);
}
export function profileProgress(profile: Profile, raid: Raid) {
  const list = profile.legacyRaids?.filter((a) => matches(a, raid)) ?? [];
  const total = expeditions[raid].bosses.length;
  const named = new Set<string>();
  let completed = false,
    count = 0;
  const dates: string[] = [];
  for (const a of list) {
    const flags = a.criteria.filter((c) => c.done === true);
    const full = a.done === true || (a.done !== false && !!a.at);
    if (full) {
      completed = true;
      if (a.at) dates.push(a.at);
      for (const [name] of expeditions[raid].bosses) named.add(name);
    }
    for (const flag of flags) {
      const key = bossKey(raid, flag.name);
      if (key) named.add(key);
    }
    // Do not add two copies of the same achievement or guess missing boss identities.
    const size = new Set(flags.map((c) => c.id ?? c.name).filter(Boolean)).size;
    count = Math.max(count, size);
  }
  return {
    completed,
    count: completed ? total : Math.min(total, Math.max(count, named.size)),
    named,
    at: dates.sort()[0],
  };
}
export function legacyRoster(members: Member[], raid: Raid) {
  const result = new Map<
    string,
    ReturnType<typeof progress> & { member: Member }
  >();
  for (const member of members) {
    if (!isCurrentMember(member) || member.data.armoryVerified === false)
      continue;
    const data = progress(member, raid);
    if (!data.count) continue;
    const id = player(member.id),
      prior = result.get(id);
    if (
      !prior ||
      data.count > prior.count ||
      (data.count === prior.count &&
        (Number(data.completed) > Number(prior.completed) ||
          (data.completed === prior.completed && member.id === id)))
    )
      result.set(id, { ...data, member });
  }
  return [...result.values()].sort(
    (a, b) =>
      b.count - a.count ||
      fullName(a.member).localeCompare(fullName(b.member), "es"),
  );
}

// Logs have been filtered to actors present in the fight by participantFights.
// Group the same report across member profiles. A log is not a guild kill.
export function fightRecords(members: Member[], raid: Raid, boss: string) {
  const reports = new Map<
    string,
    {
      code: string;
      start: number;
      attempts: Set<number>;
      wins: Set<number>;
      members: Map<string, Member>;
    }
  >();
  for (const m of members.filter(isCurrentMember)) {
    for (const report of m.logs?.reports ?? []) {
      if (!/^[a-zA-Z0-9]+$/.test(report.code)) continue;
      for (const f of report.fights ?? []) {
        if (bossKey(raid, f.name) !== boss) continue;
        const r = reports.get(report.code) ?? {
          code: report.code,
          start: report.startTime,
          attempts: new Set<number>(),
          wins: new Set<number>(),
          members: new Map<string, Member>(),
        };
        r.attempts.add(f.id);
        if (f.kill) r.wins.add(f.id);
        r.members.set(m.id, m);
        reports.set(report.code, r);
      }
    }
  }
  return [...reports.values()].sort((a, b) => b.start - a.start);
}
export function safeLink(raw?: string) {
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" && !url.username && !url.password)
      return url.href;
  } catch {}
}
