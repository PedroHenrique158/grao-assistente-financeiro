import { todayBR } from "@/lib/finance";

const DAY = 864e5;
export const MAX_DESCRIPTION = 120;
export const BAD_DATE =
  "Data inválida. Só aceito AAAA-MM-DD, de um ano atrás até um mês à frente. Nada foi salvo: confirme o dia com a pessoa.";

/** Confere a data que a IA leu. Uma data ruim é recusada: trocar por hoje esconderia o erro. */
export function isUsableDate(date: string, today = todayBR()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const time = Date.parse(`${date}T00:00:00Z`);
  // O JavaScript aceita 30/02 e devolve março; comparar de volta pega esse caso.
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== date) return false;
  const days = (time - Date.parse(`${today}T00:00:00Z`)) / DAY;
  return days >= -366 && days <= 31;
}

/** Descrição curta e nunca vazia. */
export const cleanDescription = (text: string, fallback: string) =>
  text.trim().slice(0, MAX_DESCRIPTION).trim() || fallback;
