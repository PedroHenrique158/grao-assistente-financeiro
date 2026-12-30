import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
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

function Grain({ scale, look, turn = 0 }: { scale: number; look: string; turn?: number }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={`grain ${look}`}
      style={{ "--s": scale, "--r": `${turn}deg` } as CSSProperties}
      aria-hidden
    >
      <path
        className="skin"
        d="M52 6C80 5 96 27 94 53 92 79 71 95 46 93 23 91 6 75 8 56 9 43 23 44 28 34 33 23 34 7 52 6Z"
      />
      <path className="shine" d="M62 18C76 22 84 35 83 50" />
      <path className="eye" d="M21 49C29 47 34 41 36 33" />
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

function Month({ perDay }: { perDay: number }) {
  const { today, lastDay, spentCents } = DEMO_MONTH;
  return (
    <figure className="month">
      <ol aria-hidden>
        {Array.from({ length: lastDay }, (_, i) => {
          const day = i + 1;
          const turn = ((day * 47) % 70) - 35;
          const look = day < today ? "past" : day === today ? "today" : "next";
          return (
            <li
              key={day}
              className={look}
              style={{ "--i": Math.max(0, day - today) } as CSSProperties}
            >
              <div className="cell">
                <Grain
                  look={look}
                  scale={grainScale(day < today ? spentCents[i]! : perDay)}
                  turn={turn}
                />
                {day >= today && perDay !== START && (
                  <Grain
                    look={perDay > START ? "ghost over" : "ghost"}
                    scale={grainScale(START)}
                    turn={turn}
                  />
                )}
              </div>
              <span>{day === today ? "hoje" : day}</span>
            </li>
          );
        })}
      </ol>
      <figcaption>
        Cada grão é um dia. Os vazados já passaram; quanto maior o grão, mais dá pra gastar. O
        contorno mostra o tamanho de antes.
      </figcaption>
    </figure>
  );
}

export function Landing() {
  const [entries, setEntries] = useState<DemoEntry[]>([]);
  const [text, setText] = useState(SITUATIONS[0]!.say);
  const [reply, setReply] = useState("Aperte Anotar e veja o mês mudar.");
  const input = useRef<HTMLInputElement>(null);

  const budget = demoBudget(entries);
  const shown = useCount(budget.perDayCents);
  const short = budget.leftCents < 0;
  const last = entries.at(-1);

  function describe(next: DemoEntry[]) {
    const b = demoBudget(next);
    return b.leftCents < 0
      ? `Anotado. Desse jeito faltam R$ ${exact(b.leftCents)} até o dia ${DEMO_MONTH.lastDay}.`
      : `Anotado. Agora são R$ ${reais(b.perDayCents)} por dia.`;
  }
  function add(raw: string) {
    const entry = parseEntry(raw);
    if (!entry) {
      setReply("Quanto foi? Escreva com o valor, tipo “mercado 80”.");
      input.current?.focus();
      return;
    }
    const next = [...entries, entry];
    setEntries(next);
    setReply(describe(next));
    setText("");
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    add(text);
  }
  function undo() {
    const next = entries.slice(0, -1);
    setEntries(next);
    setReply(`Desfeito. Voltou para R$ ${reais(demoBudget(next).perDayCents)} por dia.`);
  }
  function tryIt(say: string) {
    setEntries([]);
    setText(say);
    setReply("Aperte Anotar e veja o mês mudar.");
    input.current?.focus({ preventScroll: true });
    document.getElementById("demo")?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="landing">
      <div className="corn" id="demo">
        <header>
          <a className="brand" href="#demo">
            <Grain look="next" scale={1} />
            Grão
          </a>
          <Link to="/auth" className="quiet">
            Entrar
          </Link>
        </header>

        <main className="hero">
          <section>
            <h1>Quanto dá pra gastar hoje?</h1>
            <p className={`amount${reais(shown).length > 3 ? " long" : ""}`} aria-hidden>
              <small>R$</small>
              {reais(shown)}
            </p>
            <p className="until">
              {short
                ? `faltam R$ ${exact(budget.leftCents)} para fechar o mês`
                : `por dia, até o dia ${DEMO_MONTH.lastDay}`}
            </p>

            <form onSubmit={submit}>
              <label htmlFor="demo-input">Conte um gasto ou uma entrada</label>
              <div className="field">
                <input
                  id="demo-input"
                  ref={input}
                  value={text}
                  maxLength={120}
                  autoComplete="off"
                  enterKeyHint="send"
                  placeholder="mercado 80"
                  onChange={(e) => setText(e.target.value)}
                />
                <button type="submit">Anotar</button>
              </div>
            </form>
            <div className="reply">
              <p role="status">{reply}</p>
              {last && (
                <button type="button" onClick={undo}>
                  Desfazer “{last.text}”
                </button>
              )}
            </div>
          </section>
          <Month perDay={budget.perDayCents} />
        </main>
        <p className="note">
          Mês de exemplo: entraram R$ {exact(DEMO_MONTH.incomeCents)}, as contas fixas levam R${" "}
          {exact(DEMO_MONTH.billsCents)} e R$ 682 já foram gastos até o dia 11. Nada do que você
          escreve aqui é enviado ou guardado.
        </p>
      </div>

      <section className="bean">
        <h2>Renda que varia, conta que não espera</h2>
        <p className="lead">
          Todo imprevisto muda os seus próximos dias. O Grão refaz a conta na hora, para você
          decidir com o número na mão.
        </p>
        <ul>
          {SITUATIONS.map((s) => {
            const after = demoBudget([parseEntry(s.say)!]).perDayCents;
            return (
              <li key={s.say}>
                <div className="pair" aria-hidden>
                  <Grain look="today" scale={grainScale(after)} />
                  <Grain look={after > START ? "ghost over" : "ghost"} scale={grainScale(START)} />
                </div>
                <h3>{s.title}</h3>
                <p>
                  De R$ 62 para <strong>R$ {reais(after)}</strong> por dia
                </p>
                <button type="button" onClick={() => tryIt(s.say)}>
                  Testar “{s.say}”
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="paper">
        <div>
          <h2>Escreva como você fala</h2>
          <p className="lead">
            Sem escolher categoria, sem preencher formulário. Se o Grão entender errado, você desfaz
            com um toque.
          </p>
          <p className="lead">
            Dentro do app, a IA só interpreta a frase. Quem faz a conta é código testado, para o
            número nunca ser um chute.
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
                  <strong>
                    {v > 0 ? "+" : "−"} R$ {exact(v)}
                  </strong>
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      <footer>
        <h2>Agora com o seu mês</h2>
        <Link to="/auth" className="cta">
          Criar conta grátis
        </Link>
        <p>
          <span>Grão, projeto de Pedro Henrique</span>
          <a href={REPO}>Como o Grão foi construído</a>
        </p>
      </footer>
    </div>
  );
}
