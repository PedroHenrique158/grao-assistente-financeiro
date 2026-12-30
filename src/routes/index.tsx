import { createFileRoute } from "@tanstack/react-router";
import { Landing } from "@/components/landing/Landing";
import landingCss from "@/components/landing/landing.css?url";

const title = "Grão: quanto dá pra gastar hoje?";
const description =
  "Para quem tem renda que varia. Conte seus gastos do seu jeito e veja quanto dá pra gastar por dia até o fim do mês.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Sofia+Sans+Extra+Condensed:wght@700;800;900&display=swap",
      },
      { rel: "stylesheet", href: landingCss },
    ],
  }),
  component: Landing,
});
