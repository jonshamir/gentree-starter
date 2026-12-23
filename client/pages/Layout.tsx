import { Suspense } from "react";
import { Link, Outlet } from "react-router";
import { Spinner } from "../components";
import { ColorModeToggle } from "../features/color-mode/ColorModeToggle";
import { APP_NAME, SHOW_COMPONENT_GALLERY } from "../lib/config";
import styles from "./Layout.module.css";

/**
 * The frame around every page: the bar at the top, the footer at the
 * bottom, and the current page in between. Change the links and the footer
 * freely - this is your app's, not part of the design system.
 *
 * Applied in client/App.tsx. Pages nested inside
 * <Route element={<Layout />}> get this header and footer, drawn where
 * <Outlet /> is. Pages that fill the whole screen on their own (like the
 * explorer) are simply not nested inside it.
 *
 * React Router calls this a "layout route":
 * https://reactrouter.com/start/declarative/routing#layout-routes
 */
export function Layout() {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/" className={styles.appName}>
          {APP_NAME}
        </Link>
        <nav className={styles.nav}>
          <Link to="/">Home</Link>
          {SHOW_COMPONENT_GALLERY ? (
            <Link to="/components">Components</Link>
          ) : null}
          <ColorModeToggle />
        </nav>
      </header>

      <div className={styles.content}>
        {/* Shows a spinner while the page downloads, under the header. */}
        <Suspense
          fallback={
            <main>
              <Spinner />
            </main>
          }
        >
          <Outlet />
        </Suspense>
      </div>

      <footer className={styles.footer}>
        <p>{APP_NAME}</p>
      </footer>
    </div>
  );
}
