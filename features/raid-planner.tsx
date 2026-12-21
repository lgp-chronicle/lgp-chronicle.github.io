"use client";
import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  ArrowRightLeft,
  Check,
  Copy,
  Plus,
  Search,
  Trash2,
  X,
  Settings2,
  UsersRound,
} from "lucide-react";
import { archivePath, searchable } from "../lib/guild-navigation.ts";
import { siteHref, assetUrl } from "../lib/public-settings.ts";
import { campOptions, recommendCamp } from "./raid-camp.ts";
import { BuffSection, CampPanel, SpellButton } from "./raid-buffs.tsx";
import { specIcons } from "./composition-icons.ts";
import { classNames, classColors, type Member } from "./types.ts";
import {
  assign,
  blessingFor,
  blessings,
  buffs,
  coverage,
  candidates,
  cleanPlan,
  emptyPlans,
  groupOf,
  move,
  player,
  raids,
  roles,
  petFor,
  paladinOrder,
  secondaryTalent,
  setSpec,
  specializations,
  specLabel,
  type Candidate,
  type Pick,
  type Plans,
  type Raid,
  type Raider,
} from "./raid-plan.ts";
import "../app/raid-planner.css";

const storageKey = "la-ganga:raid-plans:v1";
const raidIds = Object.keys(raids) as Raid[];
const roleIcons = ["shield", "health", "swords", "staff"];
function readPlans(roster: Candidate[]): Plans {
  const result = emptyPlans();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    for (const id of raidIds)
      result[id] = cleanPlan(saved?.[id], roster, raids[id].size);
  } catch {
    /* Private browsing can disable local storage. */
  }
  return result;
}
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const labelPet = (name: string) =>
  name === "Blood Pact"
    ? "Diablillo · Blood Pact"
    : name === "Furious Howl"
      ? "Lobo · Furious Howl"
      : name;
function Portrait({ c }: { c: Candidate }) {
  return (
    <img
      className="rp-portrait"
      width="32"
      height="32"
      src={assetUrl(specIcons(c.cls, c.spec)[0])}
      alt={specLabel(c.spec)}
      title={classNames[c.cls] + " · " + specLabel(c.spec)}
    />
  );
}
function SecondaryBuffs({
  c,
  detailed = false,
}: {
  c: Raider;
  detailed?: boolean;
}) {
  return buffs.map((b) => {
    const learned = secondaryTalent(c, b);
    if (!learned) return null;
    const origin =
      b.spec + " · " + (b.scope === "raid" ? "Toda la raid" : "Solo su grupo");
    return (
      <small className="rp-secondary" key={b.name} title={origin}>
        {learned.name}
        {detailed && " · " + origin}
      </small>
    );
  });
}
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className="rp-modal"
      ref={dialog}
      onCancel={close}
      aria-label={title}
    >
      <header className="rp-line">
        <h3>{title}</h3>
        <button className="rp-icon" onClick={close} aria-label="Cerrar">
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

function SpecSelect({
  c,
  onSelect,
  roster = false,
}: {
  c: Raider;
  onSelect: (spec: string) => void;
  roster?: boolean;
}) {
  return (
    <select
      value={c.spec}
      aria-label={roster ? "Especialización de " + c.name : "Especialización"}
      onChange={(e) =>
        onSelect(e.target.value === c.armory ? "" : e.target.value)
      }
    >
      {!c.armory && <option value="">Por definir</option>}
      {specializations(c.cls).map((s) => (
        <option key={s} value={s}>
          {specLabel(s)}
          {roster && c.spec !== c.armory && s === c.armory ? " · Armería" : ""}
        </option>
      ))}
    </select>
  );
}

function BlessingGrid({
  team,
  plan,
  update,
}: {
  team: Raider[];
  plan: Pick[];
  update: (p: Pick) => void;
}) {
  const pallies = paladinOrder(team);
  const classes = [...new Set(team.map((r) => r.cls))].sort((a, b) =>
    classNames[a].localeCompare(classNames[b], "es"),
  );
  if (!pallies.length) return null;
  return (
    <details className="rp-bless">
      <summary>Repartir bendiciones entre paladines</summary>
      <p>
        Cada paladín pone una bendición por clase. El reparto también se usa
        para recomendar la hoguera.
      </p>
      <div className="rp-table">
        <table>
          <thead>
            <tr>
              <th>Clase</th>
              {pallies.map((p) => (
                <th key={p.id}>
                  {p.name}
                  {p.level < 60 ? " · nv. " + p.level : ""}
                </th>
              ))}
              <th>Sin asignar</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((cls) => {
              const values = pallies.map((p, i) =>
                blessingFor(plan.find((x) => x.id === p.id)!, cls, i),
              );
              const needed = blessings.filter((b) => !values.includes(b));
              const duplicate = values.some(
                (v, i) => v && values.indexOf(v) !== i,
              );
              return (
                <tr key={cls}>
                  <th style={{ color: classColors[cls] }}>{classNames[cls]}</th>
                  {pallies.map((p, i) => {
                    const entry = plan.find((x) => x.id === p.id)!;
                    return (
                      <td key={p.id}>
                        <select
                          value={values[i]}
                          aria-label={p.name + " para " + classNames[cls]}
                          onChange={(e) =>
                            update({
                              ...entry,
                              blessings: {
                                ...entry.blessings,
                                [cls]: e.target
                                  .value as (typeof values)[number],
                              },
                            })
                          }
                        >
                          <option value="">Ninguna</option>
                          {blessings.map((b) => (
                            <option key={b}>{b}</option>
                          ))}
                        </select>
                      </td>
                    );
                  })}
                  <td>
                    {needed.join(", ") || "Cubierto"}
                    {duplicate && (
                      <small className="rp-warn"> · Repetida</small>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function summary(id: Raid, team: Raider[], plan: Pick[]) {
  const paladins = paladinOrder(team);
  const groups = range(raids[id].size / 5);
  const lines = [
    "La Ganga · " +
      raids[id].name +
      " · " +
      team.filter((c) => c.level === 60).length +
      "/" +
      raids[id].size +
      " al 60",
  ];
  for (const g of groups) {
    const members = team.filter((r) => groupOf(r.slot) === g);
    if (!members.length) continue;
    lines.push("", "Grupo " + (g + 1) + " · " + members.length + "/5");
    for (const r of members) {
      const picks = r.companion ? [labelPet(r.companion)] : [];
      lines.push(
        [
          r.name + (r.level < 60 ? " (pendiente, nv. " + r.level + ")" : ""),
          r.role,
          specLabel(r.spec),
          ...picks,
        ].join(" · "),
      );
    }
  }
  if (paladins.length) {
    lines.push("", "Bendiciones");
    for (const cls of new Set(team.map((c) => c.cls))) {
      const list = paladins
        .map((p, i) => {
          const b = blessingFor(plan.find((x) => x.id === p.id)!, cls, i);
          return b ? p.name + " → " + b : "";
        })
        .filter(Boolean);
      lines.push(classNames[cls] + " · " + (list.join(", ") || "Sin asignar"));
    }
  }
  if (team.length === raids[id].size) {
    const camp = recommendCamp(campOptions(team, plan));
    if (camp.length)
      lines.push(
        "",
        "Hoguera recomendada",
        ...camp.map(
          ({ item, maker }) =>
            maker.name + " → " + item.item + " · " + item.stat,
        ),
      );
  }
  return lines.join("\n");
}

export function RaidPlanner({ members, initialRaid="barrow" }: { members: Member[]; initialRaid?:Raid }) {
  const roster = candidates(members);
  const [raid, setRaid] = useState<Raid>(initialRaid);
  const [plans, setPlans] = useState(() => readPlans(roster));
  const [query, setQuery] = useState("");
  const [minLevel, setMinLevel] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [group, setGroup] = useState(0);
  const [view, setView] = useState<"groups" | "roles">("groups");
  const [editId, setEditId] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [missing, setMissing] = useState(false);
  const [report, setReport] = useState("");
  const [message, setMessage] = useState("");
  const [unsaved, setUnsaved] = useState(false);
  const [pickedSlot, setPickedSlot] = useState<number | null>(null);
  const target = useRef<HTMLInputElement>(null);
  const { size, name } = raids[raid];
  const groups = range(size / 5);
  const plan = cleanPlan(plans[raid], roster, size);
  const team = plan.map((p) => assign(p, roster.find((c) => c.id === p.id)!));
  const ready = team.filter((c) => c.level === 60);
  const localBuffs = groups.map((g) =>
    coverage(team, "group", g, "important")
      .filter((row) => row.sources.length)
      .map((row) => row.b),
  );
  const openSlots = size - team.length;
  const eligible = new Set(
    roster.filter((c) => c.level === 60).map((c) => player(c.id)),
  ).size;
  const selected = plan.find((p) => p.id === editId);
  const selectedRaider = team.find((c) => c.id === editId);
  const selectedPet = selectedRaider && petFor(selectedRaider.cls);
  const available = roster
    .filter((c) => !team.some((r) => r.id === c.id) && c.level >= minLevel)
    .map((c) => assign({ id: c.id, slot: -1, spec: drafts[raid + c.id] }, c))
    .filter((c) =>
      searchable(
        [c.name, classNames[c.cls], specLabel(c.spec), c.role, c.armory].join(
          " ",
        ),
      ).includes(searchable(query)),
    );
  const free = (g: number) =>
    range(5)
      .map((i) => g * 5 + i)
      .find((i) => !plan.some((p) => p.slot === i));
  const destination =
    free(group) ?? groups.map(free).find((s) => s !== undefined);
  function save(list: Pick[]) {
    const next = { ...plans, [raid]: cleanPlan(list, roster, size) };
    setPlans(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setUnsaved(false);
    } catch {
      setUnsaved(true);
    }
    setMessage("");
  }
  function update(p: Pick) {
    save(plan.map((row) => (row.id === p.id ? p : row)));
  }
  function add(c: Candidate) {
    const slot = pickedSlot ?? destination;
    if (slot == null || team.some((r) => player(r.id) === player(c.id))) return;
    save([...plan, { id: c.id, slot, spec: drafts[raid + c.id] || undefined }]);
    setGroup(groupOf(slot));
    setPickedSlot(null);
    setQuery("");
    setMessage(c.name + " se une al grupo " + (groupOf(slot) + 1) + ".");
  }
  function relocate(from: number, to: number) {
    if (
      from === to ||
      !team.some((c) => c.slot === from) ||
      to < 0 ||
      to >= size
    )
      return;
    save(move(plan, from, to));
    setGroup(groupOf(to));
    setPickedSlot(null);
  }
  function chooseGroup(g: number) {
    setGroup(g);
    setPickedSlot(null);
  }
  function chooseSlot(i: number) {
    setGroup(groupOf(i));
    setPickedSlot(i);
    setQuery("");
    target.current?.focus();
    target.current?.scrollIntoView({ block: "center" });
  }
  function remove(c: Raider) {
    setDrafts({ ...drafts, [raid + c.id]: c.spec === c.armory ? "" : c.spec });
    save(plan.filter((p) => p.id !== c.id));
    setEditId("");
    setPickedSlot(null);
  }
  function slot(i: number) {
    const c = team.find((r) => r.slot === i);
    const drop = {
      onDragOver: (e: React.DragEvent) => e.preventDefault(),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        const p = plan.find(
          (p) => p.id === e.dataTransfer.getData("application/x-la-ganga"),
        );
        if (p) relocate(p.slot, i);
      },
    };
    if (!c)
      return (
        <button
          key={i}
          {...drop}
          className="rp-empty"
          aria-pressed={i === pickedSlot}
          aria-label={
            "Añadir al grupo " + (groupOf(i) + 1) + ", plaza " + ((i % 5) + 1)
          }
          onClick={() => chooseSlot(i)}
        >
          <Plus size={15} />
          {i === pickedSlot ? "Elige un personaje" : "Plaza libre"}
        </button>
      );
    return (
      <div
        key={i}
        {...drop}
        className="rp-unit"
        draggable
        onDragStart={(e) =>
          e.dataTransfer.setData("application/x-la-ganga", c.id)
        }
      >
        <button
          onClick={() => {
            chooseGroup(groupOf(c.slot));
            setEditId(c.id);
          }}
          className="rp-row"
          aria-label={"Editar " + c.name}
        >
          <Portrait c={c} />
          <span>
            <b style={{ color: classColors[c.cls] }}>{c.name}</b>
            <small>
              {view === "roles" ? "G" + (groupOf(i) + 1) : c.role} ·{" "}
              {specLabel(c.spec)}
              {c.spec !== c.armory ? " *" : ""}
              {c.level < 60 && <em> · Nv. {c.level}</em>}
            </small>
            <SecondaryBuffs c={c} />
          </span>
          <Settings2 size={16} />
        </button>
        <button
          className="rp-icon"
          aria-label={"Quitar a " + c.name}
          onClick={() => remove(c)}
        >
          <X size={15} />
        </button>
      </div>
    );
  }
  async function copy() {
    const value = summary(raid, team, plan);
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Composición copiada para Discord.");
    } catch {
      setReport(value);
    }
  }
  return (
    <div className="raid-planner">
      <div className="rp-line rp-top">
        <div>
          <a className="rp-kicker" href={siteHref(archivePath("expediciones")+"?raid="+raid)}>Libro de expediciones →</a>
          <h2>Planificador de raids</h2>
        </div>
        <div className="rp-actions">
          <button onClick={copy} disabled={!plan.length}>
            <Copy size={15} />
            Copiar para Discord
          </button>
          <button disabled={!plan.length} onClick={() => setConfirm(true)}>
            <Trash2 size={15} />
            Vaciar
          </button>
        </div>
      </div>
      <div className="rp-raids" aria-label="Elige la raid">
        {raidIds.map((id) => (
          <button
            key={id}
            aria-pressed={raid === id}
            onClick={() => {
              setRaid(id);
              chooseGroup(0);
              setMessage("");
              setQuery("");
            }}
          >
            <span>{raids[id].name}</span>
            <small>
              <UsersRound size={15} />
              {raids[id].size}
            </small>
          </button>
        ))}
      </div>
      <div className="rp-tally">
        <div>
          <strong>
            {team.length} / {size}
          </strong>
          <span>Plazas ocupadas</span>
          <small>
            {ready.length} al 60 · {team.length - ready.length} en preparación
          </small>
        </div>
        {roles.map((role, i) => (
          <div key={role}>
            <img
              alt=""
              src={assetUrl("/guild/iconos/" + roleIcons[i] + ".webp")}
            />
            <b>{team.filter((r) => r.role === role).length}</b>
            <span>{role}</span>
          </div>
        ))}
      </div>
      <div className="rp-line rp-meta">
        <span role="status">
          {message ||
            "Elige la especialización en el censo y pulsa + para añadir al personaje."}
        </span>
        <small className={unsaved ? "rp-warn" : ""}>
          {unsaved
            ? "No se puede guardar en este navegador."
            : "Guardado local · Un plan por raid"}
        </small>
      </div>
      <div className="rp-layout">
        <aside className="rp-panel rp-roster">
          <h3>
            Censo <small>· {roster.length} miembros</small>
          </h3>
          <label className="rp-search">
            <Search size={16} />
            <input
              ref={target}
              type="search"
              placeholder="Nombre, clase o rol"
              aria-label="Buscar personaje"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="rp-dest">
            Nivel
            <select
              aria-label="Filtrar por nivel"
              value={minLevel}
              onChange={(e) => setMinLevel(+e.target.value)}
            >
              <option value={1}>Todos los niveles</option>
              <option value={55}>Del 55 al 60</option>
              <option value={60}>Solo nivel 60</option>
            </select>
          </label>
          <label className="rp-dest">
            Añadir a{" "}
            <select
              value={group}
              aria-label="Grupo de destino"
              onChange={(e) => chooseGroup(+e.target.value)}
            >
              {groups.map((g) => (
                <option value={g} key={g}>
                  Grupo {g + 1} ·{" "}
                  {team.filter((c) => groupOf(c.slot) === g).length}/5
                </option>
              ))}
            </select>
          </label>
          {destination == null ? (
            <p className="rp-warn">Raid completa.</p>
          ) : groupOf(destination) !== group ? (
            <p className="rp-warn">
              Grupo lleno. La siguiente plaza está en G
              {groupOf(destination) + 1}.
            </p>
          ) : null}
          <div className="rp-pool">
            {roles.map((role) => {
              const list = available.filter((c) => c.role === role);
              return list.length ? (
                <div key={role}>
                  <h4>
                    {role} <small>{list.length}</small>
                  </h4>
                  {list.map((c) => {
                    const alt = team.find((r) => player(r.id) === player(c.id));
                    return (
                      <div key={c.id} className="rp-candidate">
                        <Portrait c={c} />
                        <div>
                          <b style={{ color: classColors[c.cls] }}>{c.name}</b>{" "}
                          {c.level < 60 && <em>Nv. {c.level}</em>}
                          <SpecSelect
                            c={c}
                            roster
                            onSelect={(spec) =>
                              setDrafts({ ...drafts, [raid + c.id]: spec })
                            }
                          />
                          <SecondaryBuffs c={c} />
                          {alt && <small>Ya va {alt.name}</small>}
                        </div>
                        <button
                          className="rp-add"
                          aria-label={"Añadir a " + c.name}
                          onClick={() => add(c)}
                          disabled={!!alt || destination == null}
                        >
                          <Plus size={18} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : null;
            })}
            {!available.length && (
              <p>No hay más personajes con estos filtros.</p>
            )}
          </div>
          <small>
            Solo los de nivel 60 pueden entrar en raid. Puedes reservar plaza a
            los demás. Los cazadores están en Casters.
          </small>
        </aside>
        <div className="rp-board">
          <div className="rp-line">
            <h3>{name}</h3>
            <div className="rp-toggle">
              <button
                aria-pressed={view === "groups"}
                onClick={() => setView("groups")}
              >
                Grupos
              </button>
              <button
                aria-pressed={view === "roles"}
                onClick={() => setView("roles")}
              >
                Roles
              </button>
            </div>
          </div>
          <div className="rp-balance">
            <span>
              {openSlots
                ? openSlots +
                  (openSlots === 1 ? " plaza libre" : " plazas libres")
                : "Todas las plazas asignadas"}
            </span>
            {eligible < size && (
              <span>
                Contando a todos los de nivel 60, faltan {size - eligible} para{" "}
                {name}.
              </span>
            )}
            {team.length > 0 && (
              <button
                onClick={() =>
                  document
                    .getElementById("rp-buffs")
                    ?.scrollIntoView({ block: "start" })
                }
              >
                Ver buffs ↓
              </button>
            )}
          </div>
          <div className="rp-parties">
            {view === "groups"
              ? groups.map((g) => (
                  <section
                    className="rp-panel rp-party"
                    key={g}
                    data-selected={group === g}
                  >
                    <button
                      className="rp-line"
                      aria-pressed={group === g}
                      onClick={() => chooseGroup(g)}
                    >
                      <span>Grupo {g + 1}</span>
                      <small>
                        {team.filter((c) => groupOf(c.slot) === g).length} / 5
                      </small>
                    </button>
                    {range(5).map((i) => slot(g * 5 + i))}
                    {team.some((r) => groupOf(r.slot) === g) && (
                      <div className="rp-local">
                        <b>Buffs importantes del grupo</b>
                        {localBuffs[g].length ? (
                          localBuffs[g].map((b) => (
                            <SpellButton compact name={b.name} key={b.name} />
                          ))
                        ) : (
                          <small>Ninguno</small>
                        )}
                      </div>
                    )}
                  </section>
                ))
              : roles.map((role) => (
                  <section className="rp-panel rp-party" key={role}>
                    <h4>{role}</h4>
                    {team
                      .filter((r) => r.role === role)
                      .map((r) => slot(r.slot))}
                    {!team.some((r) => r.role === role) && <p>Sin asignar</p>}
                  </section>
                ))}
          </div>
          <p className="rp-help">
            <ArrowRightLeft size={15} />
            Arrastra para intercambiar plazas o pulsa un personaje y elige su
            destino. El asterisco indica un cambio de especialización.
          </p>
          <CampPanel team={team} plan={plan} capacity={size} />
          <div className="rp-panel rp-coverage" id="rp-buffs">
            <div className="rp-line">
              <h3>Buffs de la composición</h3>
              <label className="rp-check">
                <input
                  type="checkbox"
                  checked={missing}
                  onChange={(e) => setMissing(e.target.checked)}
                />
                Solo los que faltan
              </label>
            </div>
            <p>
              «Se tiene» indica que la composición puede aportar ese buff al
              nivel 60. Los tótems, auras y aspectos se cuentan aunque haya que
              alternarlos. Pulsa un personaje para elegir su mascota.
            </p>
            <p>
              Pasa el cursor por un buff o tócalo para ver su efecto. La llama
              muestra una alternativa de hoguera.
            </p>
            <section className="rp-important" aria-label="Buffs importantes">
              <h3>Importantes</h3>
              <BuffSection
                team={team}
                groups={groups}
                priority="important"
                missing={missing}
              />
              <BlessingGrid team={team} plan={plan} update={update} />
            </section>
            <details className="rp-situational">
              <summary>
                Circunstanciales <small>Resistencias, control y utilidad</small>
              </summary>
              <p>Elige según el encuentro. Estos buffs se cuentan aparte.</p>
              <BuffSection
                team={team}
                groups={groups}
                priority="situational"
                missing={missing}
              />
            </details>
          </div>
        </div>
      </div>

      {selected && selectedRaider && (
        <Modal title={selectedRaider.name} close={() => setEditId("")}>
          <p className="rp-info">
            <Portrait c={selectedRaider} /> {classNames[selectedRaider.cls]} ·
            Nivel {selectedRaider.level} · Armería ·{" "}
            {specLabel(selectedRaider.armory)}
          </p>
          <SecondaryBuffs c={selectedRaider} detailed />
          <div className="rp-fields">
            <label>
              Especialización
              <SpecSelect
                c={selectedRaider}
                onSelect={(spec) => update(setSpec(selected, spec))}
              />
            </label>
            <label>
              Rol
              <select
                value={selectedRaider.role}
                onChange={(e) =>
                  update({
                    ...selected,
                    role: e.target.value as Raider["role"],
                  })
                }
              >
                {roles.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="rp-wide">
              Mover o intercambiar
              <select
                value={selected.slot}
                onChange={(e) => relocate(selected.slot, +e.target.value)}
              >
                {range(size).map((i) => (
                  <option key={i} value={i}>
                    G{groupOf(i) + 1} · Plaza {(i % 5) + 1} ·{" "}
                    {team.find((c) => c.slot === i)?.name ?? "Libre"}
                  </option>
                ))}
              </select>
            </label>
            {selectedPet && (
              <label className="rp-wide">
                {selectedRaider.cls === 3 ? "Mascota" : "Demonio"}
                <select
                  value={selectedRaider.companion}
                  onChange={(e) =>
                    update({ ...selected, choices: { pet: e.target.value } })
                  }
                >
                  <option value="">Otra o sin confirmar</option>
                  <option value={selectedPet.name}>
                    {labelPet(selectedPet.name)}
                  </option>
                </select>
              </label>
            )}
          </div>
          <p>
            Solo cambia este plan. Los buffs se calculan con la especialización
            elegida y la mascota. Al mantener la especialización de la armería
            se incluyen sus talentos secundarios.
          </p>
          <div className="rp-line rp-actions">
            <button
              onClick={() => update({ id: selected.id, slot: selected.slot })}
            >
              Restablecer ficha
            </button>
            <button aria-pressed="true" onClick={() => setEditId("")}>
              <Check size={16} />
              Listo
            </button>
          </div>
        </Modal>
      )}
      {confirm && (
        <Modal title={"¿Vaciar " + name + "?"} close={() => setConfirm(false)}>
          <p>
            Se quitarán los {team.length} integrantes y sus ajustes de esta
            raid.
          </p>
          <div className="rp-line rp-actions">
            <button onClick={() => setConfirm(false)}>Cancelar</button>
            <button
              onClick={() => {
                save([]);
                setDrafts(
                  Object.fromEntries(
                    Object.entries(drafts).filter(
                      ([key]) => !key.startsWith(raid),
                    ),
                  ),
                );
                setConfirm(false);
                chooseGroup(0);
              }}
            >
              Vaciar esta raid
            </button>
          </div>
        </Modal>
      )}
      {report && (
        <Modal title="Copiar composición" close={() => setReport("")}>
          <p>Selecciona y copia el texto para compartirlo.</p>
          <textarea
            aria-label="Composición para Discord"
            readOnly
            value={report}
            onFocus={(e) => e.target.select()}
            autoFocus
          />
        </Modal>
      )}
    </div>
  );
}
