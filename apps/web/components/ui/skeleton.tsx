import { marca } from "../../lib/marca";

export type SkeletonKind = "list" | "table" | "overview" | "page" | "checkout" | "launch" | "line";

function Rows({ count = 4, table = false }: { count?: number; table?: boolean }) {
  return <div className={table ? "sk-grid" : "sk-list"}>
    {Array.from({ length: count }, (_, index) => <div className="sk-row" key={index}>
      <div><i /><i /></div>
      {table && <><i /><i /><i /></>}
      <i />
    </div>)}
  </div>;
}

export function Skeleton({ kind = "list", label = "Cargando…" }: { kind?: SkeletonKind; label?: string }) {
  return <div className={`skeleton sk-${kind}`} role="status" aria-label={label}>
    <div aria-hidden="true">
      {kind === "launch" && <img src={marca.logo} width="154" height="36" alt="" />}
      {kind === "line" ? <i /> : kind === "list" ? <Rows /> : kind === "table" ? <Rows count={6} table /> :
        kind === "checkout" ? <div className="sk-columns"><div><i /><Rows count={6} /></div><div><i /><i /></div></div> :
        <>
          {kind !== "overview" && <div className="sk-heading"><i /><i /></div>}
          {kind === "overview" ? <div className="sk-columns">
            <div><i /><i /><i /><Rows count={3} /></div><div><i /><Rows /></div>
            <div><i /><Rows count={1} table /></div>
          </div> : <div className="sk-pane"><i /><Rows count={5} table /></div>}
        </>}
    </div>
  </div>;
}
