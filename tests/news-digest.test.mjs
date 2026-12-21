import { test } from "node:test";
import assert from "node:assert/strict";
import {
  groupNews,
  dailySummary,
  frontPageStories,
  primaryEvent,
  memberNews,
  membershipHeadline,
} from "../features/news-digest.ts";

const day = "2026-12-20";
const row = (id, kind, changes = {}) => ({
  id,
  kind,
  characterId: "a",
  at: day + "T12:00:00Z",
  text: "",
  ...changes,
});
const a = { id: "a", name: "Ana", data: {} },
  b = { id: "b", name: "Bob", data: {} };
const level = (n) =>
  row("lv" + n, "gain", {
    metric: "level",
    delta: 1,
    at: day + "T" + n + ":00:00Z",
    text: "Ana alcanza el nivel " + n + ". 1 niveles más para la historia.",
  });
const hk = (n) =>
  row("hk" + n, "gain", {
    metric: "honorableKills",
    delta: n,
    text: "Ana gana " + n + " muertes honorables desde el último registro.",
  });
const pass = (id) => row("pass" + id, "overtake", { otherCharacterId: id });
test("One daily story per character retains detail, deduplicates IDs and filters before summarizing", () => {
  const data = [
    level(16),
    hk(1),
    pass("b"),
    pass("c"),
    level(18),
    hk(1),
    hk(5),
  ];
  const [story] = groupNews(data);
  assert.equal(story.rows.length, 6);
  assert.equal(story.lead.id, "lv18");
  assert.match(dailySummary(story.rows, a, [a, b]), /alcanza el nivel 18/);
  assert.match(
    dailySummary(story.rows, a, [a, b]),
    /gana 6 muertes honorables/,
  );
  assert.match(dailySummary(story.rows, a, [a, b]), /adelanta a 2 compañeros/);
  assert.equal(groupNews(data, "level")[0].rows.length, 2);
  assert.equal(groupNews(data, "honorableKills")[0].rows.length, 2);
  assert.equal(memberNews(hk(1), a), "gana 1 muerte honorable.");
  assert.equal(groupNews(data, "battlefields").length, 0);
  assert.equal(data[0].id, "lv16");
});
test("Keep distinct days, membership changes and trophies, including their cross-category links", () => {
  const data = [
    row("join1", "join"),
    row("join2", "join", { characterId: "b" }),
    row("leave1", "leave"),
    row("trophy/mounts-10", "trophy"),
    row("trophy/bg-10", "trophy"),
    row("trophy/bg-20", "trophy"),
    level(16),
    row("yesterday", "gain", { at: "2026-12-19T13:00:00Z", metric: "level" }),
  ];
  assert.equal(groupNews(data).length, 7);
  assert.equal(groupNews(data, "trophy").length, 3);
  assert.equal(groupNews(data, "battlefields").length, 2);
  assert.equal(groupNews(data, "collections").length, 1);
  const moves = groupNews(data, "membership");
  assert.equal(moves.length, 2);
  assert.equal(
    membershipHeadline(moves[0], [a, b]),
    "Ana y Bob se incorporan a la hermandad.",
  );
  assert.equal(membershipHeadline(moves[1], [a, b]), "Ana deja la hermandad.");
});
test("Do not count the same rival twice or confuse wins on different maps with records", () => {
  const victory = (n, map) =>
    row("v" + n, "battlefields", {
      text:
        "Ana suma " +
        n +
        " victorias en " +
        map +
        ". Iguala la mejor marca registrada de la hermandad con 10.",
    });
  const data = [
    victory(2, "A"),
    victory(3, "B"),
    victory(4, "A"),
    pass("b"),
    { ...pass("b"), id: "again" },
  ];
  assert.equal(
    dailySummary(data, a, [a, b]),
    "suma 6 victorias en A, suma 3 victorias en B y adelanta a Bob.",
  );
});
test("Front page keeps three distinct stories and avoids known alts in the same selection", () => {
  const data = [
    "naisen-nightray",
    "naisen-grandwell",
    "jukkz-shelby",
    "vincie-quickhands",
  ].map((id) => row(id, "collections", { characterId: "forever-eu-" + id }));
  assert.deepEqual(
    frontPageStories(data).map((s) => s.lead.id),
    ["naisen-nightray", "jukkz-shelby", "vincie-quickhands"],
  );
  assert.deepEqual(frontPageStories([]), []);
});

test("Show different topics on the front page and keep a level 60 milestone ahead of later loot", () => {
  const data = [
    row("mount", "collections", { characterId: "b" }),
    row("pet", "collections", { characterId: "c" }),
    row("loot", "collections"),
    { ...level(60), at: day + "T11:00:00Z" },
    row("welcome", "join", { characterId: "d", at: day + "T09:00:00Z" }),
  ];
  assert.deepEqual(
    frontPageStories(data).map((story) => primaryEvent(story).id),
    ["mount", "lv60", "welcome"],
  );
});
