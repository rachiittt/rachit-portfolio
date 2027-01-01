"use client";
import { useMemo, useRef, useState } from "react";
import { createSale, createStore, total, type Batch, type SaleResult, type Store } from "@/lib/sim/fefo";
import { NumberField, Note, Segmented } from "./parts";

type Scenario = "sale" | "short" | "expired" | "twice" | "race" | "crash";
const SCENARIOS = [
  { id: "sale", label: "A normal sale" }, { id: "twice", label: "Pressed twice" }, { id: "race", label: "Two cashiers, one unit" },
  { id: "short", label: "Not enough stock" }, { id: "expired", label: "Expired batch" }, { id: "crash", label: "Failure half-way" },
] as const satisfies readonly { id: Scenario; label: string }[];

const EXPLAIN: Record<Scenario, string> = {
  sale: "The function locks sellable batches in expiry order and takes from the front. Batch C is untouched while older stock remains.",
  twice: "Both requests carry the same idempotency key. The second finds the first sale and returns its invoice. Stock moves once.",
  race: "Both tills ask for the last unit. FOR UPDATE makes the second wait for the first to commit, so it sees an empty shelf and is refused.",
  short: "The loop runs out of batches before it runs out of request. The exception rolls back everything it had taken.",
  expired: "Batch A passed its expiry date yesterday, so it never enters the candidate list, even though ten units are on the shelf.",
  crash: "The connection drops after the first batch was updated. The transaction never commits, so the shelf looks as if nothing happened.",
};

const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const readable = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function setup(s: Scenario): Batch[] {
  if (s === "race") return [{ id: "A", expiry: day(45), quantity: 1 }];
  return [{ id: "A", expiry: day(s === "expired" ? -1 : 45), quantity: 10 }, { id: "B", expiry: day(160), quantity: 20 }, { id: "C", expiry: day(410), quantity: 30 }];
}

interface Line { text: string; tone: "good" | "bad" | "plain" }
const describe = (r: SaleResult, who = "Sale"): Line => {
  if (!r.ok) return { tone: "bad", text: `${who} refused. ${r.error}.${r.reached.length ? ` Rolled back ${r.reached.map((l) => `${l.quantity} from ${l.batch}`).join(", ")}.` : ""}` };
  const from = r.sale.lines.map((l) => `${l.quantity} from ${l.batch}`).join(", ");
  return r.replayed ? { tone: "plain", text: `${who}: already recorded. Returned ${r.sale.invoice} again, nothing sold.` } : { tone: "good", text: `${who} complete. ${r.sale.invoice}: ${from}.` };
};

export default function PharmatrackDemo() {
  const [scenario, setScenario] = useState<Scenario>("sale");
  const [store, setStore] = useState<Store>(() => createStore(setup("sale")));
  const [quantity, setQuantity] = useState(15);
  const [log, setLog] = useState<Line[]>([]);
  const [ran, setRan] = useState(false);
  const nextKey = useRef(1);
  const today = useMemo(() => day(0), []);
  const capacity = useMemo(() => Object.fromEntries(setup(scenario).map((b) => [b.id, b.quantity])), [scenario]);

  const choose = (s: Scenario) => {
    setScenario(s);
    setStore(createStore(setup(s)));
    setQuantity(s === "short" ? 70 : s === "race" ? 1 : 15);
    setLog([]);
    setRan(false);
  };

  const sell = () => {
    const key = `demo-${nextKey.current++}`;
    if (scenario === "twice") {
      const first = createSale(store, { quantity, key, today });
      const second = createSale(first.store, { quantity, key, today });
      setStore(second.store);
      setLog([describe(first, "First press"), describe(second, "Second press")]);
    } else if (scenario === "race") {
      const one = createSale(store, { quantity, key: `${key}-till-1`, today });
      const two = createSale(one.store, { quantity, key: `${key}-till-2`, today });
      setStore(two.store);
      setLog([describe(one, "Till 1"), describe(two, "Till 2")]);
    } else {
      const r = createSale(store, { quantity, key, today, failAfter: scenario === "crash" ? 1 : undefined });
      setStore(r.store);
      setLog((l) => (scenario === "sale" ? [...l, describe(r)].slice(-4) : [describe(r)]));
    }
    setRan(true);
  };

  return (
    <div className="demo">
      <Segmented label="Situation" value={scenario} options={SCENARIOS} onChange={choose} />
      <div className="pt-demo">
        <div className="pt-shelf" aria-label="Shelf" role="group">
          {store.batches.map((b) => {
            const expired = b.expiry < today;
            const size = capacity[b.id];
            return (
              <div key={b.id} className="pt-batch" data-expired={expired}>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="title">Batch {b.id}</h3>
                  <p className="tabular-nums"><strong className="text-[1.5rem] font-[560]">{b.quantity}</strong> <span className="muted">of {size}</span></p>
                </div>
                <p className={`small ${expired ? "text-(--bad)" : "muted"}`}>{expired ? "Expired" : "Expires"} {readable(b.expiry)}</p>
                <div className="pt-units" aria-hidden="true">
                  {Array.from({ length: size }, (_, i) => <i key={i} data-sold={i < size - b.quantity} style={{ transitionDelay: `${(i % 10) * 28}ms` }} />)}
                </div>
              </div>
            );
          })}
        </div>
        <div className="pt-counter">
          <div className="flex items-end gap-3">
            <NumberField label="Units" value={quantity} min={1} max={99} disabled={scenario === "race"} onChange={setQuantity} />
            <button type="button" className="button flex-1" onClick={sell} disabled={scenario === "race" && ran}>
              {scenario === "twice" ? `Sell ${quantity}, twice` : scenario === "race" ? "Both tills sell 1" : `Sell ${quantity} ${quantity === 1 ? "unit" : "units"}`}
            </button>
            <button type="button" className="button button-quiet" onClick={() => choose(scenario)}>Reset</button>
          </div>
          <div className="demo-log" aria-live="polite">
            {log.length ? log.map((l, i) => <p key={`${i}-${l.text}`} data-tone={l.tone}>{l.text}</p>) : <p className="muted">{total(store)} {total(store) === 1 ? "unit" : "units"} on the shelf. Nothing sold yet.</p>}
          </div>
          <p>{EXPLAIN[scenario]}</p>
          <table className="demo-table">
            <caption>Stock ledger</caption>
            <thead><tr><th scope="col">Invoice</th><th scope="col">Batch</th><th scope="col">Change</th><th scope="col">Left</th></tr></thead>
            <tbody>
              {store.ledger.length ? store.ledger.slice(-5).map((e, i) => <tr key={`${e.invoice}-${i}-${e.batch}`}><td className="mono">{e.invoice}</td><td>{e.batch}</td><td className="mono">{e.change}</td><td className="mono">{e.balance}</td></tr>)
                : <tr><td colSpan={4} className="muted">Empty. Refused sales leave no trace here.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <Note>A simulation in your browser with invented stock. In PharmaTrack the same steps run inside one PostgreSQL function, create_sale, with real row locks.</Note>
    </div>
  );
}
