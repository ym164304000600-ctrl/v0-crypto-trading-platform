"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { demoCompanies, seedDemoCompanyCatalog, type SeedProgress } from "@/lib/demo-company-catalog"
import { Database, LoaderCircle, ShieldCheck } from "lucide-react"

const initialProgress: SeedProgress = {
  completed: 0,
  total: demoCompanies.length,
  createdCompanies: 0,
  existingCompanies: 0,
  createdContracts: 0,
  existingContracts: 0,
  failed: [],
  complete: false,
}

export function DemoCatalogSeeder() {
  const [progress, setProgress] = useState<SeedProgress>(initialProgress)
  const [running, setRunning] = useState(false)
  const [message, setMessage] = useState("")

  async function seed() {
    setRunning(true)
    setMessage("")
    setProgress(initialProgress)
    try {
      const result = await seedDemoCompanyCatalog(setProgress)
      setProgress(result)
      setMessage(result.failed.length ? "Import finished with errors. Retry to safely add only the missing records." : result.createdCompanies ? "Demo catalog imported. Existing company and contract records were left unchanged." : "The demo catalog is already present. No records were changed.")
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The catalog could not be imported. Check Firestore access and retry.")
    } finally {
      setRunning(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border/70 bg-card/70 p-5 sm:p-6 lg:col-span-2" aria-labelledby="demo-seed-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Database className="size-5" /></span>
          <div>
            <div className="flex flex-wrap items-center gap-2"><h2 id="demo-seed-title" className="font-semibold">Seed fictional demo catalog</h2><Badge variant="outline">{demoCompanies.length} companies</Badge><Badge variant="outline">Admin only</Badge></div>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">Creates deterministic company, category, and sample opportunity records once. Every listing is marked DEMO, unverified, and fictional. Existing records are never overwritten; retry only fills missing documents.</p>
          </div>
        </div>
        <Button onClick={seed} disabled={running} className="w-full shrink-0 sm:w-auto">
          {running ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : <ShieldCheck className="mr-2 size-4" />}
          {running ? "Importing catalog…" : "Seed companies"}
        </Button>
      </div>
      {(running || progress.completed > 0 || message) && <div className="mt-5 border-t border-border/70 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-medium">Import progress</span><span className="text-muted-foreground">{progress.completed} / {progress.total} companies processed</span></div>
        <progress className="mt-2 h-2 w-full accent-primary" max={progress.total} value={progress.completed} aria-label="Demo company import progress" />
        <div className="mt-3 flex flex-wrap gap-2 text-xs"><Badge variant="secondary">{progress.createdCompanies} companies added</Badge><Badge variant="outline">{progress.existingCompanies} already present</Badge><Badge variant="secondary">{progress.createdContracts} demo opportunities added</Badge><Badge variant="outline">{progress.existingContracts} opportunities already present</Badge></div>
        {message && <p role="status" className="mt-3 text-sm text-muted-foreground">{message}</p>}
        {progress.failed.length > 0 && <div role="alert" className="mt-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3"><p className="text-sm font-medium">{progress.failed.length} items need attention</p><ul className="mt-2 flex max-h-36 flex-col gap-1 overflow-auto text-xs text-muted-foreground">{progress.failed.map((item) => <li key={item}>{item}</li>)}</ul></div>}
      </div>}
    </section>
  )
}
