import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Futures } from "@/components/Futures";
import { Logo } from "@/components/Logo";

/** Moldura das telas de entrada: a promessa da landing de um lado, o formulário do outro. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r p-12 lg:flex">
        <Futures className="absolute inset-x-0 bottom-0 h-2/3 w-full text-primary opacity-40" />
        <Link to="/" className="relative self-start">
          <Logo />
        </Link>
        <p className="relative mb-auto mt-24 max-w-md text-6xl leading-[1.05] tracking-tighter">
          Quanto dá pra gastar hoje?
        </p>
      </aside>
      <main className="mx-auto flex w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
        <Link to="/" className="self-start lg:hidden">
          <Logo />
        </Link>
        {children}
      </main>
    </div>
  );
}
