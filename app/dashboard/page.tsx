"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { collection, doc, onSnapshot, query, where } from "firebase/firestore"
import { useAuth } from "@/contexts/auth-context"
import { Navigation } from "@/components/navigation"
import { OpportunityMarketplace } from "@/components/companies/opportunity-marketplace"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { db } from "@/lib/firebase"
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Bell, BriefcaseBusiness, Building2, Clock3, FileClock, Wallet } from "lucide-react"

type WalletData = { egpBalance?: number; bonusBalance?: number }
type Activity = { id: string; type?: string; status?: string; amount?: number; total?: number; title?: string; contractTitle?: string; companyName?: string; createdAt?: { toDate?: () => Date } }
type Notice = { id: string; title?: string; body?: string; read?: boolean; createdAt?: { toDate?: () => Date } }
const money = (amount: number) => `EGP ${amount.toLocaleString("en-EG", { maximumFractionDigits: 2 })}`

export default function DashboardPage() {
  const { user, firebaseUser, loading } = useAuth()
  const router = useRouter()
  const [wallet, setWallet] = useState<WalletData | null>(null)
  const [transactions, setTransactions] = useState<Activity[]>([])
  const [applications, setApplications] = useState<Activity[]>([])
  const [notices, setNotices] = useState<Notice[]>([])
  const [companyCount, setCompanyCount] = useState<number | null>(null)
  const [walletError, setWalletError] = useState("")

  useEffect(() => { if (!loading && !user) router.replace("/auth/login") }, [user, loading, router])
  useEffect(() => {
    if (!firebaseUser) return
    const stopWallet = onSnapshot(doc(db, "wallets", firebaseUser.uid), (snapshot) => {
      setWallet(snapshot.exists() ? snapshot.data() as WalletData : null)
      setWalletError("")
    }, (error) => setWalletError(error.message))
    const stopTransactions = onSnapshot(query(collection(db, "transactions"), where("userId", "==", firebaseUser.uid)), (snapshot) => {
      setTransactions(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Activity).sort((a, b) => (b.createdAt?.toDate?.().getTime() ?? 0) - (a.createdAt?.toDate?.().getTime() ?? 0)).slice(0, 5))
    })
    const stopApplications = onSnapshot(collection(db, "users", firebaseUser.uid, "contractApplications"), (snapshot) => {
      setApplications(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Activity).sort((a, b) => (b.createdAt?.toDate?.().getTime() ?? 0) - (a.createdAt?.toDate?.().getTime() ?? 0)))
    })
    const stopNotifications = onSnapshot(query(collection(db, "notifications"), where("userId", "==", firebaseUser.uid)), (snapshot) => {
      setNotices(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Notice).sort((a, b) => (b.createdAt?.toDate?.().getTime() ?? 0) - (a.createdAt?.toDate?.().getTime() ?? 0)).slice(0, 5))
    })
    return () => { stopWallet(); stopTransactions(); stopApplications(); stopNotifications() }
  }, [firebaseUser])
  useEffect(() => {
    if (!firebaseUser) { setCompanyCount(null); return }
    return onSnapshot(query(collection(db, "companies"), where("status", "==", "published")), (snapshot) => setCompanyCount(snapshot.size), () => setCompanyCount(null))
  }, [firebaseUser])

  const balance = Number(wallet?.egpBalance ?? 0)
  const pendingApplications = useMemo(() => applications.filter((application) => ["submitted", "pending", "under_review", "demo_interest"].includes(application.status ?? "")), [applications])
  const activeApplications = useMemo(() => applications.filter((application) => ["active", "approved", "accepted"].includes(application.status ?? "")), [applications])

  if (loading || !user) return <div className="flex min-h-screen items-center justify-center"><div className="size-8 animate-spin rounded-full border-b-2 border-primary" /></div>
  return <div className="min-h-screen bg-background"><Navigation /><div className="md:ml-64">
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur-xl"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6"><div><p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">Your workspace</p><h1 className="mt-1 text-xl font-semibold">Welcome back, {user.displayName?.split(" ")[0] || "there"}</h1></div><div className="flex items-center gap-2"><Badge variant="outline" className="capitalize">{user.kycStatus === "verified" ? "Account verified" : `KYC ${user.kycStatus}`}</Badge><Link href="#account-notifications" aria-label={`${notices.filter((notice) => notice.read !== true).length} unread notifications`} className="relative rounded-md p-2 hover:bg-muted"><Bell className="size-4"/>{notices.some((notice) => notice.read !== true) && <span className="absolute right-0 top-0 size-2 rounded-full bg-primary"/>}</Link></div></div></header>
    <main className="mx-auto max-w-7xl space-y-7 px-4 py-5 sm:px-6 sm:py-8">
      <section aria-labelledby="wallet-heading" className="rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/15 via-card to-card p-5 shadow-sm sm:p-7"><div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex items-center gap-2 text-sm text-muted-foreground"><Wallet className="size-4 text-primary"/><span id="wallet-heading">Wallet balance</span></div><p className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{money(balance)}</p><p className="mt-1 text-sm text-muted-foreground">Available balance · EGP wallet</p>{walletError && <p role="alert" className="mt-2 text-xs text-destructive">Wallet balance could not be loaded: {walletError}</p>}{!wallet && !walletError && <p className="mt-2 text-xs text-muted-foreground">Loading account wallet…</p>}</div><div className="grid grid-cols-2 gap-2 sm:w-auto"><Link href="/payments?tab=deposit"><Button className="w-full"><ArrowDownLeft className="mr-2 size-4"/>Deposit</Button></Link><Link href="/payments?tab=withdraw"><Button variant="outline" className="w-full"><ArrowUpRight className="mr-2 size-4"/>Withdraw</Button></Link></div></div><div className="mt-5 grid grid-cols-2 gap-3 border-t border-border/70 pt-4 sm:max-w-sm"><div><p className="text-xs text-muted-foreground">Available</p><p className="mt-1 text-sm font-semibold">{money(balance)}</p></div><div><p className="text-xs text-muted-foreground">Bonus balance</p><p className="mt-1 text-sm font-semibold">{money(Number(wallet?.bonusBalance ?? 0))}</p></div></div></section>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Summary icon={Building2} label="Companies" value={companyCount === null ? "—" : String(companyCount)} href="/markets"/><Summary icon={FileClock} label="Pending contracts" value={String(pendingApplications.length)} href="/my-contracts"/><Summary icon={BriefcaseBusiness} label="Active contracts" value={String(activeApplications.length)} href="/my-contracts"/><Summary icon={Bell} label="Unread notifications" value={String(notices.filter((notice) => notice.read !== true).length)} href="/my-contracts"/></section>
      {notices.length > 0 && <section id="account-notifications" className="rounded-2xl border border-border/70 bg-card/60 p-4 sm:p-5" aria-labelledby="notifications-heading"><div className="flex items-center gap-2"><Bell className="size-4 text-primary"/><h2 id="notifications-heading" className="font-semibold">Recent notifications</h2></div><ul className="mt-3 grid gap-2 sm:grid-cols-2">{notices.map((notice) => <li key={notice.id} className="rounded-xl bg-muted/40 p-3"><p className="text-sm font-medium">{notice.title || "Account update"}{notice.read !== true && <Badge className="ml-2" variant="secondary">New</Badge>}</p><p className="mt-1 text-sm leading-5 text-muted-foreground">{notice.body || "You have an account notification."}</p></li>)}</ul></section>}
      <section className="grid gap-4 lg:grid-cols-2"><Card><CardContent className="p-5"><div className="flex items-center justify-between"><h2 className="font-semibold">Recent account activity</h2><Link href="/payments?tab=history" className="text-xs text-primary hover:underline">All history</Link></div>{transactions.length ? <ul className="mt-4 divide-y divide-border/70">{transactions.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0"><div className="min-w-0"><p className="truncate text-sm font-medium capitalize">{(item.type || "transaction").replaceAll("_", " ")}</p><p className="mt-1 text-xs text-muted-foreground">{item.createdAt?.toDate?.().toLocaleString() ?? "Date pending"}</p></div><div className="shrink-0 text-right"><p className="text-sm font-semibold">{money(Number(item.total ?? item.amount ?? 0))}</p><Badge variant="outline" className="mt-1 capitalize">{item.status || "pending"}</Badge></div></li>)}</ul> : <p className="mt-4 rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">Your transactions will appear here.</p>}</CardContent></Card>
        <Card><CardContent className="p-5"><div className="flex items-center justify-between"><h2 className="font-semibold">Contracts & participation</h2><Link href="/my-contracts" className="text-xs text-primary hover:underline">View applications</Link></div>{applications.length ? <ul className="mt-4 divide-y divide-border/70">{applications.slice(0, 5).map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0"><div className="min-w-0"><p className="truncate text-sm font-medium">{item.contractTitle || item.title || "Contract request"}</p><p className="mt-1 truncate text-xs text-muted-foreground">{item.companyName || "Company"}</p></div><Badge variant="outline" className="shrink-0 capitalize">{(item.status || "pending").replaceAll("_", " ")}</Badge></li>)}</ul> : <p className="mt-4 rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">No contract applications yet.</p>}<Link href="/markets" className="mt-4 block"><Button variant="outline" className="w-full">Find a contract <ArrowRight className="ml-2 size-4"/></Button></Link></CardContent></Card></section>
      <section className="rounded-2xl border border-border/70 bg-card/50 p-4 sm:p-5"><div className="flex items-center gap-2"><Clock3 className="size-4 text-primary"/><h2 className="font-semibold">Account information</h2></div><div className="mt-3 grid gap-2 text-sm sm:grid-cols-3"><p><span className="text-muted-foreground">Name</span><br/>{user.displayName || "Not provided"}</p><p><span className="text-muted-foreground">Email</span><br/><span className="break-all">{user.email || "Not provided"}</span></p><p><span className="text-muted-foreground">Verification</span><br/><span className="capitalize">{user.kycStatus}</span></p></div></section>
      <div><OpportunityMarketplace compact /></div>
    </main>
  </div></div>
}

function Summary({ icon: Icon, label, value, href }: { icon: typeof Building2; label: string; value: string; href: string }) {
  return <Link href={href} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Card className="h-full transition-colors hover:border-primary/40"><CardContent className="flex items-center gap-3 p-4"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-4"/></span><div className="min-w-0"><p className="truncate text-xs text-muted-foreground">{label}</p><p className="text-xl font-semibold">{value}</p></div></CardContent></Card></Link>
}
