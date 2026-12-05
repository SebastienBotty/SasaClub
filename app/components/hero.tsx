import Link from "next/link";
import type { ReactNode } from "react";

type HeroProps = {
  title: ReactNode;
  children: ReactNode;
  href?: string;
  action?: string;
  showcase?: boolean;
};

export function Hero({ title, children, href, action, showcase = false }: HeroProps) {
  return <section className={showcase ? "hero hero-showcase" : "hero"}>
    <div className="hero-content">
      <p className="hero-label"><span /> Le club de muscu entre amis</p>
      <h1>{title}</h1>
      <p>{children}</p>
      {href && <Link className="button hero-button" href={href}>{action} <span aria-hidden="true">↘</span></Link>}
    </div>
    <div aria-hidden="true" className="hero-art" />
  </section>;
}
