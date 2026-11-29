"use client"

import { useEffect, useState, type FormEvent } from "react"
import { collection, collectionGroup, doc, onSnapshot, serverTimestamp, updateDoc, type DocumentData, type DocumentReference } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Check, FileClock } from "lucide-react"

type Contract = { id: string; companyName?: string; title?: string; description?: string; type?: string; duration?: string; price?: number | null; currency?: string; requirements?: string[]; terms?: string; status?: string; isPublished?: boolean; minimumParticipation?: number; maximumParticipation?: number; estimatedReturnPercent?: number; commissionPercent?: number; feeAmount?: number; payoutPeriod?: string; supportedPayoutPeriods?: string[]; periodReturnPercentages?: Record<string, number>; documentationUrl?: string; verified?: boolean; documentedTerms?: boolean }
type Application = { id: string; companyName?: string; contractTitle?: string; userId?: string; status?: string; ref: DocumentReference<DocumentData> }
type ContractForm = { title: string; description: string; type: string; duration: string; price: string; requirements: string; terms: string; minimumParticipation: string; maximumParticipation: string; estimatedReturnPercent: string; commissionPercent: string; feeAmount: string; payoutPeriod: string; dailyReturnPercent: string; weeklyReturnPercent: string; monthlyReturnPercent: string; quarterlyReturnPercent: string; maturityReturnPercent: string; documentationUrl: string; verified: boolean; documentedTerms: boolean }

function asForm(contract: Contract): ContractForm {
  return { title: contract.title ?? "", description: contract.description ?? "", type: contract.type ?? "Partnership", duration: contract.duration ?? "", price: contract.price == null ? "" : String(contract.price), requirements: contract.requirements?.join("\n") ?? "", terms: contract.terms ?? "", minimumParticipation: String(contract.minimumParticipation ?? 500), maximumParticipation: String(contract.maximumParticipation ?? 280000), estimatedReturnPercent: contract.estimatedReturnPercent == null ? "" : String(contract.estimatedReturnPercent), commissionPercent: String(contract.commissionPercent ?? 0), feeAmount: String(contract.feeAmount ?? 0), payoutPeriod: contract.payoutPeriod ?? "monthly", dailyReturnPercent: contract.periodReturnPercentages?.daily == null ? "" : String(contract.periodReturnPercentages.daily), weeklyReturnPercent: contract.periodReturnPercentages?.weekly == null ? "" : String(contract.periodReturnPercentages.weekly), monthlyReturnPercent: contract.periodReturnPercentages?.monthly == null ? "" : String(contract.periodReturnPercentages.monthly), quarterlyReturnPercent: contract.periodReturnPercentages?.quarterly == null ? "" : String(contract.periodReturnPercentages.quarterly), maturityReturnPercent: contract.periodReturnPercentages?.["at maturity"] == null ? "" : String(contract.periodReturnPercentages["at maturity"]), documentationUrl: contract.documentationUrl ?? "", verified: contract.verified === true, documentedTerms: contract.documentedTerms === true }
}

export function ContractManagement() {
  const [contracts, setContracts] = useState<Contract[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [contractError, setContractError] = useState("")
  const [applicationError, setApplicationError] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ContractForm | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [notice, setNotice] = useState("")

  useEffect(() => {
    const stopContracts = onSnapshot(collection(db, "contracts"), (snapshot) => setContracts(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Contract)), (error) => setContractError(`${error.code}: ${error.message}`))
    const stopApplications = onSnapshot(collectionGroup(db, "contractApplications"), (snapshot) => setApplications(snapshot.docs.map((item) => ({ id: item.id, ...item.data(), ref: item.ref }) as Application)), (error) => setApplicationError(`${error.code}: ${error.message}`))
    return () => { stopContracts(); stopApplications() }
  }, [])

  async function saveContract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingId || !form) return
    const price = form.price.trim() ? Number(form.price) : null
    const minimumParticipation = Number(form.minimumParticipation)
    const maximumParticipation = Number(form.maximumParticipation)
    const estimatedReturnPercent = form.estimatedReturnPercent.trim() ? Number(form.estimatedReturnPercent) : null
    const commissionPercent = Number(form.commissionPercent)
    const feeAmount = Number(form.feeAmount)
    const configuredPeriodInputs = [["daily", form.dailyReturnPercent], ["weekly", form.weeklyReturnPercent], ["monthly", form.monthlyReturnPercent], ["quarterly", form.quarterlyReturnPercent], ["at maturity", form.maturityReturnPercent]] as const
    const invalidPeriodRate = configuredPeriodInputs.some(([, value]) => value.trim() !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100))
    const periodReturnPercentages = Object.fromEntries(configuredPeriodInputs.filter(([, value]) => value.trim() !== "").map(([period, value]) => [period, Number(value)]))
    const supportedPayoutPeriods = [...new Set([form.payoutPeriod, ...Object.keys(periodReturnPercentages)])]
    const verifiedTermsMissingEvidence = form.verified && (!form.documentedTerms || !form.terms.trim() || !/^https:\/\//i.test(form.documentationUrl.trim()))
    if (verifiedTermsMissingEvidence || invalidPeriodRate || price !== null && (!Number.isFinite(price) || price < 0) || !Number.isFinite(minimumParticipation) || !Number.isFinite(maximumParticipation) || minimumParticipation < 500 || maximumParticipation > 280000 || maximumParticipation < minimumParticipation || estimatedReturnPercent !== null && (!Number.isFinite(estimatedReturnPercent) || estimatedReturnPercent < 0 || estimatedReturnPercent > 100) || !Number.isFinite(commissionPercent) || commissionPercent < 0 || !Number.isFinite(feeAmount) || feeAmount < 0) {
      setNotice("Check amount limits, rates, commission, fees, and HTTPS documentation for verified contracts.")
      return
    }
    setSavingId(editingId)
    setNotice("")
    try {
      await updateDoc(doc(db, "contracts", editingId), { title: form.title.trim(), description: form.description.trim(), type: form.type, duration: form.duration.trim() || null, price, minimumParticipation, maximumParticipation, estimatedReturnPercent, commissionPercent, feeAmount, payoutPeriod: form.payoutPeriod, supportedPayoutPeriods, periodReturnPercentages, documentationUrl: form.documentationUrl.trim() || null, verified: form.verified, documentedTerms: form.documentedTerms, requirements: form.requirements.split("\n").map((line) => line.trim()).filter(Boolean), terms: form.terms.trim() || null, updatedAt: serverTimestamp() })
      setEditingId(null)
      setForm(null)
      setNotice("Contract details updated.")
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Contract details could not be saved. Check Firestore admin write permissions.")
    } finally {
      setSavingId(null)
    }
  }

  async function changeContractStatus(contract: Contract, status: string) {
    setSavingId(contract.id)
    setNotice("")
    try {
      await updateDoc(doc(db, "contracts", contract.id), { status, isPublished: status === "open", updatedAt: serverTimestamp() })
      setNotice(`Opportunity is now ${status}.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Contract status could not be changed. Check Firestore admin write permissions.")
    } finally {
      setSavingId(null)
    }
  }

  async function changeApplicationStatus(application: Application, status: string) {
    setSavingId(application.id)
    setNotice("")
    try {
      await updateDoc(application.ref, { status, updatedAt: serverTimestamp() })
      setNotice(`Application status changed to ${status.replaceAll("_", " ")}.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Application status could not be changed. Check Firestore admin write permissions.")
    } finally {
      setSavingId(null)
    }
  }

  return <>
    <section className="rounded-2xl border border-border/70 bg-card/70 p-5 sm:p-6 lg:col-span-2" aria-labelledby="contract-management-title">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="contract-management-title" className="font-semibold">Contract management</h2><p className="mt-1 text-xs text-muted-foreground">Edit opportunity terms and open, pause, or cancel listings.</p></div><Badge variant="outline">{contracts.length} opportunities</Badge></div>
      {contractError && <p role="alert" className="mt-3 text-sm text-destructive">Contracts could not be loaded: {contractError}</p>}
      {contracts.length ? <ul className="mt-4 flex flex-col gap-3">{contracts.map((contract) => <li key={contract.id} className="rounded-xl border border-border/60 p-3 sm:p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="truncate text-sm font-medium">{contract.title || "Contract opportunity"}</p><p className="mt-1 text-xs text-muted-foreground">{contract.companyName || "Company"}</p></div><div className="flex flex-wrap items-center gap-2"><Badge variant={contract.status === "open" ? "secondary" : "outline"}>{contract.status || "unknown"}</Badge><label className="sr-only" htmlFor={`contract-status-${contract.id}`}>Status for {contract.title || "contract"}</label><select id={`contract-status-${contract.id}`} disabled={savingId === contract.id} value={contract.status === "cancelled" ? "cancelled" : contract.isPublished === false ? "paused" : "open"} onChange={(event) => void changeContractStatus(contract, event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm"><option value="open">Open</option><option value="paused">Paused</option><option value="cancelled">Cancelled</option></select><Button type="button" variant="outline" size="sm" onClick={() => { setEditingId(contract.id); setForm(asForm(contract)); setNotice("") }}>Edit</Button></div></div>
        {editingId === contract.id && form && <form onSubmit={saveContract} className="mt-4 flex flex-col gap-3 border-t border-border/60 pt-4"><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Title<Input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Description<Textarea required maxLength={2500} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><div className="grid gap-3 sm:grid-cols-3"><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Type<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground">{["Partnership", "Project", "Consulting", "Supplier", "Employment", "Other"].map((type) => <option key={type}>{type}</option>)}</select></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Duration<Input maxLength={60} value={form.duration} onChange={(event) => setForm({ ...form, duration: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Reference amount<Input type="number" min="500" max="280000" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></label></div><div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Minimum participation (EGP)<Input type="number" min="500" max="280000" step="0.01" value={form.minimumParticipation} onChange={(event) => setForm({ ...form, minimumParticipation: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Maximum participation (EGP)<Input type="number" min="500" max="280000" step="0.01" value={form.maximumParticipation} onChange={(event) => setForm({ ...form, maximumParticipation: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Documented estimated return (%)<Input type="number" min="0" max="100" step="0.01" value={form.estimatedReturnPercent} onChange={(event) => setForm({ ...form, estimatedReturnPercent: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Commission (%)<Input type="number" min="0" step="0.01" value={form.commissionPercent} onChange={(event) => setForm({ ...form, commissionPercent: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Fixed fee (EGP)<Input type="number" min="0" step="0.01" value={form.feeAmount} onChange={(event) => setForm({ ...form, feeAmount: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Payout / reporting period<select value={form.payoutPeriod} onChange={(event) => setForm({ ...form, payoutPeriod: event.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground">{["daily", "weekly", "monthly", "quarterly", "at maturity"].map((period) => <option key={period}>{period}</option>)}</select></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Daily documented return (%)<Input type="number" min="0" max="100" step="0.01" value={form.dailyReturnPercent} onChange={(event) => setForm({ ...form, dailyReturnPercent: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Weekly documented return (%)<Input type="number" min="0" max="100" step="0.01" value={form.weeklyReturnPercent} onChange={(event) => setForm({ ...form, weeklyReturnPercent: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Monthly documented return (%)<Input type="number" min="0" max="100" step="0.01" value={form.monthlyReturnPercent} onChange={(event) => setForm({ ...form, monthlyReturnPercent: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Quarterly documented return (%)<Input type="number" min="0" max="100" step="0.01" value={form.quarterlyReturnPercent} onChange={(event) => setForm({ ...form, quarterlyReturnPercent: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">At-maturity documented return (%)<Input type="number" min="0" max="100" step="0.01" value={form.maturityReturnPercent} onChange={(event) => setForm({ ...form, maturityReturnPercent: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground sm:col-span-2">Documentation URL<Input type="url" value={form.documentationUrl} onChange={(event) => setForm({ ...form, documentationUrl: event.target.value })} /></label></div><div className="flex flex-wrap gap-4 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={form.verified} onChange={(event) => setForm({ ...form, verified: event.target.checked })} />Verified contract</label><label className="flex items-center gap-2"><input type="checkbox" checked={form.documentedTerms} onChange={(event) => setForm({ ...form, documentedTerms: event.target.checked })} />Terms documented and approved</label></div><p className="text-xs leading-5 text-muted-foreground">Only mark a real contract verified after independently reviewing its documents. Never enter demo values as actual terms.</p><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Requirements (one per line)<Textarea rows={3} value={form.requirements} onChange={(event) => setForm({ ...form, requirements: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Terms<Textarea rows={3} value={form.terms} onChange={(event) => setForm({ ...form, terms: event.target.value })} /></label><div className="flex flex-wrap gap-2"><Button type="submit" size="sm" disabled={savingId === contract.id}>{savingId === contract.id ? "Saving…" : <><Check className="mr-2 size-4" />Save details</>}</Button><Button type="button" size="sm" variant="ghost" onClick={() => { setEditingId(null); setForm(null) }}>Cancel</Button></div></form>}
      </li>)}</ul> : !contractError ? <p className="mt-4 text-sm text-muted-foreground">No contract opportunities have been added.</p> : null}
    </section>
    <section className="rounded-2xl border border-border/70 bg-card/70 p-5 sm:p-6 lg:col-span-2" aria-labelledby="application-management-title">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="application-management-title" className="font-semibold">Contract applications</h2><p className="mt-1 text-xs text-muted-foreground">Review user-submitted applications and update their status.</p></div><Badge variant="outline">{applications.length} applications</Badge></div>
      {applicationError && <p role="alert" className="mt-3 text-sm text-destructive">Applications could not be loaded: {applicationError}</p>}
      {applications.length ? <ul className="mt-4 flex flex-col gap-2">{applications.map((application) => <li key={application.id} className="flex flex-col gap-3 rounded-xl border border-border/60 p-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-start gap-3"><FileClock className="mt-0.5 size-4 shrink-0 text-primary" /><div className="min-w-0"><p className="truncate text-sm font-medium">{application.contractTitle || "Contract application"}</p><p className="mt-1 truncate text-xs text-muted-foreground">{application.companyName || "Company"} · User {application.userId || "account"}</p></div></div><label className="flex items-center gap-2 text-xs text-muted-foreground"><span>Application status</span><select aria-label={`Application status for ${application.contractTitle || application.id}`} disabled={savingId === application.id} value={application.status || "submitted"} onChange={(event) => void changeApplicationStatus(application, event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground">{["submitted", "demo_interest", "under_review", "approved", "rejected", "cancelled"].map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label></li>)}</ul> : !applicationError ? <div className="mt-4 rounded-xl border border-dashed p-6 text-sm text-muted-foreground">No applications have been submitted.</div> : null}
    </section>
    {notice && <p role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm lg:col-span-2">{notice}</p>}
  </>
}
