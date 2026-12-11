import { useRef } from 'react'

/**
 * useSwipe — detecta o gesto de DESLIZAR o dedo para os lados.
 *
 *   const swipe = useSwipe({ onLeft: proximo, onRight: anterior, onMove })
 *   <div {...swipe}>...</div>
 *
 * Como decide que foi um swipe (e não uma rolagem ou um toque):
 *   - andou pelo menos `min` px na horizontal
 *   - andou bem mais na horizontal do que na vertical (1.5×)
 * (sem limite de tempo: em celular mais fraco, com o 3D rodando, o
 * gesto pode chegar "atrasado" e mesmo assim é um swipe)
 *
 * onMove(dx) (opcional): chamado ENQUANTO o dedo anda, com o quanto ele
 * já andou na horizontal (px). Termina sempre com onMove(0). A Home usa
 * isso para a roda de robôs acompanhar o dedo em tempo real.
 *
 * Começou num campo de texto ou num elemento marcado com
 * data-no-swipe (ex.: uma lista que rola para o lado)? Ignora.
 */
export function useSwipe({ onLeft, onRight, onMove, min = 50, enabled = true }) {
  const inicio = useRef(null)

  function fim() {
    inicio.current = null
    onMove?.(0)
  }

  return {
    onTouchStart(e) {
      const t = e.touches[0]
      const ignorar = !enabled || e.touches.length > 1 || e.target.closest('input, textarea, [data-no-swipe]')
      inicio.current = ignorar ? null : { x: t.clientX, y: t.clientY }
    },
    onTouchMove(e) {
      const s = inicio.current
      if (!s || !onMove) return
      const t = e.touches[0]
      const dx = t.clientX - s.x
      // só acompanha quando o gesto é claramente horizontal
      if (Math.abs(dx) > Math.abs(t.clientY - s.y)) onMove(dx)
    },
    onTouchEnd(e) {
      const s = inicio.current
      if (!s) return
      const t = e.changedTouches[0]
      const dx = t.clientX - s.x
      const dy = t.clientY - s.y
      fim()
      if (Math.abs(dx) < min || Math.abs(dx) < Math.abs(dy) * 1.5) return
      // dedo foi para a ESQUERDA → mostra o PRÓXIMO (como virar página)
      if (dx < 0) onLeft?.()
      else onRight?.()
    },
    onTouchCancel: fim,
  }
}
