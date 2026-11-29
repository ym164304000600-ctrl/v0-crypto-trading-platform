"use client"

import { useState } from "react"
import type React from "react"
import { addDoc, collection } from "firebase/firestore"
import { ArrowDownLeft, Check, CheckCircle2, Clock3, Copy, CreditCard, Landmark, Smartphone, WalletCards } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { db } from "@/lib/firebase"
import { DEPOSIT_RECEIVING_NUMBER, VERIFIED_DEPOSIT_METHODS } from "@/lib/payment-config"
import { cn } from "@/lib/utils"

const paymentMethods = [
  { id: "vodafone_cash", name: "Vodafone Cash", network: "Mobile wallet", icon: Smartphone, tint: "text-red-400", available: VERIFIED_DEPOSIT_METHODS.vodafone_cash },
  { id: "orange_cash", name: "Orange Cash", network: "Mobile wallet", icon: Smartphone, tint: "text-orange-400", available: VERIFIED_DEPOSIT_METHODS.orange_cash },
  { id: "instapay", name: "InstaPay", network: "Instant transfer", icon: Landmark, tint: "text-violet-300", available: VERIFIED_DEPOSIT_METHODS.instapay },
  { id: "visa", name: "Visa card", network: "Payment gateway", icon: CreditCard, tint: "text-sky-300", available: false },
  { id: "fawry", name: "Fawry", network: "Merchant code required", icon: WalletCards, tint: "text-amber-300", available: false },
] as const

export function DepositForm() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [method, setMethod] = useState<(typeof paymentMethods)[number]["id"] | null>(null)
  const [amount, setAmount] = useState("")
  const [fromNumber, setFromNumber] = useState("")
  const [reference, setReference] = useState("")
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [receipt, setReceipt] = useState<{ id: string; submittedAt: Date; methodName: string; amount: number } | null>(null)

  const selectedMethod = paymentMethods.find((item) => item.id === method)

  const copyReceivingNumber = async () => {
    try {
      await navigator.clipboard.writeText(DEPOSIT_RECEIVING_NUMBER)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
      toast({ title: "Number copied", description: "The receiving number is ready to paste." })
    } catch {
      toast({ variant: "destructive", title: "Could not copy", description: "Please copy the number manually." })
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!user || !selectedMethod || !selectedMethod.available) {
      toast({ variant: "destructive", title: "Choose an available method", description: "Select a supported manual-transfer option to continue." })
      return
    }
    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount < 700 || parsedAmount > 20000) {
      toast({ variant: "destructive", title: "Check the amount", description: "Deposits must be between EGP 700 and EGP 20,000." })
      return
    }
    if (!fromNumber.trim() || !reference.trim()) {
      toast({ variant: "destructive", title: "Complete payment details", description: "Add the sending number and transfer reference." })
      return
    }

    setLoading(true)
    try {
      const submittedAt = new Date()
      const transaction = await addDoc(collection(db, "transactions"), {
        userId: user.uid,
        type: "deposit",
        method: selectedMethod.id,
        paymentMethodId: selectedMethod.id,
        paymentMethodName: selectedMethod.name,
        amount: parsedAmount,
        currency: "EGP",
        fromNumber: fromNumber.trim(),
        reference: reference.trim(),
        status: "pending",
        verificationStatus: "manual_review",
        createdAt: submittedAt,
        updatedAt: submittedAt,
      })
      setReceipt({ id: transaction.id, submittedAt, methodName: selectedMethod.name, amount: parsedAmount })
      setAmount("")
      setFromNumber("")
      setReference("")
      toast({ title: "Request submitted", description: "Your deposit remains pending until it is independently reviewed." })
    } catch {
      toast({ variant: "destructive", title: "Request not submitted", description: "We could not save the request. Please try again." })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="overflow-hidden rounded-3xl border-white/10 bg-[#11110f] text-white shadow-[0_24px_90px_-38px_rgba(0,0,0,0.8)]">
      <CardHeader className="border-b border-white/[0.07] bg-[radial-gradient(ellipse_at_top_right,rgba(201,164,92,0.13),transparent_55%)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="mb-3 flex size-11 items-center justify-center rounded-2xl border border-[#c9a45c]/25 bg-[#c9a45c]/10 text-[#dfc27c]"><ArrowDownLeft className="size-5" /></div>
        <CardTitle className="font-serif text-2xl font-medium tracking-tight sm:text-3xl">Add funds</CardTitle>
        <CardDescription className="max-w-lg text-sm leading-6 text-white/55">Choose a transfer method, then submit the payment reference for a secure manual review.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-7 px-5 py-6 sm:px-8 sm:py-8">
        {receipt ? (
          <div className="space-y-6 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/10 text-emerald-300"><CheckCircle2 className="size-7" /></div>
            <div><h3 className="text-xl font-semibold">Request received</h3><p className="mt-2 text-sm text-white/55">This is not a payment confirmation. Funds are not credited until an authorized reviewer verifies the transfer.</p></div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-left">
              <div className="flex items-center justify-between gap-3"><span className="text-sm text-white/55">Status</span><span className="inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-3 py-1 text-xs font-medium text-amber-200"><Clock3 className="size-3.5" /> Pending review</span></div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm"><div><p className="text-xs text-white/40">Amount</p><p className="mt-1 font-medium tabular-nums">EGP {receipt.amount.toLocaleString()}</p></div><div><p className="text-xs text-white/40">Method</p><p className="mt-1 font-medium">{receipt.methodName}</p></div><div className="col-span-2"><p className="text-xs text-white/40">Transaction ID</p><p className="mt-1 break-all font-mono text-xs text-[#dfc27c]">{receipt.id}</p></div><div className="col-span-2"><p className="text-xs text-white/40">Submitted</p><p className="mt-1">{receipt.submittedAt.toLocaleString()}</p></div></div>
            </div>
            <Button variant="outline" className="h-11 w-full rounded-xl border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]" onClick={() => { setReceipt(null); setMethod(null) }}>Start another request</Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c9a45c]/20 bg-gradient-to-r from-[#c9a45c]/[0.08] to-transparent px-4 py-3.5"><div><p className="text-xs font-medium text-white/75">Deposit limits</p><p className="mt-1 text-[11px] text-white/45">Choose an amount within the supported range</p></div><p className="text-xs font-semibold tabular-nums text-[#dfc27c]">700 – 20,000 EGP</p></div>
            <section aria-labelledby="deposit-method-heading" className="space-y-3">
              <div className="flex items-end justify-between gap-3"><div><h3 id="deposit-method-heading" className="text-sm font-semibold">Select a method</h3><p className="mt-1 text-xs text-white/45">Payment methods remain locked until their provider setup is verified.</p></div><span className="text-[10px] uppercase tracking-[0.18em] text-[#c9a45c]">01 / 02</span></div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {paymentMethods.map((item) => {
                  const Icon = item.icon
                  const active = method === item.id
                  return <button key={item.id} type="button" disabled={!item.available} aria-pressed={active} aria-label={`${item.name}${item.available ? "" : ", unavailable"}`} onClick={() => setMethod(item.id)} className={cn("relative flex min-h-[104px] flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition-all duration-200", active ? "border-[#d0b36b]/70 bg-[#c9a45c]/[0.09] shadow-[0_0_24px_-12px_rgba(201,164,92,0.7)]" : "border-white/10 bg-white/[0.025] hover:border-white/20", !item.available && "cursor-not-allowed opacity-45")}>
                    <div className="flex w-full items-center justify-between"><Icon className={cn("size-5", item.tint)} />{active && <Check className="size-4 text-[#dfc27c]" />}</div>
                    <div><span className="block text-xs font-semibold leading-5">{item.name}</span><span className="block text-[10px] text-white/40">{item.available ? item.network : "Not configured"}</span></div>
                    {!item.available && <span className="absolute right-2 top-2 rounded-full bg-white/[0.07] px-2 py-0.5 text-[9px] uppercase tracking-wide text-white/50">{item.id === "visa" || item.id === "fawry" ? "Not configured" : "Verify first"}</span>}
                  </button>
                })}
              </div>
              <p className="text-[11px] leading-5 text-white/40">Vodafone Cash, Orange Cash, and InstaPay remain disabled until an administrator verifies the receiving account with each provider. Card processing and Fawry merchant details are not configured.</p>
            </section>

            {selectedMethod?.available && <>
              <section className="rounded-2xl border border-[#c9a45c]/20 bg-gradient-to-br from-[#c9a45c]/[0.09] to-transparent p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#dfc27c]/75">Send to · {selectedMethod.name}</p><p className="mt-2 font-mono text-2xl font-semibold tracking-[0.08em] sm:text-3xl">{DEPOSIT_RECEIVING_NUMBER}</p></div><Button type="button" variant="outline" size="sm" onClick={copyReceivingNumber} className="h-10 shrink-0 gap-2 rounded-xl border-[#c9a45c]/25 bg-[#c9a45c]/[0.07] px-3 text-[#dfc27c] hover:bg-[#c9a45c]/15"><Copy className="size-4" />{copied ? "Copied" : "Copy"}</Button></div>
                <p className="mt-3 text-xs leading-5 text-white/50">Confirm this recipient is registered with your selected provider before sending. Provider delivery is not automatically verified.</p>
              </section>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex items-end justify-between gap-2"><div><h3 className="text-sm font-semibold">Transfer details</h3><p className="mt-1 text-xs text-white/45">Enter the details shown on your payment receipt.</p></div><span className="text-[10px] uppercase tracking-[0.18em] text-[#c9a45c]">02 / 02</span></div>
                <div className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><Label htmlFor="deposit-amount" className="text-xs text-white/65">Amount (EGP)</Label><span className="text-[11px] text-[#dfc27c]">Min 700 · Max 20,000 EGP</span></div><Input id="deposit-amount" inputMode="decimal" type="number" min="700" max="20000" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="700.00" aria-describedby="deposit-amount-hint" className="h-12 rounded-xl border-white/10 bg-white/[0.04] text-base text-white placeholder:text-white/25 focus-visible:border-[#c9a45c]/50 focus-visible:ring-[#c9a45c]/20" /><div id="deposit-amount-hint" className="flex flex-wrap gap-2">{[700, 1500, 5000, 10000].map((preset) => <button key={preset} type="button" onClick={() => setAmount(String(preset))} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs tabular-nums text-white/70 transition-colors hover:border-[#c9a45c]/40 hover:text-[#efd99d]">{preset.toLocaleString()} EGP</button>)}</div></div>
                <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="deposit-sender" className="text-xs text-white/65">Your sending number or account</Label><Input id="deposit-sender" required value={fromNumber} onChange={(event) => setFromNumber(event.target.value)} placeholder="Number or account ID" className="h-12 rounded-xl border-white/10 bg-white/[0.04] text-white placeholder:text-white/25 focus-visible:border-[#c9a45c]/50 focus-visible:ring-[#c9a45c]/20" /></div><div className="space-y-2"><Label htmlFor="deposit-reference" className="text-xs text-white/65">Transfer reference</Label><Input id="deposit-reference" required value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Reference / confirmation code" className="h-12 rounded-xl border-white/10 bg-white/[0.04] text-white placeholder:text-white/25 focus-visible:border-[#c9a45c]/50 focus-visible:ring-[#c9a45c]/20" /></div></div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3 text-xs leading-5 text-white/50">Requests are recorded as pending. Submitting details does not confirm payment or change your wallet balance. Payment proof upload is not supported by the current workflow.</div>
                <Button type="submit" disabled={loading} className="h-12 w-full rounded-xl bg-gradient-to-r from-[#c5a25b] to-[#e0c780] font-semibold text-[#17140e] shadow-[0_8px_26px_-12px_rgba(201,164,92,0.75)] hover:brightness-105 disabled:opacity-60">{loading ? "Submitting request…" : "Submit for review"}</Button>
              </form>
            </>}
          </>
        )}
      </CardContent>
    </Card>
  )
}
