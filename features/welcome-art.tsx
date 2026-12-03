import { assetUrl } from "../lib/public-settings";
import type { WelcomeParty } from "./membership";
import { welcomePaintings } from "../lib/welcome-paintings";

export function WelcomeArt({
  party,
  large = false,
}: {
  party: WelcomeParty;
  large?: boolean;
}) {
  const painting = welcomePaintings[party.id];
  if (!painting) return null;
  return (
    <picture className="welcome-painting" data-art={painting.art} aria-hidden="true">
      {large && (
        <source
          media="(max-width: 680px)"
          srcSet={
            new URL(
              `../app/art/${painting.art}-movil.webp`,
              import.meta.url,
            ).href
          }
        />
      )}
      <img
        alt=""
        loading={large ? "eager" : "lazy"}
        src={
          large
            ? new URL(`../app/art/${painting.art}.webp`, import.meta.url)
                .href
            : assetUrl("/guild/galeria/" + painting.art + ".webp")
        }
      />
    </picture>
  );
}
