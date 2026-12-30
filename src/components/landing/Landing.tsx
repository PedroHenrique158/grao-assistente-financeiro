import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowUp, ChevronDown, Clock, Laptop, Undo2, Wrench } from "lucide-react";
import {
  DEMO_MONTH,
  demoBudget,
  demoHistory,
  demoPace,
  demoWeek,
  parseEntry,
  signedCents,
  type DemoEntry,
} from "@/lib/demo";
import { DeskScene, SalonScene, TireScene, type SceneImages } from "./scenes";

const REPO = "https://github.com/PedroHenrique158/grao-assistente-financeiro";

type Situation = {
  title: string;
  text: string;
  say: string;
  item: string;
  icon: typeof Wrench;
  Art: () => ReactNode;
  images?: SceneImages;
};

const SITUATIONS: Situation[] = [
  {
    title: "O pneu furou",
    text: "O conserto não espera o fim do mês. Anote e veja quanto muda em cada dia, sem fazer conta na calçada.",
    say: "troquei o pneu, 190",
    item: "Pneu",
    icon: Wrench,
    Art: TireScene,
  },
  {
    title: "Caiu um freela",
    text: "Dinheiro que chega fora de hora também entra na conta. Você vê a folga antes de gastar.",
    say: "caiu 570 do freela",
    item: "Freela",
    icon: Laptop,
    Art: DeskScene,
  },
  {
    title: "O cliente atrasou",
    text: "Contava com um pagamento que não veio? Avise, e os próximos dias se ajustam até ele cair.",
    say: "cliente atrasou 380",
    item: "Pagamento",
    icon: Clock,
    Art: SalonScene,
  },
];

const PHRASES = ["mercado 132,90", "2 pizzas por 80 reais", "caiu 1,2 mil do freela"];

const KIND_LABEL = { gasto: "Gasto", entrada: "Entrada", atraso: "Entrada adiada" } as const;

const reais = (cents: number) =>
  Math.floor(Math.abs(cents) / 100).toLocaleString("pt-BR", { maximumFractionDigits: 0 });
const exact = (cents: number) =>
  (Math.abs(cents) / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });

/** Marca: um caminho que chega ao fim do mês. */
function Mark() {
  return (
    <svg viewBox="0 0 28 28" className="mark" aria-hidden>
      <path d="M3 6 9 9 13 15 22 20" />
      <circle cx="22" cy="20" r="3.5" />
    </svg>
  );
}

/** Um passado, muitos fins de mês possíveis. */
function Futures() {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="futures" aria-hidden>
      <path d="M0 14 8 17 15 16 22 24 30 27 37 35 44 37 50 44" />
      {Array.from({ length: 15 }, (_, i) => (
        <path
          key={i}
          d={`M50 44Q72 ${46 + i * 1.6} 100 ${10 + i * 6}`}
          opacity={i === 9 ? 1 : 0.38}
        />
      ))}
    </svg>
  );
}

/** Conta do valor anterior até o novo, respeitando quem pede menos movimento. */
function useCount(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      from.current = target;
      setShown(target);
      return;
    }
    const t0 = performance.now();
    let id = requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, (now - t0) / 650));
      const v = Math.round(start + (target - start) * (1 - (1 - p) ** 3));
      from.current = v;
      setShown(v);
      if (p < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [target]);
  return shown;
}

const HISTORY = demoHistory();
const NOW = HISTORY.length - 1;
const { leftCents: LEFT, perDayCents: START } = demoBudget([]);

/** Saldo livre do mês: contínuo até hoje, tracejado até o último dia. */
function MonthLine({ left }: { left: number }) {
  const w = 296;
  const h = 220;
  const top = 30;
  const floor = h - 30;
  const peak = Math.max(HISTORY[0]!, left);
  const x = (day: number) => 6 + (day / DEMO_MONTH.lastDay) * (w - 12);
  const y = (cents: number) => floor - (Math.max(0, cents) / peak) * (floor - top);
  const end = `${x(DEMO_MONTH.lastDay)} ${y(0)}`;
  const moved = Math.abs(left - LEFT) > 50;
  const out = demoPace(left, START).runsOutOn;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="monthline" aria-hidden>
      <path className="axis" d={`M${x(0)} ${floor}H${x(DEMO_MONTH.lastDay)}`} />
      {moved && <path className="before" d={`M${x(NOW)} ${y(LEFT)} ${end}`} />}
      <path className="spent" d={`M${HISTORY.map((c, d) => `${x(d)} ${y(c)}`).join(" ")}`} />
      {moved && <path className="jump" d={`M${x(NOW)} ${y(LEFT)}V${y(left)}`} />}
      {left > 0 && <path className="ahead" d={`M${x(NOW)} ${y(left)} ${end}`} />}
      <circle className="now" cx={x(NOW)} cy={y(left)} r="5.5" />
      <text x={x(0)} y={y(HISTORY[0]!) - 10}>
        R$ {exact(HISTORY[0]!)} livres
      </text>
      <text x={x(0)} y={h - 8}>
        1
      </text>
      <text x={x(NOW)} y={h - 8} textAnchor="middle" className="strong">
        hoje
      </text>
      <text x={x(DEMO_MONTH.lastDay)} y={h - 8} textAnchor="end">
        30
      </text>
      {out !== null && out > DEMO_MONTH.today + 2 && out < DEMO_MONTH.lastDay && (
        <>
          <path className="tick" d={`M${x(out)} ${floor - 6}v12`} />
          <text x={x(out)} y={h - 8} textAnchor="middle" className="strong">
            {out}
          </text>
        </>
      )}
    </svg>
  );
}

const HELLO = "Me conta um gasto ou uma entrada. Eu refaço a conta do seu mês na hora.";

const FAQ = [
  {
    q: "Preciso conectar meu banco?",
    a: "Não. Você conta o que gastou ou recebeu, e eu trabalho só com isso.",
  },
  {
    q: "É a IA que faz as contas?",
    a: "Não. A IA interpreta a sua frase e escolhe o que anotar. Somas e saldos são feitos por código testado.",
  },
  {
    q: "E se você entender errado?",
    a: "Cada lançamento aparece com valor e categoria assim que é anotado. Dá pra editar ou desfazer ali mesmo.",
  },
  {
    q: "Quem vê o que eu escrevo?",
    a: "Nesta página, ninguém: a demonstração roda no seu navegador. No app, seus lançamentos ficam na sua conta e as mensagens passam por um serviço de IA externo, que as interpreta.",
  },
];

const WEEK = demoWeek();

/** Barras cheias: o que foi gasto. Vazadas: quanto ainda dá pra gastar em cada dia. */
function Week({ perDay, compact = false }: { perDay: number; compact?: boolean }) {
  const days = compact ? WEEK.filter((d) => d.spentCents === null) : WEEK;
  const step = 42;
  const w = days.length * step;
  const h = compact ? 104 : 220;
  const floor = h - 26;
  const room = floor - 24;
  const peak = Math.max(9_200, perDay);
  const tall = (cents: number) => Math.max(26, (Math.max(0, cents) / peak) * room);
  const moved = Math.abs(perDay - START) > 40;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={`week${compact ? " compact" : ""}`} aria-hidden>
      {days.map((d, i) => {
        const ahead = d.spentCents === null;
        const today = d.day === DEMO_MONTH.today;
        const cents = d.spentCents ?? perDay;
        const x = i * step + step / 2;
        const top = floor - tall(cents);
        return (
          <g key={d.day}>
            <rect
              className={ahead ? (today ? "today" : "open") : "full"}
              x={x - 12}
              y={top}
              width={24}
              height={tall(cents)}
              rx={12}
            />
            {ahead && moved && <path className="was" d={`M${x - 17} ${floor - tall(START)}h34`} />}
            <text
              x={x}
              y={(ahead && moved ? Math.min(top, floor - tall(START)) : top) - 8}
              textAnchor="middle"
              className="strong"
            >
              {reais(cents)}
            </text>
            <text x={x} y={h - 6} textAnchor="middle" className={today ? "strong" : undefined}>
              {today ? "Hoje" : d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Scene({ art: Art, images }: { art: () => ReactNode; images: SceneImages | undefined }) {
  if (!images) return <Art />;
  return (
    <picture>
      <source media="(min-width: 960px)" srcSet={images.desktop} />
      <source media="(min-width: 680px)" srcSet={images.tablet} />
      <img src={images.phone} alt={images.alt} loading="lazy" decoding="async" />
    </picture>
  );
}

/** A segunda resposta: o que acontece se a pessoa não mudar o ritmo. */
function paceNote(leftCents: number) {
  const { runsOutOn, spareCents } = demoPace(leftCents, START);
  if (runsOutOn !== null) return `No ritmo de R$ ${reais(START)}, acaba no dia ${runsOutOn}.`;
  if (spareCents > 0)
    return `No ritmo de R$ ${reais(START)}, sobram R$ ${exact(spareCents)} no dia ${DEMO_MONTH.lastDay}.`;
  return "";
}

export function Landing() {
  const [entries, setEntries] = useState<DemoEntry[]>([]);
  const [text, setText] = useState(SITUATIONS[0]!.say);
  const [reply, setReply] = useState(HELLO);
  const [view, setView] = useState<"semana" | "mes">("semana");
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const budget = demoBudget(entries);
  const left = useCount(budget.leftCents);
  const shown = Math.max(0, Math.floor(left / budget.daysLeft));
  const short = budget.leftCents < 0;
  const last = entries.at(-1);

  function record(base: DemoEntry[], raw: string) {
    const entry = parseEntry(raw);
    if (!entry) {
      setReply("Quanto foi? Escreve com o valor, tipo “mercado 80”.");
      input.current?.focus();
      return;
    }
    const next = [...base, entry];
    const b = demoBudget(next);
    setEntries(next);
    setText("");
    setReply(
      b.leftCents < 0
        ? `Anotei. Desse jeito faltam R$ ${exact(b.leftCents)} até o dia ${DEMO_MONTH.lastDay}.`
        : `Anotei. Agora dá R$ ${reais(b.perDayCents)} por dia. ${paceNote(b.leftCents)}`,
    );
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    clearTimeout(timer.current);
    record(entries, text);
  }
  function undo() {
    const next = entries.slice(0, -1);
    setEntries(next);
    setReply(`Desfeito. Voltou pra R$ ${reais(demoBudget(next).perDayCents)} por dia.`);
  }
  function tryIt(say: string) {
    setEntries([]);
    setReply(HELLO);
    setText(say);
    document.getElementById("demo")?.scrollIntoView({ block: "center" });
    clearTimeout(timer.current);
    // Espera a rolagem para a mudança acontecer à vista da pessoa.
    timer.current = setTimeout(() => record([], say), 900);
  }

  return (
    <div className="landing">
      <header>
        <a className="brand" href="#topo">
          <Mark />
          Grão
        </a>
        <Link to="/auth" className="pill line">
          Entrar
        </Link>
      </header>

      <main className="hero" id="topo">
        <section className="intro">
          <h1>Quanto dá pra gastar hoje?</h1>
          <p>
            Eu respondo em um número. Você me conta o que entrou e o que saiu, e eu refaço a conta
            até o fim do mês.
          </p>
          <Link to="/auth" className="pill">
            Começar grátis
          </Link>
        </section>

        <div className="stage">
          <Futures />
          <section className="phone" id="demo" aria-label="Demonstração do Grão">
            <div className="screen">
              <div className="top">
                <span>Exemplo, dia {DEMO_MONTH.today}</span>
                <span className="views">
                  <button
                    type="button"
                    aria-pressed={view === "semana"}
                    onClick={() => setView("semana")}
                  >
                    Semana
                  </button>
                  <button
                    type="button"
                    aria-pressed={view === "mes"}
                    onClick={() => setView("mes")}
                  >
                    Mês
                  </button>
                </span>
              </div>
              <p className={`amount${reais(shown).length > 3 ? " long" : ""}`} aria-hidden>
                <small>R$</small>
                {reais(shown)}
              </p>
              <p className="until">
                {short
                  ? `faltam R$ ${exact(budget.leftCents)} pra fechar o mês`
                  : `por dia, até o dia ${DEMO_MONTH.lastDay}`}
              </p>
              {view === "semana" ? <Week perDay={shown} /> : <MonthLine left={left} />}

              <div className="reply">
                {last && (
                  <p className="said">
                    <button type="button" onClick={undo} aria-label={`Desfazer: ${last.text}`}>
                      <Undo2 aria-hidden />
                    </button>
                    <span>{last.text}</span>
                  </p>
                )}
                <p role="status">{reply}</p>
              </div>

              <form onSubmit={submit} className="field">
                <input
                  id="demo-input"
                  aria-label="Conte um gasto ou uma entrada"
                  ref={input}
                  value={text}
                  maxLength={120}
                  autoComplete="off"
                  enterKeyHint="send"
                  placeholder="mercado 80"
                  onChange={(e) => setText(e.target.value)}
                />
                <button type="submit" aria-label="Anotar">
                  <ArrowUp aria-hidden />
                </button>
              </form>
            </div>
          </section>
          <p className="chip in">
            Entrou <b>R$ {exact(DEMO_MONTH.incomeCents)}</b>
          </p>
          <p className="chip out">
            Contas fixas <b>R$ {exact(DEMO_MONTH.billsCents)}</b>
          </p>
        </div>
      </main>

      <section className="band">
        <h2>
          Sua renda varia.
          <br />O número acompanha.
        </h2>
        <p className="lead">
          Imprevisto não estraga o mês inteiro, só muda os próximos dias. Aqui, a semana já mostra
          quanto dá pra gastar em cada um.
        </p>
        {SITUATIONS.map((s) => {
          const entry = parseEntry(s.say)!;
          const after = demoBudget([entry]);
          const cents = signedCents(entry);
          return (
            <article className="scene" key={s.say}>
              <div className="words">
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <button type="button" className="pill line" onClick={() => tryIt(s.say)}>
                  Ver no celular
                </button>
              </div>
              <div className="art">
                <div className="picture">
                  <Scene art={s.Art} images={s.images} />
                </div>
                <div className="slip">
                  <p className="row">
                    <s.icon aria-hidden />
                    <span>
                      {s.item}
                      <small>{KIND_LABEL[entry.kind]}, hoje</small>
                    </span>
                    <b>
                      {cents > 0 ? "+" : "−"} R$ {exact(cents)}
                    </b>
                  </p>
                  <Week compact perDay={after.perDayCents} />
                  <p className="sum">
                    De R$ {reais(START)} pra <b>R$ {reais(after.perDayCents)}</b> por dia
                  </p>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="band split">
        <div>
          <h2>Escreve do jeito que você fala</h2>
          <p className="lead">
            Sem formulário e sem escolher categoria. Uma frase com o valor já basta.
          </p>
        </div>
        <dl>
          {PHRASES.map((p) => {
            const e = parseEntry(p)!;
            const v = signedCents(e);
            return (
              <div key={p}>
                <dt>{p}</dt>
                <dd>
                  {KIND_LABEL[e.kind]}
                  <b>
                    {v > 0 ? "+" : "−"} R$ {exact(v)}
                  </b>
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section className="band">
        <h2>Antes de você perguntar</h2>
        <div className="faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>
                {f.q}
                <ChevronDown aria-hidden />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="band last">
        <Futures />
        <h2>Agora com o seu mês</h2>
        <Link to="/auth" className="pill">
          Começar grátis
        </Link>
      </section>

      <footer>
        <span>Grão, projeto de Pedro Henrique</span>
        <a href={REPO}>Como o Grão foi construído</a>
      </footer>
    </div>
  );
}
