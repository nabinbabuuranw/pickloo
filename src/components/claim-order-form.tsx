"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { inputClass } from "./ui";
/** Add a guest order to the signed-in account: order ID + phone + claim code. */
export function ClaimOrderForm({onClaimed}:{onClaimed?:()=>void}){
  const [open,setOpen]=useState(false); const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState(""); const [err,setErr]=useState("");
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); setBusy(true); setMsg(""); setErr("");
    const f=new FormData(e.currentTarget);
    try{
      const res=await fetch("/api/account/orders/claim",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({orderId:String(f.get("orderId")??""),phone:String(f.get("phone")??""),code:String(f.get("code")??"")})});
      const data=await res.json().catch(()=>({}));
      if(!res.ok) throw new Error(data.error??"We could not match that order. Check the order ID, phone number and code.");
      setMsg(`Order ${data.order.id} is now in your account.`); onClaimed?.();
    }catch(x){setErr(x instanceof Error?x.message:"Could not add that order.");}
    finally{setBusy(false);}
  }
  if(!open) return <button type="button" onClick={()=>setOpen(true)}
    className="inline-flex min-h-11 items-center rounded-full bg-primary-dark px-5 text-sm font-semibold text-white hover:bg-primary-darker">
    Add an order to my account</button>;
  return <form onSubmit={submit} className="mt-4 space-y-3 rounded-2xl border border-line bg-warm p-4 text-left">
    <p className="text-sm text-charcoal/70">Ordered as a guest? Enter the order ID, the phone number from the order, and the 6-digit claim code from your confirmation.</p>
    <label className="block text-sm font-semibold">Order ID<input name="orderId" required placeholder="PKL-123456" className={`${inputClass} mt-1`}/></label>
    <label className="block text-sm font-semibold">Phone number<input name="phone" required type="tel" inputMode="tel" autoComplete="tel" className={`${inputClass} mt-1`}/></label>
    <label className="block text-sm font-semibold">Claim code<input name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6 digits" className={`${inputClass} mt-1`}/></label>
    {err&&<p role="alert" className="text-sm font-semibold text-primary-dark">{err}</p>}
    {msg&&<p role="status" className="text-sm font-semibold text-secondary-dark">{msg}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center rounded-full bg-primary-dark px-5 text-sm font-semibold text-white disabled:opacity-60">{busy?"Adding…":"Add order"}</button>
      <Link href="/track-order" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold">Track an order without signing in</Link>
    </div>
  </form>;
}
