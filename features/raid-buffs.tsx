import { useState, useEffect, type ReactNode } from "react";
import { Flame } from "lucide-react";
import spells from "../config/raid-spells.json";
import { assetUrl } from "../lib/public-settings.ts";
import { ArmoryTooltip } from "./equipment-tooltip.tsx";
import { namedIcon } from "./armory-data.ts";
import { classNames } from "./types.ts";
import { campItems, campOptions, recommendCamp } from "./raid-camp.ts";
import {
  coverage,
  situationalUse,
  specLabel,
  type Spell,
  type Buff,
  type BuffPriority,
  type Raider,
  type Pick,
} from "./raid-plan.ts";

const lookups = new Map<number, Promise<string[]>>();
function tooltip(id: number) {
  const prior = lookups.get(id);
  if (prior) return prior;
  const result = fetch(
    "https://nether.wowhead.com/forever/tooltip/spell/" + id + "?locale=6",
    {
      signal: AbortSignal.timeout(6000),
    },
  )
    .then(async (response) => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (
        !data ||
        typeof data !== "object" ||
        !("tooltip" in data) ||
        typeof data.tooltip !== "string"
      )
        throw new Error();
      // Import only plain text. Never mount third-party markup in the page.
      const template = document.createElement("template");
      template.innerHTML = data.tooltip;
      template.content
        .querySelectorAll("script,style")
        .forEach((el) => el.remove());
      template.content
        .querySelectorAll("br,tr")
        .forEach((el) => el.after("\n"));
      template.content
        .querySelectorAll("td,th,span,b")
        .forEach((el) => el.after(" "));
      const parts = (template.content.textContent ?? "")
        .split("\n")
        .map((t) => t.replace(/\s+/g, " ").trim())
        .filter(Boolean);
      if (!parts.length) throw new Error();
      return parts;
    })
    .catch(() => {
      lookups.delete(id);
      return [];
    });
  lookups.set(id, result);
  return result;
}

function SpellText({ name }: { name: Spell }) {
  const entry = spells[name];
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    tooltip(entry.id).then((result) => {
      if (active) setLines(result);
    });
    return () => {
      active = false;
    };
  }, [entry.id]);
  const camp = campItems.find((o) => o.replaces.includes(name));
  return (
    <>
      <p className="wow-item-name">{name}</p>
      {lines.length ? (
        <p className="wow-talent-effect">{lines.join("\n")}</p>
      ) : (
        <>
          <p>{entry.details}</p>
          <p className="wow-talent-effect">{entry.effect}</p>
        </>
      )}
      {camp && (
        <p className="rp-tip-camp">
          Hoguera · {camp.item} ({camp.label}) · {camp.stat}. No se acumulan.
        </p>
      )}
    </>
  );
}

export function SpellButton({
  name,
  children,
  compact = false,
}: {
  name: Spell;
  children?: ReactNode;
  compact?: boolean;
}) {
  const entry = spells[name];
  const [pinned, setPinned] = useState(false);
  return (
    <ArmoryTooltip
      name={name}
      entity="spell"
      id={entry.id}
      tint="#fff"
      body={<SpellText name={name} />}
      side="top"
      pinned={pinned}
      hasPinnedItem={pinned}
      onPinChange={setPinned}
    >
      <button
        className={compact ? "rp-spell rp-compact" : "rp-spell"}
        type="button"
        aria-label={compact ? name : undefined}
      >
        <img
          alt=""
          width="28"
          height="28"
          src={namedIcon(entry.icon)}
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.retry) {
              img.dataset.retry = "true";
              img.src =
                "https://render.worldofwarcraft.com/us/icons/56/" +
                entry.icon +
                ".jpg";
            } else if (img.dataset.retry === "true") {
              img.dataset.retry = "failed";
              img.src = assetUrl("/guild/iconos/staff.webp");
            }
          }}
        />
        {children ?? <strong>{name}</strong>}
      </button>
    </ArmoryTooltip>
  );
}

export function BuffSection({
  team,
  groups,
  priority,
  missing,
}: {
  team: Raider[];
  groups: number[];
  priority: BuffPriority;
  missing: boolean;
}) {
  const filters = { team, priority, missing };
  return (
    <>
      <BuffList {...filters} scope="raid" />
      <div className="rp-columns rp-groups">
        {groups.map((g) => (
          <BuffList key={g} {...filters} scope="group" group={g} />
        ))}
      </div>
      <BuffList {...filters} scope="class" />
    </>
  );
}

function BuffList({
  team,
  scope,
  group = 0,
  missing,
  priority,
}: {
  team: Raider[];
  scope: Buff["scope"];
  group?: number;
  missing: boolean;
  priority: BuffPriority;
}) {
  const rows = coverage(team, scope, group, priority);
  if (!rows.length) return null;
  const shown = rows.filter((r) => !missing || !r.sources.length);
  const heading =
    scope === "group"
      ? "Grupo " + (group + 1)
      : scope === "class"
        ? "Bendiciones por clase"
        : "Toda la raid";
  return (
    <section
      className={"rp-buffs rp-" + scope}
      aria-label={
        heading +
        " · " +
        (priority === "important" ? "Importantes" : "Circunstanciales")
      }
    >
      <div className="rp-line">
        <h4>{heading}</h4>
        <small>
          {rows.filter((r) => r.sources.length).length} de {rows.length}
        </small>
      </div>
      <ul>
        {shown.map(({ b, sources }) => {
          const has = sources.length > 0;
          const camp = campItems.find((o) => o.replaces.includes(b.name));
          const need = [
            classNames[b.cls],
            b.pet ?? (b.spec ? specLabel(b.spec) : ""),
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <li
              key={b.name}
              data-buff={b.name}
              data-state={has ? "ready" : "missing"}
            >
              <SpellButton name={b.name}>
                <span className="rp-description">
                  <strong>{b.name}</strong>
                  {situationalUse[b.name] && (
                    <small className="rp-use">{situationalUse[b.name]}</small>
                  )}
                  <small>
                    {has ? sources.map((c) => c.name).join(", ") : need}
                  </small>
                  {camp && (
                    <small className="rp-alt">
                      <Flame size={12} />
                      {camp.label} · {camp.item}
                    </small>
                  )}
                </span>
                <span className="rp-status">
                  {has ? "Se tiene" : "No se tiene"}
                </span>
              </SpellButton>
            </li>
          );
        })}
      </ul>
      {!shown.length && <p>Todos cubiertos en esta lista.</p>}
    </section>
  );
}

export function CampPanel({
  team,
  plan,
  capacity,
}: {
  team: Raider[];
  plan: Pick[];
  capacity: number;
}) {
  const camp = campOptions(team, plan);
  const full = team.length === capacity;
  const picks = full ? recommendCamp(camp) : [];
  return (
    <section className="rp-camp rp-panel">
      <h3>
        <Flame size={22} /> {full ? "Hoguera recomendada" : "Buffs de hoguera"}
      </h3>
      {!full && (
        <p>
          Al completar las {capacity} plazas verás qué tres objetos conviene
          colocar y quién puede hacerlo.
        </p>
      )}
      {full && (
        <>
          {picks.length > 0 && (
            <ol>
              {picks.map(({ item, maker }) => {
                const classes = [
                  ...new Set(item.targets.map((c) => classNames[c.cls])),
                ];
                return (
                  <li key={item.item}>
                    <strong>{item.item}</strong>
                    <span>{item.stat}</span>
                    <b>{maker.name}</b>
                    <small>{item.label}</small>
                    <small>
                      {item.targets.length === team.length
                        ? "Para toda la raid"
                        : classes.join(", ")}
                    </small>
                    <small>Supliría {item.replaces.join(" o ")}</small>
                  </li>
                );
              })}
            </ol>
          )}
          {picks.length === 0 && (
            <p>
              {camp.some((o) => o.targets.length)
                ? "No hay proveedores distintos con la profesión necesaria para las mejoras que faltan."
                : "Los buffs de clase ya cubren todas las mejoras útiles de la hoguera."}
            </p>
          )}
          <p>
            Hasta tres objetos por hoguera básica. Se priorizan las mejoras que
            faltan a más personajes, con un jugador distinto por objeto.
            Comprueba que tengan la receta y los materiales.
          </p>
        </>
      )}
      <details>
        <summary>Ver las {camp.length} alternativas de hoguera</summary>
        <p>
          Requieren 20 puntos de profesión. Descansa o fabrica junto a la
          hoguera durante un minuto. Los valores son para nivel 60 y no se suman
          al buff equivalente.
        </p>
        <div className="rp-camp-list">
          {camp
            .slice()
            .sort(
              (a, b) => Number(!!b.makers.length) - Number(!!a.makers.length),
            )
            .map((item) => (
              <div key={item.item}>
                <strong>
                  {item.item} · {item.label}
                </strong>
                <small>{item.stat}</small>
                <small>Alternativa a {item.replaces.join(" o ")}</small>
                <small>
                  {item.makers.length
                    ? item.makers.map((c) => c.name).join(", ")
                    : "Nadie con esta profesión al 20 en la composición"}
                </small>
              </div>
            ))}
        </div>
        <a
          target="_blank"
          rel="noreferrer"
          href="https://www.wowhead.com/forever/es/guide/camping-overview-unlock-rewards"
        >
          Ver la guía de hogueras en Wowhead ↗
        </a>
      </details>
    </section>
  );
}
