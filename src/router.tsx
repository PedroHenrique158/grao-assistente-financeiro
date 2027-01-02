import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Troca de tela suave. Navegador sem suporte só troca direto.
    defaultViewTransition: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
