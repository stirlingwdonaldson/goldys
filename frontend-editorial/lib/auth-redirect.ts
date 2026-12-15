
export function loginHref(pathname: string | null): string {
  if (!pathname || pathname === "/" || pathname.startsWith("/login")) return "/login";
  return `/login?next=${encodeURIComponent(pathname)}`;
}

export function nextPath(search: string): string {
  const next = new URLSearchParams(search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) return next;
  return "/dashboard";
}
