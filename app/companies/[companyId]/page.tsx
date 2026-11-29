"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { collection, doc, onSnapshot, query, where } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Building2, Globe2, MapPin } from "lucide-react"

type Company = { id: string; name?: string; country?: string; industry?: string; description?: string; about?: string; businessModel?: string; benefits?: string[]; requirements?: string[]; logoUrl?: string; brandColor?: string; verified?: boolean; isDemo?: boolean; website?: string; location?: string; foundedYear?: number; status?: string }
type Contract = { id: string; companyId?: string; title?: string; description?: string; type?: string; duration?: string; price?: number; currency?: string; estimatedReturnPercent?: number; returnCategory?: string; payoutPeriod?: string; minimumParticipation?: number; maximumParticipation?: number; status?: string; isPublished?: boolean; isDemo?: boolean; verified?: boolean; documentedTerms?: boolean; documentationUrl?: string }

export default function CompanyProfilePage() {
  const params = useParams<{ companyId: string }>()
  const [company, setCompany] = useState<Company | null>(null)
  const [contracts, setContracts] = useState<Contract[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [contractError, setContractError] = useState<string | null>(null)

  useEffect(() => {
    const companyRef = doc(db, "companies", params.companyId)
    const stopCompany = onSnapshot(companyRef, (snapshot) => {
      if (!snapshot.exists() || ["draft", "archived"].includes(String(snapshot.data().status))) {
        setNotFound(true)
        setCompany(null)
      } else {
        setCompany({ id: snapshot.id, ...snapshot.data() } as Company)
        setNotFound(false)
      }
      setLoading(false)
    }, (error) => { setProfileError(`${error.code}: ${error.message}`); setLoading(false) })
    const stopContracts = onSnapshot(query(collection(db, "contracts"), where("isPublished", "==", true)), (snapshot) => {
      setContracts(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Contract).filter((item) => item.companyId === params.companyId && item.isPublished === true && item.status !== "cancelled"))
    }, (error) => setContractError(`${error.code}: ${error.message}`))
    return () => { stopCompany(); stopContracts() }
  }, [params.companyId])

  if (loading) return <main className="mx-auto max-w-5xl px-4 py-12"><div className="h-64 animate-pulse rounded-3xl border bg-card" /></main>
  if (profileError) return <main className="mx-auto max-w-3xl px-4 py-20 text-center"><div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="text-xl font-semibold">Company profile could not be loaded</h1><p className="mt-2 text-sm text-muted-foreground">Firestore reported: {profileError}</p><Link href="/markets"><Button className="mt-5" variant="outline"><ArrowLeft className="mr-2 size-4" />Back to marketplace</Button></Link></div></main>
  if (notFound || !company) return <main className="mx-auto max-w-3xl px-4 py-20 text-center"><Building2 className="mx-auto size-8 text-muted-foreground" /><h1 className="mt-4 text-2xl font-semibold">Company not found</h1><p className="mt-2 text-sm text-muted-foreground">This company profile may have been removed or is not available.</p><Link href="/markets"><Button className="mt-6" variant="outline"><ArrowLeft className="mr-2 size-4" />Back to marketplace</Button></Link></main>

  return <main className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
    <Link href="/markets" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Marketplace</Link>
    <section className="mt-6 rounded-3xl border border-border/70 bg-card/70 p-5 sm:p-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border bg-muted text-primary" style={{ color: company.brandColor ?? undefined }}>{company.logoUrl ? <img src={company.logoUrl} alt={`${company.name ?? "Company"} logo`} className="size-full object-cover" /> : <span aria-hidden="true" className="text-xl font-semibold">{(company.name ?? "Co").split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}</span>}</div>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{company.name}</h1>{company.isDemo && <Badge variant="outline">Fictional demo</Badge>}{company.verified && !company.isDemo && <Badge variant="secondary">Verified</Badge>}</div><p className="mt-2 text-sm text-muted-foreground">{company.industry || "Industry not specified"}{company.country && ` · ${company.country}`}</p><div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">{company.location && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" />{company.location}</span>}{company.website && <a className="inline-flex items-center gap-1.5 hover:text-foreground" href={company.website} target="_blank" rel="noreferrer"><Globe2 className="size-4" />Company website</a>}{company.foundedYear && <span>Founded {company.foundedYear}</span>}</div></div>
      </div>
      <div className="mt-7 border-t border-border/70 pt-6"><h2 className="font-semibold">About</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-muted-foreground">{company.description || "The company has not added a profile description yet."}</p>{company.about && <p className="mt-4 whitespace-pre-line text-sm leading-7 text-muted-foreground">{company.about}</p>}{company.businessModel && <div className="mt-5 rounded-xl bg-muted/50 p-4"><h3 className="text-sm font-medium">Business activity</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{company.businessModel}</p></div>}{(company.benefits?.length || company.requirements?.length) ? <div className="mt-5 grid gap-5 sm:grid-cols-2">{company.benefits?.length ? <div><h3 className="text-sm font-medium">Profile highlights</h3><ul className="mt-2 flex flex-col gap-2">{company.benefits.map((item) => <li key={item} className="text-sm text-muted-foreground">{item}</li>)}</ul></div> : null}{company.requirements?.length ? <div><h3 className="text-sm font-medium">Profile requirements</h3><ul className="mt-2 flex flex-col gap-2">{company.requirements.map((item) => <li key={item} className="text-sm text-muted-foreground">{item}</li>)}</ul></div> : null}</div> : null}</div>
    </section>
    <section className="mt-10"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Work together</p><h2 className="mt-2 text-xl font-semibold">Open contracts</h2></div><Badge variant="outline">{contracts.length}</Badge></div>
      {contractError && <p role="alert" className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-muted-foreground">Contract opportunities could not be loaded. Firestore reported: {contractError}</p>}
      {contracts.length ? <div className="mt-4 grid gap-3">{contracts.map((contract) => <article key={contract.id} className="rounded-2xl border border-border/70 bg-card/60 p-4 sm:p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{contract.title || "Contract opportunity"}</h3>{contract.type && <Badge variant="outline">{contract.type}</Badge>}{contract.isDemo && <Badge variant="secondary">DEMO</Badge>}</div><p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{contract.description || "Review the contract details before applying."}</p><p className="mt-3 text-xs text-muted-foreground">{contract.duration && <span>{contract.duration}</span>}{contract.duration && contract.price != null && <span> · </span>}{contract.price != null && <span>{Number(contract.price) === 0 ? "Free" : `${contract.currency || "EGP"} ${Number(contract.price).toLocaleString()}`}</span>}</p>{typeof contract.estimatedReturnPercent === "number" && (contract.isDemo || contract.verified === true && contract.documentedTerms === true && Boolean(contract.documentationUrl && /^https:\/\//i.test(contract.documentationUrl)) && company.verified === true && !company.isDemo) && <p className="mt-2 text-sm font-medium">{contract.isDemo || company.isDemo ? "Simulated return" : "Documented estimated return"}: {contract.estimatedReturnPercent}% <span className="text-xs font-normal text-muted-foreground">{contract.isDemo || company.isDemo ? "demo only · not guaranteed" : `over ${contract.duration || "contract term"}`}</span></p>}</div><Link href={`/contracts/${contract.id}`} className="shrink-0"><Button variant="outline" className="w-full sm:w-auto">View contract <ArrowRight className="ml-2 size-4" /></Button></Link></div></article>)}</div> : contractError ? null : <div className="mt-4 rounded-2xl border border-dashed p-8 text-center"><BriefcaseBusiness className="mx-auto size-6 text-muted-foreground" /><p className="mt-3 font-medium">No open contracts yet</p><p className="mt-1 text-sm text-muted-foreground">Check back later for opportunities from this company.</p></div>}
    </section>
    <p className="mt-8 text-xs leading-5 text-muted-foreground">Company profiles and contract opportunities are provided for informational purposes. Review each contract&apos;s terms directly with the company before making a commitment.</p>
  </main>
}
