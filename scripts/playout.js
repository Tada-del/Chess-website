const fs = require('fs')
const { Chess } = require('chess.js')

function pickMove(chess, elo) {
  const legal = chess.moves({ verbose: true })
  if (!legal || legal.length === 0) return null
  const strength = Math.max(100, Math.min(3200, Math.round(elo || 1200)))
  const randomness = 1 - (strength - 100) / (3200 - 100)
  const idx = Math.floor(Math.pow(Math.random(), randomness) * legal.length)
  const sel = legal[idx]
  return sel.promotion ? `${sel.from}${sel.to}${sel.promotion}` : `${sel.from}${sel.to}`
}

function runGame(eloWhite=1200, eloBlack=1200) {
  const c = new Chess()
  const moves = []
  let turn = 0
  const isGameOver = typeof c.game_over === 'function' ? () => c.game_over() : (typeof c.isGameOver === 'function' ? () => c.isGameOver() : () => false)
  const inCheckmate = typeof c.in_checkmate === 'function' ? () => c.in_checkmate() : (typeof c.isCheckmate === 'function' ? () => c.isCheckmate() : () => false)
  while (!isGameOver() && turn < 400) {
    const side = c.turn() === 'w' ? 'white' : 'black'
    const elo = side === 'white' ? eloWhite : eloBlack
    const mv = pickMove(c, elo)
    if (!mv) break
    // apply
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(mv)) {
      const from = mv.slice(0,2)
      const to = mv.slice(2,4)
      const promo = mv.length===5 ? mv[4] : undefined
      c.move({ from, to, promotion: promo })
      moves.push(mv)
    } else {
      const m2 = c.move(mv)
      if (!m2) break
      moves.push(m2.from + m2.to + (m2.promotion||''))
    }
    turn++
  }
  return { moves, result: isGameOver() ? (inCheckmate() ? (c.turn()==='w' ? 'Black mates' : 'White mates') : 'Draw') : 'Incomplete' }
}

const out = runGame(1600, 1600)
fs.writeFileSync('playout.txt', JSON.stringify(out, null, 2))
console.log('Playout complete, wrote playout.txt')
