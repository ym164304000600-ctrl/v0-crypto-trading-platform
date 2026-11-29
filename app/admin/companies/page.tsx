"use client"

import { useEffect, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { addDoc, collection, doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore"
import { getIdTokenResult } from "firebase/auth"
import { useAuth } from "@/contexts/auth-context"
import { db } from "@/lib/firebase"
import { AdminNavigation } from "@/components/admin/admin-navigation"
import { DemoCatalogSeeder } from "@/components/admin/demo-catalog-seeder"
import { CompanyDirectory } from "@/components/admin/company-directory"
import { ContractManagement } from "@/components/admin/contract-management"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Building2, BriefcaseBusiness, Plus, ShieldAlert } from "lucide-react"

type Company = { id: string; name?: string; industry?: string; status?: string }

export default function AdminCompaniesPage() {
  const router = useRouter()
  const { firebaseUser, loading } = useAuth()
  const [isAdmin, setIsAdmin] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [companies, setCompanies] = useState<Company[]>([])
  const [companyForm, setCompanyForm] = useState({ name: "", industry: "", description: "", website: "", location: "" })
  const [contractForm, setContractForm] = useState({ companyId: "", title: "", description: "", type: "Partnership", duration: "", price: "", requirements: "", terms: "" })
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let cancelled = false
    async function verifyAdmin() {
      if (!firebaseUser) { if (!loading) setAuthChecked(true); return }
      try { const token = await getIdTokenResult(firebaseUser); if (!cancelled) setIsAdmin(token.claims.admin === true) }
      catch { if (!cancelled) setIsAdmin(false) }
      finally { if (!cancelled) setAuthChecked(true) }
    }
    void verifyAdmin()
    return () => { cancelled = true }
  }, [firebaseUser, loading])
  useEffect(() => onSnapshot(collection(db, "companies"), (snapshot) => setCompanies(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Company)), (error) => setNotice(`Firestore companies read failed: ${error.code} — ${error.message}`)), [])

  async function createCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNotice(""); setSaving(true)
    try {
      const website = companyForm.website.trim()
      if (companies.some((item) => item.name?.trim().toLocaleLowerCase() === companyForm.name.trim().toLocaleLowerCase())) throw new Error("A company with this name already exists.")
      if (website && !/^https:\/\//i.test(website)) throw new Error("Use an HTTPS website address.")
      const slug = companyForm.name.trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      const industry = companyForm.industry.trim()
      const industrySlug = industry.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      await runTransaction(db, async (transaction) => {
        const categoryRef = doc(db, "companyCategories", industrySlug)
        const existingCategory = await transaction.get(categoryRef)
        if (!existingCategory.exists()) transaction.set(categoryRef, { id: industrySlug, name: industry, updatedAt: serverTimestamp() })
      })
      await addDoc(collection(db, "companies"), { ...companyForm, name: companyForm.name.trim(), industry, slug, about: companyForm.description.trim(), contractCount: 0, isDemo: false, website: website || null, status: "published", verified: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      setCompanyForm({ name: "", industry: "", description: "", website: "", location: "" }); setNotice("Company profile created.")
    } catch (error) { setNotice(error instanceof Error ? error.message : "Unable to save. Check database permissions.") }
    finally { setSaving(false) }
  }
  async function createContract(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNotice(""); setSaving(true)
    try {
      const selected = companies.find((item) => item.id === contractForm.companyId)
      if (!selected) throw new Error("Choose a company before publishing a contract.")
      const amount = contractForm.price.trim() ? Number(contractForm.price) : null
      if (amount != null && (!Number.isFinite(amount) || amount < 0)) throw new Error("Enter a valid non-negative amount.")
      await addDoc(collection(db, "contracts"), { companyId: selected.id, companyName: selected.name ?? "Company", title: contractForm.title.trim(), description: contractForm.description.trim(), type: contractForm.type, duration: contractForm.duration.trim() || null, price: amount, currency: "EGP", requirements: contractForm.requirements.split("\n").map((line) => line.trim()).filter(Boolean), terms: contractForm.terms.trim() || null, status: "open", isPublished: true, isDemo: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
      setContractForm({ companyId: "", title: "", description: "", type: "Partnership", duration: "", price: "", requirements: "", terms: "" }); setNotice("Contract opportunity published.")
    } catch (error) { setNotice(error instanceof Error ? error.message : "Unable to publish. Check database permissions.") }
    finally { setSaving(false) }
  }

  if (loading || !authChecked) return <main className="min-h-screen bg-background" />
  if (!isAdmin) return <main className="flex min-h-screen items-center justify-center px-4"><div className="max-w-md rounded-2xl border border-border/70 bg-card p-6 text-center"><ShieldAlert className="mx-auto size-8 text-destructive"/><h1 className="mt-4 text-xl font-semibold">Admin access required</h1><p className="mt-2 text-sm text-muted-foreground">This page requires a verified Firebase admin claim.</p><Button className="mt-5" variant="outline" onClick={() => router.replace("/dashboard")}>Return to workspace</Button></div></main>

  return <div className="min-h-screen bg-background"><AdminNavigation/><div className="md:ml-64"><header className="border-b border-border/70 bg-card/50 px-4 py-5 sm:px-6"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Platform administration</p><h1 className="mt-1 text-2xl font-semibold">Companies & contracts</h1><p className="mt-1 text-sm text-muted-foreground">Publish company profiles and manage opportunities.</p></header><main className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-2">
    <section className="rounded-2xl border border-border/70 bg-card/70 p-5 sm:p-6"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Building2 className="size-5"/></span><div><h2 className="font-semibold">Add a company</h2><p className="text-xs text-muted-foreground">Create a public company profile.</p></div></div><form onSubmit={createCompany} className="mt-5 flex flex-col gap-4"><label className="flex flex-col gap-2 text-sm">Company name<Input required maxLength={100} value={companyForm.name} onChange={(e)=>setCompanyForm({...companyForm,name:e.target.value})}/></label><label className="flex flex-col gap-2 text-sm">Industry<Input required maxLength={80} value={companyForm.industry} onChange={(e)=>setCompanyForm({...companyForm,industry:e.target.value})}/></label><label className="flex flex-col gap-2 text-sm">Description<Textarea required maxLength={1500} rows={4} value={companyForm.description} onChange={(e)=>setCompanyForm({...companyForm,description:e.target.value})}/></label><div className="grid gap-4 sm:grid-cols-2"><label className="flex flex-col gap-2 text-sm">Location<Input maxLength={100} value={companyForm.location} onChange={(e)=>setCompanyForm({...companyForm,location:e.target.value})}/></label><label className="flex flex-col gap-2 text-sm">Website (HTTPS)<Input type="url" placeholder="https://example.com" value={companyForm.website} onChange={(e)=>setCompanyForm({...companyForm,website:e.target.value})}/></label></div><Button disabled={saving}><Plus className="mr-2 size-4"/>Publish company</Button></form></section>
    <section className="rounded-2xl border border-border/70 bg-card/70 p-5 sm:p-6"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><BriefcaseBusiness className="size-5"/></span><div><h2 className="font-semibold">Publish an opportunity</h2><p className="text-xs text-muted-foreground">Add a contract under a listed company.</p></div></div><form onSubmit={createContract} className="mt-5 flex flex-col gap-4"><label className="flex flex-col gap-2 text-sm">Company<select required value={contractForm.companyId} onChange={(e)=>setContractForm({...contractForm,companyId:e.target.value})} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Select a company</option>{companies.filter((company) => company.status === "published").map((company)=><option key={company.id} value={company.id}>{company.name || "Company"}</option>)}</select></label><label className="flex flex-col gap-2 text-sm">Contract title<Input required maxLength={120} value={contractForm.title} onChange={(e)=>setContractForm({...contractForm,title:e.target.value})}/></label><label className="flex flex-col gap-2 text-sm">Description<Textarea required maxLength={2500} rows={4} value={contractForm.description} onChange={(e)=>setContractForm({...contractForm,description:e.target.value})}/></label><div className="grid gap-4 sm:grid-cols-3"><label className="flex flex-col gap-2 text-sm">Type<select value={contractForm.type} onChange={(e)=>setContractForm({...contractForm,type:e.target.value})} className="h-10 rounded-md border border-input bg-background px-3 text-sm">{["Partnership","Project","Consulting","Supplier","Employment","Other"].map((type)=><option key={type}>{type}</option>)}</select></label><label className="flex flex-col gap-2 text-sm">Duration<Input maxLength={60} placeholder="e.g. 3 months" value={contractForm.duration} onChange={(e)=>setContractForm({...contractForm,duration:e.target.value})}/></label><label className="flex flex-col gap-2 text-sm">Fee (EGP)<Input type="number" min="0" step="0.01" placeholder="Optional" value={contractForm.price} onChange={(e)=>setContractForm({...contractForm,price:e.target.value})}/></label></div><label className="flex flex-col gap-2 text-sm">Requirements (one per line)<Textarea rows={3} maxLength={1000} value={contractForm.requirements} onChange={(e)=>setContractForm({...contractForm,requirements:e.target.value})}/></label><label className="flex flex-col gap-2 text-sm">Terms supplied by company<Textarea rows={3} maxLength={2000} value={contractForm.terms} onChange={(e)=>setContractForm({...contractForm,terms:e.target.value})}/></label><Button disabled={saving || companies.length === 0}><Plus className="mr-2 size-4"/>Publish opportunity</Button></form></section>
    <DemoCatalogSeeder />
    <CompanyDirectory companies={companies} />
    <ContractManagement />
    {notice && <p role="status" className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm lg:col-span-2">{notice}</p>}
    <p className="text-xs leading-5 text-muted-foreground lg:col-span-2">Admin pages verify Firebase custom claims in the client for access control. Firestore Security Rules must independently enforce admin-only writes and user-scoped application access before these mutations are production-safe.</p>
  </main></div></div>
}
