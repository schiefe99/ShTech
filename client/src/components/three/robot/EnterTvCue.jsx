import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * "ENTRAR NA TV" — a etiqueta pulsante que indica que a TV é clicável.
 *
 * Antes o botão era um <Html transform> do drei: um <button> de verdade
 * posicionado por CSS 3D por cima do canvas. No Safari do iPhone esse
 * posicionamento se perde e o botão ia parar no pescoço do robô.
 *
 * Agora a etiqueta é uma MALHA 3D (plano + textura desenhada num
 * <canvas>), filha da TV: gira, inclina e se move junto com ela em
 * qualquer navegador, porque faz parte da própria cena. Ela "respira"
 * (cresce e encolhe de leve) para chamar o toque.
 *
 * Clique/toque: a etiqueta chama onEnter; tocar em qualquer parte da TV
 * também entra (CharacterCarousel). Mouse em cima: cursor de "mãozinha",
 * etiqueta cresce um pouco e o robô para de seguir o mouse (onHover).
 */

const ETIQUETA = { w: 0.66, h: 0.13, pos: [-0.38, -0.712, 0.626] } // à esquerda dos LEDs

/** Desenha a pílula num canvas (4× o tamanho na tela → texto nítido). */
function desenhaEtiqueta(cor) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 200
  const g = c.getContext('2d')
  const r = 100

  g.beginPath()
  g.roundRect(6, 6, c.width - 12, c.height - 12, r - 6)
  g.fillStyle = 'rgba(10, 10, 12, 0.92)'
  g.fill()
  g.lineWidth = 8
  g.strokeStyle = cor
  g.stroke()

  // bolinha acesa
  g.beginPath()
  g.arc(95, c.height / 2, 22, 0, Math.PI * 2)
  g.fillStyle = cor
  g.shadowColor = cor
  g.shadowBlur = 30
  g.fill()
  g.shadowBlur = 0

  g.fillStyle = '#ffffff'
  g.font = '700 74px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
  g.textBaseline = 'middle'
  // espaçamento entre letras (o canvas não tem letter-spacing em todo navegador)
  let x = 160
  for (const ch of 'ENTRAR NA TV') {
    g.fillText(ch, x, c.height / 2 + 4)
    x += g.measureText(ch).width + 14
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export default function EnterTvCue({ eyeColor, onEnter, onHover }) {
  const etiqueta = useRef()
  const hover = useRef(false)

  const texEtiqueta = useMemo(() => desenhaEtiqueta(eyeColor), [eyeColor])

  // a textura é memória de GPU: libera quando o robô troca de cor/sai da tela
  useEffect(() => () => texEtiqueta.dispose(), [texEtiqueta])

  // ao sumir (ex.: entrou na TV) com o mouse em cima, devolve o cursor normal
  useEffect(() => () => (document.body.style.cursor = ''), [])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    // "respiração": 0 → 1 → 0 a cada ~2.4 s (igual ao pulso antigo do CSS)
    const pulso = (Math.sin(t * 2.6) + 1) / 2
    if (etiqueta.current) {
      const alvo = hover.current ? 1.1 : 1 + pulso * 0.07 // sem o anel, a etiqueta pulsa um pouco mais
      const s = THREE.MathUtils.damp(etiqueta.current.scale.x, alvo, 10, delta)
      etiqueta.current.scale.set(s, s, 1)
    }
  })

  const marcaHover = (v) => {
    hover.current = v
    document.body.style.cursor = v ? 'pointer' : ''
    onHover?.(v)
  }

  return (
    <group>
      <mesh
        ref={etiqueta}
        position={ETIQUETA.pos}
        onClick={(e) => {
          e.stopPropagation()
          if (e.delta > 12) return // foi arraste (swipe), não toque
          marcaHover(false)
          onEnter()
        }}
        onPointerOver={(e) => (e.stopPropagation(), marcaHover(true))}
        onPointerOut={() => marcaHover(false)}
      >
        <planeGeometry args={[ETIQUETA.w, ETIQUETA.h]} />
        {/* toneMapped false: a cor fica igual à do desenho (o bloom faz o brilho) */}
        <meshBasicMaterial map={texEtiqueta} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}
