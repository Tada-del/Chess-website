import { NextResponse } from "next/server"
import { Chess } from "chess.js"

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const fen = body.fen && body.fen !== "startpos" ? body.fen : undefined
  const moves: string[] = body.moves || []
  const elo = body.elo || 1200

  const chess = fen ? new Chess(fen) : new Chess()
  for (const m of moves) {
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(m)) {
      const from = m.slice(0, 2)
      const to = m.slice(2, 4)
      const promo = m.length === 5 ? m[4] : undefined
      try { chess.move({ from, to, promotion: promo } as any) } catch (e) {}
    } else {
      try { chess.move(m as any) } catch (e) {}
    }
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (apiKey) {
    try {
      const prompt = `You are a chess assistant. Given FEN: ${fen || chess.fen()} return a single move in UCI format.`
      const res = await fetch("https://api.google.com/gemini/mock", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
        body: JSON.stringify({ prompt, max_tokens: 16 }),
      })
      if (res.ok) {
        const json = await res.json()
        const txt = (json?.result || "").toString()
        const m = txt.match(/[a-h][1-8][a-h][1-8][qrbn]?/i)
        if (m) return NextResponse.json({ move: m[0] })
      }
    } catch (e) {}
  }

  const legal = chess.moves({ verbose: true }) as any[]
  if (!legal || legal.length === 0) return NextResponse.json({ move: null })
  const idx = Math.floor(Math.random() * legal.length)
  const sel = legal[idx]
  const uci = sel.promotion ? `${sel.from}${sel.to}${sel.promotion}` : `${sel.from}${sel.to}`
  return NextResponse.json({ move: uci })
}

// Named export `POST` is used by Next.js app router — do not export default
