import { createFileRoute, Link, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, MessageCircle, Sun, Target, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/Logo";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    if (location.pathname !== "/boas-vindas") {
      const { data: p } = await supabase.from("profiles").select("onboarded").eq("id", data.user.id).maybeSingle();
      if (!p?.onboarded) throw redirect({ to: "/boas-vindas" });
    }
    return { user: data.user };
  },
  component: AppShell,
});

const NAV = [
  { to: "/hoje", label: "Hoje", icon: Sun },
  { to: "/chat", label: "Conversar", icon: MessageCircle },
  { to: "/painel", label: "Resumo", icon: LayoutDashboard },
  { to: "/metas", label: "Metas", icon: Target },
  { to: "/perfil", label: "Perfil", icon: UserRound },
] as const;

function AppShell() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (path === "/boas-vindas") return <Outlet />;
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside className="menu-lateral hidden w-60 shrink-0 flex-col gap-2 border-r bg-sidebar p-4 md:flex">
        <div className="mb-6 px-2"><Logo /></div>
        <nav aria-label="Navegação principal" className="flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={cn(
                "flex min-h-12 items-center gap-3 rounded-full px-4 text-base text-muted-foreground hover:text-foreground",
                path === to && "bg-sidebar-accent text-foreground",
              )}
              aria-current={path === to ? "page" : undefined}
            >
              <Icon className={cn("size-5", path === to && "text-primary")} strokeWidth={1.5} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex min-h-0 flex-1 flex-col pb-[5.5rem] md:pb-0">
        <Outlet />
      </main>
      {/* O degradê esconde o conteúdo que passaria por baixo do menu flutuante. */}
      <div className="menu-inferior pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-linear-to-t from-background from-70% to-transparent px-3 pb-3 pt-3 md:hidden">
      <nav
        aria-label="Navegação principal"
        className="pointer-events-auto grid grid-cols-5 rounded-[1.75rem] border border-foreground/10 bg-card/80 px-1 backdrop-blur-lg [@media(prefers-reduced-transparency:reduce)]:bg-card"
      >
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            aria-current={path === to ? "page" : undefined}
            className={cn(
              "flex min-h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground",
              path === to && "text-foreground",
            )}
          >
            <Icon className={cn("size-6", path === to && "text-primary")} strokeWidth={1.5} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      </div>
    </div>
  );
}
