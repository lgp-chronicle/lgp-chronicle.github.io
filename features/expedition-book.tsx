import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Circle,
  Swords,
} from "lucide-react";
import { GuildIcon } from "../components/guild-icon";
import { archivePath } from "../lib/guild-navigation";
import { siteHref } from "../lib/public-settings";
import { raids, type Raid } from "./raid-plan";
import { color, type Member } from "./types";
import { memberHref, fullName } from "./member-portrait";
import {
  barrowParty,
  bossKey,
  expeditions,
  fightRecords,
  guildCount,
  legacyRoster,
  raidIds,
  readyCount,
  safeLink,
  victories,
  type Page,
} from "./expeditions";
import { ExpeditionNotes } from "./expedition-notes";

const raidUrl = (id: Raid, section: "raids" | "expediciones") =>
  siteHref(archivePath(section) + "?raid=" + id);
const date = (value: string | number) =>
  new Date(value).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Madrid",
  });
function Characters({ members }: { members: Member[] }) {
  return (
    <div className="eb-people">
      {members.map((m) => (
        <a key={m.id} href={memberHref(m)} style={{ color: color(m) }}>
          {fullName(m)}
        </a>
      ))}
    </div>
  );
}
function Meter({ raid }: { raid: Raid }) {
  return (
    <div className="eb-meter" aria-hidden="true">
      {expeditions[raid].bosses.map(([key]) => (
        <i key={key} data-won={!!victories[raid][key]} />
      ))}
    </div>
  );
}
export function RaidFocus({ members }: { members: Member[] }) {
  const ready = readyCount(members);
  const target =
    raidIds.find((r) => guildCount(r) < expeditions[r].bosses.length) ??
    "barrow";
  const count = guildCount(target),
    total = expeditions[target].bosses.length;
  const next = raidIds.find((r) => raids[r].size > ready);
  return (
    <section className="eb-focus" aria-labelledby="eb-target">
      <div className="eb-focus-name">
        <GuildIcon name="compass" size={52} />
        <div>
          <p className="eb-kicker">Progreso de La Ganga</p>
          <h2 id="eb-target">{raids[target].name}</h2>
        </div>
      </div>
      <div className="eb-progress">
        <strong>
          {count} de {total} jefes derrotados
        </strong>
        <Meter raid={target} />
        <a className="eb-link" href={raidUrl(target, "expediciones")}>
          Libro de expediciones <ArrowRight size={15} />
        </a>
      </div>
      <div className="eb-focus-action">
        <a className="eb-action" href={raidUrl(target, "raids")}>
          <Swords size={18} /> Planificar raid
        </a>
        {ready > 0 && (
          <small>
            {ready} al nivel 60
            {next &&
              " · Faltan " +
                (raids[next].size - ready) +
                " para " +
                raids[next].name}
          </small>
        )}
      </div>
    </section>
  );
}
function ConfirmedPage({ page, members }: { page: Page; members: Member[] }) {
  const team = members.filter((m) => page.attendees?.includes(m.id));
  return (
    <>
      {page.date && <p>Primera victoria · {date(page.date)}</p>}
      {page.attempts && <p>Intentos · {page.attempts}</p>}
      {team.length > 0 && <Characters members={team} />}
      {page.loot && <p>Botín · {page.loot}</p>}
      {page.moment && <p>{page.moment}</p>}
      {(
        [
          ["Captura", page.photo],
          ["Vídeo", page.video],
          ["Informe", page.report],
        ] as const
      ).map(
        ([label, url]) =>
          safeLink(url) && (
            <a
              className="eb-link"
              target="_blank"
              rel="noreferrer"
              key={label}
              href={safeLink(url)}
            >
              {label} ↗
            </a>
          ),
      )}
    </>
  );
}
type LegacyRow = ReturnType<typeof legacyRoster>[number];
function Encounter({
  members,
  raid,
  boss,
  es,
  legacy,
}: {
  members: Member[];
  raid: Raid;
  boss: string;
  es: string;
  legacy: LegacyRow[];
}) {
  const page = victories[raid][boss];
  const byBoss = legacy
    .filter((row) => row.named.has(boss))
    .map((row) => row.member);
  const encounters = members.filter((m) =>
    m.data.raidEncounters?.some(
      (entry) => bossKey(raid, entry.name) === boss && entry.count > 0,
    ),
  );
  const reports = fightRecords(members, raid, boss);
  return (
    <details className="eb-encounter">
      <summary>
        {page ? (
          <Check className="eb-tick" size={20} />
        ) : (
          <Circle className="eb-pending" size={15} />
        )}
        <span>{boss}</span>
        <small>{page ? "Derrotado" : "Sin registrar"}</small>
        <ChevronDown size={16} />
      </summary>
      <div className="eb-body">
        <p>
          {es !== boss && es + " · "}
          <a
            href={
              "https://www.wowhead.com/forever/search?q=" +
              encodeURIComponent(boss)
            }
            target="_blank"
            rel="noreferrer"
          >
            Ver en Wowhead ↗
          </a>
        </p>
        {page && <ConfirmedPage page={page} members={members} />}
        {encounters.length > 0 && (
          <>
            <h4>Victorias registradas por personaje</h4>
            <Characters members={encounters} />
          </>
        )}
        {byBoss.length > 0 && (
          <>
            <h4>Legado por cuenta · {byBoss.length}</h4>
            <Characters members={byBoss} />
          </>
        )}
        {reports.map((report) => (
          <div key={report.code}>
            <h4>
              <a
                href={"https://fresh.warcraftlogs.com/reports/" + report.code}
                target="_blank"
                rel="noreferrer"
              >
                Informe del {date(report.start)} ↗
              </a>
            </h4>
            <p>
              Intentos · {report.attempts.size} &nbsp; Victorias ·{" "}
              {report.wins.size}
            </p>
            <Characters members={[...report.members.values()]} />
          </div>
        ))}
        {!byBoss.length &&
          !encounters.length &&
          !reports.length &&
          !page?.attendees?.length && (
            <p>Sin registro individual para este jefe.</p>
          )}
        <ExpeditionNotes raid={raid} boss={boss} members={members} />
      </div>
    </details>
  );
}
export function ExpeditionBook({
  members,
  raid,
  view = "jefes",
}: {
  members: Member[];
  raid: Raid;
  view?: "jefes" | "legado";
}) {
  const book = expeditions[raid],
    count = guildCount(raid);
  const legacy = legacyRoster(members, raid);
  const group = members.filter(
    (m) => raid === "barrow" && barrowParty.includes(m.id),
  );
  const sync = members.some((m) => m.data.legacyRaids !== undefined);
  return (
    <div className="eb-book">
      <header className="eb-book-head">
        <div>
          <p className="eb-kicker">La Ganga · Raids</p>
          <h1>Libro de expediciones</h1>
        </div>
        <a className="eb-action" href={raidUrl(raid, "raids")}>
          <Swords size={17} />
          Planificar raid
        </a>
      </header>
      <nav className="eb-tabs" aria-label="Elige la expedición">
        {raidIds.map((id) => (
          <a
            key={id}
            href={
              raidUrl(id, "expediciones") +
              (view === "legado" ? "&vista=legado" : "")
            }
            aria-current={id === raid ? "page" : undefined}
          >
            {raids[id].name}
            <small>{raids[id].size} jugadores</small>
          </a>
        ))}
      </nav>
      <section className="eb-sheet">
        <div className="eb-sheet-head">
          <nav className="eb-switch" aria-label="Ver progreso">
            <a
              aria-current={view === "jefes" ? "page" : undefined}
              href={raidUrl(raid, "expediciones")}
            >
              Hermandad
            </a>
            <a
              aria-current={view === "legado" ? "page" : undefined}
              href={raidUrl(raid, "expediciones") + "&vista=legado"}
            >
              Legado por cuenta
            </a>
          </nav>
        </div>
        {view === "jefes" ? (
          <>
            <div className="eb-caption">
              <h2>{raids[raid].name}</h2>
              <strong>
                {count} / {book.bosses.length} jefes
              </strong>
            </div>
            <Meter raid={raid} />
            {group.length > 0 && (
              <details className="eb-party">
                <summary>
                  <BookOpen size={16} />
                  Expedición de los primeros cinco jefes{" "}
                  <ChevronDown size={15} />
                </summary>
                <p>
                  Participantes conocidos de la expedición. La asistencia a cada
                  combate se indica por separado.
                </p>
                <Characters members={group} />
              </details>
            )}
            {!count && (
              <p className="eb-help">
                Aún no hay victorias de hermandad registradas. Consulta «Legado
                por cuenta» para ver el progreso individual.
              </p>
            )}
            <div className="eb-list">
              {book.bosses.map(([boss, es]) => (
                <Encounter
                  key={boss}
                  boss={boss}
                  es={es}
                  raid={raid}
                  members={members}
                  legacy={legacy}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="eb-caption">
              <h2>{book.title}</h2>
              <a
                href={
                  "https://www.wowhead.com/forever/es/achievement=" +
                  book.legacy[1]
                }
                target="_blank"
                rel="noreferrer"
              >
                Wowhead ↗
              </a>
            </div>
            <p className="eb-help">
              El Legado se comparte entre personajes. Agrupamos los alters
              conocidos. La fecha corresponde al logro y no confirma asistencia
              a una raid de La Ganga.
            </p>
            {!legacy.length ? (
              <p className="eb-empty">
                {sync
                  ? "Sin progreso de Legado registrado en esta raid."
                  : "La armería aún no ha enviado los criterios."}
              </p>
            ) : (
              <>
                <h3 className="eb-count">
                  {legacy.length}{" "}
                  {legacy.length === 1
                    ? "perfil con progreso"
                    : "perfiles con progreso"}
                </h3>
                <ul className="eb-legacy">
                  {legacy.map((row) => (
                    <li key={row.member.id}>
                      <div>
                        <a
                          style={{ color: color(row.member) }}
                          href={memberHref(row.member)}
                        >
                          {fullName(row.member)}
                        </a>
                        {row.at && (
                          <time dateTime={row.at}>{date(row.at)}</time>
                        )}
                      </div>
                      <strong>
                        {row.completed
                          ? "Completado"
                          : row.count +
                            " / " +
                            book.bosses.length +
                            " criterios"}
                      </strong>
                      {row.named.size > 0 && !row.completed && (
                        <details>
                          <summary>
                            Ver jefes <ChevronDown size={15} />
                          </summary>
                          <p>{[...row.named].join(" · ")}</p>
                        </details>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
