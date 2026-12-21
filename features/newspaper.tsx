"use client";
import { apiUrl, siteHref } from "@/lib/public-settings";
import { archivePath } from "@/lib/guild-navigation";
import { useState, useEffect, type CSSProperties } from "react";
import { Pick, Empty } from "@/components/guild-ui";
import type { Activity, Member } from "./types";
import { fullName, MemberLink } from "./member-portrait";
import { GuildIcon, type GuildIconName } from "@/components/guild-icon";
import { ArrowUp, ArrowDown } from "lucide-react";
import { useEntryState } from "@/hooks/use-entry-state";
import { editionPlay, rivalId } from "./guild-stories";
import { EditionPlay } from "./edition-play";
import { isCurrentMember } from "./membership";

import {
  categories,
  categoryOf,
  dailySummary,
  frontPageStories,
  groupNews,
  inCategory,
  primaryEvent,
  membershipHeadline,
  memberNews,
  type Story,
} from "./news-digest";
const categoryIcons: Record<string, GuildIconName> = {
  all: "dispatch",
  trophy: "trophy",
  overtake: "boot",
  level: "steps",
  itemLevel: "shield",
  honorableKills: "medal",
  battlefields: "swords",
  collections: "crate",
  logs: "journal",
  membership: "tabard",
  other: "campfire",
};
function NewsEntry({
  event: e,
  members,
  storyKey,
}: {
  event: Activity;
  storyKey?: string;
  members: Member[];
}) {
  const primary = members.find((m) => m.id === e.characterId);
  const secondId = e.kind === "overtake" ? rivalId(e) : e.otherCharacterId;
  const second = members.find((m) => m.id === secondId);
  const moved = e.kind === "overtake" && primary && second;
  const tail = e.text
    .split(": ")
    .slice(1)
    .join(": ")
    .replace(/\. La clasificación tiene movimiento\.$/, ".");

  return (
    <article className="news-story" data-story={storyKey ?? e.id}>
      <div className="story-meta">
        <time dateTime={e.at}>
          {new Date(e.at).toLocaleTimeString("es-ES", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
          })}
        </time>
        <span>{categories[categoryOf(e)]}</span>
      </div>
      {e.kind === "trophy" ? (
        <div className="story-content trophy-news">
          <a
            href={siteHref(
              archivePath("awards") +
                (e.id.startsWith("trophy/")
                  ? "?trofeo=" + encodeURIComponent(e.id.slice(7))
                  : ""),
            )}
          >
            <GuildIcon name="trophy" size={23} /> {e.text}
          </a>
          <div>
            {e.trophyWinners?.map((w) =>
              members.some((m) => m.id === w.id) ? (
                <a
                  key={w.id}
                  style={{ "--class-tint": w.tint } as CSSProperties}
                  href={siteHref("/character/" + encodeURIComponent(w.id))}
                >
                  {w.name}
                </a>
              ) : (
                <span
                  key={w.id}
                  style={{ "--class-tint": w.tint } as CSSProperties}
                >
                  {w.name}
                </span>
              ),
            )}
          </div>
        </div>
      ) : moved ? (
        <div className="story-content">
          <div className="news-movement">
            <span className="movement-chip">
              <ArrowUp className="move-up" role="img" aria-label="Adelanta" />
              <MemberLink member={primary} />
            </span>
            <span>adelanta a</span>
            <span className="movement-chip">
              <ArrowDown
                className="move-down"
                role="img"
                aria-label="Pierde posición"
              />
              <MemberLink member={second} />
            </span>
          </div>
          {tail && <p>{tail.charAt(0).toUpperCase() + tail.slice(1)}</p>}
        </div>
      ) : (
        <div className="story-content">
          {primary && <MemberLink member={primary} />}{" "}
          <span>{memberNews(e, primary)}</span>
        </div>
      )}
    </article>
  );
}

function DailyStory({
  story,
  members,
  play,
}: {
  story: Story;
  members: Member[];
  play?: ReturnType<typeof editionPlay>;
}) {
  const { lead, rows } = story;
  const primary = members.find((m) => m.id === lead.characterId);
  const movement = categoryOf(lead) === "membership";
  if (rows.length === 1 && !movement && !play)
    return <NewsEntry event={lead} members={members} storyKey={story.key} />;
  const topics = new Set(rows.map(categoryOf));
  return (
    <article className="news-story" data-story={story.key}>
      <div className="story-meta">
        <time dateTime={lead.at}>
          {new Date(lead.at).toLocaleTimeString("es-ES", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
          })}
        </time>
        <span>
          {topics.size > 1 ? "Resumen" : categories[categoryOf(lead)]}
        </span>
      </div>
      <div className="story-content">
        {movement ? (
          <a
            className="news-register"
            href={siteHref(archivePath("movimientos"))}
          >
            {membershipHeadline(story, members)} →
          </a>
        ) : (
          <>
            {primary && <MemberLink member={primary} />}{" "}
            {dailySummary(rows, primary, members)}
            <details className="news-breakdown">
              <summary>
                {play ? "Ver remontada y detalles" : "Ver detalles"} (
                {rows.length})
              </summary>
              {play && <EditionPlay key={play.key} play={play} />}
              {rows
                .filter(
                  (e) =>
                    !(
                      play &&
                      e.kind === "overtake" &&
                      e.at === play.at &&
                      play.rivals.some((r) => r.member.id === rivalId(e))
                    ),
                )
                .map((e) => (
                  <NewsEntry key={e.id} event={e} members={members} />
                ))}
            </details>
          </>
        )}
      </div>
    </article>
  );
}

export function LatestHeadlines({
  events,
  members,
}: {
  events: Activity[];
  members: Member[];
}) {
  const latest = frontPageStories(events);
  return (
    <section className="latest-headlines" aria-labelledby="latest-title">
      <header>
        <h2 id="latest-title" className="paper-title">
          <GuildIcon name="dispatch" size={27} />
          El Heraldo
        </h2>
        <a href={siteHref(archivePath("news"))}>Leer edición →</a>
      </header>
      {latest.length ? (
        <ul>
          {latest.map((story) => {
            const e = primaryEvent(story);
            const member = members.find((m) => m.id === e.characterId);
            const name = member && fullName(member);
            const day = e.at.slice(0, 10);
            let href =
              archivePath("news") +
              "?edicion=" +
              day +
              "&noticia=" +
              encodeURIComponent(story.key);
            let title = [
              name,
              memberNews(e, member).replace(
                /\. (?:Iguala|Firma|Comparte) .+$/,
                ".",
              ),
            ]
              .filter(Boolean)
              .join(" ");
            if (e.kind === "trophy") {
              title = e.text;
              if (e.id.startsWith("trophy/"))
                href =
                  archivePath("awards") +
                  "?trofeo=" +
                  encodeURIComponent(e.id.slice(7));
            } else if (categoryOf(e) === "membership") {
              title = membershipHeadline(story, members);
              href = archivePath("movimientos");
            } else if (e.kind === "overtake") {
              title = [
                name,
                dailySummary(
                  story.rows.filter((row) => row.kind === "overtake"),
                  member,
                  members,
                ),
              ]
                .filter(Boolean)
                .join(" ");
            }
            return (
              <li key={story.key} data-story={story.key}>
                <a href={siteHref(href)}>
                  <GuildIcon name={categoryIcons[categoryOf(e)]} size={23} />
                  <span>{title}</span>
                  <time dateTime={e.at}>
                    {new Date(e.at).toLocaleDateString("es-ES", {
                      day: "numeric",
                      month: "short",
                      timeZone: "UTC",
                    })}
                  </time>
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>El Heraldo aún espera su primera noticia.</p>
      )}
    </section>
  );
}
export function Newspaper({
  events,
  members,
  featured = false,
}: {
  events: Activity[];
  members: Member[];
  featured?: boolean;
}) {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const queryDay = featured ? params.get("trofeos") : null;
  const trophyDay =
    queryDay && /^\d{4}-\d{2}-\d{2}$/.test(queryDay) ? queryDay : undefined;
  const requested = featured ? params.get("edicion") : null;
  const editionDay =
    trophyDay ??
    (requested && /^\d{4}-\d{2}-\d{2}$/.test(requested)
      ? requested
      : undefined);
  const highlighted = params.get("noticia");
  const [category, setCategory] = useEntryState<string>(
    "newsCategory",
    trophyDay ? "trophy" : "all",
  );
  const [limit, setLimit] = useEntryState<number>("newsLimit", 8);
  const [archivedDays, setArchivedDays] = useState<string[]>([]);
  const [edition, setEdition] = useState<{
    day: string;
    events: Activity[];
  } | null>(null);
  const [archiveError, setArchiveError] = useState(false);
  const days = Array.from(
    new Set([
      new Date().toISOString().slice(0, 10),
      ...archivedDays,
      ...(editionDay ? [editionDay] : []),
      ...events.map((e) => e.at.slice(0, 10)),
    ]),
  )
    .sort()
    .reverse();
  const [day, setDay] = useEntryState<string>("newsDay", editionDay ?? days[0]);
  const archivedEvents = edition?.day === day ? edition.events : null;
  useEffect(() => {
    const abort = new AbortController();
    fetch(apiUrl("/api/editions"), { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setArchivedDays((d as { days: string[] }).days))
      .catch(() => {});
    return () => abort.abort();
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    setArchiveError(false);
    fetch(apiUrl("/api/editions?day=" + day), { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!abort.signal.aborted)
          setEdition({ day, events: (d as { events: Activity[] }).events });
      })
      .catch(() => {
        if (!abort.signal.aborted) setArchiveError(true);
      });
    return () => abort.abort();
  }, [day]);
  const rows =
    archivedEvents ?? events.filter((e) => e.at.slice(0, 10) === day);
  const play = featured
    ? editionPlay(rows, members.filter(isCurrentMember))
    : undefined;
  useEffect(() => {
    const id =
      window.history.state?.returnStory ??
      (day === editionDay ? highlighted : null);
    if (id && (archivedEvents || archiveError)) {
      const story = Array.from(
        document.querySelectorAll<HTMLElement>("[data-story]"),
      ).find((el) => el.dataset.story === id);
      if (story) {
        const details = story.closest("details");
        if (details) details.open = true;
      }
      if (
        story &&
        (story.getBoundingClientRect().bottom <
          (document.querySelector(".guild-navigation")?.getBoundingClientRect()
            .bottom ?? 60) ||
          story.getBoundingClientRect().top > innerHeight)
      )
        story.scrollIntoView({ block: "center" });
    }
  }, [archivedEvents, archiveError, day, editionDay, highlighted]);
  const allStories = groupNews(rows);
  const counts = Object.fromEntries(
    Object.keys(categories).map((key) => [
      key,
      allStories.filter((s) => s.rows.some((e) => inCategory(e, key))).length,
    ]),
  );
  const visible = category === "all" ? allStories : groupNews(rows, category);
  if (highlighted && day === editionDay) {
    const index = visible.findIndex((s) => s.key === highlighted);
    if (index > 0) visible.unshift(...visible.splice(index, 1));
  }
  return (
    <section className="news-paper">
      <div className="paper-meta">
        <span>EDICIÓN DE LA GANGA</span>
        <span>PRENSA INDEPENDIENTE*</span>
      </div>
      <h2 className="paper-title">El Heraldo de Azeroth</h2>
      <div className="toolbar">
        <Pick
          label="Edición del periódico"
          value={day}
          onChange={(value) => {
            setDay(value);
            setCategory("all");
            setLimit(8);
          }}
          options={days.map((d) => ({
            value: d,
            label: new Date(d + "T12:00:00Z").toLocaleDateString("es-ES", {
              day: "numeric",
              month: "long",
              year: "numeric",
            }),
          }))}
        />
        <small>Ediciones diarias · UTC</small>
      </div>
      {archiveError && (
        <p role="status">
          No se ha podido cargar la edición completa. Mostrando los registros
          disponibles.
        </p>
      )}
      {rows.length ? (
        <>
          <div
            className="news-categories"
            role="group"
            aria-label="Categorías de noticias"
          >
            {Object.entries(categories)
              .filter(([key]) => key === "all" || counts[key])
              .map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={key === category}
                  onClick={() => {
                    setCategory(key);
                    setLimit(8);
                  }}
                >
                  <GuildIcon name={categoryIcons[key]} size={18} /> {label}{" "}
                  <small>{counts[key]}</small>
                </button>
              ))}
          </div>
          {!visible.length && (
            <p role="status">
              No hay noticias de esta categoría en la edición elegida.
            </p>
          )}
          {visible.slice(0, limit).map((story) => (
            <DailyStory
              key={story.key + category}
              story={story}
              members={members}
              play={
                play &&
                story.rows.some(
                  (e) =>
                    e.kind === "overtake" &&
                    e.at === play.at &&
                    e.characterId === play.lead.member.id,
                )
                  ? play
                  : undefined
              }
            />
          ))}
          {visible.length > limit && (
            <button className="news-more" onClick={() => setLimit(limit + 8)}>
              Ver más noticias ({visible.length - limit})
            </button>
          )}
        </>
      ) : (
        <Empty
          title="La rotativa espera su primer titular."
          text="Todavía no se han detectado cambios en esta edición. Volveremos cuando haya hechos, no rumores."
        />
      )}
      <p
        style={{
          fontSize: 11,
          marginTop: 22,
          borderTop: "1px solid #96886a",
          paddingTop: 12,
        }}
      >
        * Independiente del loot council. Titulares generados a partir de
        registros reales.
      </p>
    </section>
  );
}
