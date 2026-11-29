"use client"

import { useState } from "react"
import { addDoc, collection } from "firebase/firestore"
import { ArrowUpRight, CheckCircle2, Clock3, ShieldCheck, Wallet2 } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { useWallet } from "@/hooks/use-wallet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PAYMENT_METHODS, calculateFee, type PaymentMethod } from "@/lib/payment-methods"
import { db } from "@/lib/firebase"

export function WithdrawForm() {
  const { user } = useAuth()
  const { wallet } = useWallet()
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod | null>(null)
  const [amount, setAmount] = useState("")
  const [formData, setFormData] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [receipt, setReceipt] = useState<{ id: string; submittedAt: Date; amount: number; methodName: string } | null>(null)
  const [error, setError] = useState("")
  const [showDialog, setShowDialog] = useState(false)
  const availableBalance = Number(wallet?.egpBalance) || 0
  const activeMethods = PAYMENT_METHODS.filter((method) => method.isActive && method.id !== "visa")
  const parsedAmount = Number(amount)
  const fee = selectedMethod && Number.isFinite(parsedAmount) && parsedAmount > 0 ? calculateFee(parsedAmount, selectedMethod) : 0

  const handleMethodSelect = (methodId: string) => {
    setSelectedMethod(activeMethods.find((method) => method.id === methodId) ?? null)
    setFormData({})
    setAmount("")
    setError("")
  }

  const validateForm = () => {
    if (!selectedMethod || !user || !wallet) {
      setError("Your wallet is still loading or your session has expired.")
      return false
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 300 || parsedAmount > 30000) {
      setError("Withdrawals must be between EGP 300 and EGP 30,000.")
      return false
    }
    if (parsedAmount < selectedMethod.minAmount || parsedAmount > selectedMethod.maxAmount) {
      setError(`This method allows EGP ${selectedMethod.minAmount.toLocaleString()}–${selectedMethod.maxAmount.toLocaleString()}.`)
      return false
    }
    if (parsedAmount + fee > availableBalance) {
      setError("The amount and fee exceed your available balance.")
      return false
    }
    for (const field of selectedMethod.fields) {
      if (field.required && !formData[field.name]?.trim()) {
        setError(`Enter ${field.label.toLowerCase()}.`)
        return false
      }
    }
    return true
  }

  const handleWithdraw = async () => {
    if (!validateForm() || !selectedMethod || !user) return
    setLoading(true)
    setError("")
    try {
      const submittedAt = new Date()
      const transaction = await addDoc(collection(db, "transactions"), {
        userId: user.uid,
        type: "withdrawal",
        amount: parsedAmount,
        currency: "EGP",
        paymentMethodId: selectedMethod.id,
        paymentMethodName: selectedMethod.name,
        formData,
        status: "pending",
        createdAt: submittedAt,
        updatedAt: submittedAt,
      })
      setReceipt({ id: transaction.id, submittedAt, amount: parsedAmount, methodName: selectedMethod.name })
      setShowDialog(false)
    } catch {
      setError("We could not save your request. Please try again.")
      setShowDialog(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="overflow-hidden rounded-3xl border-white/10 bg-[#11110f] text-white shadow-[0_24px_90px_-38px_rgba(0,0,0,0.8)]">
      <CardHeader className="border-b border-white/[0.07] bg-[radial-gradient(ellipse_at_top_right,rgba(201,164,92,0.13),transparent_55%)] px-5 py-6 sm:px-8 sm:py-8">
        <div className="mb-3 flex size-11 items-center justify-center rounded-2xl border border-[#c9a45c]/25 bg-[#c9a45c]/10 text-[#dfc27c]"><ArrowUpRight className="size-5" /></div>
        <CardTitle className="font-serif text-2xl font-medium tracking-tight sm:text-3xl">Withdraw funds</CardTitle>
        <CardDescription className="max-w-lg text-sm leading-6 text-white/55">Review your available balance and submit a withdrawal request to the existing approval flow.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-7 px-5 py-6 sm:px-8 sm:py-8">
        {receipt ? <div className="space-y-6 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full border border-emerald-400/20 bg-emerald-400/10 text-emerald-300"><CheckCircle2 className="size-7" /></div>
          <div><h3 className="text-xl font-semibold">Request submitted</h3><p className="mt-2 text-sm text-white/55">Your withdrawal is pending review. It is not complete until the backend confirms processing.</p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-left"><div className="flex items-center justify-between gap-3"><span className="text-sm text-white/55">Status</span><Badge className="gap-1.5 border border-amber-300/20 bg-amber-300/[0.08] text-amber-200 hover:bg-amber-300/[0.08]"><Clock3 className="size-3.5" />Pending</Badge></div><div className="mt-4 grid grid-cols-2 gap-4 text-sm"><div><p className="text-xs text-white/40">Amount</p><p className="mt-1 font-medium">EGP {receipt.amount.toLocaleString()}</p></div><div><p className="text-xs text-white/40">Method</p><p className="mt-1 font-medium">{receipt.methodName}</p></div><div className="col-span-2"><p className="text-xs text-white/40">Transaction ID</p><p className="mt-1 break-all font-mono text-xs text-[#dfc27c]">{receipt.id}</p></div><div className="col-span-2"><p className="text-xs text-white/40">Submitted</p><p className="mt-1">{receipt.submittedAt.toLocaleString()}</p></div></div></div>
          <Button variant="outline" className="h-11 w-full rounded-xl border-white/15 bg-white/[0.04] text-white hover:bg-white/[0.08]" onClick={() => { setReceipt(null); setSelectedMethod(null) }}>Make another request</Button>
        </div> : <>
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#c9a45c]/20 bg-gradient-to-br from-[#c9a45c]/[0.09] to-transparent p-4 sm:p-5"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl border border-[#c9a45c]/20 bg-[#c9a45c]/10 text-[#dfc27c]"><Wallet2 className="size-5" /></span><div><p className="text-xs text-white/50">Available to withdraw</p><p className="mt-1 text-xl font-semibold tabular-nums">EGP {availableBalance.toLocaleString()}</p></div></div><ShieldCheck className="size-5 text-[#dfc27c]/70" /></div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c9a45c]/15 bg-[#c9a45c]/[0.035] px-4 py-3"><span className="text-xs text-white/55">Platform withdrawal range</span><span className="text-xs font-medium tabular-nums text-[#dfc27c]">EGP 300 – 30,000</span></div>
          <section className="space-y-3"><div><h3 className="text-sm font-semibold">Payout method</h3><p className="mt-1 text-xs text-white/45">Choose from the methods configured for withdrawals.</p></div><div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">{activeMethods.map((method) => <button key={method.id} type="button" aria-pressed={selectedMethod?.id === method.id} onClick={() => handleMethodSelect(method.id)} className={`flex min-h-[78px] flex-col items-start justify-center gap-2 rounded-2xl border px-3.5 py-3 text-left transition-all ${selectedMethod?.id === method.id ? "border-[#d0b36b]/70 bg-[#c9a45c]/[0.09] text-[#dfc27c]" : "border-white/10 bg-white/[0.025] text-white hover:border-white/20"}`}><span className="text-sm font-semibold">{method.name}</span><span className="text-[10px] text-white/45">{method.settlementTime}</span></button>)}</div></section>
          {selectedMethod && <>
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-semibold">{selectedMethod.name}</p><p className="mt-1 max-w-md text-xs leading-5 text-white/50">{selectedMethod.instructions}</p></div><span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-white/60">{selectedMethod.settlementTime}</span></div><div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/[0.07] pt-3 text-xs"><div><p className="text-white/40">Limits</p><p className="mt-1 text-white/80">EGP {selectedMethod.minAmount.toLocaleString()}–{selectedMethod.maxAmount.toLocaleString()}</p></div><div><p className="text-white/40">Fee</p><p className="mt-1 text-white/80">{selectedMethod.feeType === "fixed" ? `EGP ${selectedMethod.fee}` : `${selectedMethod.fee}%`}</p></div></div></div>
            <div className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><Label htmlFor="withdraw-amount" className="text-xs text-white/65">Amount (EGP)</Label><span className="text-[11px] text-[#dfc27c]">300–30,000 EGP · method limits apply</span></div><Input id="withdraw-amount" inputMode="decimal" type="number" min={Math.max(300, selectedMethod.minAmount)} max={Math.min(30000, selectedMethod.maxAmount)} step="0.01" value={amount} onChange={(event) => { setAmount(event.target.value); setError("") }} placeholder="300.00" className="h-12 rounded-xl border-white/10 bg-white/[0.04] text-white placeholder:text-white/25 focus-visible:border-[#c9a45c]/50 focus-visible:ring-[#c9a45c]/20" /><div className="flex flex-wrap gap-2">{[300, 1000, 5000, 10000].map((preset) => <button key={preset} type="button" disabled={preset < selectedMethod.minAmount || preset > selectedMethod.maxAmount} onClick={() => { setAmount(String(preset)); setError("") }} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs tabular-nums text-white/70 transition-colors hover:border-[#c9a45c]/40 hover:text-[#efd99d] disabled:cursor-not-allowed disabled:opacity-30">{preset.toLocaleString()} EGP</button>)}</div></div>
            <div className="grid gap-4 sm:grid-cols-2">{selectedMethod.fields.map((field) => <div key={field.name} className="space-y-2"><Label htmlFor={`withdraw-${field.name}`} className="text-xs text-white/65">{field.label}{field.required && <span className="text-amber-300"> *</span>}</Label><Input id={`withdraw-${field.name}`} type={field.type === "password" ? "password" : "text"} autoComplete="off" required={field.required} placeholder={field.placeholder} value={formData[field.name] || ""} onChange={(event) => setFormData((current) => ({ ...current, [field.name]: event.target.value }))} className="h-12 rounded-xl border-white/10 bg-white/[0.04] text-white placeholder:text-white/25 focus-visible:border-[#c9a45c]/50 focus-visible:ring-[#c9a45c]/20" /></div>)}</div>
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3"><div className="flex items-center justify-between text-xs"><span className="text-white/50">Estimated processing fee</span><span className="text-white/80">EGP {fee.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></div><div className="mt-2 flex items-center justify-between text-xs"><span className="text-white/50">Total requested from balance</span><span className="font-medium text-white">EGP {(parsedAmount > 0 ? parsedAmount + fee : 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></div></div>
            {error && <Alert variant="destructive" className="border-red-400/20 bg-red-400/[0.06] text-red-200"><AlertDescription>{error}</AlertDescription></Alert>}
            <Dialog open={showDialog} onOpenChange={setShowDialog}><Button type="button" onClick={() => { if (validateForm()) setShowDialog(true) }} className="h-12 w-full rounded-xl bg-gradient-to-r from-[#c5a25b] to-[#e0c780] font-semibold text-[#17140e] shadow-[0_8px_26px_-12px_rgba(201,164,92,0.75)] hover:brightness-105">Review withdrawal</Button><DialogContent className="border-white/10 bg-[#151512] text-white sm:max-w-md"><DialogHeader><DialogTitle>Confirm withdrawal</DialogTitle><DialogDescription className="text-white/55">This creates a pending request for review. No funds are sent until your request is processed.</DialogDescription></DialogHeader><div className="space-y-4"><div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm"><div className="flex justify-between gap-3"><span className="text-white/50">Amount</span><span>EGP {parsedAmount.toLocaleString()}</span></div><div className="mt-2 flex justify-between gap-3"><span className="text-white/50">Method</span><span>{selectedMethod.name}</span></div><div className="mt-2 flex justify-between gap-3"><span className="text-white/50">Fee</span><span>EGP {fee.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></div><div className="mt-2 flex justify-between gap-3"><span className="text-white/50">Processing estimate</span><span>{selectedMethod.settlementTime}</span></div></div><Alert className="border-amber-300/15 bg-amber-300/[0.05] text-amber-100"><AlertDescription className="text-xs leading-5">Destination details will be submitted securely with your request. Verify them before confirming.</AlertDescription></Alert>{error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}<Button onClick={handleWithdraw} disabled={loading} className="h-11 w-full rounded-xl bg-gradient-to-r from-[#c5a25b] to-[#e0c780] font-semibold text-[#17140e] hover:brightness-105">{loading ? "Submitting…" : "Confirm request"}</Button></div></DialogContent></Dialog>
          </>}
        </>}
      </CardContent>
    </Card>
  )
}
