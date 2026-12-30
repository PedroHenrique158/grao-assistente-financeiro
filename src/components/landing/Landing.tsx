import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { ArrowUp, ChevronDown, Undo2 } from "lucide-react";
import { DEMO_MONTH, demoBudget, parseEntry, signedCents, type DemoEntry } from "@/lib/demo";

const REPO = "https://github.com/PedroHenrique158/grao-assistente-financeiro";

const SITUATIONS = [
  { title: "O pneu furou", say: "troquei o pneu, 190" },
  { title: "Caiu um freela", say: "caiu 570 do freela" },
  { title: "O cliente atrasou", say: "cliente atrasou 380" },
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

/** A área do grão acompanha o valor do dia: a referência são os R$ 62 iniciais. */
const grainScale = (cents: number) =>
  Math.min(1.2, Math.max(0.15, 0.74 * Math.sqrt(cents / 6_200)));

const SHAPE =
  "M52 6C80 5 96 27 94 53 92 79 71 95 46 93 23 91 6 75 8 56 9 43 23 44 28 34 33 23 34 7 52 6Z";

function Grain({ scale, look, turn = 0 }: { scale: number; look: string; turn?: number }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`grain ${look}`}
      style={{ "--s": scale, "--r": `${turn}deg` } as CSSProperties}
      aria-hidden
    >
      <path d={SHAPE} />
      <path className="eye" d="M22 51C31 49 37 42 39 33" />
    </svg>
  );
}

/** Curvas de nível em forma de grão: o traço que assina a página. */
function Contours() {
  return (
    <svg viewBox="0 0 100 100" className="contours" aria-hidden>
      {Array.from({ length: 13 }, (_, i) => {
        const s = 1 - i * 0.07;
        return (
          <path
            key={i}
            d={SHAPE}
            transform={`translate(${50 - 50 * s} ${50 - 50 * s}) scale(${s})`}
            opacity={0.12 + i * 0.045}
          />
        );
      })}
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

const START = demoBudget([]).perDayCents;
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

function Month({ perDay }: { perDay: number }) {
  const { today, lastDay, spentCents } = DEMO_MONTH;
  return (
    <ol className="month" aria-hidden>
      {Array.from({ length: lastDay }, (_, i) => {
        const day = i + 1;
        const turn = ((day * 47) % 70) - 35;
        const look = day < today ? "past" : day === today ? "today" : "next";
        return (
          <li key={day} style={{ "--i": Math.max(0, day - today) } as CSSProperties}>
            {day >= today && perDay !== START && (
              <Grain look="ghost" scale={grainScale(START)} turn={turn} />
            )}
            <Grain
              look={look}
              scale={grainScale(day < today ? spentCents[i]! : perDay)}
              turn={turn}
            />
          </li>
        );
      })}
    </ol>
  );
}

export function Landing() {
  const [entries, setEntries] = useState<DemoEntry[]>([]);
  const [text, setText] = useState(SITUATIONS[0]!.say);
  const [reply, setReply] = useState(HELLO);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const budget = demoBudget(entries);
  const shown = useCount(budget.perDayCents);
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
        : `Anotei. Agora dá R$ ${reais(b.perDayCents)} por dia.`,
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
          <Grain look="next" scale={1} />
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
          <Contours />
          <section className="phone" id="demo" aria-label="Demonstração do Grão">
            <div className="screen">
              <p className="top">
                <span>Mês de exemplo</span>
                <span>dia {DEMO_MONTH.today}</span>
              </p>
              <p className={`amount${reais(shown).length > 3 ? " long" : ""}`} aria-hidden>
                <small>R$</small>
                {reais(shown)}
              </p>
              <p className="until">
                {short
                  ? `faltam R$ ${exact(budget.leftCents)} pra fechar o mês`
                  : `por dia, até o dia ${DEMO_MONTH.lastDay}`}
              </p>
              <Month perDay={budget.perDayCents} />
              <p className="key">Cada grão é um dia. Maior, dá pra gastar mais.</p>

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
          Imprevisto não estraga o mês inteiro, só muda os próximos dias. Escolha um e veja o
          tamanho dele.
        </p>
        <ul className="cards">
          {SITUATIONS.map((s) => {
            const after = demoBudget([parseEntry(s.say)!]).perDayCents;
            return (
              <li key={s.say}>
                <div className="pair" aria-hidden>
                  <Grain look="ghost" scale={grainScale(START)} />
                  <Grain look="next" scale={grainScale(after)} />
                </div>
                <h3>{s.title}</h3>
                <p>
                  De R$ {reais(START)} pra <b>R$ {reais(after)}</b> por dia
                </p>
                <button type="button" className="pill line" onClick={() => tryIt(s.say)}>
                  Ver no celular
                </button>
              </li>
            );
          })}
        </ul>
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
        <Contours />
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
