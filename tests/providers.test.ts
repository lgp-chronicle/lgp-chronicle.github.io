import assert from "node:assert/strict";
import test from "node:test";
import { blizzard } from "../providers/blizzard";
import { readCollection, readCollectionPage, syncCollections } from "../providers/collections";
import { memberArmoryUrl } from "../config/characters";
import { itemDisplay, talentDisplay, wowheadUrl } from "../features/armory-data";
import { awards } from "../features/analytics";
import type { Member } from "../features/types";
import {
  normalizeRankings,
  participantFights,
} from "../providers/warcraft-logs";
import { overtakeEvents, measurements } from "../features/observations";
const config = {
  name: "Hékate",
  slug: "hékate",
  realm: "jcj",
  region: "eu" as const,
  campaign: "forever" as const,
};
const env = {
  BLIZZARD_CLIENT_ID: "TEST-ONLY",
  BLIZZARD_CLIENT_SECRET: "TEST-ONLY",
};
const response = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
test("Forever collections separate owned species, confirmed empty, and a failed refresh", async () => {
  const render = (slug: string, count: number, pets: unknown[]) =>
    "<script>var characterProfileInitialState = " + JSON.stringify({
      character: { slug, region: "eu" }, pets: { petsCollected: count, pets },
    }) + ";</script>";
  const cat = { id: 44, name: "Siamés", collected: true };
  const page = render(config.slug, 1, [cat, { id: 2, name: "Alce", collected: false }]);
  assert.deepEqual(readCollection(page, "pets", config.slug, "eu").map(p => p.name), ["Siamés"]);
  assert.deepEqual(readCollectionPage(page,"pets",config.slug,"eu").catalogue,[2,44]);
  assert.deepEqual(readCollection(render(config.slug, 0, []), "pets", config.slug, "eu"), []);
  assert.throws(() => readCollection(page, "pets", "otro", "eu"), /identity/);
  assert.throws(() => readCollection(render(config.slug, 2, [cat]), "pets", config.slug, "eu"), /incomplete/);
  const profile: Member["data"] = { collections: { mounts: [{ id: 1, name: "Caballo" }] }, resourceTimes: {} };
  const errors: string[] = [];
  const saved = globalThis.fetch;
  globalThis.fetch = async input => String(input).endsWith("/pets") ? new Response(page) : response({}, 404);
  try {
    await syncCollections(config, profile, errors);
    assert.deepEqual(profile.collections?.mounts, [{ id: 1, name: "Caballo" }]);
    assert.equal(profile.collections?.pets?.[0].id, 44);
    assert.equal(profile.resourceTimes?.mounts, undefined);
    assert.ok(profile.resourceTimes?.pets);
  } finally { globalThis.fetch = saved; }
});
test("collection catalogues bootstrap, discover unowned species automatically, and preserve discoveries on failed refresh", async () => {
  const saved=globalThis.fetch;
  let ids=[1,2],fail=false,calls=0;
  globalThis.fetch=async input=>{
    calls++;
    const kind=String(input).endsWith("/pets")?"pets":"mounts";
    if(fail)return response({},404);
    return new Response("<script>var characterProfileInitialState = "+JSON.stringify({character:{slug:config.slug,region:"eu"},
      [kind]:{[kind+"Collected"]:ids.includes(1)?1:0,[kind]:ids.map(id=>({id,name:"Especie "+id,collected:id===1}))}})+";</script>");
  };
  const now=new Date().toISOString();
  const profile: Member["data"]={collections:{mounts:[],pets:[]},resourceTimes:{mounts:now,pets:now}};
  const expire=()=>{const old=new Date(Date.now()-7*3600000).toISOString();profile.resourceTimes={mounts:old,pets:old};};
  try{
    await syncCollections(config,profile,[]);
    assert.equal(calls,2,"Missing catalogues must bootstrap even with recently read ownership");
    assert.deepEqual(profile.collectionCatalogues?.mounts,[1,2]);
    await syncCollections(config,profile,[]);assert.equal(calls,2,"Reuse the six-hour cache");
    ids=[1,2,3];expire();await syncCollections(config,profile,[]);
    assert.deepEqual(profile.collectionCatalogues?.mounts,[1,2,3]);
    assert.equal(profile.collections?.mounts?.length,1,"An unowned discovery is not a player acquisition");
    ids=[2,3];expire();await syncCollections(config,profile,[]);
    assert.deepEqual(profile.collectionCatalogues?.mounts,[1,2,3],"Keep promotional discoveries when they disappear from a page");
    assert.deepEqual(profile.collections?.mounts,[]);
    expire();const before=structuredClone(profile);fail=true;const errors:string[]=[];
    await syncCollections(config,profile,errors);assert.deepEqual(profile,before);assert.equal(errors.length,2);
    fail=false;ids=[];await syncCollections(config,profile,[]);assert.deepEqual(profile,before,"An unexpectedly empty catalogue must not replace valid data");
  }finally{globalThis.fetch=saved;}
});
test("malformed unowned entries cannot silently corrupt catalogue totals",()=>{
  const page=(entry:unknown)=>"<script>var characterProfileInitialState = "+JSON.stringify({character:{slug:config.slug,region:"eu"},
    pets:{petsCollected:0,pets:[entry]}})+";</script>";
  for(const entry of [{id:0,name:"x",collected:false},{id:2,name:"x"},{id:2,name:null,collected:false},null])
    assert.throws(()=>readCollectionPage(page(entry),"pets",config.slug,"eu"),/invalid-collection/);
});
test("Blizzard Classic namespace, accented name, advertised resources only and partial retention", async () => {
  const urls: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    urls.push(url);
    if (url.endsWith("/token"))
      return response({ access_token: "TEST-ONLY", expires_in: 3600 });
    if (url.includes("/equipment?")) return response({}, 404);
    return response({
      name: "Hékate",
      realm: { slug: "spineshatter" },
      level: 64,
      character_class: { id: 8, name: "Mago" },
      equipment: {
        href: "https://eu.api.blizzard.com/profile/wow/character/spineshatter/h%C3%A9kate/equipment",
      },
    });
  };
  try {
    const old = {
      itemLevel: 100,
      equipment: [{ slot: "HEAD", name: "TEST-ONLY" }],
    };
    const result = await blizzard(config, env, old);
    assert.equal(result.data.level, 64);
    assert.equal(result.data.itemLevel, 100);
    assert.deepEqual(result.data.equipment, old.equipment);
    assert.deepEqual(result.errors, ["equipment:http-404"]);
    assert.ok(
      urls.some(
        (u) =>
          u.includes("h%C3%A9kate") &&
          u.includes("namespace=profile-forever-eu"),
      ),
    );
    assert.ok(urls.every((u) => !u.includes("/professions")));
  } finally {
    globalThis.fetch = real;
  }
});
test("Blizzard rejects character with mismatched identity", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () =>
    response({ name: "OtherName", level: 70 });
  try {
    await assert.rejects(() => blizzard(config, env, {}), /identity-mismatch/);
  } finally {
    globalThis.fetch = real;
  }
});
test("Classic talents select only the active group and preserve tied primary trees", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async (input) =>
    String(input).includes("/specializations?")
      ? response({
        specialization_groups: [
          {
            is_active: false,
            specializations: [
              { specialization_name: "TEST-INACTIVE", spent_points: 61 },
            ],
          },
          {
            is_active: true,
            specializations: [
              {
                specialization_name: "TEST-A",
                spent_points: 20,
                talents: [
                  {
                    talent_rank: 3,
                    talent: { id: 7777 },
                    spell_tooltip: { spell: { name: "TEST-TALENT", id: 1234 }, description: "Efecto del rango 3", cast_time: "Pasivo" },
                  },
                ],
              },
              { specialization_name: "TEST-B", spent_points: 20 },
            ],
          },
        ],
        specializations: [{ talents: [{ talent: { id: 9999, name: "SECONDARY" } }] }],
      })
      : response({
        name: config.name,
        realm: { slug: config.realm },
        specializations: {
          href: "https://eu.api.blizzard.com/specializations",
        },
      });
  try {
    const result = await blizzard(config, env, {});
    assert.equal(result.data.spec, "TEST-A / TEST-B");
    assert.equal(result.data.specDerived, true);
    assert.deepEqual(result.data.talents, [{
      name: "TEST-TALENT", spellId: 1234, rank: 3, tree: "TEST-A", icon: undefined,
      description: "Efecto del rango 3", cast: "Pasivo", cost: undefined, range: undefined, cooldown: undefined,
    }]);
    assert.equal(result.data.talentTrees?.length, 2);
  } finally {
    globalThis.fetch = real;
  }
});
test("Forever character URLs preserve region, surname, hyphens and accents", () => {
  assert.equal(memberArmoryUrl("forever-eu-varón-dandy", "eu"),
    "https://worldofwarcraft.blizzard.com/es-es/forever/eu/armory/character/var%C3%B3n-dandy/");
  assert.equal(memberArmoryUrl("forever-us-a-b-c", "us")?.endsWith("/forever/us/armory/character/a-b-c/"), true);
});
test("legacy items and talents recover metadata; current observations take precedence", () => {
  const item = { slot: "Espalda", name: "Manteo esporidio", id: 6629, details: ["+6 aguante"] };
  assert.match(itemDisplay(item).effects.join(" "), /Naturaleza/);
  assert.deepEqual(itemDisplay({ ...item, effects: [] }).effects, []);
  assert.deepEqual(itemDisplay(item).details, item.details);
  const cloak = { ...item, itemLevel: 22 };
  assert.equal(itemDisplay(cloak).properties.requirement, "Necesitas ser de nivel 17");
  assert.deepEqual(itemDisplay({ ...cloak, itemLevel: 99 }).properties, {});
  assert.deepEqual(itemDisplay({ ...cloak, properties: { durability: "16 / 18" } }).properties, { durability: "16 / 18" });
  const talent = talentDisplay("Baluarte · 3 puntos", 2);
  assert.equal(talent.spellId, 20127);
  assert.equal(talent.rank, 3);
  assert.equal(talent.tree, "Protección");
  assert.equal(talentDisplay({ name: "Baluarte", spellId: 6789 }, 2).spellId, 6789);
  const missing = talentDisplay("Baluarte · 3 puntos", 0);
  assert.equal(missing.spellId, undefined);
  assert.match(talentDisplay({name:"Ferocidad",rank:3},11).description ?? "",/3 p\./);
  assert.equal(talentDisplay({name:"Ferocidad",rank:3,description:"Efecto vigente"},11).description,"Efecto vigente");
  assert.equal(talentDisplay({name:"Ferocidad",rank:15},11).description,undefined);
  assert.match(wowheadUrl("spell", missing.spellId, missing.name), /search\?q=Baluarte$/);
});
test("equipment synchronization keeps spells, on-equip stats and conditional set effects", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async input => String(input).includes("/equipment?")
    ? response({equipped_items: [{
      slot: { name: "Cuello", type: "NECK" }, item: {id: 456}, name: "Test",
      binding: {name:"Se liga al recogerlo"}, is_subclass_hidden:true, item_subclass:{name:"Misceláneo"},
      stats: [{display:{display_string:"+5 aguante"}}, {is_equip_bonus:true, display:{display_string:"+7 Poder con hechizos"}}],
      spells: [{description:"Equipar: Devuelve daño."},{description:"Usar: Recuperas maná."}],
      set: {effects:[{display_string:"(2) Bonif.: +5 aguante"}]},
    }]}) : response({ name: config.name, equipment: {href:"equipment"} });
  try {
    const item = (await blizzard(config, env, {})).data.equipment![0];
    assert.equal(item.slotType,"NECK");
    assert.equal(item.properties?.binding, "Se liga al recogerlo");
    assert.equal(item.properties?.subclass, undefined);
    assert.deepEqual(item.details,["+5 aguante"]);
    assert.deepEqual(item.effects,["+7 Poder con hechizos","Equipar: Devuelve daño.","Usar: Recuperas maná."]);
    assert.deepEqual(item.setBonuses,["(2) Bonif.: +5 aguante"]);
  } finally { globalThis.fetch = real; }
});
test("attribute awards distinguish namesakes, share ties and skip unknown scores", () => {
  const now = Date.parse("2026-11-16T12:00:00Z");
  const player = (id: string, stamina?: number, intellect?: number) => ({
    id, name: "Naisen", data: { sourceModified: new Date(now).toISOString(), statistics: { Aguante: stamina, Intelecto: intellect } }, history: [],
  } as unknown as Member);
  const results = awards([player("a",80,17),player("b",73,17),player("c")], now);
  assert.deepEqual(results.find(a => a.id === "stamina")?.memberIds,["a"]);
  assert.deepEqual(results.find(a => a.id === "intellect")?.memberIds,["a","b"]);
  assert.equal(results.some(a => a.id === "agility"),false);
});
test("Missing rankings stay unknown rather than zero", () =>
  assert.deepEqual(normalizeRankings([{ id: 1, dps: null, hps: null }]), {}));
test("Known rankings deduplicate bosses across damage and healing", () => {
  const rows = {
    rankings: [
      {
        rankPercent: 80,
        bestAmount: 1000,
        totalKills: 2,
        encounter: { id: 42 },
      },
    ],
  };
  const x = normalizeRankings([{ id: 1, dps: rows, hps: rows }]);
  assert.equal(x.bosses, 1);
  assert.equal(x.bestParse, 80);
});
test("Report membership requires correct server and confirmed participation", () => {
  const report = {
    startTime: 1000,
    masterData: {
      actors: [
        { id: 1, name: "Hékate", type: "Player", server: "JcJ" },
        { id: 2, name: "Hékate", type: "Player", server: "Other" },
      ],
    },
    fights: [
      {
        id: 1,
        encounterID: 42,
        name: "TEST-ONLY",
        kill: true,
        startTime: 0,
        endTime: 100,
        friendlyPlayers: [1],
        friendlySpecs: ["Arcane"],
      },
      { id: 2, encounterID: 43, kill: true, friendlyPlayers: [2] },
      { id: 3, encounterID: 0, kill: true, friendlyPlayers: [1] },
    ],
  };
  const x = participantFights(report, config);
  assert.equal(x.length, 1);
  assert.equal(x[0].endTime, 1100);
  assert.equal(x[0].spec, "Arcane");
});
test("Overtaking is based on two known levels, not roster order", () => {
  const at = new Date().toISOString();
  const m = (id: string, level?: number) => ({
    id,
    name: id,
    realm: "spineshatter",
    region: "eu",
    data: { level, observedAt: at },
    history: [],
    status: "ok",
  });
  assert.equal(
    overtakeEvents([m("a", 10), m("b", 11)], [m("a", 12), m("b", 11)], at)
      .length,
    1,
  );
  assert.equal(
    overtakeEvents([m("a"), m("b", 11)], [m("a", 12), m("b", 11)], at).length,
    0,
  );
});
test("Unchanged stale PvP measurements are not fresh observations", () => {
  const data = {
    honorableKills: 100,
    resourceTimes: { pvp_summary: "2026-09-20T00:00:00Z" },
  };
  const m = {
    id: "a",
    name: "a",
    realm: "r",
    region: "eu",
    data,
    history: [
      { at: "2026-09-21T00:00:00Z", data },
      { at: "2026-09-22T00:00:00Z", data },
    ],
    status: "partial",
  };
  assert.equal(measurements(m, "honorableKills").length, 1);
  assert.equal(measurements(m, "honorableKills")[0].at, "2026-09-20T00:00:00Z");
});

test("Raid Legacy keeps criteria, separates identical titles and never treats presence as completion", async () => {
  const saved = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = String(input);
    if (url.endsWith("/token")) return response({ access_token: "TEST-ONLY", expires_in: 3600 });
    if (url.includes("/data/wow/achievement/62035?")) return response({id:62035,criteria:{child_criteria:[{id:15,description:"Sonya Darkhallow"},{id:12,description:"Chillhowl"}]}});
    if (url.includes("/achievements?")) return response({ achievements: [
      { achievement:{ id:62035, name:"Conqueror of the Deeps" }, criteria:{is_completed:false, child_criteria:[{id:12, is_completed:true},{id:15, is_completed:false}]} },
      { achievement:{ id:64020, name:"Conqueror of the Deeps" } },
      { achievement:{ id:64030, name:"Conqueror of the Lair" }, completed_timestamp:1797800000000 },
      { achievement:{ id:33, name:"Explore Mount Hyjal" } },
    ]});
    if (url.includes("/encounters/raids?")) return response({expansions:[{instances:[{instance:{name:"Barrow Deeps"}, modes:[{progress:{encounters:[
      {encounter:{name:"Chillhowl",id:40},completed_count:2},
      {encounter:{name:"Sonya Darkhallow",id:41},completed_count:0}
    ]}}]}]}]});
    return response({ name:config.name, achievements:{href:"test"}, encounters:{href:"test"} });
  };
  try {
    const { data } = await blizzard(config,env,{});
    assert.equal(data.achievements?.length,4);
    assert.deepEqual(data.legacyRaids?.map(a=>a.id),[62035,64020,64030]);
    assert.deepEqual(data.legacyRaids?.[0].criteria.map(c=>c.done),[true,false]);
    assert.equal(data.legacyRaids?.[0].done,false);
    assert.deepEqual(data.legacyRaids?.[0].criteria.map(c=>c.name),["Chillhowl","Sonya Darkhallow"]);
    assert.equal(data.legacyRaids?.[1].done,undefined);
    assert.equal(data.legacyRaids?.[2].at,new Date(1797800000000).toISOString());
    assert.deepEqual(data.raidEncounters?.map(r=>r.name),["Chillhowl"]);
  } finally { globalThis.fetch=saved; }
});
