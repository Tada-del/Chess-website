"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Chess } from "chess.js"
import Square from "./Square"
import Piece from "./Piece"

type ChessBoardProps = {
  initialFen?: string
  moves?: string[]
  onMove?: (from: string, to: string, san?: string) => void
}

const files = ["a","b","c","d","e","f","g","h"]

function indexToSquare(fileIdx: number, rankIdx: number) {
  const file = files[fileIdx]
  const rank = 8 - rankIdx
  return `${file}${rank}`
}

export default function ChessBoard({ initialFen, moves, onMove }: ChessBoardProps) {
  const chessRef = useRef(new Chess())
  const [, setTick] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [legalTargets, setLegalTargets] = useState<Record<string, boolean>>({})
  const [lastMove, setLastMove] = useState<{from:string,to:string} | null>(null)

  useEffect(() => {
    const chess = chessRef.current
    if (initialFen) chess.load(initialFen)
    setTick(t => t + 1)
  }, [initialFen])

  // Apply external moves (UCI or SAN). When `moves` prop changes we rebuild internal position.
  useEffect(() => {
    if (!moves || moves.length === 0) return
    const c = new Chess()
    if (initialFen) {
      try { c.load(initialFen) } catch (e) { /* ignore */ }
    }

    let last: { from: string; to: string } | null = null
    for (const m of moves) {
      try {
        if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(m)) {
          const from = m.slice(0,2)
          const to = m.slice(2,4)
          const promo = m.length === 5 ? m[4] : undefined
          const mv = c.move({ from, to, promotion: promo } as any)
          if (mv) last = { from: mv.from, to: mv.to }
        } else {
          const mv = c.move(m as any)
          if (mv) last = { from: mv.from, to: mv.to }
        }
      } catch (e) {
        // ignore invalid move in list
      }
    }
    chessRef.current = c
    if (last) setLastMove(last)
    setSelected(null)
    setLegalTargets({})
    setTick(t => t + 1)
  }, [moves, initialFen])

  // If parent passes an explicit moves array (UCI or SAN), apply them and update board
  // (No-op placeholder effects removed)


  const board = useMemo(() => chessRef.current.board(), [selected])

  function refresh() {
    setTick(t => t + 1)
  }

  function handleSquareClick(square: string) {
    const chess = chessRef.current
    // if a square is selected and square is a legal target -> move
    if (selected && legalTargets[square]) {
      const move = chess.move({ from: selected, to: square, promotion: "q" })
      if (move) {
        setLastMove({ from: selected, to: square })
        setSelected(null)
        setLegalTargets({})
        refresh()
        const m = move as any
        onMove?.(m.from, m.to, m.san)
      }
      return
    }

    // otherwise select piece and show legal moves
    const piece = chess.get(square as any)
    if (piece) {
      const moves = chess.moves({ square, verbose: true }) as any[]
      const targets: Record<string, boolean> = {}
      moves.forEach(m => targets[m.to] = true)
      setSelected(square)
      setLegalTargets(targets)
    } else {
      setSelected(null)
      setLegalTargets({})
    }
  }

  function handleDrop(from: string, to: string) {
    const chess = chessRef.current
    const moves = chess.moves({ square: from, verbose: true }) as any[]
    const allowed = moves.find(m => m.to === to)
    let move = null
    if (allowed) {
      move = chess.move({ from, to, promotion: "q" })
    }
    if (move) {
      setLastMove({ from, to })
      setSelected(null)
      setLegalTargets({})
      refresh()
      const m = move as any
      onMove?.(m.from, m.to, m.san)
    }
  }

  const SQUARE_PX = 72

  return (
    <div className="mx-auto select-none board-container" style={{ width: SQUARE_PX * 8 }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(8, ${SQUARE_PX}px)` }} className="border-2 border-slate-700">
        {board.map((rank, rIdx) => (
          rank.map((sq, fIdx) => {
            const coord = indexToSquare(fIdx, rIdx)
            const isLight = (fIdx + rIdx) % 2 === 0
            const isSelected = selected === coord
            const isLastFrom = lastMove?.from === coord
            const isLastTo = lastMove?.to === coord
            return (
              <Square
                key={coord}
                square={coord}
                isLight={isLight}
                onClick={() => handleSquareClick(coord)}
                onDropPiece={(from) => handleDrop(from, coord)}
                isHighlighted={isSelected}
                isLastFrom={isLastFrom}
                isLastTo={isLastTo}
              >
                {/* piece */}
                <AnimatePresence>
                  {sq && (
                    <motion.div
                      key={`${coord}-${sq.type}-${sq.color}`}
                      initial={{ y: -6, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: 6, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      className="absolute inset-0 flex items-center justify-center p-1"
                    >
                      <Piece
                        square={coord}
                        piece={sq}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* legal move dots */}
                {legalTargets[coord] && (
                  <motion.div
                    layoutId={`dot-${coord}`}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="pointer-events-none"
                  >
                    <div className="w-4 h-4 rounded-full bg-sky-400/80 dark:bg-sky-300/80" />
                  </motion.div>
                )}
              </Square>
            )
          })
        ))}
      </div>
    </div>
  )
}
