"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { doc, onSnapshot } from "firebase/firestore"
import { httpsCallable } from "firebase/functions"
import { db, functions } from "@/lib/firebase"
import { useAuth } from "@/contexts/auth-context"
import { useWallet } from "@/hooks/use-wallet"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Clock3, FileCheck2, MapPin, ShieldCheck } from "lucide-react"

type Company = { id: string; name?: string; country?: string; industry?: string; description?: string; isDemo?: boolean; verified?: boolean }
type Contract = {
  id: string; companyId?: string; title?: string; description?: string; type?: string; duration?: string; durationMonths?: number; location?: string; price?: number
  currency?: string; status?: string; isPublished?: boolean; requirements?: string[]; terms?: string; isDemo?: boolean; verified?: boolean; documentedTerms?: boolean
  minimumParticipation?: number; maximumParticipation?: number; availableAmounts?: number[]; payoutPeriod?: string; supportedPayoutPeriods?: string[]
  commissionPercent?: number; estimatedReturnPercent?: number; feeAmount?: number; conditions?: string[]; benefits?: string[]; risks?: string[]
  cancellationConditions?: string; documentationUrl?: string; periodReturnPercentages?: Record<string, number>
}
type SubmitResult = { applicationId: string; status: string; remainingBalance?: number; totalDebit?: number; alreadySubmitted: boolean }

const PLATFORM_MIN = 500
const PLATFORM_MAX = 300000
const money = (value: number) => `EGP ${value.toLocaleString("en-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function ContractDetailsPage() {
  const params = useParams<{ contractId: string }>()
  const router = useRouter()
  const { user, firebaseUser, loading: authLoading } = useAuth()
  const { wallet, loading: walletLoading } = useWallet()
  const [contract, setContract] = useState<Contract | null>(null)
  const [company, setCompany] = useState<Company | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [companyLoadError, setCompanyLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [amountInput, setAmountInput] = useState("")
  const [selectedPeriod, setSelectedPeriod] = useState("")
  const [accepted, setAccepted] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState<SubmitResult | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    if (authLoading) return
    if (!firebaseUser) { setLoading(false); setContract(null); return }
    const stopContract = onSnapshot(doc(db, "contracts", params.contractId), (snapshot) => {
      setContract(snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as Contract) : null)
      setLoading(false)
    }, (snapshotError) => { setLoadError(`${snapshotError.code}: ${snapshotError.message}`); setLoading(false) })
    return () => stopContract()
  }, [params.contractId, firebaseUser, authLoading])

  useEffect(() => {
    if (!contract?.companyId) { setCompany(null); return }
    return onSnapshot(doc(db, "companies", contract.companyId), (snapshot) => {
      setCompany(snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as Company) : null)
      setCompanyLoadError(null)
    }, (snapshotError) => setCompanyLoadError(`${snapshotError.code}: ${snapshotError.message}`))
  }, [contract?.companyId])

  const minimum = Math.max(PLATFORM_MIN, Number(contract?.minimumParticipation ?? PLATFORM_MIN))
  const maximum = Math.min(PLATFORM_MAX, Number(contract?.maximumParticipation ?? PLATFORM_MAX))
  const amount = Number(amountInput)
  const commissionPercent = Number(contract?.commissionPercent ?? 0)
  const fixedFee = Number(contract?.feeAmount ?? 0)
  const fees = useMemo(() => Math.round((amount * commissionPercent / 100 + fixedFee) * 100) / 100, [amount, commissionPercent, fixedFee])
  const debit = Math.round((amount + fees) * 100) / 100
  const balance = Number(wallet?.egpBalance ?? 0)
  const isDemo = contract?.isDemo === true || company?.isDemo === true
  const realContractVerified = contract?.verified === true && contract.documentedTerms === true && Boolean(contract.terms?.trim()) && Boolean(contract.documentationUrl && /^https:\/\//i.test(contract.documentationUrl)) && company?.verified === true && company.isDemo !== true
  const hasRate = typeof contract?.estimatedReturnPercent === "number" && (isDemo || (realContractVerified && Boolean(contract.documentationUrl)))
  const estimatedReturn = hasRate ? amount * Number(contract?.estimatedReturnPercent) / 100 : 0
  const netEstimatedReturn = estimatedReturn - fees
  const durationMonths = Math.max(1, Number(contract?.durationMonths ?? 1))
  const durationDays = durationMonths * 30
  const supportedPeriods = isDemo ? ["daily", "weekly", "monthly"] : (contract?.supportedPayoutPeriods ?? (contract?.payoutPeriod ? [contract.payoutPeriod] : [])).filter((period) => typeof contract?.periodReturnPercentages?.[period] === "number" || period === "at maturity" && hasRate)
  const documentedPeriodRate = contract?.periodReturnPercentages?.[selectedPeriod]
  const hasSelectedPeriodEstimate = isDemo || typeof documentedPeriodRate === "number" || selectedPeriod === "at maturity" && hasRate
  const simulatedPeriodEstimate = selectedPeriod === "daily" ? estimatedReturn / durationDays : selectedPeriod === "weekly" ? estimatedReturn / (durationDays / 7) : selectedPeriod === "monthly" ? estimatedReturn / durationMonths : selectedPeriod === "quarterly" ? estimatedReturn * Math.min(3, durationMonths) / durationMonths : estimatedReturn
  const selectedPeriodEstimate = !hasSelectedPeriodEstimate ? null : isDemo ? simulatedPeriodEstimate : selectedPeriod === "at maturity" ? estimatedReturn : amount * Number(documentedPeriodRate) / 100
  const validAmount = Number.isFinite(amount) && amount >= minimum && amount <= maximum
  const hasSufficientBalance = balance > 0 && balance >= debit
  const canSubmit = Boolean(firebaseUser && user && accepted && validAmount && hasSufficientBalance && !isDemo && realContractVerified && contract?.status === "open" && contract.isPublished === true)
  const numberFormatter = (value: number) => money(Number.isFinite(value) ? value : 0)

  useEffect(() => {
    if (!contract) return
    const nextMin = Math.max(PLATFORM_MIN, Number(contract.minimumParticipation ?? PLATFORM_MIN))
    setAmountInput(String(nextMin))
    setSelectedPeriod(contract.payoutPeriod ?? "monthly")
  }, [contract?.id])

  async function submitConfirmedApplication() {
    setError("")
    if (!firebaseUser || !contract || !canSubmit) return
    setSubmitting(true)
    try {
      const submitApplication = httpsCallable<{ contractId: string; amount: number; confirmed: boolean }, SubmitResult>(functions, "submitContractApplication")
      const response = await submitApplication({ contractId: contract.id, amount, confirmed: true })
      setSubmitted(response.data)
      setShowConfirmation(false)
    } catch (submitError) {
      const callableError = submitError as { code?: string; message?: string }
      setError(callableError.message || "The contract request could not be confirmed. No funds were deducted.")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || authLoading) return <main className="mx-auto max-w-4xl px-4 py-12"><div className="h-64 animate-pulse rounded-3xl border bg-card" /></main>
  if (!firebaseUser) return <main className="mx-auto max-w-3xl px-4 py-20 text-center"><BriefcaseBusiness className="mx-auto size-8 text-muted-foreground" /><h1 className="mt-4 text-2xl font-semibold">Sign in to view contract terms</h1><p className="mt-2 text-sm text-muted-foreground">Contract listings are available to authenticated marketplace members.</p><Link href="/auth/login"><Button className="mt-6">Sign in to continue <ArrowRight className="ml-2 size-4" /></Button></Link></main>
  if (loadError) return <main className="mx-auto max-w-3xl px-4 py-20 text-center"><div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="text-xl font-semibold">Opportunity could not be loaded</h1><p className="mt-2 text-sm text-muted-foreground">Firestore reported: {loadError}</p><Link href="/markets"><Button className="mt-5" variant="outline"><ArrowLeft className="mr-2 size-4" />Back to marketplace</Button></Link></div></main>
  if (!contract || contract.isPublished !== true || contract.status === "cancelled") return <main className="mx-auto max-w-3xl px-4 py-20 text-center"><BriefcaseBusiness className="mx-auto size-8 text-muted-foreground" /><h1 className="mt-4 text-2xl font-semibold">Opportunity unavailable</h1><p className="mt-2 text-sm text-muted-foreground">This contract is not currently open for applications.</p><Link href="/markets"><Button className="mt-6" variant="outline"><ArrowLeft className="mr-2 size-4" />Back to marketplace</Button></Link></main>

  return <main className="mx-auto max-w-5xl px-4 py-6 sm:py-10">
    <Link href={contract.companyId ? `/companies/${contract.companyId}` : "/markets"} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />{company?.name || "Marketplace"}</Link>
    <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <article className="rounded-3xl border border-border/70 bg-card/75 p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-2"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Contract details</p>{isDemo ? <Badge variant="outline">DEMO · SIMULATED ONLY</Badge> : realContractVerified ? <Badge variant="secondary"><ShieldCheck className="mr-1 size-3" />VERIFIED</Badge> : <Badge variant="outline">UNVERIFIED</Badge>}</div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{contract.title || "Contract opportunity"}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><span>{company?.name || "Company profile"}</span>{company?.industry && <><span aria-hidden="true">·</span><span>{company.industry}</span></>}{company?.country && <><span aria-hidden="true">·</span><span>{company.country}</span></>}</div>
        {companyLoadError && <p role="alert" className="mt-3 text-sm text-destructive">Company information could not be loaded: {companyLoadError}</p>}
        <div className="mt-4 flex flex-wrap gap-2">{contract.type && <Badge variant="outline">{contract.type}</Badge>}{contract.duration && <Badge variant="outline"><Clock3 className="mr-1 size-3" />{contract.duration}</Badge>}{contract.location && <Badge variant="outline"><MapPin className="mr-1 size-3" />{contract.location}</Badge>}<Badge variant="outline">Status: {contract.status || "not specified"}</Badge></div>
        <section className="mt-7 border-t border-border/70 pt-5"><h2 className="font-semibold">Company profile</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{company?.description || "No company profile has been provided."}</p></section>
        <section className="mt-6 border-t border-border/70 pt-5"><h2 className="font-semibold">Opportunity and terms</h2><p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{contract.description || "No additional opportunity description was provided."}</p>{contract.terms && <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">{contract.terms}</p>}{contract.documentationUrl && realContractVerified && <a className="mt-3 inline-block text-sm text-primary underline underline-offset-4" href={contract.documentationUrl} target="_blank" rel="noreferrer">View documented contract terms</a>}</section>
        <section className="mt-6 grid gap-3 border-t border-border/70 pt-5 sm:grid-cols-2"><Detail label="Minimum participation" value={numberFormatter(minimum)} /><Detail label="Maximum participation" value={numberFormatter(maximum)} /><Detail label="Available contract amounts" value={contract.availableAmounts?.map(numberFormatter).join(" · ") || `${numberFormatter(minimum)} to ${numberFormatter(maximum)}`} /><Detail label="Contract duration" value={contract.duration || "Not specified"} /><Detail label="Payout / reporting period" value={selectedPeriod || contract.payoutPeriod || "Not specified"} /><Detail label="Commission" value={`${commissionPercent}%`} /><Detail label="Fees" value={`${numberFormatter(fees)} (includes ${numberFormatter(fixedFee)} fixed fee)`} /><Detail label="Contract status" value={contract.status || "Not specified"} /></section>
        {hasRate && <section className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{isDemo ? "Simulated return estimate" : "Documented estimated return"}</h2><Badge variant={isDemo ? "outline" : "secondary"}>{isDemo ? "DEMO ONLY" : "DOCUMENTED"}</Badge></div><p className="mt-2 text-sm text-muted-foreground">Rate: {Number(contract.estimatedReturnPercent).toFixed(2)}% over the stated contract term · Estimate based on {numberFormatter(amount)}</p><dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><Detail label="Estimated gross return" value={numberFormatter(estimatedReturn)} /><Detail label="Fees and commission" value={numberFormatter(fees)} /><Detail label="Estimated net return" value={numberFormatter(netEstimatedReturn)} /><Detail label="Estimated total amount" value={numberFormatter(amount + netEstimatedReturn)} /></dl>{supportedPeriods.length > 0 && <div className="mt-4 border-t border-border/70 pt-3"><p className="text-xs font-medium text-muted-foreground">{isDemo ? "Simulated breakdown by reporting period" : "Documented payout estimates"}</p><div className="mt-2 flex flex-wrap gap-2">{supportedPeriods.map((period) => { const periodRate = contract.periodReturnPercentages?.[period]; const simulated = period === "daily" ? estimatedReturn / durationDays : period === "weekly" ? estimatedReturn / (durationDays / 7) : period === "monthly" ? estimatedReturn / durationMonths : estimatedReturn; const estimate = isDemo ? simulated : period === "at maturity" ? estimatedReturn : amount * Number(periodRate) / 100; return <Badge key={period} variant="outline">{period}: {numberFormatter(estimate)}</Badge> })}</div></div>}</section>}
        {isDemo && <p className="mt-5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm leading-6 text-muted-foreground">Demo opportunity — simulated figures only. This is not a real investment offer, verified company contract, or guaranteed return. No wallet funds can be used for a demo listing.</p>}
        {contract.conditions?.length ? <ListSection title="Conditions" items={contract.conditions} /> : null}{contract.benefits?.length ? <ListSection title="Benefits" items={contract.benefits} /> : null}{contract.requirements?.length ? <ListSection title="Requirements" items={contract.requirements} /> : null}{contract.risks?.length ? <ListSection title="Risks" items={contract.risks} /> : null}{contract.cancellationConditions && <section className="mt-6 border-t border-border/70 pt-5"><h2 className="font-semibold">Cancellation conditions</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{contract.cancellationConditions}</p></section>}
      </article>
      <aside className="h-fit rounded-3xl border border-border/70 bg-card/75 p-5 sm:p-6"><h2 className="text-lg font-semibold">Amount & estimate</h2>
        <label htmlFor="contract-amount" className="mt-4 block text-sm font-medium">Selected contract amount (EGP)</label><input id="contract-amount" type="number" inputMode="decimal" min={minimum} max={maximum} step="0.01" value={amountInput} onChange={(event) => setAmountInput(event.target.value)} className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-invalid={!validAmount} />
        <p className="mt-2 text-xs text-muted-foreground">Choose any amount from {numberFormatter(minimum)} to {numberFormatter(maximum)}. Platform limit: {numberFormatter(PLATFORM_MIN)}–{numberFormatter(PLATFORM_MAX)}.</p>
        <label htmlFor="payout-period" className="mt-4 block text-sm font-medium">Payout / reporting period</label><select id="payout-period" value={selectedPeriod} onChange={(event) => setSelectedPeriod(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground">{(contract.payoutPeriod ? [contract.payoutPeriod, ...supportedPeriods.filter((period) => period !== contract.payoutPeriod)] : supportedPeriods.length ? supportedPeriods : ["Not specified"]).map((period) => <option key={period} value={period}>{period}</option>)}</select>
        <div className="mt-5 rounded-xl bg-muted/50 p-4"><div className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">Contract amount</span><span>{numberFormatter(amount)}</span></div><div className="mt-2 flex justify-between gap-3 text-sm"><span className="text-muted-foreground">Commission + fees</span><span>{numberFormatter(fees)}</span></div>{hasRate && (hasSelectedPeriodEstimate ? <div className="mt-2 flex justify-between gap-3 text-sm"><span className="text-muted-foreground">{selectedPeriod || "Term"} estimate (gross)</span><span>{numberFormatter(selectedPeriodEstimate ?? 0)}</span></div> : <p className="mt-2 text-xs text-muted-foreground">No documented return rate is available for this payout period.</p>)}<div className="mt-3 border-t border-border/70 pt-3"><div className="flex justify-between gap-3 font-semibold"><span>Total balance required</span><span>{numberFormatter(debit)}</span></div></div></div>
        {!isDemo && user && <div className="mt-4 rounded-xl border border-border/70 p-4"><div className="flex justify-between gap-3 text-sm"><span className="text-muted-foreground">Wallet balance</span><span className="font-medium">{walletLoading ? "Loading…" : numberFormatter(balance)}</span></div>{!walletLoading && (!hasSufficientBalance || !validAmount) && <p role="alert" className="mt-3 text-sm text-destructive">{balance === 0 ? "Your wallet has no EGP balance. Add funds before applying." : !validAmount ? `Enter an amount within ${numberFormatter(minimum)}–${numberFormatter(maximum)}.` : "رصيدك الحالي غير كافي للتعاقد مع الشركة دي. برجاء شحن رصيدك أو اختيار مبلغ أقل."}</p>}{walletLoading && <p className="mt-2 text-xs text-muted-foreground">Checking available EGP balance…</p>}</div>}
        {submitted ? <div role="status" className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4"><p className="flex items-center gap-2 font-medium"><FileCheck2 className="size-4 text-primary" />{submitted.alreadySubmitted ? "Request already submitted" : "Request submitted"}</p>{submitted.totalDebit != null && <p className="mt-2 text-sm text-muted-foreground">{numberFormatter(submitted.totalDebit)} debited from your wallet. Remaining balance: {numberFormatter(submitted.remainingBalance ?? 0)}.</p>}<p className="mt-2 text-sm text-muted-foreground">Status: {submitted.status.replaceAll("_", " ")}. This is a request for review, not a completed contract.</p><Button variant="outline" className="mt-4 w-full" onClick={() => router.push("/my-contracts")}>View my requests <ArrowRight className="ml-2 size-4" /></Button></div>
          : isDemo ? <div className="mt-5 rounded-xl border border-border/70 bg-muted/40 p-4"><p className="text-sm font-medium">Simulation only</p><p className="mt-2 text-xs leading-5 text-muted-foreground">Demo records are not eligible for applications or participation. Calculator figures are illustrative only; no funds are deducted.</p></div>
          : !user ? <div className="mt-5"><Link href="/auth/login"><Button className="w-full">Sign in to continue <ArrowRight className="ml-2 size-4" /></Button></Link></div>
          : !realContractVerified ? <p className="mt-5 rounded-xl border border-border/70 p-4 text-sm text-muted-foreground">Applications are disabled until the company and documented contract terms are verified.</p>
          : <div className="mt-5">{showConfirmation ? <div className="rounded-xl border border-primary/25 bg-primary/5 p-4"><h3 className="font-semibold">Confirm contract request</h3><dl className="mt-3 flex flex-col gap-2 text-sm"><Detail label="Company" value={company?.name || "Verified company"} /><Detail label="Amount" value={numberFormatter(amount)} /><Detail label="Fees" value={numberFormatter(fees)} /><Detail label="Balance after confirmation" value={numberFormatter(balance - debit)} /><Detail label="Terms" value="See documented terms above" /></dl><label className="mt-4 flex cursor-pointer items-start gap-3 text-xs leading-5 text-muted-foreground"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.currentTarget.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" /><span>I have reviewed the documented terms, amount, fees, and understand the request remains pending review.</span></label>{error && <p role="alert" className="mt-3 text-sm text-destructive">{error} No success or funds deduction is recorded unless the secure transaction completes.</p>}<Button className="mt-4 w-full" disabled={!canSubmit || submitting || walletLoading} onClick={() => void submitConfirmedApplication()}>{submitting ? "Confirming…" : "Confirm and submit"}<ArrowRight className="ml-2 size-4" /></Button><Button className="mt-2 w-full" variant="ghost" disabled={submitting} onClick={() => setShowConfirmation(false)}>Go back</Button></div> : <><Button className="w-full" disabled={!validAmount || !hasSufficientBalance || walletLoading || contract.status !== "open"} onClick={() => { setError(""); setAccepted(false); setShowConfirmation(true) }}>Review and confirm<ArrowRight className="ml-2 size-4" /></Button><p className="mt-3 text-center text-xs leading-5 text-muted-foreground">No funds are deducted until you confirm. Final balance and limits are checked atomically on Firebase.</p></>}</div>}
      </aside>
    </div>
    <p className="mt-6 text-xs leading-5 text-muted-foreground">Only verified contracts with documented terms can accept paid participation. Demo estimates are simulated and are not offers or guaranteed returns.</p>
  </main>
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-muted/30 p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm font-medium">{value}</dd></div>
}

function ListSection({ title, items }: { title: string; items: string[] }) {
  return <section className="mt-6 border-t border-border/70 pt-5"><h2 className="font-semibold">{title}</h2><ul className="mt-3 flex flex-col gap-2">{items.map((item, index) => <li key={`${index}-${item}`} className="flex gap-2 text-sm leading-6 text-muted-foreground"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />{item}</li>)}</ul></section>
}
