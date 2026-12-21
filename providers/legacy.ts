import type { LegacyProgress, RaidEncounter } from "../features/types";

// Keep the two versions of an achievement separate. Their text can be identical,
// and the profile endpoint also returns achievements that are still in progress.
const trackedIds = new Set([62035, 64020, 62034, 64019, 684, 64030]);
const idOf = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
function when(value: unknown) {
  const ms = idOf(value);
  if (!ms) return;
  const time = ms < 10_000_000_000 ? ms * 1000 : ms;
  if (time >= Date.UTC(2004, 0) && time < Date.UTC(2100, 0))
    return new Date(time).toISOString();
}
type Row = Record<string, any>;
const label = (v: any) =>
  typeof v === "string" ? v : typeof v?.name === "string" ? v.name : undefined;
function criterion(c: Row): LegacyProgress["criteria"][number] {
  return {
    id: idOf(c.id),
    name: label(c.description) ?? label(c.name),
    done: typeof c.is_completed === "boolean" ? c.is_completed : undefined,
    amount: typeof c.amount === "number" ? c.amount : undefined,
    at: when(c.completed_timestamp),
  };
}
function leaves(c: Row): LegacyProgress["criteria"] {
  const sub = Array.isArray(c.child_criteria) ? c.child_criteria : c.criteria;
  return Array.isArray(sub) && sub.length
    ? sub.flatMap((v) => (v && typeof v === "object" ? leaves(v) : []))
    : [criterion(c)];
}
export function legacyProgress(entries: Row[]): LegacyProgress[] {
  return entries.flatMap((row) => {
    const id = idOf(row?.achievement?.id) ?? idOf(row?.id);
    const name = label(row?.achievement);
    if (
      !trackedIds.has(id ?? 0) &&
      !/^Conqueror of the (Deeps|Wilds|Lair)$/i.test(name ?? "")
    )
      return [];
    const c = row.criteria;
    const sub = c?.child_criteria ?? c?.criteria ?? (Array.isArray(c) ? c : []);
    const done = row.is_completed ?? c?.is_completed;
    return [
      {
        id,
        name,
        at: when(row.completed_timestamp ?? c?.completed_timestamp),
        done: typeof done === "boolean" ? done : undefined,
        amount: typeof c?.amount === "number" ? c.amount : undefined,
        criteria: Array.isArray(sub)
          ? sub.flatMap((v) => (v ? leaves(v) : []))
          : [],
      },
    ];
  });
}
export function raidEncounters(response: Row): RaidEncounter[] | undefined {
  const instances =
    response.expansions?.flatMap?.((e: Row) => e.instances ?? []) ??
    response.instances;
  if (!Array.isArray(instances)) return;
  return instances.flatMap((instance: Row) =>
    (instance.modes ?? []).flatMap((mode: Row) =>
      (mode.progress?.encounters ?? []).flatMap((entry: Row) => {
        const name = label(entry.encounter);
        const count = idOf(entry.completed_count);
        if (!name || !count) return [];
        return [
          {
            name,
            count,
            instance: label(instance.instance),
            id: idOf(entry.encounter?.id),
            last: when(entry.last_kill_timestamp),
          },
        ];
      }),
    ),
  );
}
