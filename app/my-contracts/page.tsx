"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { collection, onSnapshot } from "firebase/firestore"
import { useAuth } from "@/contexts/auth-context"
import { db } from "@/lib/firebase"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { FileClock, ArrowRight, BriefcaseBusiness } from "lucide-react"

type Application = { id: string; contractId?: string; companyId?: string; contractTitle?: string; companyName?: string; status?: string; amount?: number; fees?: number; totalDebit?: number; isDemo?: boolean; createdAt?: { toDate?: () => Date } }

export default function MyContractsPage() {
  const { firebaseUser, loading: authLoading } = useAuth()
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (!firebaseUser) { if (!authLoading) setLoading(false); return }
    return onSnapshot(collection(db, "users", firebaseUser.uid, "contractApplications"), (snapshot) => {
      setApplications(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Application).sort((a, b) => (b.createdAt?.toDate?.().getTime() ?? 0) - (a.createdAt?.toDate?.().getTime() ?? 0)))
      setLoading(false)
    }, (error) => { setError(`${error.code}: ${error.message}`); setLoading(false) })
  }, [firebaseUser, authLoading])
  if (authLoading || loading) return <main className="mx-auto max-w-4xl px-4 py-12"><div className="h-56 animate-pulse rounded-3xl border bg-card" /></main>
  return <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Your account</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">My applications</h1><p className="mt-2 text-sm text-muted-foreground">Track the contract opportunities you have applied to.</p>
    {!firebaseUser ? <div className="mt-8 rounded-2xl border border-dashed p-8 text-center"><p className="font-medium">Sign in to view your applications</p><Link href="/auth/login"><Button className="mt-4">Log in</Button></Link></div> : error ? <div role="alert" className="mt-8 rounded-2xl border border-destructive/30 p-6 text-sm">Applications could not be loaded. Firestore reported: {error}</div> : applications.length === 0 ? <div className="mt-8 rounded-2xl border border-dashed p-10 text-center"><span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><BriefcaseBusiness className="size-5" /></span><h2 className="mt-4 font-semibold">No applications yet</h2><p className="mt-2 text-sm text-muted-foreground">Browse company opportunities and submit an application to see it here.</p><Link href="/markets"><Button variant="outline" className="mt-4">Explore companies <ArrowRight className="ml-2 size-4" /></Button></Link></div> : <div className="mt-7 flex flex-col gap-3">{applications.map((application) => <article key={application.id} className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-card/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><FileClock className="size-5" /></span><div><h2 className="font-medium">{application.contractTitle || "Contract application"}</h2><p className="mt-1 text-sm text-muted-foreground">{application.companyName || "Company"}</p><p className="mt-2 text-xs text-muted-foreground">{application.createdAt?.toDate?.().toLocaleDateString() || "Recently submitted"}</p>{application.totalDebit != null && <p className="mt-1 text-xs text-muted-foreground">Amount + fees: EGP {Number(application.totalDebit).toLocaleString()}</p>}{application.isDemo && <p className="mt-1 text-xs text-muted-foreground">Demo inquiry only · no funds used</p>}</div></div><div className="flex items-center justify-between gap-3 sm:justify-end"><Badge variant="outline" className="capitalize">{(application.status || "submitted").replaceAll("_", " ")}</Badge>{application.contractId && <Link href={`/contracts/${application.contractId}`}><Button variant="ghost" size="sm">Details <ArrowRight className="ml-2 size-4" /></Button></Link>}</div></article>)}</div>}
  </main>
}
