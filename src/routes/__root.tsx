import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { SocialDock } from "@/components/maqamy/social-dock";
import { TypographyProvider } from "@/components/maqamy/typography-provider";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { initLang } from "@/lib/i18n";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Button asChild variant="maqamy">
            <Link to="/">Go home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            variant="maqamy"
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Try again
          </Button>
          <Button asChild variant="cream">
            <a href="/">Go home</a>
          </Button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "author", content: "MAQAMY Living Concepts" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "MAQAMY" },
      // Link-preview thumbnail; absolute so it works from every host.
      { property: "og:image", content: "https://maqamy.co/og-image.jpg?v=2" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "MAQAMY" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://maqamy.co/og-image.jpg?v=2" },
    ],
    links: [
      { rel: "preload", href: "/fonts/Aime-Regular-Trial.ttf", as: "font", type: "font/ttf", crossOrigin: "anonymous" },
      { rel: "preload", href: "/fonts/Aime-Light-Trial.ttf", as: "font", type: "font/ttf", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterPath();
  // Pick the visitor's language (saved choice or device language) once on load.
  useEffect(() => { initLang(); }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <div key={pathname} className="animate-page-in">
        {pathname.startsWith("/admin") ? <Outlet /> : <TypographyProvider><Outlet /></TypographyProvider>}
      </div>
      {pathname.startsWith("/admin") || pathname === "/qiblah" || pathname === "/waktu-solat" ? null : <SocialDock />}
      <Toaster richColors position="top-center" />
    </QueryClientProvider>
  );
}

function useRouterPath() {
  return useRouterState({ select: (s) => s.location.pathname });
}
