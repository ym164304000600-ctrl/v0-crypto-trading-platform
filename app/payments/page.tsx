"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useAuth } from "@/contexts/auth-context"
import { Navigation } from "@/components/navigation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DepositForm } from "@/components/payments/deposit-form"
import { WithdrawForm } from "@/components/payments/withdraw-form"
import { TransactionHistory } from "@/components/payments/transaction-history"
import { db } from "@/lib/firebase"
import { doc, onSnapshot } from "firebase/firestore"
import { CreditCard, ArrowDownLeft, ArrowUpRight, History, Wallet } from "lucide-react"

export default function PaymentsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const requestedTab = searchParams.get("tab")
  const defaultTab = requestedTab === "withdraw" || requestedTab === "history" ? requestedTab : "deposit"
  const [balance, setBalance] = useState(0)
  const [totalDeposits, setTotalDeposits] = useState(0)
  const [totalWithdrawals, setTotalWithdrawals] = useState(0)

  useEffect(() => {
    if (!loading && !user) {
      router.push("/auth/login")
    }
  }, [user, loading, router])

  useEffect(() => {
    if (!user) return
    const unsub = onSnapshot(doc(db, "users", user.uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data()
        setBalance(Number(data.balance) || 0)
        setTotalDeposits(Number(data.totalDeposits) || 0)
        setTotalWithdrawals(Number(data.totalWithdrawals) || 0)
      }
    })
    return () => unsub()
  }, [user])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-[#090908] text-white">
      <Navigation />

      <div className="md:ml-64">
        <header className="border-b border-white/[0.07] bg-[#090908]/85 backdrop-blur-xl">
          <div className="container mx-auto px-4 py-5 sm:py-6">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl border border-[#c9a45c]/25 bg-[#c9a45c]/10 text-[#dfc27c]"><CreditCard className="size-5" /></span>
              <div><p className="text-[10px] uppercase tracking-[0.2em] text-[#c9a45c]">Account · Treasury</p><h1 className="mt-1 font-serif text-2xl font-medium tracking-tight sm:text-3xl">Payments</h1></div>
            </div>
          </div>
        </header>

        <section className="container mx-auto px-4 pb-2 pt-6 sm:pt-8">
          <div className="relative mx-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-[#d1b36b]/20 bg-[radial-gradient(ellipse_at_top_right,rgba(219,188,112,0.18),transparent_45%),linear-gradient(135deg,#191812,#11110f_58%,#16140f)] p-5 shadow-[0_24px_70px_-42px_rgba(201,164,92,0.45)] sm:p-7">
            <div className="absolute -right-10 -top-20 size-52 rounded-full border border-[#d1b36b]/10" />
            <div className="relative flex items-start justify-between gap-4"><div><p className="text-xs font-medium tracking-wide text-white/55">Available wallet balance</p><p className="mt-3 font-serif text-3xl font-medium tabular-nums tracking-tight sm:text-4xl">{balance.toLocaleString()} <span className="font-sans text-sm text-white/50">EGP</span></p></div><Wallet className="size-6 text-[#dfc27c]" /></div>
            <div className="relative mt-7 grid grid-cols-2 gap-4 border-t border-white/10 pt-4 text-xs"><div><p className="text-white/45">Total deposits</p><p className="mt-1.5 font-semibold tabular-nums text-emerald-200">+{totalDeposits.toLocaleString()} EGP</p></div><div><p className="text-white/45">Total withdrawals</p><p className="mt-1.5 font-semibold tabular-nums text-white/80">−{totalWithdrawals.toLocaleString()} EGP</p></div></div>
          </div>
        </section>

        <main className="container mx-auto px-4 py-6 sm:py-8">
          <Tabs key={defaultTab} defaultValue={defaultTab} className="mx-auto max-w-3xl space-y-6 sm:space-y-8">
            <TabsList className="grid h-12 w-full grid-cols-3 rounded-2xl border border-white/[0.08] bg-white/[0.035] p-1">
              <TabsTrigger value="deposit" className="h-10 gap-1.5 rounded-xl text-xs text-white/55 data-[state=active]:bg-[#c9a45c]/15 data-[state=active]:text-[#efd99d] sm:gap-2 sm:text-sm"><ArrowDownLeft className="size-4" />Deposit</TabsTrigger>
              <TabsTrigger value="withdraw" className="h-10 gap-1.5 rounded-xl text-xs text-white/55 data-[state=active]:bg-[#c9a45c]/15 data-[state=active]:text-[#efd99d] sm:gap-2 sm:text-sm"><ArrowUpRight className="size-4" />Withdraw</TabsTrigger>
              <TabsTrigger value="history" className="h-10 gap-1.5 rounded-xl text-xs text-white/55 data-[state=active]:bg-[#c9a45c]/15 data-[state=active]:text-[#efd99d] sm:gap-2 sm:text-sm"><History className="size-4" />History</TabsTrigger>
            </TabsList>

            <TabsContent value="deposit" className="mt-0"><DepositForm /></TabsContent>
            <TabsContent value="withdraw" className="mt-0"><WithdrawForm /></TabsContent>
            <TabsContent value="history" className="mt-0"><TransactionHistory /></TabsContent>
          </Tabs>
        </main>
      </div>
    </div>
  )
}
