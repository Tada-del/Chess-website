import { NextResponse } from "next/server"
import { Chess } from "chess.js"

type ReqBody = {
  fen?: string
  moves?: string[]
  elo?: number
}

function uciFromVerbose(m: any) {
  return m.promotion ? `${m.from}${m.to}${m.promotion}` : `${m.from}${m.to}`
}

export async function POST(req: Request) {
  const body: ReqBody = await req.json().catch(() => ({}))
  const fen = body.fen && body.fen !== "startpos" ? body.fen : undefined
  const moves: string[] = body.moves || []
  const elo = body.elo || 1200

  const chess = fen ? new Chess(fen) : new Chess()

  // apply provided moves (accept UCI or SAN)
  for (const m of moves) {
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(m)) {
      const from = m.slice(0, 2)
      const to = m.slice(2, 4)
      const promo = m.length === 5 ? m[4] : undefined
      try { chess.move({ from, to, promotion: promo } as any) } catch (e) { /* ignore */ }
    } else {
      try { chess.move(m as any) } catch (e) { /* ignore */ }
    }
  }

  // 1) If an external API key is available, try calling ChatGPT-like API (optional)
  const apiKey = process.env.CHATGPT_API_KEY
  if (apiKey) {
    try {
      const prompt = `You are a chess engine. Given the FEN: ${fen || chess.fen()} and the moves: ${moves.join(", ")}. Return a single move in UCI format (e.g. e2e4 or e7e8q) representing the best move for the side to move. Do NOT include any other text.`

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 16,
          temperature: 0.2,
        }),
      })

      if (res.ok) {
        const json = await res.json()
        const text = (json?.choices?.[0]?.message?.content || "").trim()
        const m = text.match(/[a-h][1-8][a-h][1-8][qrbn]?/i)
        if (m && m[0]) {
          const cand = m[0]
          // validate
          const valid = validateMove(chess.fen(), cand)
          if (valid) return NextResponse.json({ move: cand })
        }
      }
    } catch (e) {
      // silent fallback
    }
  }

  // 2) Fallback: pick a legal move from chess.js (deterministic pick based on ELO)
  const legal = chess.moves({ verbose: true }) as any[]
  if (!legal || legal.length === 0) return NextResponse.json({ move: null })

  // Simple deterministic selection influenced by elo: weaker ELO picks more random
  const strength = Math.max(100, Math.min(3200, Math.round(elo)))
  const randomness = 1 - (strength - 100) / (3200 - 100) // 1 -> weak, 0 -> strong
  const idx = Math.floor(Math.pow(Math.random(), randomness) * legal.length)
  const sel = legal[idx]
  const uci = uciFromVerbose(sel)
  return NextResponse.json({ move: uci })
}

export function GET() {
  return NextResponse.json({ methods: ['POST'], usage: 'POST JSON { fen?:string|"startpos", moves?:string[], elo?:number }' })
}

function validateMove(fen: string, move: string) {
  try {
    const c = new Chess(fen)
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(move)) {
      const from = move.slice(0, 2)
      const to = move.slice(2, 4)
      const promo = move.length === 5 ? move[4] : undefined
      const m = c.move({ from, to, promotion: promo } as any)
      return !!m
    }
    const m2 = c.move(move as any)
    return !!m2
  } catch (e) {
    return false
  }
}

// Named export `POST` is used by Next.js app router — do not export default
