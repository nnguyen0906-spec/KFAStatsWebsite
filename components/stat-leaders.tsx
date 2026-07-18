"use client"

import { useState } from "react"
import type { StatGroup } from "@/lib/stats"
import { LeaderboardCard } from "@/components/leaderboard-card"
import { cn } from "@/lib/utils"

export function StatLeaders({ groups }: { groups: StatGroup[] }) {
  const [active, setActive] = useState(groups[0]?.key ?? "")
  const activeGroup = groups.find((g) => g.key === active) ?? groups[0]

  return (
    <section>
      <div
        role="tablist"
        aria-label="Stat categories"
        className="mb-6 flex flex-wrap gap-2 border-b border-border"
      >
        {groups.map((group) => {
          const selected = group.key === active
          return (
            <button
              key={group.key}
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(group.key)}
              className={cn(
                "-mb-px border-b-2 px-4 py-2.5 font-display text-sm font-semibold uppercase tracking-wide transition-colors",
                selected
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {group.label}
            </button>
          )
        })}
      </div>

      {activeGroup ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {activeGroup.boards.map((board) => (
            <LeaderboardCard key={board.key} board={board} />
          ))}
        </div>
      ) : null}
    </section>
  )
}
