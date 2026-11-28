"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { collection, doc, getDocs, onSnapshot, query, where, serverTimestamp, writeBatch } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Clock3, FileCheck2, MapPin } from "lucide-react"

type Contract = { id: string; companyId?: string; title?: string; description?: string; type?: string; duration?: string; location?: string; price?: number; currency?: string; status?: string; isPublished?: boolean; requirements?: string[]; terms?: string; isDemo?: boolean }
type Company = { id: string; name?: string; industry?: string; isDemo?: boolean }

export default function ContractDetailsPage() {
  const params = useParams<{ contractId: string }>()
  const router = useRouter()
  const { user, firebaseUser, loading: authLoading } = useAuth()
  const [contract, setContract] = useState<Contract | null>(null)
  const [company, setCompany] = useState<Company | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [companyLoadError, setCompanyLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [accepted, setAccepted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const stopContract = onSnapshot(doc(db, "contracts", params.contractId), (snapshot) => {
      if (!snapshot.exists()) { setContract(null); setLoading(false); return }
      const data = { id: snapshot.id, ...snapshot.data() } as Contract
      setContract(data)
      setLoading(false)
    }, (error) => { setLoadError(`${error.code}: ${error.message}`); setLoading(false) })
    return () => stopContract()
  }, [params.contractId])

  useEffect(() => {
    if (!contract?.companyId) { setCompany(null); return }
    return onSnapshot(doc(db, "companies", contract.companyId), (snapshot) => {
      setCompany(snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as Company) : null)
      setCompanyLoadError(null)
    }, (error) => setCompanyLoadError(`${error.code}: ${error.message}`))
  }, [contract?.companyId])

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    if (!firebaseUser || !contract || !accepted) return
    setSubmitting(true)
    try {
      const applications = collection(db, "users", firebaseUser.uid, "contractApplications")
      const existing = await getDocs(query(applications, where("contractId", "==", contract.id)))
      if (!existing.empty) { setSubmitted(true); return }
      const batch = writeBatch(db)
      const applicationRef = doc(applications)
      const notificationRef = doc(collection(db, "notifications"))
      batch.set(applicationRef, { contractId: contract.id, companyId: contract.companyId ?? null, contractTitle: contract.title ?? "Contract opportunity", companyName: company?.name ?? "Company", userId: firebaseUser.uid, status: "submitted", createdAt: serverTimestamp() })
      batch.set(notificationRef, { userId: firebaseUser.uid, type: "contract_application", title: "Application submitted", body: `Your application for ${contract.title ?? "a contract opportunity"} has been received.`, href: "/my-contracts", read: false, createdAt: serverTimestamp() })
      await batch.commit()
      setSubmitted(true)
    } catch (error) {
      setError(error instanceof Error ? error.message : "Application and notification writes failed. Check Firestore access rules.")
    } finally { setSubmitting(false) }
  }

  if (loading || authLoading) return <main className="mx-auto max-w-4xl px-4 py-12"><div className="h-64 animate-pulse rounded-3xl border bg-card" /></main>
  if (loadError) return <main className="mx-auto max-w-3xl px-4 py-20 text-center"><div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="text-xl font-semibold">Opportunity could not be loaded</h1><p className="mt-2 text-sm text-muted-foreground">Firestore reported: {loadError}</p><Link href="/markets"><Button className="mt-5" variant="outline"><ArrowLeft className="mr-2 size-4" />Back to marketplace</Button></Link></div></main>
  if (!contract || contract.isPublished !== true || contract.status === "cancelled") return <main className="mx-auto max-w-3xl px-4 py-20 text-center"><BriefcaseBusiness className="mx-auto size-8 text-muted-foreground" /><h1 className="mt-4 text-2xl font-semibold">Opportunity unavailable</h1><p className="mt-2 text-sm text-muted-foreground">This contract is not currently open for applications.</p><Link href="/markets"><Button className="mt-6" variant="outline"><ArrowLeft className="mr-2 size-4" />Back to marketplace</Button></Link></main>

  return <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12"><Link href={contract.companyId ? `/companies/${contract.companyId}` : "/markets"} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {company?.name || "Marketplace"}</Link>
    <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <article className="rounded-3xl border border-border/70 bg-card/75 p-5 sm:p-8"><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Contract opportunity</p>{(contract.isDemo || company?.isDemo) && <Badge variant="secondary">DEMO ONLY · NOT AN OFFER</Badge>}</div><h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{contract.title || "Contract opportunity"}</h1><Link href={contract.companyId ? `/companies/${contract.companyId}` : "/markets"} className="mt-2 inline-flex text-sm text-muted-foreground hover:text-foreground">{company?.name || "Company profile"}</Link>{companyLoadError && <p role="alert" className="mt-3 text-sm text-destructive">Company data could not be loaded: {companyLoadError}</p>}<div className="mt-5 flex flex-wrap gap-2">{contract.type && <Badge variant="outline">{contract.type}</Badge>}{contract.duration && <Badge variant="outline"><Clock3 className="mr-1 size-3" />{contract.duration}</Badge>}{contract.location && <Badge variant="outline"><MapPin className="mr-1 size-3" />{contract.location}</Badge>}</div><div className="mt-8 border-t border-border/70 pt-6"><h2 className="font-semibold">Opportunity details</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-muted-foreground">{contract.description || "No additional details were provided."}</p></div>{contract.requirements?.length ? <div className="mt-7 border-t border-border/70 pt-6"><h2 className="font-semibold">Requirements</h2><ul className="mt-3 flex flex-col gap-2">{contract.requirements.map((item, index) => <li key={`${index}-${item}`} className="flex gap-2 text-sm text-muted-foreground"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />{item}</li>)}</ul></div> : null}{contract.terms && <div className="mt-7 border-t border-border/70 pt-6"><h2 className="font-semibold">Terms provided by the company</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-muted-foreground">{contract.terms}</p></div>}</article>
      <aside className="h-fit rounded-3xl border border-border/70 bg-card/75 p-5 sm:p-6"><h2 className="text-lg font-semibold">Opportunity details</h2><div className="mt-4 rounded-xl bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Contract fee</p><p className="mt-1 text-xl font-semibold">{contract.price == null ? "Not specified" : Number(contract.price) === 0 ? "Free" : `${contract.currency || "EGP"} ${Number(contract.price).toLocaleString()}`}</p></div><p className="mt-4 text-xs leading-5 text-muted-foreground">The amount shown is provided by the company and does not represent a guaranteed return or a platform-endorsed valuation.</p>
        {!user ? <div className="mt-6"><Link href="/auth/login"><Button className="w-full">Log in to apply <ArrowRight className="ml-2 size-4" /></Button></Link><p className="mt-3 text-center text-xs text-muted-foreground">You need an account to submit an application.</p></div> : submitted ? <div role="status" className="mt-6 rounded-xl border border-primary/25 bg-primary/5 p-4"><p className="flex items-center gap-2 font-medium"><FileCheck2 className="size-4 text-primary" />Application submitted</p><p className="mt-2 text-sm text-muted-foreground">Your application is saved to your account. The company will provide next steps directly.</p><Button variant="outline" className="mt-4 w-full" onClick={() => router.push("/my-contracts")}>View my applications</Button></div> : <form onSubmit={apply} className="mt-6"><label className="flex cursor-pointer items-start gap-3 text-xs leading-5 text-muted-foreground"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.currentTarget.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" /><span>I have reviewed the opportunity details and understand that submitting an application is not a contract or a guarantee of acceptance.</span></label>{error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}<Button className="mt-4 w-full" disabled={!accepted || submitting}>{submitting ? "Submitting…" : "Submit application"}<ArrowRight className="ml-2 size-4" /></Button></form>}
      </aside>
    </div><p className="mt-6 text-xs leading-5 text-muted-foreground">Applications are expressions of interest, not binding agreements. Review all terms, verify counterparties, and seek qualified advice before entering any contract.</p>
  </main>
}
