"use client";
import { usePathname } from "next/navigation";
export function NavLinks({ links }: { links: [string, string][] }) {
  const path = usePathname();
  return <nav aria-label="Main">{links.map(([h, l]) => <a key={h} href={h} aria-current={path === h || (path.startsWith(h + "/") && !links.some(([o]) => o !== h && o.startsWith(h + "/") && path.startsWith(o))) ? "page" : undefined}>{l}</a>)}</nav>;
}
