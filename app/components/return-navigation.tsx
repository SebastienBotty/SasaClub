"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "./ui-icon";

function goBackTo(matches: (url: URL) => boolean) {
  const navigation = window.navigation;
  const index = navigation?.currentEntry?.index ?? -1;
  if (index <= 0) return false;
  const target = navigation.entries().findLast((entry) => entry.index < index && entry.url && matches(new URL(entry.url)));
  if (!target) return false;
  window.history.go(target.index - index);
  return true;
}

export function BackButton({ fallbackHref, skip = [], className = "button secondary" }: {
  fallbackHref: string; skip?: string[]; className?: string;
}) {
  const router = useRouter();
  return <button type="button" className={className} onClick={() => {
    const path = window.location.pathname;
    const wentBack = goBackTo(({ pathname }) => pathname !== path && !pathname.startsWith(path + "/") && !skip.includes(pathname));
    if (!wentBack) router.replace(fallbackHref);
  }}><Icon name="back" /> Retour</button>;
}

export function ReturnLink({ href, children, className = "button secondary" }: {
  href: string; children: string; className?: string;
}) {
  return <Link href={href} replace className={className} onNavigate={(event) => {
    const target = new URL(href, window.location.origin);
    if (goBackTo((url) => url.pathname === target.pathname && url.search === target.search)) event.preventDefault();
  }}><Icon name="back" /> {children}</Link>;
}
