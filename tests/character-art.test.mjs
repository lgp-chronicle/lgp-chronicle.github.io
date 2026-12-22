import assert from "node:assert/strict";
import test from "node:test";
import { armoryImageUrl, characterArtSources } from "../features/character-art-sources.ts";
import { models } from "../features/portrait-availability.ts";

const id = "forever-eu-rast-puñotormenta";
const archived = models[id];
const member = (data = {}, extra = {}) => ({
  id, name: "Rast", realm: "jcj", region: "eu", status: "ok", history: [],
  data: {
    characterRender: archived.url,
    avatar: "https://render.worldofwarcraft.com/avatar.jpg",
    sourceModified: new Date(archived.modified + 3600000).toISOString(),
    ...data,
  },
  ...extra,
});

test("activity and honor cards use the same current model as the character sheet", () => {
  const m = member();
  const expected = new URL(archived.url);
  expected.searchParams.set("v", String(archived.modified + 3600000));
  for (const mode of ["current", "honor", "entrance"]) {
    const art = characterArtSources(m, mode);
    assert.equal(art.sources[0], expected.href, mode);
    assert.ok(art.sources.every(src => !src.includes("/guild/")), mode);
    assert.equal(art.cutout, undefined);
    assert.equal(art.sources.at(-1), art.avatar);
  }
});

test("optimized snapshots are reused only when both URL and modification date match", () => {
  const matching = member({ sourceModified: new Date(archived.modified).toISOString() });
  const art = characterArtSources(matching, "entrance");
  assert.ok(art.sources[0].includes("/guild/formacion/"));
  assert.ok(art.sources[1].includes("/guild/personajes/"));
  assert.equal(art.cutout, art.sources[0]);
  const differentImage = member({
    sourceModified: matching.data.sourceModified,
    characterRender: "https://render.worldofwarcraft.com/new-model.png",
  });
  assert.ok(characterArtSources(differentImage, "honor").sources.every(src => !src.includes("/guild/")));
});

test("a gear update refreshes model and avatar URLs without changing the API path", () => {
  const before = member().data;
  const after = { ...before, sourceModified: new Date(archived.modified + 7200000).toISOString() };
  for (const source of [before.characterRender, before.avatar]) {
    const oldUrl = new URL(armoryImageUrl(source, before));
    const nextUrl = new URL(armoryImageUrl(source, after));
    assert.equal(oldUrl.pathname, nextUrl.pathname);
    assert.notEqual(oldUrl.search, nextUrl.search);
    assert.equal(armoryImageUrl(source, after), armoryImageUrl(source, {
      ...after, observedAt: "2030-01-01T00:00:00Z",
    }), "an unchanged profile keeps its cache key");
  }
});

test("cache versions preserve other URL parameters and use confirmed media time when needed", () => {
  const profile = { sourceModified: "invalid", resourceTimes: { media: "2026-11-17T10:00:00Z" } };
  const url = new URL(armoryImageUrl("https://render.worldofwarcraft.com/a.png?quality=80#model", profile));
  assert.equal(url.searchParams.get("quality"), "80");
  assert.equal(url.searchParams.get("v"), String(Date.parse(profile.resourceTimes.media)));
  assert.equal(url.hash, "#model");
  assert.equal(armoryImageUrl(undefined, profile), undefined);
  assert.equal(armoryImageUrl("https://example.com/a.png", {}), "https://example.com/a.png");
});

test("characters without an archived model can use their current avatar", () => {
  const m = member({ characterRender: undefined }, { id: "forever-eu-new-member" });
  const art = characterArtSources(m, "honor");
  assert.deepEqual(art.sources, [armoryImageUrl(m.data.avatar, m.data)]);
  assert.equal(art.avatar, art.sources[0]);
});

test("departed members never supply character art", () => {
  assert.deepEqual(characterArtSources(member({}, { inRoster: false }), "honor").sources, []);
});

test("the published portrait follows the armory date and only covers current members", async t => {
  const {publishIllustrationPortraits} = await import("../scripts/illustration-portraits.ts");
  const {mkdtemp, readdir, rm} = await import("node:fs/promises");
  const folder = await mkdtemp("work/test-portrait-");
  t.after(() => rm(folder, {recursive:true, force:true}));
  const root = "https://render.worldofwarcraft.com/forever-eu/character/42/13/555";
  const m = member({avatar:root+"-avatar.jpg",characterRender:root+"-main-raw.png",level:35});
  const jpeg = Buffer.from("ffd8ff11","hex"), png=Buffer.from("89504e470d0a1a0a","hex");
  let calls = 0;
  const download = async (url, options) => {
    calls++;
    assert.equal(options.redirect,"error");
    return new Response(url.endsWith(".jpg")?jpeg:png);
  };
  await publishIllustrationPortraits([m, {...m,id:"forever-eu-other",inRoster:false}, {...m,id:"../bad"}],folder,download);
  assert.equal(calls,2);
  assert.equal((await readdir(folder)).length,2);
  assert.equal(m.illustration.version, Date.parse(m.data.sourceModified));
  assert.match(m.illustration.model,/pu%C3%B1otormenta\.png\?v=/);
  const art=characterArtSources(m);
  assert.ok(art.sources.includes("./"+m.illustration.model));
  assert.ok(art.sources.includes("./"+m.illustration.avatar));
  m.data.sourceModified="2026-12-22T13:00:00Z";
  assert.ok(characterArtSources(m).sources.every(url=>!url.includes("/referencias/")));
  m.membership={pendingAbsence:true};
  await publishIllustrationPortraits([m],folder,download);
  assert.equal(calls,2);
  assert.equal(m.illustration,undefined);
  assert.deepEqual(await readdir(folder),[]);
});

test("bad media never replaces a good source or leaves an old render in a new export",async t=>{
  const {publishIllustrationPortraits} = await import("../scripts/illustration-portraits.ts");
  const {mkdtemp,readdir,rm} = await import("node:fs/promises");
  const folder = await mkdtemp("work/test-unavailable-");
  t.after(()=>rm(folder,{recursive:true,force:true}));
  const m=member({level:35,characterRender:"https://render.worldofwarcraft.com/forever-eu/character/7/35-main-raw.png",avatar:"https://other.invalid/img.jpg"});
  let requests=0;
  await publishIllustrationPortraits([m],folder,async () => {requests++;return new Response("<html>error</html>")});
  assert.equal(requests,1);
  assert.equal(m.illustration,undefined);
  assert.deepEqual(await readdir(folder),[]);
});
