// Data layer for the KFA League stat leaders.
// Data is fetched live from the league Google Sheet via the gviz CSV endpoint,
// which works for "anyone with the link" sheets (the /export endpoint 401s).
// If the sheet is not readable, we fall back to sample data so the site renders.

export const SHEET_ID = "1s1T742ce9lOn-QSFfw6vEIAnW_FZZIkXmuztXLPQvRQ"
export const SHEET_GID = "0"
// Second tab holds the pre-computed PTS columns (per the league's scoring formulas).
export const SHEET_GID_POINTS = "1561658505"
const csvUrl = (gid: string) => `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${gid}`
export const SHEET_CSV_URL = csvUrl(SHEET_GID)
export const POINTS_CSV_URL = csvUrl(SHEET_GID_POINTS)
export const SHEET_VIEW_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?gid=${SHEET_GID}`

export type LeaderRow = {
  rank: number
  team: string
  player: string
  value: string
  /** Optional secondary line, e.g. "51/62" completions for passing. */
  detail?: string
}

export type StatBoard = {
  key: string
  label: string
  /** Short unit shown next to the value, e.g. "TD", "INT". */
  unit?: string
  rows: LeaderRow[]
}

export type StatGroup = {
  key: string
  label: string
  boards: StatBoard[]
}

export type StatsPayload = {
  live: boolean
  updatedAt: string
  groups: StatGroup[]
}

/**
 * The statsheet lays every board out horizontally in a single row. Each board
 * starts at a "POS" column, followed by TM, USER, then one or more value
 * columns. These offsets map the fixed sheet layout; the data within each
 * column is read live, so score/roster edits flow through automatically.
 */
type BoardConfig = {
  group: string
  groupLabel: string
  key: string
  label: string
  unit: string
  /** Zero-based column index of the POS column for this board. */
  posCol: number
  /** Column index holding the headline value. */
  valueCol: number
  /** Optional pair of columns rendered as "a/b" beneath the value. */
  detailCols?: [number, number]
}

/**
 * Points-leader boards read the pre-computed PTS columns from the second tab
 * (gid 1561658505). Those columns are already sorted by points, so POS is the
 * points rank. The scoring math lives in the sheet, keeping the site in sync.
 * Defense is split into Coverage (INT/TKL) and Rushing (SCK/SFT) per the league.
 */
const POINTS_CONFIG: BoardConfig[] = [
  { group: "passing", groupLabel: "Passing", key: "passing-pts", label: "QB Points Leaders", unit: "PTS", posCol: 1, valueCol: 9 },
  { group: "receiving", groupLabel: "Receiving", key: "recv-pts", label: "WR Points Leaders", unit: "PTS", posCol: 11, valueCol: 16 },
  { group: "defensive", groupLabel: "Defensive", key: "cov-pts", label: "Coverage Points Leaders", unit: "PTS", posCol: 19, valueCol: 24 },
  { group: "defensive", groupLabel: "Defensive", key: "rush-pts", label: "Rushing Points Leaders", unit: "PTS", posCol: 27, valueCol: 32 },
]

const BOARD_CONFIG: BoardConfig[] = [
  // Passing Leaders
  { group: "passing", groupLabel: "Passing", key: "passing-comp", label: "Passing", unit: "COMP%", posCol: 1, valueCol: 6, detailCols: [4, 5] },
  { group: "passing", groupLabel: "Passing", key: "passing-td", label: "Touchdowns", unit: "TD", posCol: 8, valueCol: 11 },
  { group: "passing", groupLabel: "Passing", key: "passing-int", label: "Interceptions", unit: "INT", posCol: 13, valueCol: 16 },
  // Receiving Leaders
  { group: "receiving", groupLabel: "Receiving", key: "recv-td", label: "Touchdowns", unit: "TD", posCol: 18, valueCol: 21 },
  { group: "receiving", groupLabel: "Receiving", key: "recv-rec", label: "Receptions", unit: "REC", posCol: 23, valueCol: 26 },
  // Defensive Leaders
  { group: "defensive", groupLabel: "Defensive", key: "def-int", label: "Interceptions", unit: "INT", posCol: 28, valueCol: 31 },
  { group: "defensive", groupLabel: "Defensive", key: "def-tkl", label: "Tackles", unit: "TKL", posCol: 33, valueCol: 36 },
  { group: "defensive", groupLabel: "Defensive", key: "def-sck", label: "Sacks", unit: "SCK", posCol: 38, valueCol: 41 },
  { group: "defensive", groupLabel: "Defensive", key: "def-sft", label: "Safeties", unit: "SFT", posCol: 43, valueCol: 46 },
]

// ------------------------------ CSV parsing --------------------------------

/** Minimal CSV parser that handles quoted fields and commas inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += char
      }
    } else if (char === '"') {
      inQuotes = true
    } else if (char === ",") {
      row.push(field)
      field = ""
    } else if (char === "\n") {
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else if (char !== "\r") {
      field += char
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

const cell = (row: string[], idx: number) => (row[idx] ?? "").trim()

/**
 * Parse one grid into boards using the fixed column layout and merge them into
 * the shared groupMap. Row 0 is the header; every subsequent row is a ranked
 * entry. For each board we read POS/TM/USER/VALUE at the configured offsets and
 * skip empty entries. Calling this with multiple grids/configs accumulates
 * boards into the same groups, preserving call order.
 */
function addBoards(grid: string[][], config: BoardConfig[], groupMap: Map<string, StatGroup>) {
  const dataRows = grid.slice(1) // drop header row

  for (const cfg of config) {
    const board: StatBoard = { key: cfg.key, label: cfg.label, unit: cfg.unit, rows: [] }

    for (const row of dataRows) {
      const rank = Number.parseInt(cell(row, cfg.posCol), 10)
      const player = cell(row, cfg.posCol + 2)
      const value = cell(row, cfg.valueCol)
      if (Number.isNaN(rank) || !player) continue

      const leaderRow: LeaderRow = {
        rank,
        team: cell(row, cfg.posCol + 1),
        player,
        value,
      }
      if (cfg.detailCols) {
        const a = cell(row, cfg.detailCols[0])
        const b = cell(row, cfg.detailCols[1])
        if (a || b) leaderRow.detail = `${a}/${b}`
      }
      board.rows.push(leaderRow)
    }

    if (board.rows.length === 0) continue

    let group = groupMap.get(cfg.group)
    if (!group) {
      group = { key: cfg.group, label: cfg.groupLabel, boards: [] }
      groupMap.set(cfg.group, group)
    }
    group.boards.push(board)
  }
}

// ------- Fallback sample data (used only if the sheet is unreachable) -------

const FALLBACK_GROUPS: StatGroup[] = [
  {
    key: "passing",
    label: "Passing",
    boards: [
      {
        key: "passing-pts",
        label: "QB Points Leaders",
        unit: "PTS",
        rows: [
          { rank: 1, team: "LIB", player: "yvllow", value: "6.50" },
          { rank: 2, team: "HAW", player: "TwoLibras", value: "5.00" },
          { rank: 3, team: "WOL", player: "biglester1", value: "4.57" },
        ],
      },
      {
        key: "passing-comp",
        label: "Passing",
        unit: "COMP%",
        rows: [
          { rank: 1, team: "RAY", player: "soto1s", value: "82.3%", detail: "51/62" },
          { rank: 2, team: "HAW", player: "TwoLibras", value: "74.1%", detail: "83/112" },
          { rank: 3, team: "WIL", player: "ripburied", value: "67.4%", detail: "31/46" },
        ],
      },
      {
        key: "passing-td",
        label: "Touchdowns",
        unit: "TD",
        rows: [
          { rank: 1, team: "HAW", player: "TwoLibras", value: "27" },
          { rank: 2, team: "WOL", player: "biglester1", value: "22" },
          { rank: 3, team: "LIB", player: "yvllow", value: "15" },
        ],
      },
    ],
  },
]

// ------------------------------- Fetching ----------------------------------

/** Fetch a tab as CSV, returning a parsed grid or null if it isn't readable. */
async function fetchGrid(url: string): Promise<string[][] | null> {
  try {
    const res = await fetch(url, {
      // Refresh at most once a minute; league edits show up automatically.
      next: { revalidate: 60 },
      redirect: "follow",
    })
    const text = await res.text()
    // Google returns an HTML sign-in page when the sheet isn't public.
    const looksLikeHtml = /<!doctype html|<html/i.test(text.slice(0, 200))
    if (res.ok && !looksLikeHtml) return parseCsv(text)
  } catch {
    // ignore and fall through
  }
  return null
}

export async function getStats(): Promise<StatsPayload> {
  const [pointsGrid, statsGrid] = await Promise.all([
    fetchGrid(POINTS_CSV_URL),
    fetchGrid(SHEET_CSV_URL),
  ])

  const groupMap = new Map<string, StatGroup>()
  // Points leaders lead each group, followed by the raw stat boards.
  if (pointsGrid) addBoards(pointsGrid, POINTS_CONFIG, groupMap)
  if (statsGrid) addBoards(statsGrid, BOARD_CONFIG, groupMap)

  const groups = Array.from(groupMap.values())
  if (groups.length > 0) {
    return { live: true, updatedAt: new Date().toISOString(), groups }
  }

  return { live: false, updatedAt: new Date().toISOString(), groups: FALLBACK_GROUPS }
}
