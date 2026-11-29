import { OpportunityMarketplace } from "@/components/companies/opportunity-marketplace"

export const metadata = { title: "Company Marketplace | Cairo Exchange", description: "Discover company profiles and contract opportunities." }

export default function MarketsPage() {
  return <main className="min-h-screen bg-background"><header className="border-b border-border/70 bg-card/40"><div className="mx-auto max-w-7xl px-4 py-5 sm:px-6"><a href="/" className="text-sm font-semibold tracking-tight">Cairo Exchange <span className="font-normal text-muted-foreground">/ Marketplace</span></a></div></header><div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12"><OpportunityMarketplace /></div><footer className="mx-auto max-w-7xl px-4 pb-8 text-xs leading-5 text-muted-foreground sm:px-6">Opportunities are provided by listed companies. Review all contract terms carefully and independently verify counterparties before making a commitment.</footer></main>
}
