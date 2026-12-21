import { test } from "node:test";
import assert from "node:assert/strict";
import {
  raidFrom,
  readyCount,
  guildCount,
  legacyRoster,
  progress,
  fightRecords,
  safeLink,
  bossKey,
  expeditions,
} from "../features/expeditions.ts";
import {
  archiveGroups,
  guildSections,
  archivePath,
  sectionFromPath,
  groupForSection,
} from "../lib/guild-navigation.ts";
const member = (id, legacyRaids = [], level = 60) => ({
  id,
  name: id,
  region: "eu",
  data: { level, legacyRaids },
});
const partial = {
  id: 62035,
  done: false,
  criteria: [
    { id: 2, done: false, name: "Sonya Darkhallow" },
    { id: 1, done: true, name: "Chillhowl" },
  ],
};
const win = {
  id: 684,
  done: true,
  at: "2026-12-19T13:47:00.000Z",
  criteria: [],
};
test("Each page is still addressable. New raid deep links accept only the three raids", () => {
  assert.equal(guildSections.length, 20);
  assert.equal(new Set(guildSections.map(([k]) => k)).size, 20);
  for (const [id] of guildSections)
    assert.equal(sectionFromPath(archivePath(id) + "?raid=hyjal"), id);
  assert.deepEqual(archiveGroups.map(g => g.label), ["Hermandad", "Progreso", "El Heraldo", "Creaciones"]);
  assert.deepEqual(archiveGroups.map(g => g.sections[0][0]), ["overview", "expediciones", "news", "creations"]);
  assert.equal(groupForSection("raids").label, "Hermandad");
  assert.equal(groupForSection("race").label, "Progreso");
  assert.equal(groupForSection("movimientos").label, "El Heraldo");
  assert.equal(groupForSection("diario").label, "Creaciones");
  assert.equal(raidFrom("onyxia"), "onyxia");
  assert.equal(raidFrom("__proto__"), "barrow");
});
test("A Legacy title, a false criterion or exploration alone do not prove a boss kill", () => {
  assert.equal(
    progress(member("a", [{ id: 64020, criteria: [] }]), "barrow").count,
    0,
  );
  assert.equal(
    progress(
      member("a", [
        { id: 64019, criteria: [{ id: 3, done: false, amount: 1 }] },
      ]),
      "hyjal",
    ).count,
    0,
  );
  assert.equal(
    progress(
      member("a", [{ name: "Explore Mount Hyjal", done: true, criteria: [] }]),
      "hyjal",
    ).count,
    0,
  );
  assert.equal(
    progress(member("a", [{ ...win, done: false }]), "onyxia").completed,
    false,
  );
});
test("Matching achievement variants are not added and anonymous criteria stay anonymous", () => {
  const data = progress(
    member("a", [
      partial,
      {
        ...partial,
        id: 64020,
        criteria: [
          { id: 22, done: true },
          { id: 23, done: false },
        ],
      },
    ]),
    "barrow",
  );
  assert.equal(data.count, 1);
  assert.equal(data.completed, false);
  assert.deepEqual([...data.named], ["Chillhowl"]);
  assert.equal(bossKey("barrow", "Anciano Garranudo"), "Elder Tangleclaw");
  assert.equal(bossKey("barrow", "Unknown"), undefined);
  assert.equal(
    progress(
      member("a", [{ id: 62035, criteria: [{ id: 230801, done: true }] }]),
      "barrow",
    ).named.size,
    0,
  );
});
test("Known alts share one result. Never label Legacy as guild progress", () => {
  const main = member("forever-eu-naisen-grandwell", [partial, win]);
  const alt = member("forever-eu-naisen-nightray", [partial, win], 18);
  const roster = [
    alt,
    main,
    { ...member("former", [win]), inRoster: false },
    member("other", []),
  ];
  const rows = legacyRoster(roster, "onyxia");
  assert.equal(readyCount(roster), 2);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].member.id, main.id);
  assert.equal(rows[0].at, win.at);
  assert.equal(rows[0].completed, true);
  assert.equal(guildCount("onyxia"), 0);
  assert.equal(guildCount("barrow"), 5);
  assert.equal(guildCount("hyjal"), 0);
  assert.deepEqual(
    Object.values(expeditions).map((r) => r.bosses.length),
    [8, 13, 1],
  );
});
test("Combat attempts from multiple profiles are grouped by report and fight", () => {
  const one = member("a"),
    two = member("b");
  one.logs = two.logs = {
    reports: [
      {
        code: "abc12",
        startTime: 5,
        fights: [
          { id: 3, kill: true, name: "Chillhowl" },
          { id: 2, kill: false, name: "Chillhowl" },
          { id: 4, kill: true, name: "Well of Sorrow" },
        ],
      },
    ],
  };
  const r = fightRecords([one, two], "barrow", "Chillhowl");
  assert.equal(r.length, 1);
  assert.equal(r[0].attempts.size, 2);
  assert.equal(r[0].wins.size, 1);
  assert.equal(r[0].members.size, 2);
  assert.equal(safeLink("javascript:alert(1)"), undefined);
  assert.equal(
    safeLink("https://example.org/clip"),
    "https://example.org/clip",
  );
});
