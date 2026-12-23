import { DirectionProvider } from "@base-ui/react/direction-provider";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, type ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { Spinner, ToastProvider, TooltipProvider } from "./components";
import { useExplorer } from "./features/explorer/store";
import { BASE_PATH } from "./lib/config";
import { Layout } from "./pages/Layout";

// One line per page. Each page is downloaded the first time someone visits
// it, so adding pages never slows down the rest of the app.
const ExplorerPage = lazy(() => import("./pages/explorer/ExplorerPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

// Development only. This is the one place outside client/lib/config.ts that
// reads import.meta.env: the build only leaves the gallery's code out when the
// check is written right here, not when it is imported from another file.
const ComponentsPage = import.meta.env.DEV
  ? lazy(() => import("./pages/components/ComponentsPage"))
  : null;
// The explorer on its own, in development only: it loads
// content/family.json (`?fixture` gives the small test family).
const DevExplorerPage = import.meta.env.DEV
  ? lazy(() => import("./pages/explorer/DevExplorerPage"))
  : null;

// Holds the family data once loaded, so two pages asking for it only cause one
// download.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Don't refetch everything the moment the user clicks back into the tab.
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

/**
 * The top of the browser app.
 *
 * The providers wrap everything, then the router picks a page based on the URL.
 * To add a page: make a file in client/pages/<section>/ that does
 * `export default function MyPage()`, add a lazy() line at the top of this
 * file, then a <Route> below.
 */
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LocaleDirection>
        <TooltipProvider>
          <ToastProvider>
            <BrowserRouter basename={BASE_PATH}>
              {/* Shows a spinner while a page downloads. Pages inside
                <Layout> get their own, so the header stays put. */}
              <Suspense
                fallback={
                  <main>
                    <Spinner />
                  </main>
                }
              >
                <Routes>
                  {/* Full-screen pages, without the header and footer. */}
                  <Route path="/" element={<ExplorerPage />} />

                  {/* The explorer with fake data, under `npm run dev` only. */}
                  {DevExplorerPage ? (
                    <Route path="/dev/explorer" element={<DevExplorerPage />} />
                  ) : null}

                  {/* Everything in here gets the header and footer from
                    client/pages/Layout.tsx. */}
                  <Route element={<Layout />}>
                    {/* The component gallery, under `npm run dev` only. */}
                    {ComponentsPage ? (
                      <Route path="/components" element={<ComponentsPage />} />
                    ) : null}

                    <Route path="*" element={<NotFoundPage />} />
                  </Route>
                </Routes>
              </Suspense>
            </BrowserRouter>
          </ToastProvider>
        </TooltipProvider>
      </LocaleDirection>
    </QueryClientProvider>
  );
}

/**
 * Hebrew is right-to-left, English left-to-right. Follows the explorer's
 * language, for Base UI's components and for the page itself.
 */
function LocaleDirection({ children }: { children: ReactNode }) {
  const locale = useExplorer((s) => s.locale);
  const direction = locale === "he" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction;
  }, [locale, direction]);

  return (
    <DirectionProvider direction={direction}>{children}</DirectionProvider>
  );
}
