"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight, Expand, Play, Search } from "lucide-react";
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

function returnToTop(e: MouseEvent<HTMLAnchorElement>) {
  if (
    !e.metaKey &&
    !e.ctrlKey &&
    !e.shiftKey &&
    !e.altKey &&
    window.location.hash === "#/"
  ) {
    window.scrollTo(0, 0);
  }
}

function Cover({
  members,
  initial,
  home,
}: {
  members: Member[];
  initial: string;
  home: boolean;
}) {
  const Title = home ? "h1" : "div";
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
    <header
      className="hall-cover"
      aria-label="Ilustración de portada"
      data-cover={id}
    >
      <div className="hall-panorama">
        <div
          className="hall-backdrop"
          aria-hidden="true"
          style={{ backgroundImage: 'url("' + original(id) + '")' }}
        />
        <a
          className="hall-art"
          href={href}
          aria-label={"Ampliar " + scene.title}
        >
          <img
            key={id}
            width={2172}
            height={724}
            src={original(id)}
            alt={scene.title + " · " + scene.cast.join(", ")}
            fetchPriority="high"
          />
        </a>
        <a
          className="guildhall-brand"
          href={siteHref("/")}
          onClick={returnToTop}
          aria-label="La Ganga · Portada"
        >
          <img
            src={assetUrl("/guild/escudo-la-ganga.webp")}
            alt=""
            width={800}
            height={800}
          />
        </a>
      </div>
      <div className="hall-caption">
        <Title className="hall-title" aria-live="polite">
          <a href={siteHref(archivePath("gallery"))} title="Ver galería">
            <GuildIcon name="painting" size={24} />
            {scene.title}
          </a>
        </Title>
        <p className="hall-details">
          <Caption members={members} scene={scene} />
        </p>
        <div className="hall-controls">
          <button
            type="button"
            aria-label="Ilustración anterior"
            onClick={() => next(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span>
            {index + 1} / {keys.length}
          </span>
          <button
            type="button"
            aria-label="Ilustración siguiente"
            onClick={() => next(1)}
          >
            <ChevronRight size={18} />
          </button>
          <a
            href={href}
            aria-label="Ampliar ilustración"
            title="Ampliar ilustración"
          >
            <Expand size={16} />
          </a>
        </div>
      </div>
    </header>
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
  const activeGroup = groupForSection(section);
  const [searching, setSearching] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!searching) return;
    const close = () => setSearching(false);
    function outside(e: Event) {
      if (e.target instanceof Node && !search.current?.contains(e.target))
        close();
    }
    search.current?.querySelector("input")?.focus();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("hashchange", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("hashchange", close);
    };
  }, [searching]);
  const navigation = useRef<HTMLDivElement>(null);
  const submenu = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const node = navigation.current;
    if (!node) return;
    const measure = () =>
      document.documentElement.style.setProperty(
        "--guild-navigation-height",
        Math.ceil(node.getBoundingClientRect().height) + "px",
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty(
        "--guild-navigation-height",
      );
    };
  }, [activeGroup]);
  useLayoutEffect(() => {
    const nav = submenu.current;
    const selected = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && selected) {
      nav.scrollLeft =
        selected.offsetLeft - (nav.clientWidth - selected.offsetWidth) / 2;
    }
  }, [path]);
  return (
    <>
      {members && (
        <Cover members={members} initial={cover} home={path === "/"} />
      )}
      <div className="guild-navigation" ref={navigation}>
        <div className="guild-nav-toolbar">
          <div
            className="hall-find"
            ref={search}
            onKeyDown={(e) => {
              if (e.key === "Escape" && searching) {
                setSearching(false);
                trigger.current?.focus();
              }
            }}
          >
            <button
              type="button"
              className="hall-find-button"
              ref={trigger}
              aria-label="Buscar personaje"
              aria-controls="hall-search"
              aria-expanded={searching}
              onClick={() => setSearching(!searching)}
            >
              <Search size={17} aria-hidden="true" /> Buscar
            </button>
            <div className="hall-search" id="hall-search" hidden={!searching}>
              {searching && (
                <HomeMemberSearch
                  members={(members ?? []).filter(isCurrentMember)}
                />
              )}
            </div>
          </div>
          <nav aria-label="Navegación principal" className="guildhall-nav">
            <div>
              <a
                href={siteHref("/")}
                onClick={returnToTop}
                aria-current={path === "/" ? "page" : undefined}
              >
                <GuildIcon name="keep" />
                <span>Portada</span>
              </a>
              {archiveGroups.map((group) => {
                const [id] = group.sections[0];
                return (
                  <a
                    key={id}
                    href={siteHref(archivePath(id))}
                    aria-current={
                      path === archivePath(id)
                        ? "page"
                        : activeGroup === group
                          ? "location"
                          : undefined
                    }
                  >
                    <GuildIcon name={guildSectionIcons[id]} />
                    <span>{group.label}</span>
                  </a>
                );
              })}
            </div>
          </nav>
          <div
            className="guild-menu-switch"
            role="group"
            aria-label="Tipo de menú"
          >
            <a
              href={siteHref("/")}
              onClick={returnToTop}
              aria-current="location"
            >
              Clásico
            </a>
            <a href={assetUrl("/patio/")}>
              <GuildIcon name="keep" size={18} />
              Patio
            </a>
          </div>
        </div>
        {activeGroup && (
          <div className="guildhall-subnav">
            <nav
              className="archive-links"
              ref={submenu}
              aria-label={"Apartados de " + activeGroup.label}
            >
              {activeGroup.sections.map(([id, label]) => (
                <a
                  key={id}
                  href={siteHref(archivePath(id))}
                  aria-current={
                    section === id
                      ? path.startsWith("/character/")
                        ? "location"
                        : "page"
                      : undefined
                  }
                >
                  <GuildIcon name={guildSectionIcons[id]} size={19} /> {label}
                </a>
              ))}
            </nav>
          </div>
        )}
      </div>
      {children}
      <footer>
        <a className="footer-brand" href={siteHref("/")} onClick={returnToTop}>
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
