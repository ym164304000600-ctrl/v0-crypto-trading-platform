"use client"

import { useEffect, useState, type FormEvent } from "react"
import { collection, collectionGroup, doc, onSnapshot, serverTimestamp, updateDoc, type DocumentData, type DocumentReference } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Check, FileClock } from "lucide-react"

type Contract = { id: string; companyName?: string; title?: string; description?: string; type?: string; duration?: string; price?: number | null; currency?: string; requirements?: string[]; terms?: string; status?: string; isPublished?: boolean }
type Application = { id: string; companyName?: string; contractTitle?: string; userId?: string; status?: string; ref: DocumentReference<DocumentData> }
type ContractForm = { title: string; description: string; type: string; duration: string; price: string; requirements: string; terms: string }

function asForm(contract: Contract): ContractForm {
  return { title: contract.title ?? "", description: contract.description ?? "", type: contract.type ?? "Partnership", duration: contract.duration ?? "", price: contract.price == null ? "" : String(contract.price), requirements: contract.requirements?.join("\n") ?? "", terms: contract.terms ?? "" }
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
    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      setNotice("Enter a valid non-negative amount.")
      return
    }
    setSavingId(editingId)
    setNotice("")
    try {
      await updateDoc(doc(db, "contracts", editingId), { title: form.title.trim(), description: form.description.trim(), type: form.type, duration: form.duration.trim() || null, price, requirements: form.requirements.split("\n").map((line) => line.trim()).filter(Boolean), terms: form.terms.trim() || null, updatedAt: serverTimestamp() })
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
        {editingId === contract.id && form && <form onSubmit={saveContract} className="mt-4 flex flex-col gap-3 border-t border-border/60 pt-4"><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Title<Input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Description<Textarea required maxLength={2500} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><div className="grid gap-3 sm:grid-cols-3"><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Type<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground">{["Partnership", "Project", "Consulting", "Supplier", "Employment", "Other"].map((type) => <option key={type}>{type}</option>)}</select></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Duration<Input maxLength={60} value={form.duration} onChange={(event) => setForm({ ...form, duration: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Price (blank = not specified)<Input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></label></div><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Requirements (one per line)<Textarea rows={3} value={form.requirements} onChange={(event) => setForm({ ...form, requirements: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Terms<Textarea rows={3} value={form.terms} onChange={(event) => setForm({ ...form, terms: event.target.value })} /></label><div className="flex flex-wrap gap-2"><Button type="submit" size="sm" disabled={savingId === contract.id}>{savingId === contract.id ? "Saving…" : <><Check className="mr-2 size-4" />Save details</>}</Button><Button type="button" size="sm" variant="ghost" onClick={() => { setEditingId(null); setForm(null) }}>Cancel</Button></div></form>}
      </li>)}</ul> : !contractError ? <p className="mt-4 text-sm text-muted-foreground">No contract opportunities have been added.</p> : null}
    </section>
    <section className="rounded-2xl border border-border/70 bg-card/70 p-5 sm:p-6 lg:col-span-2" aria-labelledby="application-management-title">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="application-management-title" className="font-semibold">Contract applications</h2><p className="mt-1 text-xs text-muted-foreground">Review user-submitted applications and update their status.</p></div><Badge variant="outline">{applications.length} applications</Badge></div>
      {applicationError && <p role="alert" className="mt-3 text-sm text-destructive">Applications could not be loaded: {applicationError}</p>}
      {applications.length ? <ul className="mt-4 flex flex-col gap-2">{applications.map((application) => <li key={application.id} className="flex flex-col gap-3 rounded-xl border border-border/60 p-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-start gap-3"><FileClock className="mt-0.5 size-4 shrink-0 text-primary" /><div className="min-w-0"><p className="truncate text-sm font-medium">{application.contractTitle || "Contract application"}</p><p className="mt-1 truncate text-xs text-muted-foreground">{application.companyName || "Company"} · User {application.userId || "account"}</p></div></div><label className="flex items-center gap-2 text-xs text-muted-foreground"><span>Application status</span><select aria-label={`Application status for ${application.contractTitle || application.id}`} disabled={savingId === application.id} value={application.status || "submitted"} onChange={(event) => void changeApplicationStatus(application, event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground">{["submitted", "under_review", "approved", "rejected", "completed", "cancelled"].map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label></li>)}</ul> : !applicationError ? <div className="mt-4 rounded-xl border border-dashed p-6 text-sm text-muted-foreground">No applications have been submitted.</div> : null}
    </section>
    {notice && <p role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm lg:col-span-2">{notice}</p>}
  </>
}
