import { Trophy } from "lucide-react"
import type { StatBoard } from "@/lib/stats"

export function LeaderboardCard({ board }: { board: StatBoard }) {
  const [leader, ...rest] = board.rows

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-card-foreground">
          {board.label}
        </h3>
        {board.unit ? (
          <span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-xs uppercase tracking-wider text-muted-foreground">
            {board.unit}
          </span>
        ) : null}
      </div>

      {leader ? (
        <div className="flex items-center gap-4 border-b border-border bg-primary/10 px-5 py-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
            <Trophy className="size-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xl font-semibold text-card-foreground">{leader.player}</p>
            <p className="truncate text-sm text-muted-foreground">
              {leader.team}
              {leader.detail ? <span className="text-muted-foreground/70">{` · ${leader.detail}`}</span> : null}
            </p>
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-primary">{leader.value}</p>
        </div>
      ) : null}

      <ol className="divide-y divide-border">
        {rest.map((row) => (
          <li key={`${row.rank}-${row.player}`} className="flex items-center gap-4 px-5 py-2.5">
            <span className="w-5 text-right font-mono text-sm font-medium text-muted-foreground tabular-nums">
              {row.rank}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-card-foreground">{row.player}</p>
              {row.detail ? (
                <p className="truncate font-mono text-xs text-muted-foreground/70">{row.detail}</p>
              ) : null}
            </div>
            <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{row.team}</span>
            <span className="w-12 text-right font-mono text-sm font-semibold tabular-nums text-card-foreground">
              {row.value}
            </span>
          </li>
        ))}
      </ol>

      {board.rows.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted-foreground">No data yet.</p>
      ) : null}
    </div>
  )
}
