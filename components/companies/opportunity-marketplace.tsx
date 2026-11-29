"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { collection, onSnapshot, query, where } from "firebase/firestore"
import { db } from "@/lib/firebase"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ArrowDownUp, ArrowRight, Building2, BriefcaseBusiness, Search, SlidersHorizontal } from "lucide-react"
import { companyIndustries } from "@/lib/demo-company-catalog"
import { useAuth } from "@/contexts/auth-context"

type Company = {
  id: string
  name?: string
  industry?: string
  country?: string
  description?: string
  logoUrl?: string
  brandColor?: string
  verified?: boolean
  status?: string
  isDemo?: boolean
  createdAt?: { toDate?: () => Date }
}
type Contract = {
  id: string
  companyId?: string
  title?: string
  category?: string
  type?: string
  duration?: string
  price?: number | null
  currency?: string
  minimumParticipation?: number
  estimatedReturnPercent?: number
  returnCategory?: "low" | "medium" | "high"
  isDemo?: boolean
  verified?: boolean
  documentedTerms?: boolean
  documentationUrl?: string
  status?: string
  isPublished?: boolean
}

export function OpportunityMarketplace({ compact = false }: { compact?: boolean }) {
  const { firebaseUser, loading: authLoading } = useAuth()
  const [companies, setCompanies] = useState<Company[]>([])
  const [contracts, setContracts] = useState<Contract[]>([])
  const [availableCategories, setAvailableCategories] = useState<string[]>(companyIndustries)
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("All industries")
  const [countryFilter, setCountryFilter] = useState("all")
  const [page, setPage] = useState(1)
  const [priceFilter, setPriceFilter] = useState("all")
  const [contractType, setContractType] = useState("all")
  const [returnCategoryFilter, setReturnCategoryFilter] = useState("all")
  const [sort, setSort] = useState("newest")
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (authLoading) {
      setLoading(true)
      return
    }
    if (!firebaseUser) {
      setCompanies([])
      setContracts([])
      setLoadError(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setLoadError(null)
    let companiesReady = false
    let contractsReady = false
    const finishLoading = () => {
      if (companiesReady && contractsReady) setLoading(false)
    }
    const fail = (source: string) => (error: Error & { code?: string }) => {
      setLoadError((current) => `${current ? `${current} | ` : ""}${source}: ${error.code ?? "firestore/error"} — ${error.message}`)
      setLoading(false)
    }
    const stopCompanies = onSnapshot(query(collection(db, "companies"), where("status", "==", "published")), (snapshot) => {
      const publishedCompanies = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Company).filter((company) => company.status !== "draft" && company.status !== "archived")
      setCompanies(publishedCompanies)
      const storedIndustries = publishedCompanies.map((company) => company.industry).filter((industry): industry is string => typeof industry === "string" && industry.trim().length > 0)
      setAvailableCategories([...new Set([...companyIndustries, ...storedIndustries])].sort((a, b) => a.localeCompare(b)))
      companiesReady = true
      finishLoading()
    }, fail("companies"))
    const stopContracts = onSnapshot(query(collection(db, "contracts"), where("isPublished", "==", true)), (snapshot) => {
      setContracts(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Contract).filter((contract) => contract.isPublished === true && contract.status !== "cancelled"))
      contractsReady = true
      finishLoading()
    }, fail("contracts"))
    return () => {
      stopCompanies()
      stopContracts()
    }
  }, [firebaseUser, authLoading])

  const visibleCompanies = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = companies.filter((company) => {
      const companyContracts = contracts.filter((contract) => contract.companyId === company.id)
      const matchingContracts = companyContracts.filter((contract) => {
        const matchesPrice = priceFilter === "all" || (contract.price != null && (priceFilter === "free" ? Number(contract.price) === 0 : Number(contract.price) > 0))
        const matchesType = contractType === "all" || contract.type === contractType
        const matchesReturn = returnCategoryFilter === "all" || contract.returnCategory === returnCategoryFilter
        return matchesPrice && matchesType && matchesReturn
      })
      const matchesContractFilters = priceFilter === "all" && contractType === "all" && returnCategoryFilter === "all" || matchingContracts.length > 0
      return (!query || `${company.name ?? ""} ${company.industry ?? ""} ${company.description ?? ""}`.toLowerCase().includes(query))
        && (category === "All industries" || company.industry === category)
        && (countryFilter === "all" || (countryFilter === "egypt" ? (company.country ?? "").toLowerCase() === "egypt" : (company.country ?? "").toLowerCase() !== "egypt"))
        && matchesContractFilters
    })
    if (sort === "opportunities") list.sort((a, b) => contracts.filter((c) => c.companyId === b.id).length - contracts.filter((c) => c.companyId === a.id).length)
    if (sort === "newest") list.sort((a, b) => (b.createdAt?.toDate?.().getTime() ?? 0) - (a.createdAt?.toDate?.().getTime() ?? 0))
    if (sort === "name") list.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""))
    return compact ? list.slice(0, 3) : list
  }, [companies, contracts, search, category, countryFilter, priceFilter, contractType, returnCategoryFilter, sort, compact])
  const pageCount = Math.max(1, Math.ceil(visibleCompanies.length / 24))
  const pageCompanies = compact ? visibleCompanies : visibleCompanies.slice((page - 1) * 24, page * 24)
  useEffect(() => setPage(1), [search, category, countryFilter, priceFilter, contractType, returnCategoryFilter, sort])
  const categories = useMemo(() => ["All industries", ...availableCategories], [availableCategories])

  return (
    <section aria-labelledby="marketplace-title" className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">The marketplace</p>
          <h2 id="marketplace-title" className="mt-2 text-2xl font-semibold tracking-tight">Companies worth building with</h2>
          <p className="mt-1 text-sm text-muted-foreground">Explore current business partnerships and contract opportunities.</p>
        </div>
        {compact && <Link href="/markets"><Button variant="outline" size="sm">View all <ArrowRight className="ml-2 size-4" /></Button></Link>}
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border/70 bg-card/60 p-3 sm:grid-cols-4 sm:p-4">
        <label className="relative col-span-2 block">
          <span className="sr-only">Search companies and industries</span>
          <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search companies or industries" className="pl-9" />
        </label>
        <label>
          <span className="sr-only">Filter by industry</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Filter by company location</span>
          <select value={countryFilter} onChange={(event) => setCountryFilter(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="all">All countries</option><option value="egypt">Egyptian companies</option><option value="international">International companies</option>
          </select>
        </label>
        <label className="relative">
          <span className="sr-only">Filter by contract cost</span>
          <SlidersHorizontal aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <select value={priceFilter} onChange={(event) => setPriceFilter(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="all">Any price</option>
            <option value="free">Free opportunities</option>
            <option value="paid">Paid opportunities</option>
          </select>
        </label>
        <label className="col-span-2 sm:col-span-1">
          <span className="sr-only">Filter by opportunity type</span>
          <select value={contractType} onChange={(event) => setContractType(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="all">Any contract</option>
            {[...new Set(contracts.map((contract) => contract.type).filter((type): type is string => Boolean(type)))].sort().map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label className="col-span-2 sm:col-span-1">
          <span className="sr-only">Filter by simulated return category</span>
          <select value={returnCategoryFilter} onChange={(event) => setReturnCategoryFilter(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="all">Any return estimate</option><option value="low">Low simulated return</option><option value="medium">Medium simulated return</option><option value="high">High simulated return</option>
          </select>
        </label>
      </div>
      {!compact && !loading && !authLoading && firebaseUser && !loadError && <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground"><span>Showing {visibleCompanies.length ? (page - 1) * 24 + 1 : 0}–{Math.min(page * 24, visibleCompanies.length)} of {visibleCompanies.length} matching · {companies.length} total</span><label className="flex items-center gap-2"><ArrowDownUp aria-hidden="true" className="size-4" /><span className="sr-only">Sort companies</span><select value={sort} onChange={(event) => setSort(event.target.value)} className="max-w-36 bg-transparent text-foreground"><option value="newest">Newest</option><option value="opportunities">Most opportunities</option><option value="name">Company name</option></select></label></div>}

      {loading || authLoading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading companies">{[0, 1, 2].slice(0, compact ? 3 : 3).map((item) => <div key={item} className="h-56 animate-pulse rounded-2xl border border-border/60 bg-card/60" />)}</div>
        : !firebaseUser ? <div className="rounded-2xl border border-dashed border-border p-8 text-center sm:p-10"><span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Building2 className="size-5" /></span><h3 className="mt-4 font-semibold">Sign in to browse companies</h3><p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Company listings are read using your authenticated Firebase account and its existing Firestore permissions.</p><Link href="/auth/login"><Button className="mt-4">Sign in to continue</Button></Link></div>
        : loadError ? <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center sm:p-8"><p className="font-medium">Company listings could not be loaded.</p><p className="mt-1 text-sm text-muted-foreground">Firestore reported: {loadError}</p><Button className="mt-4" variant="outline" onClick={() => window.location.reload()}>Retry connection</Button></div>
        : visibleCompanies.length === 0 ? <div className="rounded-2xl border border-dashed border-border p-10 text-center"><span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Building2 className="size-5" /></span><h3 className="mt-4 font-semibold">{companies.length ? "No companies match those filters" : "New opportunities are on the way"}</h3><p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{companies.length ? "Try a different search or clear your filters." : "Published company profiles and contract listings will appear here when they are added by the platform team."}</p>{companies.length > 0 && <Button className="mt-4" variant="outline" onClick={() => { setSearch(""); setCategory("All industries"); setCountryFilter("all"); setPriceFilter("all"); setContractType("all"); setReturnCategoryFilter("all") }}>Clear filters</Button>}</div>
        : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{pageCompanies.map((company) => {
          const available = contracts.filter((contract) => contract.companyId === company.id)
          const freeCount = available.filter((contract) => contract.price != null && Number(contract.price) === 0).length
          const paidCount = available.filter((contract) => contract.price != null && Number(contract.price) > 0).length
          const displayedRates = available.filter((contract) => contract.isDemo === true || (contract.verified === true && contract.documentedTerms === true && Boolean(contract.documentationUrl && /^https:\/\//i.test(contract.documentationUrl)) && company.verified === true && !company.isDemo)).map((contract) => contract.estimatedReturnPercent).filter((rate): rate is number => typeof rate === "number" && Number.isFinite(rate))
          const hasDocumentedRealRate = available.some((contract) => contract.verified === true && contract.documentedTerms === true && Boolean(contract.documentationUrl && /^https:\/\//i.test(contract.documentationUrl)) && !contract.isDemo && company.verified === true && !company.isDemo)
          return <article key={company.id} className="group flex min-h-[245px] flex-col rounded-2xl border border-border/70 bg-card/75 p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-card">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3"><div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/50 text-primary" style={{ color: company.brandColor ?? undefined }}>{company.logoUrl ? <img src={company.logoUrl} alt={`${company.name ?? "Company"} logo`} className="size-full object-cover" /> : <span aria-hidden="true" className="text-sm font-semibold">{(company.name ?? "Co").split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}</span>}</div><div className="min-w-0"><div className="flex items-center gap-2"><h3 className="truncate font-semibold">{company.name || "Company"}</h3>{company.isDemo && <Badge variant="outline" className="shrink-0 text-[10px]">DEMO</Badge>}</div><p className="truncate text-xs text-muted-foreground">{company.industry || "Industry not specified"}</p></div></div>
              {company.verified && <Badge variant="secondary" className="shrink-0">Verified</Badge>}
            </div>
            <p className="mt-4 line-clamp-3 text-sm leading-6 text-muted-foreground">{company.description || "Company profile details will be available soon."}</p>
            {displayedRates.length > 0 && <p className="mt-3 text-sm font-medium text-foreground">{hasDocumentedRealRate ? "Documented estimated return" : "Simulated return"}: {Math.min(...displayedRates).toFixed(1)}%–{Math.max(...displayedRates).toFixed(1)}% <span className="text-xs font-normal text-muted-foreground">{hasDocumentedRealRate ? "per contract term" : "demo only · not guaranteed"}</span></p>}
            {company.isDemo && <p className="mt-2 rounded-lg bg-muted/60 px-3 py-2 text-xs leading-5 text-muted-foreground">Demo opportunity — simulated figures only. Not a real investment offer, verified contract, or guaranteed return.</p>}
            <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border/60 pt-4">
              {available.length ? <><Badge variant="outline"><BriefcaseBusiness className="mr-1 size-3" />{available.length} {available.length === 1 ? "opportunity" : "opportunities"}</Badge>{freeCount > 0 && <Badge className="border-primary/20 bg-primary/10 text-primary">{freeCount} free</Badge>}{paidCount > 0 && <Badge variant="outline">{paidCount} paid</Badge>}</> : <span className="text-xs text-muted-foreground">No published contracts yet</span>}
            </div>
            <Link href={`/companies/${company.id}`} className="mt-4"><Button variant="outline" className="w-full justify-between">View company <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></Button></Link>
          </article>
        })}</div>}
      {!compact && !loading && firebaseUser && !loadError && visibleCompanies.length > 24 && <nav aria-label="Company results pages" className="flex items-center justify-center gap-3"><Button variant="outline" size="sm" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>Previous</Button><span aria-live="polite" className="text-sm text-muted-foreground">Page {page} of {pageCount}</span><Button variant="outline" size="sm" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page >= pageCount}>Next</Button></nav>}
    </section>
  )
}
