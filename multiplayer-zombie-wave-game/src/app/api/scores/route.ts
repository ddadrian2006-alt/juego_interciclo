import { db } from "@/db";
import { scores } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const MODES = ["arsenal", "supervivencia"] as const;
type Mode = (typeof MODES)[number];
function parseMode(value: unknown): Mode {
  const v = String(value || "arsenal").toLowerCase();
  return (MODES as readonly string[]).includes(v) ? (v as Mode) : "arsenal";
}

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") || "20"), 1), 100);
    const mode = parseMode(url.searchParams.get("mode"));
    const modeFilter = eq(scores.mode, mode);

    // Un solo registro por jugador y modo: solo su mejor puntuación aparece en el ranking
    const allRows = await db.select().from(scores).where(modeFilter).orderBy(desc(scores.score), desc(scores.waveReached));
    const seen = new Set<string>();
    const rows = allRows
      .filter((r) => {
        const key = r.playerName.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, limit);

    const statsRows = await db
      .select({
        totalGames: sql<number>`count(distinct ${scores.createdAt}::date)`,
        totalRecords: sql<number>`count(*)::int`,
        bestScore: sql<number>`coalesce(max(${scores.score}),0)::int`,
        bestWave: sql<number>`coalesce(max(${scores.waveReached}),0)::int`,
        totalKills: sql<number>`coalesce(sum(${scores.zombiesKilled}),0)::int`,
      })
      .from(scores)
      .where(modeFilter);

    // group by player name best score (solo del modo seleccionado)
    const championsRows = await db.execute(sql`
      SELECT player_name, max(score) as best, max(wave_reached) as wave, count(*)::int as games
      FROM scores WHERE mode = ${mode} GROUP BY player_name ORDER BY best DESC LIMIT 5
    `);

    return NextResponse.json({ scores: rows, stats: statsRows[0] || null, champions: championsRows.rows || [] });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ scores: [], stats: null, champions: [], error: "db" }, { status: 200 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const entries = Array.isArray(body.entries) ? body.entries : [body];

    const cleaned = entries
      .map((e: any) => ({
        playerName: String(e.playerName || "Jugador").trim().slice(0, 40) || "Jugador",
        mode: parseMode(e.mode),
        score: Math.max(0, Math.floor(Number(e.score) || 0)),
        waveReached: Math.max(1, Math.floor(Number(e.waveReached) || 1)),
        zombiesKilled: Math.max(0, Math.floor(Number(e.zombiesKilled) || 0)),
        bossesKilled: Math.max(0, Math.floor(Number(e.bossesKilled) || 0)),
        weaponObtained: e.weaponObtained ? String(e.weaponObtained).slice(0, 80) : null,
        title: e.title ? String(e.title).slice(0, 80) : null,
        bestCombo: Math.max(0, Math.floor(Number(e.bestCombo) || 0)),
        playersCount: Math.min(4, Math.max(1, Math.floor(Number(e.playersCount) || 1))),
        color: e.color ? String(e.color).slice(0, 20) : null,
        note: e.note ? String(e.note).slice(0, 300) : null,
      }))
      .filter((e: any) => e.playerName.length > 0);

    if (!cleaned.length) return NextResponse.json({ error: "Sin datos" }, { status: 400 });

    const inserted = await db.insert(scores).values(cleaned).returning();
    return NextResponse.json({ ok: true, inserted }, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
  }
}
