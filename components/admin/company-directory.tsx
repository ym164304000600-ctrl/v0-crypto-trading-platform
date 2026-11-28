"use client"

import { useState, type FormEvent } from "react"
import { doc, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore"
import { getDownloadURL, ref, uploadBytes } from "firebase/storage"
import { db, storage } from "@/lib/firebase"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Check, Pencil, X } from "lucide-react"

type Company = { id: string; name?: string; industry?: string; description?: string; about?: string; businessModel?: string; benefits?: string[]; requirements?: string[]; logoUrl?: string; website?: string | null; location?: string; status?: string }
type CompanyForm = { name: string; industry: string; description: string; about: string; businessModel: string; benefits: string; requirements: string; website: string; location: string }

const emptyForm: CompanyForm = { name: "", industry: "", description: "", about: "", businessModel: "", benefits: "", requirements: "", website: "", location: "" }

export function CompanyDirectory({ companies }: { companies: Company[] }) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<CompanyForm>(emptyForm)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [notice, setNotice] = useState("")

  function beginEdit(company: Company) {
    setEditingId(company.id)
    setForm({ name: company.name ?? "", industry: company.industry ?? "", description: company.description ?? "", about: company.about ?? "", businessModel: company.businessModel ?? "", benefits: company.benefits?.join("\n") ?? "", requirements: company.requirements?.join("\n") ?? "", website: company.website ?? "", location: company.location ?? "" })
    setLogoFile(null)
    setNotice("")
  }

  async function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingId) return
    const website = form.website.trim()
    if (companies.some((company) => company.id !== editingId && company.name?.trim().toLocaleLowerCase() === form.name.trim().toLocaleLowerCase())) {
      setNotice("A company with this name already exists.")
      return
    }
    if (website && !/^https:\/\//i.test(website)) {
      setNotice("Use an HTTPS website address.")
      return
    }
    if (logoFile && (!["image/png", "image/jpeg", "image/webp"].includes(logoFile.type) || logoFile.size > 5 * 1024 * 1024)) {
      setNotice("Choose a PNG, JPEG, or WebP logo under 5 MB.")
      return
    }
    setSavingId(editingId)
    setNotice("")
    try {
      let logoUrl = companies.find((company) => company.id === editingId)?.logoUrl ?? null
      if (logoFile) {
        const safeName = logoFile.name.replace(/[^a-zA-Z0-9._-]/g, "-")
        const logoRef = ref(storage, `company-logos/${editingId}/${Date.now()}-${safeName}`)
        const uploadedLogo = await uploadBytes(logoRef, logoFile, { contentType: logoFile.type })
        logoUrl = await getDownloadURL(uploadedLogo.ref)
      }
      const slug = form.name.trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      const industry = form.industry.trim()
      const industrySlug = industry.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      await runTransaction(db, async (transaction) => {
        const categoryRef = doc(db, "companyCategories", industrySlug)
        const existingCategory = await transaction.get(categoryRef)
        if (!existingCategory.exists()) transaction.set(categoryRef, { id: industrySlug, name: industry, updatedAt: serverTimestamp() })
      })
      await updateDoc(doc(db, "companies", editingId), { name: form.name.trim(), slug, industry, description: form.description.trim(), about: form.about.trim(), businessModel: form.businessModel.trim(), benefits: form.benefits.split("\n").map((item) => item.trim()).filter(Boolean), requirements: form.requirements.split("\n").map((item) => item.trim()).filter(Boolean), logoUrl, website: website || null, location: form.location.trim() || null, updatedAt: serverTimestamp() })
      setEditingId(null)
      setLogoFile(null)
      setNotice("Company profile updated.")
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The company could not be updated. Check Firestore admin write permissions.")
    } finally {
      setSavingId(null)
    }
  }

  async function setStatus(company: Company, status: string) {
    setSavingId(company.id)
    setNotice("")
    try {
      await updateDoc(doc(db, "companies", company.id), { status, updatedAt: serverTimestamp() })
      setNotice(`${company.name ?? "Company"} is now ${status}.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The listing status could not be changed. Check Firestore admin write permissions.")
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section className="rounded-2xl border border-border/70 bg-card/70 p-5 sm:p-6 lg:col-span-2" aria-labelledby="company-directory-title">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="company-directory-title" className="font-semibold">Company directory</h2><p className="mt-1 text-xs text-muted-foreground">Edit profiles or change their publication status. Archived records remain in Firestore.</p></div><Badge variant="outline">{companies.length} profiles</Badge></div>
      {companies.length ? <ul className="mt-4 flex flex-col gap-2">{companies.map((company) => <li key={company.id} className="rounded-xl border border-border/60 p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0"><p className="truncate text-sm font-medium">{company.name || "Company"}</p><p className="mt-0.5 text-xs text-muted-foreground">{company.industry || "Industry not specified"}</p></div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="flex items-center gap-2 text-xs text-muted-foreground"><span>Visibility</span><select aria-label={`Visibility for ${company.name ?? "company"}`} disabled={savingId === company.id} value={company.status || "published"} onChange={(event) => void setStatus(company, event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground"><option value="published">Published</option><option value="draft">Unpublished</option><option value="archived">Archived</option></select></label>
            {editingId !== company.id && <Button type="button" variant="outline" size="sm" onClick={() => beginEdit(company)}><Pencil className="mr-2 size-4" />Edit</Button>}
          </div>
        </div>
        {editingId === company.id && <form onSubmit={saveCompany} className="mt-4 flex flex-col gap-3 border-t border-border/60 pt-4">
          <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Company name<Input required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Industry<Input required maxLength={80} value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value })} /></label>
          <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Description<Textarea required maxLength={1500} rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Company overview<Textarea maxLength={2500} rows={3} value={form.about} onChange={(event) => setForm({ ...form, about: event.target.value })} /></label>
          <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Business activity<Textarea maxLength={1500} rows={3} value={form.businessModel} onChange={(event) => setForm({ ...form, businessModel: event.target.value })} /></label>
          <div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Profile benefits (one per line)<Textarea rows={3} value={form.benefits} onChange={(event) => setForm({ ...form, benefits: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Profile requirements (one per line)<Textarea rows={3} value={form.requirements} onChange={(event) => setForm({ ...form, requirements: event.target.value })} /></label></div>
          <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Company logo (PNG, JPEG, WebP · up to 5 MB)<Input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setLogoFile(event.currentTarget.files?.[0] ?? null)} /></label>
          <div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Location<Input maxLength={100} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label><label className="flex flex-col gap-1.5 text-xs text-muted-foreground">Website (HTTPS)<Input type="url" value={form.website} onChange={(event) => setForm({ ...form, website: event.target.value })} /></label></div>
          <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" disabled={savingId === company.id}>{savingId === company.id ? "Saving…" : <><Check className="mr-2 size-4" />Save changes</>}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}><X className="mr-2 size-4" />Cancel</Button></div>
        </form>}
      </li>)}</ul> : <p className="mt-4 text-sm text-muted-foreground">No company profiles have been added.</p>}
      {notice && <p role="status" className="mt-3 text-sm text-muted-foreground">{notice}</p>}
    </section>
  )
}
