"use client"

import React from "react"
import { motion } from "framer-motion"

type PieceType = {
  type: string
  color: string
}

type Props = {
  square: string
  piece: PieceType
}

const unicodeMap: Record<string, { w: string; b: string }> = {
  p: { w: "♙", b: "♟" },
  r: { w: "♖", b: "♜" },
  n: { w: "♘", b: "♞" },
  b: { w: "♗", b: "♝" },
  q: { w: "♕", b: "♛" },
  k: { w: "♔", b: "♚" },
}

export default function Piece({ square, piece }: Props) {
  const symbol = piece ? (piece.color === "w" ? unicodeMap[piece.type].w : unicodeMap[piece.type].b) : ""
  const src = piece ? `/pieces/${piece.color}${piece.type}.svg` : null

  function handleDragStart(e: React.DragEvent) {
    e.dataTransfer.setData("text/from", square)
    // allow move
    e.dataTransfer.effectAllowed = "move"
  }

  return (
    <motion.div
      draggable
      onDragStart={handleDragStart}
      className="select-none cursor-grab"
      whileTap={{ scale: 0.95, cursor: "grabbing" }}
      whileHover={{ scale: 1.03 }}
      transition={{ type: "spring", stiffness: 700, damping: 30 }}
      aria-label={`piece-${piece.color}${piece.type}-${square}`}
    >
      {src ? (
        <img src={src} alt={`${piece.color}${piece.type}`} className="w-14 h-14 object-contain drop-shadow-md"/>
      ) : (
        <span
          className={
            `inline-block leading-none align-middle ${piece.color === "w" ? "piece-white" : "piece-black"}`
          }
          style={{ fontSize: 64, lineHeight: 1 }}
        >
          {symbol}
        </span>
      )}
    </motion.div>
  )
}
