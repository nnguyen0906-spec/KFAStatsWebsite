import { Activity, ExternalLink } from "lucide-react"
import { getStats, SHEET_VIEW_URL } from "@/lib/stats"
import { StatLeaders } from "@/components/stat-leaders"

export const dynamic = "force-dynamic"

export default async function Page() {
  const { groups, live, updatedAt } = await getStats()

  const updatedLabel = new Date(updatedAt).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })

  return (
    <main className="min-h-dvh">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.25em] text-primary">KFA League</p>
            <h1 className="mt-1 font-display text-4xl font-bold uppercase tracking-tight text-card-foreground text-balance sm:text-5xl">
              Stat Leaders
            </h1>
            <p className="mt-2 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground">
              Top performers across every category, pulled straight from the league statsheet.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            <span
              className={
                live
                  ? "inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary"
                  : "inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground"
              }
            >
              <Activity className="size-3.5" aria-hidden="true" />
              {live ? "Live from sheet" : "Sample data"}
            </span>
            <span className="font-mono text-xs text-muted-foreground">Updated {updatedLabel}</span>
            <a
              href={SHEET_VIEW_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              View statsheet
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!live ? (
          <div className="mb-6 rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
            Showing sample data. Once the Google Sheet is shared as{" "}
            <span className="font-medium text-foreground">Anyone with the link (Viewer)</span>, live numbers will
            appear here automatically.
          </div>
        ) : null}

        <StatLeaders groups={groups} />
      </div>

      <footer className="mx-auto max-w-6xl px-4 py-8 text-center text-xs text-muted-foreground sm:px-6">
        KFA League Stat Leaders
      </footer>
    </main>
  )
}
