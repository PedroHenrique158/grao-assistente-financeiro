type Row = Record<string, unknown>;

/** Banco em memória com o pedaço da API do Supabase que o app usa. */
export function fakeDb(tables: Record<string, Row[]>) {
  let seq = 0;
  const from = (table: string) => {
    const rows = (tables[table] ??= []);
    const filters: ((r: Row) => boolean)[] = [];
    const sorts: { col: string; asc: boolean }[] = [];
    let max = Infinity;
    let skip = 0;
    let act: () => Row[] = () => {
      const out = rows.filter((r) => filters.every((f) => f(r)));
      out.sort((a, b) => {
        for (const { col, asc } of sorts) {
          const d = String(a[col]).localeCompare(String(b[col]));
          if (d) return asc ? d : -d;
        }
        return 0;
      });
      return out.slice(skip, skip + max);
    };
    const find = act;
    const add = (v: Row) => {
      seq += 1;
      const row = {
        id: `novo-${seq}`,
        created_at: `2027-01-01T00:00:${String(seq).padStart(2, "0")}`,
        ...v,
      };
      rows.push(row);
      return [row];
    };
    const one = async () => ({ data: act()[0] ?? null, error: null });
    const q = {
      select: () => q,
      insert: (v: Row) => ((act = () => add(v)), q),
      update: (v: Row) => ((act = () => find().map((r) => Object.assign(r, v))), q),
      delete: () => {
        act = () => {
          const gone = find();
          for (const r of gone) rows.splice(rows.indexOf(r), 1);
          return gone;
        };
        return q;
      },
      upsert: (v: Row, o: { onConflict: string }) => {
        act = () => {
          const old = rows.find((r) => o.onConflict.split(",").every((k) => r[k] === v[k]));
          return old ? [Object.assign(old, v)] : add(v);
        };
        return q;
      },
      eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), q),
      in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), q),
      order: (col: string, o: { ascending: boolean }) => (sorts.push({ col, asc: o.ascending }), q),
      gte: (c: string, v: string) => (filters.push((r) => String(r[c]) >= v), q),
      is: (c: string, v: null) => (filters.push((r) => (r[c] ?? null) === v), q),
      range: (a: number, b: number) => ((skip = a), (max = b - a + 1), q),
      limit: (n: number) => ((max = n), q),
      single: one,
      maybeSingle: one,
      then: (ok: (v: { data: Row[]; error: null }) => unknown) =>
        Promise.resolve({ data: act().map((r) => ({ ...r })), error: null }).then(ok),
    };
    return q;
  };
  /** Só o contador diário do chat; as outras funções do banco são testadas no Postgres. */
  const rpc = async (_name: string) => {
    const usage = ((tables["chat_usage"] ??= [])[0] ??= { used: 0 });
    usage["used"] = Number(usage["used"]) + 1;
    return { data: usage["used"], error: null };
  };
  return { from, rpc, auth: { getUser: async () => ({ data: { user: { id: "u1" } }, error: null }) } };
}
