import { Icon } from "./ui-icon";
import Link from "next/link";
import type { ReactNode } from "react";

type HeroProps = {
  title: ReactNode;
  children: ReactNode;
  href?: string;
  action?: string;
  showcase?: boolean;
  groupArt?: "press" | "sasa";
};

export function Hero({ title, children, href, action, showcase = false, groupArt }: HeroProps) {
  const artClass = groupArt ? `hero-art hero-art-group hero-art-${groupArt}` : "hero-art";
  return <section className={`hero${showcase ? " hero-showcase" : ""}`}>
    <div className="hero-content">
      <p className="hero-label"><span /> Le club de muscu entre amis</p>
      <h1>{title}</h1>
      <p>{children}</p>
      {href && <Link className="button primary" href={href}>{action} <Icon name="downRight" /></Link>}
    </div>
    <div aria-hidden="true" className={artClass} />
  </section>;
}
