"use client"

import React from "react"

type SquareProps = {
  square: string
  isLight: boolean
  onClick?: () => void
  onDropPiece?: (from: string) => void
  isHighlighted?: boolean
  isLastFrom?: boolean
  isLastTo?: boolean
  children?: React.ReactNode
}

export default function Square({ square, isLight, onClick, onDropPiece, isHighlighted, isLastFrom, isLastTo, children }: SquareProps) {
  function handleDragOver(e: React.DragEvent) {
    e.preventDefault()
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const from = e.dataTransfer.getData("text/from")
    if (from && onDropPiece) onDropPiece(from)
  }

  const base = isLight ? "bg-[#f2efd9]" : "bg-[#c9c29a]"
  const hover = "hover:ring-2 hover:ring-sky-500/30"
  const highlight = isHighlighted ? "ring-4 ring-sky-400/40" : ""
  const last = isLastFrom ? "bg-yellow-700/20" : isLastTo ? "bg-yellow-600/25" : ""

  return (
    <div
      onClick={onClick}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`relative aspect-square w-full flex items-center justify-center ${base} ${hover} ${highlight} ${last} transition-colors duration-150`}
      data-square={square}
    >
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {children}
      </div>
    </div>
  )
}
