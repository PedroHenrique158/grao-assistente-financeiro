import { createFileRoute, Link } from "@tanstack/react-router";

import { Logo } from "@/components/Logo";
import { MAX_CONTEXT_MESSAGES } from "@/lib/chat-limits";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Privacidade — Grão" },
      { name: "description", content: "O que o Grão guarda, para onde vai e como apagar." },
    ],
  }),
  component: Privacy,
});

const CONTACT = "pedroh158@hotmail.com";

const SECTIONS = [
  {
    title: "O que eu guardo",
    items: [
      "Seu e-mail, seu nome e o objetivo que você escolheu.",
      "O saldo, as contas, os lançamentos e as metas que você informa.",
      "Nossa conversa e quantas mensagens você mandou hoje.",
      "Durante o teste, quem administra o Grão vê em que dias você anotou, quantos lançamentos fez e quantos precisou corrigir.",
      "Não peço senha de banco nem acesso à sua conta bancária.",
    ],
  },
  {
    title: "Para onde isso vai",
    items: [
      "Os dados ficam em um banco de dados do Supabase. Outros usuários não veem o que é seu, mas quem administra o Grão tem acesso técnico ao banco.",
      `Quando você manda uma mensagem, ela passa pela Lovable e por um modelo de IA da OpenAI. Vão junto seu nome, seu objetivo, até ${MAX_CONTEXT_MESSAGES} mensagens recentes e os dados que a resposta precisar, como lançamentos, contas, saldo e metas.`,
      "Eu peço à IA para não armazenar o conteúdo, mas cada empresa segue a própria política.",
      "Se você usa o microfone, quem transforma a fala em texto é o seu navegador, que pode enviar o áudio ao fabricante dele.",
      "As letras do site vêm do Google Fonts, que recebe o endereço de internet do seu aparelho.",
    ],
  },
  {
    title: "O que você pode fazer",
    items: [
      "Baixar tudo em Perfil, como planilha ou arquivo completo.",
      "Corrigir seu nome, seus lançamentos e suas metas a qualquer momento.",
      "Apagar só a conversa, ou excluir a conta com todos os dados. A exclusão vale na hora e não tem volta.",
      "Cópias de segurança e registros mantidos por essas empresas podem levar mais tempo para sumir.",
    ],
  },
];

function Privacy() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-10 px-5 py-10">
      <Link to="/" className="inline-block">
        <Logo />
      </Link>
      <header className="space-y-4">
        <h1 className="text-5xl">Privacidade, sem letra miúda</h1>
        <p className="text-lg text-muted-foreground">
          O Grão está em fase de teste. Não escreva aqui senhas, números de cartão ou documentos.
        </p>
      </header>
      {SECTIONS.map(({ title, items }) => (
        <section key={title} className="space-y-4 border-t pt-6">
          <h2 className="text-2xl">{title}</h2>
          <ul className="space-y-3 text-base">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className="space-y-4 border-t pt-6">
        <h2 className="text-2xl">Fale com quem cuida do Grão</h2>
        <p className="text-base">
          Para dúvidas ou pedidos sobre seus dados, escreva para Pedro Henrique:{" "}
          <a
            href={`mailto:${CONTACT}`}
            className="break-words underline decoration-input underline-offset-4 hover:decoration-primary"
          >
            {CONTACT}
          </a>
        </p>
      </section>
    </main>
  );
}
