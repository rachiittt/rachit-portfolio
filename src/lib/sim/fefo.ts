/**
 * A local model of PharmaTrack's `create_sale` database function: the same
 * order of checks, first-expiry-first-out allocation, all-or-nothing commit.
 */
export interface Batch { id: string; expiry: string; quantity: number }
export interface LedgerEntry { invoice: string; batch: string; change: number; balance: number }
export interface Store { batches: Batch[]; ledger: LedgerEntry[]; sales: Record<string, Sale>; nextInvoice: number }
export interface Sale { invoice: string; quantity: number; lines: { batch: string; quantity: number }[] }

export type SaleResult =
  | { ok: true; replayed: boolean; sale: Sale; store: Store }
  | { ok: false; error: string; reached: { batch: string; quantity: number }[]; store: Store };

export interface SaleRequest {
  quantity: number;
  key: string;
  /** ISO date treated as current_date. */
  today: string;
  /** Simulates a crash after this many batch updates. */
  failAfter?: number;
}

export const createStore = (batches: Batch[]): Store => ({ batches: batches.map((b) => ({ ...b })), ledger: [], sales: {}, nextInvoice: 1 });

export function createSale(store: Store, { quantity, key, today, failAfter }: SaleRequest): SaleResult {
  const existing = store.sales[key];
  if (existing) return { ok: true, replayed: true, sale: existing, store };
  if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 10000)
    return { ok: false, error: "Invalid quantity", reached: [], store };

  // Work on a copy. Returning the original store is the rollback.
  const batches = store.batches.map((b) => ({ ...b }));
  const ledger = [...store.ledger];
  const invoice = `INV-${String(store.nextInvoice).padStart(4, "0")}`;
  const sellable = batches.filter((b) => b.quantity > 0 && b.expiry >= today).sort((a, b) => a.expiry.localeCompare(b.expiry));
  const lines: Sale["lines"] = [];
  let remaining = quantity;
  for (const batch of sellable) {
    if (remaining === 0) break;
    const take = Math.min(remaining, batch.quantity);
    batch.quantity -= take;
    remaining -= take;
    lines.push({ batch: batch.id, quantity: take });
    ledger.push({ invoice, batch: batch.id, change: -take, balance: batch.quantity });
    if (failAfter !== undefined && lines.length >= failAfter)
      return { ok: false, error: "Connection lost mid-sale", reached: lines, store };
  }
  if (remaining > 0) return { ok: false, error: `Insufficient stock: ${remaining} more unit(s) needed`, reached: lines, store };

  const sale: Sale = { invoice, quantity, lines };
  return { ok: true, replayed: false, sale, store: { batches, ledger, sales: { ...store.sales, [key]: sale }, nextInvoice: store.nextInvoice + 1 } };
}

export const total = (s: Store) => s.batches.reduce((a, b) => a + b.quantity, 0);
