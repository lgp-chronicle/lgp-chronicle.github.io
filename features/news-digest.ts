import { characterAlts } from "../config/character-alts.ts";
import { rivalId } from "./guild-stories.ts";
import { fullName } from "./member-name.ts";
import type { Activity, Member } from "./types.ts";

export const categories: Record<string, string> = {
  all: "Todo",
  trophy: "Trofeos",
  overtake: "Posiciones",
  level: "Niveles",
  itemLevel: "Equipo",
  honorableKills: "Honor",
  battlefields: "Campos de batalla",
  collections: "Colecciones",
  logs: "Raids",
  membership: "Altas y bajas",
  other: "Otras noticias",
};

export function categoryOf(row: Activity) {
  if (row.kind === "join" || row.kind === "leave") return "membership";
  const key = row.kind === "gain" ? row.metric : row.kind;
  return key && Object.hasOwn(categories, key) ? key : "other";
}

export function inCategory(row: Activity, filter: string) {
  if (filter === "all" || categoryOf(row) === filter) return true;
  if (row.kind !== "trophy") return false;
  return (
    (filter === "battlefields" && row.id.startsWith("trophy/bg-")) ||
    (filter === "collections" && /^trophy\/(mounts|pets)-/.test(row.id))
  );
}

export type Story = { key: string; lead: Activity; rows: Activity[] };
export function groupNews(events: Activity[], filter = "all") {
  const stories = new Map<string, Story>();
  const seen = new Set<string>();
  for (const e of [...events].sort((a, b) => b.at.localeCompare(a.at))) {
    if (seen.has(e.id) || !inCategory(e, filter)) continue;
    seen.add(e.id);
    // Keep distinct achievements and system notices, even when they share an author.
    const topic =
      categoryOf(e) === "membership"
        ? e.kind
        : !e.characterId || e.kind === "trophy"
          ? "item/" + e.id
          : "member/" + e.characterId;
    const key = e.at.slice(0, 10) + "/" + topic;
    const story = stories.get(key) ?? { key, lead: e, rows: [] };
    story.rows.push(e);
    stories.set(key, story);
  }
  return [...stories.values()];
}

const owner = (id: string) => characterAlts[id]?.id ?? id;
const reachedSixty = (e: Activity) =>
  e.kind === "gain" && e.metric === "level" && /nivel 60\b/.test(e.text);
const isMilestone = (e: Activity) =>
  reachedSixty(e) || ["join", "trophy", "logs", "collections"].includes(e.kind);

export function primaryEvent(story: Story) {
  return (
    story.rows.find(reachedSixty) ?? story.rows.find(isMilestone) ?? story.lead
  );
}

export function frontPageStories(events: Activity[]) {
  const groups = groupNews(events);
  const cutoff = Date.parse(groups[0]?.lead.at ?? "") - 7 * 86400000;
  const priority = groups.filter((s) =>
    s.rows.some((e) => Date.parse(e.at) >= cutoff && isMilestone(e)),
  );
  const selected: Story[] = [];
  const covered = new Set<string>();
  const topics = new Set<string>();
  // Prefer different topics, then fill open slots without repeating a player.
  for (const [pool, varied] of [
    [priority, true],
    [priority, false],
    [groups, false],
  ] as const) {
    for (const story of pool) {
      const topic = categoryOf(primaryEvent(story));
      if (varied && topics.has(topic)) continue;
      const people = story.rows.map((e) => owner(e.characterId) || e.id);
      if (people.some((id) => covered.has(id))) continue;
      selected.push(story);
      topics.add(topic);
      people.forEach((id) => covered.add(id));
      if (selected.length === 3) return selected;
    }
  }
  return selected;
}

export function memberNews(e: Activity, member?: Member) {
  const body =
    member && e.text.startsWith(member.name + " ")
      ? e.text.slice(member.name.length + 1)
      : e.text;
  return body
    .replace(
      / desde el último registro\.|\. \d+ niveles? más para la historia\./g,
      ".",
    )
    .replace(/\. La clasificación tiene movimiento\.$/, ".")
    .replace(/\b1 puntos\b/g, "1 punto")
    .replace(/\b1 muertes honorables\b/g, "1 muerte honorable")
    .replace(/\b1 nuevos informes públicos\b/g, "1 nuevo informe público");
}

export function membershipHeadline(story: Story, members: Member[]) {
  const names = [...new Set(story.rows.map((e) => e.characterId))].map((id) => {
    const m = members.find((m) => m.id === id);
    return m ? fullName(m) : id;
  });
  const who =
    names.length > 3
      ? names.length + " personajes"
      : new Intl.ListFormat("es").format(names);
  const join = story.lead.kind === "join";
  return (
    who +
    (names.length === 1
      ? join
        ? " se incorpora a la hermandad."
        : " deja la hermandad."
      : join
        ? " se incorporan a la hermandad."
        : " dejan la hermandad.")
  );
}

// The summary never changes stored events. Only add the recorded positive deltas,
// without inferring totals from current armory values or counting snapshots.
export function dailySummary(
  rows: Activity[],
  member: Member | undefined,
  members: Member[],
) {
  const parts: string[] = [];
  const advances = new Set<string>();
  const handled = new Set<string>();
  for (const row of rows) {
    if (row.kind === "overtake") {
      advances.add(rivalId(row));
      continue;
    }
    const metric = row.metric;
    if (
      row.kind === "gain" &&
      metric &&
      ["level", "itemLevel", "honorableKills"].includes(metric)
    ) {
      if (handled.has(metric)) continue;
      handled.add(metric);
      const gains = rows.filter(
        (e) => e.kind === "gain" && e.metric === metric,
      );
      const gain = gains.reduce((s, e) => s + (e.delta ?? 0), 0);
      if (metric === "level") {
        const level = /alcanza el nivel (\d+)/.exec(row.text)?.[1];
        if (level) {
          parts.push("alcanza el nivel " + level);
          continue;
        }
      } else if (gain > 0 && gains.every((e) => (e.delta ?? 0) > 0)) {
        const unit =
          metric === "honorableKills"
            ? gain === 1
              ? "muerte honorable"
              : "muertes honorables"
            : gain === 1
              ? "punto de equipo"
              : "puntos de equipo";
        parts.push("gana " + gain + " " + unit);
        continue;
      }
    }
    // Record announcements stay in the detail alongside the individual updates.
    const short = memberNews(row, member)
      .replace(/\. (?:Iguala|Firma|Comparte) .+$/, "")
      .replace(/\.$/, "");
    if (row.kind === "battlefields") {
      const match = /^suma (\d+) victorias? en (.+)$/.exec(short);
      if (match) {
        const key = "victorias/" + match[2];
        if (!handled.has(key)) {
          handled.add(key);
          const total = rows.reduce((sum, e) => {
            if (e.kind !== "battlefields") return sum;
            const result = /^suma (\d+) victorias? en (.+?)\.(?: |$)/.exec(
              memberNews(e, member),
            );
            return sum + (result?.[2] === match[2] ? Number(result[1]) : 0);
          }, 0);
          parts.push(
            total
              ? "suma " +
                  total +
                  (total === 1 ? " victoria" : " victorias") +
                  " en " +
                  match[2]
              : short,
          );
        }
        continue;
      }
    }
    parts.push(short);
  }
  if (advances.size) {
    const rival = members.find((m) => m.id === [...advances][0]);
    parts.push(
      "adelanta a " +
        (advances.size === 1
          ? rival
            ? fullName(rival)
            : "un compañero"
          : advances.size + " compañeros"),
    );
  }
  return new Intl.ListFormat("es").format([...new Set(parts)]) + ".";
}
