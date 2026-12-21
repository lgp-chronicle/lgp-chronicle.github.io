import { campOptions, recommendCamp } from "../features/raid-camp.ts";
import spells from "../config/raid-spells.json" with { type: "json" };
import { specIcons } from "../features/composition-icons.ts";
import { existsSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  candidates,
  assign,
  setSpec,
  secondaryTalent,
  situationalUse,
  coverage,
  specializations,
  petFor,
  move,
  providers,
  raids,
  buffs,
  cleanPlan,
  blessingFor,
  blessings,
} from "../features/raid-plan.ts";

const member = (cls, spec, level = 60, id = "id" + cls) => ({
  id,
  name: id,
  region: "eu",
  data: { classId: cls, level, spec, armoryVerified: true },
});
const at = (c, slot, props = {}) => assign({ id: c.id, slot, ...props }, c);
const check = (team, name, g = 0) =>
  providers(
    team,
    buffs.find((b) => b.name === name),
    g,
  );
test("Each raid has its own number of groups with five slots", () => {
  const roster = candidates(
    Array.from({ length: 42 }, (_, i) => member(1, "Furia", 60, "player" + i)),
  );
  const plan = roster.map((c, slot) => ({ id: c.id, slot }));
  for (const [id, n] of [
    ["barrow", 2],
    ["hyjal", 4],
    ["onyxia", 8],
  ]) {
    assert.equal(raids[id].size, 5 * n);
    assert.equal(
      cleanPlan([...plan, { id: "extra", slot: -1 }], roster, raids[id].size)
        .length,
      n * 5,
    );
  }
});
test("All levels can be planned, departures and duplicate players stay out", () => {
  const [a, b] = ["lyrae", "olynn"].map(
    (n) => "forever-eu-" + n + "-grandwell",
  );
  const list = candidates([
    member(2, "Sagrado", 1),
    member(8, "Fuego", 55),
    member(3, "Puntería", 59, a),
    member(11, "Equilibrio", 59, b),
    { ...member(1, "Armas"), inRoster: false },
    { ...member(4, "Sutileza"), membership: { pendingAbsence: true } },
  ]);
  assert.equal(list.length, 4);
  assert.equal(
    cleanPlan(
      [
        { id: a, slot: 0 },
        { id: a, slot: 2 },
        { id: b, slot: 1 },
      ],
      list,
      10,
    ).length,
    1,
  );
  const x = check([at(list[2], 0)], "Arcane Brilliance", 1);
  assert.equal(x.length, 1);
  assert.equal(check([at(list[3], 0)], "Devotion Aura").length, 1);
});
test("Viçent can take Moonkin Aura instead of Leader of the Pack for the entire raid", () => {
  const d = member(11, "Combate feral");
  d.data.talents = [{ name: "Líder de la manada", rank: 1 }];
  const [c] = candidates([d]);
  const p = { id: c.id, slot: 0 };
  assert.equal(check([assign(p, c)], "Leader of the Pack", 7).length, 1);
  const respec = assign(setSpec(p, "Equilibrio"), c);
  assert.equal(respec.role, "Casters");
  assert.equal(check([respec], "Moonkin Aura", 7).length, 1);
  assert.equal(check([respec], "Leader of the Pack").length, 0);
  assert.equal(d.data.spec, "Combate feral");
});
test("The wolf and imp must be confirmed. Secondary-tree talents are read from the armory", () => {
  const h = member(3, "Dominio de bestias");
  h.data.talents = [
    { name: "Aura de disparo certero", spellId: 1299346, rank: 1 },
  ];
  const [hunter] = candidates([h]);
  const [lock] = candidates([member(9, "Aflicción")]);
  assert.equal(check([at(hunter, 0)], "Trueshot Aura", 1).length, 1);
  assert.equal(check([at(hunter, 0)], "Furious Howl", 1).length, 0);
  assert.equal(
    check(
      [at(hunter, 0, { choices: { pet: "Furious Howl" } })],
      "Furious Howl",
      1,
    ).length,
    1,
  );
  assert.equal(check([at(lock, 0)], "Blood Pact").length, 0);
  const imp = { id: lock.id, slot: 0, choices: { pet: "Blood Pact" } };
  assert.equal(check([assign(imp, lock)], "Blood Pact").length, 1);
  assert.equal(check([assign(imp, lock)], "Blood Pact", 1).length, 0);
});
test("Cross-group swaps move only local benefits", () => {
  const roster = candidates([
    member(5, "Magia sombría"),
    member(2, "Protección"),
  ]);
  const start = [
    { id: "id5", slot: 4 },
    { id: "id2", slot: 5 },
  ];
  const team = move(start, 4, 5).map((p) =>
    assign(
      p,
      roster.find((c) => c.id === p.id),
    ),
  );
  for (const b of ["Dark Inspiration", "Vampiric Embrace"]) {
    assert.equal(check(team, b, 0).length, 0);
    assert.equal(check(team, b, 1).length, 1);
  }
  assert.equal(check(team, "Prayer of Spirit", 0).length, 1);
  assert.equal(check(team, "Devotion Aura", 1).length, 0);
  assert.equal(check(team, "Devotion Aura", 0).length, 1);
  assert.equal(start[0].slot, 4);
});
test("Availability includes alternative totems, auras and aspects without manual choices", () => {
  const team = candidates([
    member(2, "Sagrado"),
    member(3, "Puntería"),
    member(7, "Mejora"),
  ]).map((c, i) =>
    at(c, i, { choices: { Agua: "Mana Tide Totem", aura: "Devotion Aura" } }),
  );
  for (const b of [
    "Fire Resistance Aura",
    "Windfury Totem",
    "Grace of Air Totem",
    "Aspect of the Wild",
  ])
    assert.equal(check(team, b, 1).length, 1, b);
  for (const b of [
    "Aspect of the Pack",
    "Mana Spring Totem",
    "Healing Stream Totem",
    "Devotion Aura",
    "Concentration Aura",
  ]) {
    assert.equal(check(team, b, 0).length, 1, b);
    assert.equal(check(team, b, 1).length, 0, b);
  }
  assert.equal(check(team, "Mana Tide Totem").length, 0);
  assert.equal(petFor(7), undefined);
  assert.deepEqual(
    ["raid", "group", "class"].map((s) => coverage(team, s).length),
    [21, 14, blessings.length],
  );
  for (const scope of ["raid", "group", "class"]) {
    const sequence = coverage(team, scope).map((r) => !!r.sources.length);
    assert.deepEqual(sequence, sequence.slice().sort().reverse());
  }
});
test("Rast's secondary Mana Tide is available on his actual build, not carried across specs", () => {
  const m = member(7, "Combate elemental");
  m.data.talents = [
    { name: "Tótem de marea de maná", spellId: 16190, rank: 1 },
  ];
  const [c] = candidates([m]);
  for (const [spec, n] of [
    ["Combate elemental", 1],
    ["Mejora", 0],
    ["Recuperación", 1],
  ]) {
    const team = [at(c, 5, { spec })];
    assert.equal(check(team, "Mana Tide Totem", 1).length, n);
    assert.equal(check(team, "Mana Tide Totem", 0).length, 0);
    assert.equal(check(team, "Windfury Totem", 0).length, 1);
  }
});
test("Priorities partition all 38 spells, preserving scope and available-first ordering", () => {
  const team = candidates([
    member(2, "Sagrado"),
    member(3, "Puntería"),
    member(7, "Mejora"),
  ]).map((c, i) => at(c, i));
  const categorized = [];
  for (const scope of ["raid", "group", "class"]) {
    for (const priority of ["important", "situational"]) {
      const rows = coverage(team, scope, 0, priority);
      const present = rows.map((r) => !!r.sources.length);
      assert.deepEqual(present, present.slice().sort().reverse());
      for (const { b } of rows) {
        assert.equal(!!situationalUse[b.name], priority === "situational");
        categorized.push(b.name);
      }
    }
  }
  assert.deepEqual(categorized.sort(), Object.keys(spells).sort());
  assert.ok(coverage(team, "class", 0, "important").length === 3);
  assert.equal(coverage(team, "class", 0, "situational").length, 0);
});
test("Alexion provides a raid-wide important aura and a situational aspect only to his group", () => {
  const hunter = member(3, "Dominio de bestias");
  hunter.data.talents = [
    { name: "Aura de disparo certero", spellId: 1299346, rank: 1 },
  ];
  const [c] = candidates([hunter]);
  const team = [at(c, 5)];
  const aura = coverage(team, "raid", 0, "important").find(
    (r) => r.b.name === "Trueshot Aura",
  );
  assert.equal(aura.sources[0].id, c.id);
  assert.equal(
    secondaryTalent(team[0], aura.b).name,
    "Aura de disparo certero",
  );
  assert.equal(
    secondaryTalent(at(c, 5, { spec: "Supervivencia" }), aura.b),
    undefined,
  );
  for (const g of [0, 1]) {
    const important = coverage(team, "group", g, "important");
    assert.ok(!important.some((r) => r.b.name === "Aspect of the Pack"));
    const aspect = coverage(team, "group", g, "situational").find(
      (r) => r.b.name === "Aspect of the Pack",
    );
    assert.equal(aspect.sources.length, g);
  }
});
test("All 27 specs have a local icon. Every buff has one Forever spell, icon and readable fallback", () => {
  const icons = [1, 2, 3, 4, 5, 7, 8, 9, 11].flatMap((cls) =>
    specializations(cls).map((spec) => specIcons(cls, spec)[0]),
  );
  assert.equal(new Set(icons).size, 27);
  for (const path of icons)
    assert.ok(path.includes("/spec-") && existsSync("public" + path), path);
  assert.equal(new Set(buffs.map((b) => spells[b.name]?.id)).size, 38);
  for (const b of buffs) {
    const x = spells[b.name];
    assert.ok(
      x.id > 0 && x.effect && x.details && /^[a-z0-9_]+$/.test(x.icon),
      b.name,
    );
  }
});
test("Each paladin can bless each class separately, independent of group", () => {
  const p = { id: "p", slot: 8, blessings: { 1: "Might", 5: "Wisdom", 3: "" } };
  assert.deepEqual(
    [1, 5, 3, 11].map((cls) => blessingFor(p, cls, 0)),
    ["Might", "Wisdom", "", "Kings"],
  );
});
test("Camp replaces missing raid buffs only, gives the sole fisher a free hand and caps at three", () => {
  const players = Array.from({ length: 10 }, (_, i) =>
    member(4, "Combate", 60, "player" + i),
  );
  players[0].data.professions = [
    { name: "Fishing", skill: 20 },
    { name: "First Aid", skill: 300 },
  ];
  players[1].data.professions = [{ name: "Primeros auxilios", skill: 20 }];
  players[2].data.professions = [
    { name: "Enchanting", skill: 19 },
    { name: "Mining", skill: 25 },
  ];
  players[3].data.professions = [{ name: "Blacksmithing", skill: 75 }];
  const team = candidates(players).map((c, i) => at(c, i));
  const options = campOptions(team, []);
  assert.equal(
    options.find((o) => o.profession === "Enchanting").makers.length,
    0,
  );
  assert.equal(check(team, "Prayer of Fortitude").length, 0);
  const chosen = recommendCamp(options);
  assert.deepEqual(
    chosen.map((o) => o.maker.id),
    ["player1", "player0", "player2"],
  );
  assert.equal(new Set(chosen.map((x) => x.maker.id)).size, 3);
  const [priest] = candidates([member(5, "Sagrado")]);
  const changed = recommendCamp(
    campOptions([...team.slice(0, 9), at(priest, 9)], []),
  );
  assert.equal(
    changed.some((c) => c.item.profession === "First Aid"),
    false,
  );
  assert.equal(recommendCamp(campOptions([team[0]], [])).length, 1);
});
test("Camp suggestions account for actual per-class blessings and overlapping druid buffs", () => {
  const team = candidates([
    member(2, "Protección"),
    member(11, "Combate feral"),
    member(8, "Fuego"),
  ]).map((c, i) => at(c, i));
  const plan = [{ id: "id2", slot: 0, blessings: { 2: "Might", 8: "Wisdom" } }];
  const options = campOptions(team, plan);
  const targets = (name) =>
    options.find((o) => o.profession === name).targets.map((x) => x.cls);
  assert.deepEqual(targets("Mining"), [11]);
  assert.deepEqual(targets("Fishing"), [2, 8]);
  for (const name of ["Skinning", "Alchemy", "Herbalism", "Enchanting"])
    assert.deepEqual(targets(name), []);
});
