import { Link } from "@tanstack/react-router";

const LINK =
  "text-sm text-muted-foreground transition-colors hover:text-foreground";

/** The app's two pages, in the AppShell bar. */
export function AppNav() {
  return (
    <nav className="flex items-center gap-4">
      <Link
        to="/"
        className={LINK}
        activeOptions={{ exact: true }}
        activeProps={{ className: "font-medium text-foreground" }}
      >
        Compress
      </Link>
      <Link
        to="/presets"
        className={LINK}
        activeProps={{ className: "font-medium text-foreground" }}
      >
        Presets
      </Link>
    </nav>
  );
}
