import { Icon } from "./ui-icon";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "./avatar";

type HeroProps = {
  title: ReactNode;
  children: ReactNode;
  href?: string;
  action?: string;
  showcase?: boolean;
  groupArt?: "press" | "sasa";
  portrait?: { name: string; image?: string | null };
};

export function Hero({ title, children, href, action, showcase = false, groupArt, portrait }: HeroProps) {
  const artClass = groupArt ? `hero-art hero-art-group hero-art-${groupArt}` : "hero-art";
  return <section className={`hero${showcase ? " hero-showcase" : ""}${portrait ? " hero-profile" : ""}`}>
    <div className="hero-content">
      <p className="hero-label"><span /> Le club de muscu entre amis</p>
      <h1>{title}</h1>
      <p>{children}</p>
      {href && <Link className="button hero-button" href={href}>{action} <Icon name="downRight" /></Link>}
    </div>
    {portrait ? <div className="hero-portrait" role="img" aria-label={`Avatar de ${portrait.name}`}>
      <Avatar name={portrait.name} image={portrait.image} />
    </div> : <div aria-hidden="true" className={artClass} />}
  </section>;
}
