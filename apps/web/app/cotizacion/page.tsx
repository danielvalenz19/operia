"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { QuoteDocument } from "../../components/operations/quotes";
import { useRequest, LoadState } from "../../components/operations/shared";
import { Button } from "../../components/ui/button";

export default function PublicQuote() {
  const [token, setToken] = useState<string>();
  useEffect(() => setToken(window.location.hash.slice(1)), []);
  const address = token && /^[\w-]{43}$/.test(token) ? `/api/v1/public/quotes/${token}` : null;
  const lookup = useRequest<ComponentProps<typeof QuoteDocument>>(address);
  return <main className="shared-quote surface ops-panel">
    <h1>Cotización</h1>
    {token !== undefined && !address ? <p>El enlace de la cotización no está disponible.</p> :
      <LoadState active={!!lookup.data} error={lookup.error} retry={lookup.refresh}>
        {lookup.data && <><QuoteDocument {...lookup.data} /><Button variant="secondary" onClick={() => window.print()}>Imprimir o guardar PDF</Button></>}
      </LoadState>}
  </main>;
}
