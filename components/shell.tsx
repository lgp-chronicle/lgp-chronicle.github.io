"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Expand,
  Menu,
  Play,
  Search,
  X,
} from "lucide-react";
import { siteHref, assetUrl } from "@/lib/public-settings";
import {
  archiveGroups,
  archivePath,
  groupForSection,
  sectionFromPath,
  withGalleryScene,
} from "@/lib/guild-navigation";
import { coverCatalogue } from "@/lib/guild-covers";
import { useEntryState } from "@/hooks/use-entry-state";
import type { Member } from "@/features/types";
import { HomeMemberSearch } from "@/features/roster";
import { isCurrentMember } from "@/features/membership";
import { Caption, original } from "@/features/cover-gallery";
import { guildSectionIcons } from "./section-icons";
import { GuildIcon } from "./guild-icon";

function Cover({ members, initial }: { members: Member[]; initial: string }) {
  const catalogue = coverCatalogue(members);
  const keys = Object.keys(catalogue);
  const [picked, setPicked] = useEntryState("homeCover", initial);
  const id = keys.includes(picked) ? picked : keys[0];
  const scene = catalogue[id];
  if (!scene) return null;
  const index = keys.indexOf(id);
  const next = (n: number) =>
    setPicked(keys[(index + n + keys.length) % keys.length]);
  const href = siteHref(withGalleryScene(archivePath("gallery"), id));
  return (
    <section className="hall-cover" aria-label="Ilustración de portada">
      <div className="hall-caption">
        <a className="hall-heading" href={siteHref(archivePath("gallery"))}>
          Galería de La Ganga <ArrowUpRight size={14} />
        </a>
        <h1 aria-live="polite">{scene.title}</h1>
        <div className="hall-details">
          <Caption members={members} scene={scene} />
        </div>
        <div className="hall-controls">
          <button aria-label="Ilustración anterior" onClick={() => next(-1)}>
            <ChevronLeft size={18} />
          </button>
          <span>
            {index + 1} / {keys.length}
          </span>
          <button aria-label="Ilustración siguiente" onClick={() => next(1)}>
            <ChevronRight size={18} />
          </button>
          <a href={href}>
            <Expand size={15} />
            Ampliar
          </a>
        </div>
      </div>
      <a className="hall-art" href={href} aria-label={"Ampliar " + scene.title}>
        <img
          key={id}
          width={2172}
          height={724}
          src={original(id)}
          alt={scene.title + " · " + scene.cast.join(", ")}
          fetchPriority="high"
        />
      </a>
    </section>
  );
}
export function Shell({
  children,
  path = "/",
  cover = "mapa",
  members,
  onReplay,
}: {
  children: ReactNode;
  path?: string;
  cover?: string;
  members?: Member[];
  onReplay?: () => void;
}) {
  const section = path.startsWith("/character/")
    ? "overview"
    : sectionFromPath(path);
  const current = groupForSection(section);
  const [open, setOpen] = useState("");
  const [mobile, setMobile] = useState(false);
  const head = useRef<HTMLElement>(null);
  const search = useRef<HTMLDivElement>(null);
  function close() {
    setOpen("");
    setMobile(false);
  }
  useEffect(() => {
    function outside(e: Event) {
      if (e.target instanceof Node && !head.current?.contains(e.target))
        close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape" || !head.current) return;
      const button = head.current.querySelector<HTMLButtonElement>(
        ".hall-section button[aria-expanded=true], .hall-tools button[aria-expanded=true]",
      );
      if (!button) return;
      if (button.closest(".hall-section")) setOpen("");
      else close();
      button.focus();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("hashchange", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("hashchange", close);
    };
  }, []);
  useEffect(() => {
    if (open === "search") search.current?.querySelector("input")?.focus();
  }, [open]);
  const toggle = (id: string) => setOpen((v) => (v === id ? "" : id));
  return (
    <>
      <header
        className="hall-head"
        ref={head}
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest("a")) close();
        }}
      >
        <div className="hall-bar">
          <a href={siteHref("/")} className="hall-brand">
            <img
              width={44}
              height={44}
              alt=""
              src={assetUrl("/guild/sello-la-ganga.png")}
            />
            La Ganga
          </a>
          <nav
            className="guildhall-nav"
            id="hall-sections"
            data-mobile={mobile}
            aria-label="Navegación principal"
          >
            <a
              href={siteHref("/")}
              aria-current={path === "/" ? "page" : undefined}
            >
              Inicio
            </a>
            {archiveGroups.map((group) => {
              const [first] = group.sections[0];
              const active = current === group,
                shown = open === first;
              return (
                <div key={first} className="hall-section" data-active={active}>
                  {first === "raids" && (
                    <a
                      className="hall-direct"
                      aria-current={section === "raids" ? "page" : undefined}
                      href={siteHref(archivePath("raids"))}
                      title="Abrir planificador"
                    >
                      Raids
                    </a>
                  )}
                  <button
                    onClick={() => toggle(first)}
                    aria-label={
                      first === "raids" ? "Apartados de raids" : undefined
                    }
                    aria-expanded={shown}
                    aria-controls={"hall-" + first}
                  >
                    {first !== "raids" && group.label}
                    <ChevronDown size={15} />
                  </button>
                  <div
                    className="hall-links"
                    id={"hall-" + first}
                    hidden={!shown}
                  >
                    {group.sections.map(([id, label]) => (
                      <a
                        href={siteHref(archivePath(id))}
                        key={id}
                        aria-current={id === section ? "page" : undefined}
                      >
                        <GuildIcon name={guildSectionIcons[id]} size={21} />
                        {label}
                      </a>
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>
          <div className="hall-tools">
            <button
              aria-label="Buscar personaje"
              aria-expanded={open === "search"}
              aria-controls="hall-search"
              onClick={() => {
                setMobile(false);
                toggle("search");
              }}
            >
              <Search size={20} />
            </button>
            <a href={assetUrl("/patio/")}>
              El Patio <ArrowUpRight size={16} />
            </a>
            <button
              className="hall-menu"
              aria-label="Menú"
              aria-expanded={mobile}
              aria-controls="hall-sections"
              onClick={() => {
                setOpen("");
                setMobile(!mobile);
              }}
            >
              {mobile ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
          <div
            className="hall-search"
            id="hall-search"
            hidden={open !== "search"}
            ref={search}
          >
            {open === "search" && (
              <HomeMemberSearch
                members={(members ?? []).filter(isCurrentMember)}
              />
            )}
          </div>
        </div>
      </header>
      {path === "/" && members && <Cover members={members} initial={cover} />}
      {children}
      <footer>
        <a className="footer-brand" href={siteHref("/")}>
          <img
            src={assetUrl("/guild/sello-la-ganga.png?v=estandarte")}
            alt=""
            width="32"
            height="32"
          />{" "}
          La Ganga <span>· WoW Forever</span>
        </a>
        {onReplay && (
          <button type="button" className="entrance-replay" onClick={onReplay}>
            <Play size={15} aria-hidden="true" /> Ver la presentación
          </button>
        )}
        <span>
          Proyecto de fans. World of Warcraft © Blizzard Entertainment.
        </span>
      </footer>
    </>
  );
}
