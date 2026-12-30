import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { averagePerDay, CASE, graoPerDay, leftOnRentDay } from "@/lib/case-example";
import { DAILY_MESSAGES } from "@/lib/chat-limits";
import { formatBRL } from "@/lib/finance";

export const Route = createFileRoute("/estudo-de-caso")({
  head: () => ({
    meta: [
      { title: "Estudo de caso — Grão" },
      {
        name: "description",
        content:
          "Como um protótipo de finanças por conversa virou um app que responde quanto dá pra gastar hoje.",
      },
    ],
  }),
  component: CaseStudy,
});

const REPO = "https://github.com/PedroHenrique158/grao-assistente-financeiro";

const BUGS = [
  {
    saw: "Editar um gasto para “1.500” gravava R$ 1,50.",
    why: "O ponto de milhar era lido como vírgula decimal.",
    did: "Uma única função lê valores em português, em todas as telas.",
  },
  {
    saw: "O app dizia “apagado” sem ter apagado nada.",
    why: "O banco não acusa erro quando nenhuma linha muda.",
    did: "A confirmação só aparece depois de conferir o que mudou.",
  },
  {
    saw: "Só a última resposta do assistente ficava no histórico.",
    why: "Todas eram salvas com o mesmo identificador vazio.",
    did: "Cada resposta ganhou o seu, com um teste que falha se isso voltar.",
  },
  {
    saw: "Excluir uma conta deixaria lançamentos, metas e conversas no banco.",
    why: "Essas tabelas não estavam ligadas à conta.",
    did: "Agora estão, e tudo sai em uma única operação.",
  },
];

const GOALS = [
  { value: "70%", text: "anotam um gasto sem ajuda" },
  { value: "50%", text: "voltam a anotar depois de uma semana" },
  { value: "80%", text: "dos lançamentos da IA ficam sem correção" },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-5 border-t pt-8">
      <h2 className="text-3xl">{title}</h2>
      {children}
    </section>
  );
}

function CaseStudy() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-14 px-5 py-10 text-lg leading-relaxed">
      <Link to="/" className="inline-block">
        <Logo />
      </Link>

      <header className="space-y-6">
        <p className="text-base text-muted-foreground">Estudo de caso, por Pedro Henrique</p>
        <h1 className="text-5xl sm:text-6xl">
          De “registre seus gastos” para “quanto dá pra gastar hoje?”
        </h1>
        <p className="text-xl text-muted-foreground">
          O Grão começou como um chat que anotava despesas. Refiz o produto em torno de uma pergunta
          só, para quem recebe valores diferentes a cada mês.
        </p>
        <p className="text-base text-muted-foreground">
          Defini o produto e as prioridades. Prototipei com o Lovable e usei o Claude Code como par
          de programação.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to="/">Ver a demonstração</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={REPO}>Ver o código</a>
          </Button>
        </div>
      </header>

      <Section title="O problema">
        <p>
          Motorista de aplicativo, manicure, freelancer: o dinheiro entra em dias e valores
          incertos, mas o aluguel tem data. Saber quanto já foi gasto não responde se dá para gastar
          agora.
        </p>
        <p>
          Isso ainda é uma hipótese. A primeira versão atendia “iniciantes em finanças”, um público
          amplo demais para orientar decisões. Escolhi um grupo menor, com uma dor que eu consigo
          testar.
        </p>
        <p>
          O que define esse grupo é a renda variável, não a idade. Para os mais jovens, contar um
          gasto por mensagem já é natural. Para quem prefere simplicidade, há um número na tela, sem
          planilha. A aposta é que os dois voltem pelo mesmo motivo. Por isso a pesquisa vai ouvir
          pessoas de até 30 anos e acima disso.
        </p>
      </Section>

      <Section title="A decisão que guia o resto">
        <p>
          <strong className="font-medium">A IA interpreta a frase. O código faz a conta.</strong> Um
          modelo de linguagem entende bem “troquei o pneu, 190”, mas pode errar uma soma e responder
          com a mesma segurança. Por isso ele só lê o valor e escolhe a ação. Somas, saldos e o
          valor do dia saem de funções testadas, e a pessoa pode corrigir o que ele leu errado.
        </p>
        <p>
          O custo dessa escolha é ter mais código. Em troca, dá para testar a regra do dinheiro sem
          depender da IA.
        </p>
      </Section>

      <Section title="Por que não dividir pelo mês">
        <p>
          Imagine {formatBRL(CASE.balance)} em mãos no dia 1º, um aluguel de {formatBRL(CASE.rent)}{" "}
          no dia {CASE.rentDay} e um cliente que paga {formatBRL(CASE.income)} no dia{" "}
          {CASE.incomeDay}.
        </p>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-3xl border p-6">
            <dt className="text-base text-muted-foreground">Pela média do mês</dt>
            <dd className="text-4xl font-light tabular-nums">{formatBRL(averagePerDay)}</dd>
            <dd className="text-base">
              No dia do aluguel sobram {formatBRL(leftOnRentDay)}. Não paga.
            </dd>
          </div>
          <div className="space-y-2 rounded-3xl border border-primary p-6">
            <dt className="text-base text-muted-foreground">Pelo Grão</dt>
            <dd className="text-4xl font-light tabular-nums">{formatBRL(graoPerDay)}</dd>
            <dd className="text-base">
              Paga o aluguel e chega ao dia {CASE.incomeDay}. Quando o cliente paga, o valor sobe.
            </dd>
          </div>
        </dl>
        <p>
          A regra: o maior valor diário que não deixa faltar dinheiro em nenhum dia até o fim do
          mês. Dinheiro que ainda não entrou não conta antes da hora.
        </p>
      </Section>

      <Section title="O que estava quebrado">
        <p>
          Antes de criar função nova, revisei o que o protótipo fazia com o dinheiro das pessoas.
        </p>
        <ul className="divide-y border-y">
          {BUGS.map(({ saw, why, did }) => (
            <li key={saw} className="space-y-1 py-5">
              <p>{saw}</p>
              <p className="text-base text-muted-foreground">
                {why} {did}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Antes e depois">
        <div className="grid gap-8">
          {[
            {
              src: "/caso/antes.webp",
              alt: "Primeira versão: página clara com logo verde, o título “Cuide do seu dinheiro conversando” e um exemplo de chat.",
              text: "Antes: uma promessa genérica e um chat como tantos outros.",
            },
            {
              src: "/caso/depois.webp",
              alt: "Versão atual: página escura com o título “Quanto dá pra gastar hoje?” e um celular mostrando R$ 62 por dia.",
              text: "Depois: a pergunta no título e a resposta na tela, para testar sem criar conta.",
            },
          ].map(({ src, alt, text }) => (
            <figure key={src} className="space-y-3">
              <img
                src={src}
                alt={alt}
                width={1440}
                height={900}
                loading="lazy"
                className="h-auto w-full rounded-2xl border"
              />
              <figcaption className="text-base text-muted-foreground">{text}</figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section title="Custo e confiança">
        <p>
          Cada mensagem custa dinheiro. O limite é de {DAILY_MESSAGES} por pessoa por dia, contado
          no banco, em um lugar que a própria pessoa não altera. Se a contagem falha, a IA não é
          chamada.
        </p>
        <p>
          A{" "}
          <Link
            to="/privacidade"
            className="underline decoration-input underline-offset-4 hover:decoration-primary"
          >
            página de privacidade
          </Link>{" "}
          diz quais empresas recebem os dados e que eu tenho acesso técnico ao banco. Cada pessoa
          pode baixar tudo ou excluir a conta sozinha.
        </p>
      </Section>

      <Section title="O que ainda não sei">
        <p>
          Se as pessoas voltam. A pesquisa com 5 a 10 participantes está preparada e ainda não
          começou. Fixei as metas antes, para não ajustar a régua ao resultado:
        </p>
        <dl className="grid gap-6 sm:grid-cols-3">
          {GOALS.map(({ value, text }) => (
            <div key={text} className="flex flex-col-reverse justify-end gap-1">
              <dt className="text-base text-muted-foreground">{text}</dt>
              <dd className="text-4xl font-light">{value}</dd>
            </div>
          ))}
        </dl>
        <p>Vou publicar o resultado aqui, mesmo que seja ruim.</p>
      </Section>

      <Section title="Se virasse um negócio">
        <p>
          Eu só cobraria depois de ver gente voltando sem lembrete. A primeira aposta seria manter o
          valor do dia grátis e cobrar pelo que ajuda a planejar, como a previsão dos próximos
          meses. O maior risco é o hábito: anotar dá trabalho.
        </p>
        <p>
          Conexão com banco, lojas de aplicativos e plano pago ficaram de fora de propósito. Nenhum
          deles responde à pergunta que falta.
        </p>
      </Section>
    </main>
  );
}
