"use client"

import React, { useEffect, useRef, useState } from "react"
import ChessBoard from "./ChessBoard"
import { availableAIs, requestAIMove } from "../lib/router"
import Engine from "../lib/engine"
import { detectOpening } from "../lib/openings"
import { Chess } from "chess.js"

export default function FullApp() {
  const [mode, setMode] = useState<"human" | "ai">("human")
  const [whiteAI, setWhiteAI] = useState(availableAIs[0])
  const [blackAI, setBlackAI] = useState(availableAIs[0])
  const [elo, setElo] = useState(1200)
  const [moves, setMoves] = useState<string[]>([])
  const [history, setHistory] = useState<string[]>([])
  const [opening, setOpening] = useState<string | null>(null)
  const engineRef = useRef<Engine | null>(null)
  const chessRef = useRef(new Chess())
  const [fen, setFen] = useState<string>(chessRef.current.fen())
  const [pasteError, setPasteError] = useState<string | null>(null)
  const [aiRunning, setAiRunning] = useState(false)
  const [delayMs, setDelayMs] = useState(700)

  useEffect(() => {
    engineRef.current = new Engine()
    return () => engineRef.current?.destroy()
  }, [])

  function applyMoveUci(uci: string) {
    const chess = chessRef.current
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(uci)) {
      const from = uci.slice(0, 2)
      const to = uci.slice(2, 4)
      const promo = uci.length === 5 ? uci[4] : undefined
      const mv = chess.move({ from, to, promotion: promo } as any)
      if (mv) {
        setMoves(m => [...m, uci])
        setHistory(h => [...h, mv.san])
        const op = detectOpening([...history, mv.san])
        setOpening(op ? `${op.name} ${op.eco || ""}` : null)
        return true
      }
    }
    try {
      const mv = chess.move(uci as any)
      if (mv) {
        setMoves(m => [...m, mv.from + mv.to + (mv.promotion || "")])
        setHistory(h => [...h, mv.san])
        const op = detectOpening([...history, mv.san])
        setOpening(op ? `${op.name} ${op.eco || ""}` : null)
        return true
      }
    } catch (e) {}
    return false
  }

  function applyFenString(f: string) {
    try {
      const c = new Chess(f)
      chessRef.current = c
      setFen(c.fen())
      setMoves([])
      setHistory(c.history())
      const op = detectOpening(c.history())
      setOpening(op ? `${op.name} ${op.eco || ""}` : null)
    } catch (e) {}
  }

  async function handleAIMove(side: "w" | "b") {
    const fen = chessRef.current.fen()
    const ai = side === "w" ? whiteAI : blackAI
    const eng = engineRef.current!
    try {
      const res = await requestAIMove(ai, fen, moves, eng, elo, 300)
      const mv = (res as any).move || null
      if (mv) applyMoveUci(mv)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    let mounted = true
    async function loop() {
      setAiRunning(true)
      while (mounted && mode === "ai") {
        const turn = chessRef.current.turn() === "w" ? "w" : "b"
        await new Promise(r => setTimeout(r, delayMs))
        await handleAIMove(turn === "w" ? "w" : "b")
        if (chessRef.current.game_over()) break
      }
      setAiRunning(false)
    }
    if (mode === "ai" && !aiRunning) loop()
    return () => { mounted = false }
  }, [mode, whiteAI, blackAI, elo, delayMs])

  function handleUserMove(from: string, to: string, san?: string) {
    const uci = from + to
    applyMoveUci(uci)
    if (mode === "human") {
      setTimeout(() => handleAIMove(chessRef.current.turn() === "w" ? "w" : "b"), 350)
    }
  }

  function resetGame() {
    chessRef.current = new Chess()
    setMoves([])
    setHistory([])
    setOpening(null)
  }

  return (
    <div className="min-h-screen p-6 bg-slate-900 text-slate-100">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="flex gap-3">
              <select value={mode} onChange={e => setMode(e.target.value as any)} className="bg-slate-800 px-3 py-2 rounded">
                <option value="human">Human vs AI</option>
                <option value="ai">AI vs AI</option>
              </select>
              <select value={whiteAI} onChange={e => setWhiteAI(e.target.value as any)} className="bg-slate-800 px-3 py-2 rounded">
                {availableAIs.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
              <select value={blackAI} onChange={e => setBlackAI(e.target.value as any)} className="bg-slate-800 px-3 py-2 rounded">
                {availableAIs.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div className="flex gap-3 items-center">
              <label className="text-sm">Stockfish ELO</label>
              <input type="range" min={100} max={3200} step={100} value={elo} onChange={e => setElo(Number(e.target.value))} />
              <button onClick={resetGame} className="bg-sky-500 px-3 py-1 rounded">Reset</button>
            </div>
          </div>

          <div className="bg-slate-800 p-4 rounded shadow-lg">
            <div className="mb-3 flex gap-2 items-start">
              <input
                value={fen}
                onChange={e=>{ setFen(e.target.value); setPasteError(null) }}
                onPaste={(e: React.ClipboardEvent<HTMLInputElement>) => {
                  setPasteError(null)
                  const items = e.clipboardData && (e.clipboardData.items || [])
                  if (items && items.length > 0) {
                    for (let i=0;i<items.length;i++) {
                      const it = items[i]
                      if (it.type && it.type.indexOf('image')===0) {
                        e.preventDefault()
                        setPasteError('Pasted image detected — image-to-FEN is not supported. Paste FEN text instead.')
                        return
                      }
                    }
                  }
                  const text = e.clipboardData.getData('text/plain') || ''
                  // crude FEN heuristic: contains '/' and spaces and digits
                  if (text && /\//.test(text) && /\s/.test(text)) {
                    setFen(text.trim())
                    e.preventDefault()
                  }
                }}
                className="flex-1 bg-slate-700 px-3 py-2 rounded"
                placeholder="Paste FEN or type FEN here"
              />
              <button onClick={()=>applyFenString(fen)} className="bg-sky-500 px-3 py-2 rounded">Apply FEN</button>
            </div>
            {pasteError && <div className="text-sm text-yellow-300 mb-3">{pasteError}</div>}
            <ChessBoard initialFen={fen} onMove={handleUserMove} />
          </div>
        </div>

        <aside className="space-y-4">
          <div className="bg-slate-800 p-4 rounded">
            <h3 className="font-semibold">Opening</h3>
            <div className="mt-2 text-sm">{opening || "—"}</div>
          </div>

          <div className="bg-slate-800 p-4 rounded overflow-auto max-h-96">
            <h3 className="font-semibold">Move History</h3>
            <ol className="list-decimal pl-5 mt-2 space-y-1 text-sm">
              {history.map((h, i) => <li key={i}>{h}</li>)}
            </ol>
          </div>

          <div className="bg-slate-800 p-4 rounded">
            <h3 className="font-semibold">AI Controls</h3>
            <div className="mt-2 text-sm">Delay: <input type="range" min={200} max={3000} step={50} value={delayMs} onChange={e => setDelayMs(Number(e.target.value))} /></div>
            <div className="mt-2 text-sm">Mode: {mode}</div>
            <div className="mt-2 text-sm">AI Running: {aiRunning ? "Yes" : "No"}</div>
          </div>
        </aside>
      </div>
    </div>
  )
}
