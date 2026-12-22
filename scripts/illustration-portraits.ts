import { mkdir, writeFile } from "node:fs/promises";
import type { Member } from "../features/types";
import { isCurrentMember } from "../features/membership";

const cast = new Set([
  "forever-eu-naisen-nightray", "forever-eu-nerey-nightray",
  "forever-eu-gnome-rezcomenos", "forever-eu-paco-meparece",
]);

// Publish the same public character images used by the roster as references
// for the new paintings. Skip missing renders without disrupting the census.
export async function publishIllustrationPortraits(members: Member[]) {
  const folder = "public/guild/referencias";
  await mkdir(folder, {recursive: true});
  for (const member of members) {
    if (!cast.has(member.id) || !isCurrentMember(member)) continue;
    const {avatar, characterRender} = member.data;
    await Promise.all([avatar, characterRender].map(async (src, i) => {
      if (!src || !/^https:\/\/render\.worldofwarcraft\.com\/forever-eu\/character\/(?:\d+\/){1,2}\d+-(?:avatar\.jpg|main-raw\.png)$/.test(src)) return;
      try {
        const response = await fetch(src, {redirect:"error", signal:AbortSignal.timeout(9000)});
        if (!response.ok) throw Error("HTTP " + response.status);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length > 5000000 || (i ? bytes.readUInt32BE() !== 0x89504e47 : bytes.readUInt16BE() !== 0xffd8)) throw Error("Formato de imagen incorrecto");
        await writeFile(folder + "/" + member.id + (i ? ".png" : ".jpg"), bytes);
      } catch (error) {
        console.warn("Retrato no disponible", member.id, i, String(error));
      }
    }));
  }
}
