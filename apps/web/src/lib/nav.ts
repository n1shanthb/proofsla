export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/app") return pathname === "/app";
  if (href === "/demo") return pathname === "/demo" || pathname.startsWith("/demo/");
  return pathname === href || pathname.startsWith(`${href}/`);
}
