import { mkdir, writeFile, rm, readdir } from "node:fs/promises";
import type { Member } from "../features/types.ts";
import { hasArmory, isCurrentMember } from "../features/membership.ts";

const sourcePattern =
  /^https:\/\/render\.worldofwarcraft\.com\/forever-eu\/character\/(?:\d+\/){1,2}\d+-(?:avatar\.jpg|main(?:-sd)?-raw\.png)$/;
const maxBytes = 5_000_000;
const prefix = "guild/referencias";

// These are public renders, already linked from the armory. A miss must never
// block publishing the roster or claim the previous outfit matches this one.
export async function publishIllustrationPortraits(
  members: Member[],
  folder = "public/" + prefix,
  download = fetch,
) {
  await mkdir(folder, { recursive: true });
  // Clear just our generated files, including characters who have since left.
  for (const file of await readdir(folder)) {
    if (/^forever-eu-[\p{L}\p{M}0-9-]+\.(?:jpg|png)$/u.test(file))
      await rm(folder + "/" + file);
  }
  const queue: (() => Promise<void>)[] = [];
  const deadline = AbortSignal.timeout(60_000);
  for (const member of members) {
    delete member.illustration;
    if (
      !isCurrentMember(member) ||
      !hasArmory(member) ||
      !/^forever-eu-[\p{L}\p{M}0-9-]+$/u.test(member.id)
    )
      continue;
    const { sourceModified, avatar, characterRender } = member.data;
    const version = Date.parse(sourceModified ?? "");
    if (!Number.isFinite(version)) continue;
    for (const kind of ["avatar", "model"] as const) {
      const isModel = kind === "model";
      const src = isModel ? characterRender : avatar;
      const extension = isModel ? ".png" : ".jpg";
      if (!src || !sourcePattern.test(src) || !src.endsWith(extension))
        continue;
      queue.push(async () => {
        const file = member.id + extension;
        try {
          const response = await download(src, {
            redirect: "error",
            signal: AbortSignal.any([deadline, AbortSignal.timeout(9_000)]),
          });
          if (!response.ok) throw Error("HTTP " + response.status);
          if (Number(response.headers.get("content-length")) > maxBytes)
            throw Error("Imagen demasiado grande");
          const bytes = Buffer.from(await response.arrayBuffer());
          const magic = isModel ? "89504e470d0a1a0a" : "ffd8ff";
          if (
            bytes.length > maxBytes ||
            bytes.subarray(0, magic.length / 2).toString("hex") !== magic
          )
            throw Error("Formato de imagen incorrecto");
          await writeFile(folder + "/" + file, bytes);
          const refs = (member.illustration ??= { version });
          refs[kind] =
            prefix + "/" + encodeURIComponent(file) + "?v=" + version;
        } catch (error) {
          console.warn(
            "Referencia de armería no disponible",
            member.id,
            kind,
            String(error),
          );
        }
      });
    }
  }
  async function worker() {
    while (queue.length && !deadline.aborted) await queue.shift()?.();
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  const images = members.filter(
    (m) => m.illustration?.model && m.illustration?.avatar,
  );
  console.log("Referencias de armería completas:", images.length);
}
