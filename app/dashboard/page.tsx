"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { collection, onSnapshot, query, where } from "firebase/firestore"
import { useAuth } from "@/contexts/auth-context"
import { Navigation } from "@/components/navigation"
import { OpportunityMarketplace } from "@/components/companies/opportunity-marketplace"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { BriefcaseBusiness, FileClock, ArrowRight, Building2 } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { db } from "@/lib/firebase"

export default function DashboardPage() {
  const { user, firebaseUser, loading } = useAuth()
  const router = useRouter()
  const [applicationCount, setApplicationCount] = useState(0)
  const [companyCount, setCompanyCount] = useState<number | null>(null)
  useEffect(() => { if (!loading && !user) router.replace("/auth/login") }, [user, loading, router])
  useEffect(() => {
    if (!firebaseUser) return
    return onSnapshot(collection(db, "users", firebaseUser.uid, "contractApplications"), (snapshot) => setApplicationCount(snapshot.size))
  }, [firebaseUser])
  useEffect(() => onSnapshot(query(collection(db, "companies"), where("status", "==", "published")), (snapshot) => setCompanyCount(snapshot.size), () => setCompanyCount(null)), [])
  if (loading || !user) return <div className="flex min-h-screen items-center justify-center"><div className="size-8 animate-spin rounded-full border-b-2 border-primary" /></div>
  return <div className="min-h-screen bg-background"><Navigation /><div className="md:ml-64"><header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur-xl"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6"><div><p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">Your workspace</p><h1 className="mt-1 text-xl font-semibold">Welcome back, {user.displayName?.split(" ")[0] || "there"}</h1></div><Badge variant="outline" className="capitalize">{user.kycStatus === "verified" ? "Account verified" : `KYC ${user.kycStatus}`}</Badge></div></header>
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8"><div className="grid gap-3 sm:grid-cols-2"><Card><CardContent className="flex items-center gap-4 p-4 sm:p-5"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Building2 className="size-5" /></span><div><p className="text-sm text-muted-foreground">Company listings</p><p className="text-xl font-semibold">{companyCount ?? "—"}</p></div><Link href="/markets" className="ml-auto"><Button variant="ghost" size="icon" aria-label="Browse companies"><ArrowRight className="size-4" /></Button></Link></CardContent></Card><Card><CardContent className="flex items-center gap-4 p-4 sm:p-5"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><FileClock className="size-5" /></span><div><p className="text-sm text-muted-foreground">Your applications</p><p className="text-xl font-semibold">{applicationCount}</p></div><Link href="/my-contracts" className="ml-auto"><Button variant="ghost" size="icon" aria-label="View applications"><ArrowRight className="size-4" /></Button></Link></CardContent></Card></div>
    <div className="mt-8"><OpportunityMarketplace compact /></div><section className="mt-8 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:flex sm:items-center sm:justify-between"><div className="flex gap-3"><BriefcaseBusiness className="mt-0.5 size-5 shrink-0 text-primary"/><div><h2 className="font-medium">Find a company to work with</h2><p className="mt-1 text-sm text-muted-foreground">Browse open contracts and follow your submissions from this workspace.</p></div></div><Link href="/markets" className="mt-4 block sm:mt-0"><Button variant="outline" className="w-full sm:w-auto">Explore marketplace <ArrowRight className="ml-2 size-4"/></Button></Link></section></main></div></div>
}
