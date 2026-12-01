import { useState } from "react";
import { Link } from "react-router-dom";
import { paleWrite } from "../pale.ts";
import { useTitle } from "../lib/useTitle.ts";

export function AdmissionPage() {
  useTitle("Admission");
  const [orderId, setOrderId] = useState("");
  const [holder, setHolder] = useState("");
  const [message, setMessage] = useState("");
  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <h1 className="text-4xl font-bold">Door check-in</h1>
      <p className="mt-3 text-sm text-white/75">Enter the order number and the name on the ticket. A mismatch stays unused.</p>
      <form className="mt-6 space-y-3" onSubmit={(event) => {
        event.preventDefault();
        paleWrite("reelvane.admission.check", { order_id: orderId.trim(), holder: holder.trim() }).then(() => {
          setMessage(`Ticket ${orderId.trim()} is used.`);
        }).catch((error: Error) => setMessage(error.message));
      }}>
        <label className="block text-sm">Order
          <input className="mt-1 w-full border border-white/20 bg-black px-3 py-2" value={orderId} onChange={(event) => setOrderId(event.target.value)} />
        </label>
        <label className="block text-sm">Holder
          <input className="mt-1 w-full border border-white/20 bg-black px-3 py-2" value={holder} onChange={(event) => setHolder(event.target.value)} />
        </label>
        <button type="submit" className="rounded-full bg-[var(--c-red)] px-5 py-2 text-sm font-bold">Check in</button>
      </form>
      {message && <p className="mt-4" role="alert">{message}</p>}
      <Link to="/account" className="mt-6 inline-block text-[var(--c-link)]">Back to orders</Link>
    </div>
  );
}
