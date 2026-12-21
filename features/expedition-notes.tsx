import { useState } from "react";
import { NotebookPen } from "lucide-react";
import { fullName } from "./member-name";
import { safeLink, type Page } from "./expeditions";
import { player, raids, type Raid } from "./raid-plan";
import type { Member } from "./types";
const fields = [
  ["date", "Fecha de la primera victoria", "date"],
  ["attempts", "Intentos", "number"],
  ["loot", "Botín y reparto", "text"],
  ["moment", "La frase de la noche", "text"],
  ["photo", "Enlace a la captura", "url"],
  ["video", "Enlace al vídeo", "url"],
  ["report", "Enlace al informe", "url"],
] as const;
function read(key: string): Page {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "{}");
    return {
      ...Object.fromEntries(
        fields
          .filter(
            ([k]) =>
              typeof data?.[k] === "string" || typeof data?.[k] === "number",
          )
          .map(([k]) => [k, data[k]]),
      ),
      attendees: Array.isArray(data?.attendees)
        ? data.attendees.filter((x: unknown) => typeof x === "string")
        : [],
    };
  } catch {
    return {};
  }
}
export function ExpeditionNotes({
  raid,
  boss,
  members,
}: {
  raid: Raid;
  boss: string;
  members: Member[];
}) {
  const key = "la-ganga:expedicion:v1:" + raid + ":" + boss;
  const [notes, setNotes] = useState(() => read(key));
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [copy, setCopy] = useState("");
  const attendees = members
    .filter((m) => notes.attendees?.includes(m.id))
    .map(fullName);
  const populated = fields.filter(([k]) => !!notes[k]);
  const hasNotes = populated.length > 0 || attendees.length > 0;
  async function share() {
    const value = [
      raids[raid].name + " · " + boss,
      attendees.length ? "Asistentes · " + attendees.join(", ") : "",
      ...populated.map(([k, label]) => label + " · " + notes[k]),
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Apuntes copiados.");
    } catch {
      setCopy(value);
    }
  }
  return (
    <div className="eb-notes">
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const draft: Page = {
              attendees: form.getAll("attendees").map(String),
            };
            if (new Set(draft.attendees!.map(player)).size !== draft.attendees!.length) {
              setMessage("Hay dos personajes de un mismo jugador. Elige uno.");
              return;
            }
            if (draft.attendees!.length > raids[raid].size) {
              setMessage(
                "Esta raid admite hasta " + raids[raid].size + " personajes.",
              );
              return;
            }
            for (const [k, , type] of fields) {
              const value = String(form.get(k) ?? "").trim();
              if (!value) continue;
              if (type === "url" && !safeLink(value)) {
                setMessage("Usa enlaces https válidos.");
                return;
              }
              if (k === "attempts") draft.attempts = Number(value);
              else draft[k] = value;
            }
            try {
              localStorage.setItem(key, JSON.stringify(draft));
              setNotes(draft);
              setEditing(false);
              setMessage("Guardado en este navegador.");
            } catch {
              setMessage("El navegador no ha permitido guardar los apuntes.");
            }
          }}
        >
          <p>
            Apuntes personales. Se guardan en este navegador y puedes copiarlos
            para compartirlos. El progreso público se actualiza por separado.
          </p>
          <div className="eb-fields">
            {fields.map(([k, label, type]) => (
              <label key={k}>
                {label}
                <input
                  name={k}
                  defaultValue={notes[k] ?? ""}
                  type={type}
                  min={type === "number" ? 1 : undefined}
                  maxLength={500}
                />
              </label>
            ))}
          </div>
          <details>
            <summary>Asistentes de nivel 60</summary>
            <div className="eb-attendees">
              {members
                .filter((m) => m.data.level === 60)
                .sort((a, b) => fullName(a).localeCompare(fullName(b), "es"))
                .map((m) => (
                  <label key={m.id}>
                    <input
                      type="checkbox"
                      name="attendees"
                      defaultChecked={notes.attendees?.includes(m.id)}
                      value={m.id}
                    />
                    {fullName(m)}
                  </label>
                ))}
            </div>
          </details>
          <div className="eb-note-actions">
            <button className="eb-action">Guardar apuntes</button>
            <button
              type="button"
              className="eb-link"
              onClick={() => {
                setEditing(false);
                setMessage("");
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <>
          {hasNotes && (
            <>
              <h4>Mis apuntes · Solo en este navegador</h4>
              {attendees.length > 0 && (
                <p>Asistentes · {attendees.join(", ")}</p>
              )}
              {populated.map(([k, label, type]) =>
                type === "url" && safeLink(String(notes[k])) ? (
                  <a
                    key={k}
                    className="eb-link"
                    href={safeLink(String(notes[k]))}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {label} ↗
                  </a>
                ) : (
                  <p key={k}>
                    {label} · {notes[k]}
                  </p>
                ),
              )}
            </>
          )}
          <div className="eb-note-actions">
            <button
              className="eb-link"
              onClick={() => {
                setCopy("");
                setMessage("");
                setEditing(true);
              }}
            >
              <NotebookPen size={15} />
              {hasNotes ? "Editar mis apuntes" : "Añadir apuntes personales"}
            </button>
            {hasNotes && (
              <button className="eb-link" onClick={share}>
                Copiar para Discord
              </button>
            )}
          </div>
          {copy && (
            <textarea
              readOnly
              value={copy}
              aria-label="Apuntes para copiar"
              onFocus={(e) => e.target.select()}
            />
          )}
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
