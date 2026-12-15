import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/**
 * "ENTRAR NA TV" + ANEL PULSANTE — a indicação de que a TV é clicável.
 *
 * Antes o botão era um <Html transform> do drei: um <button> de verdade
 * posicionado por CSS 3D por cima do canvas. No Safari do iPhone esse
 * posicionamento se perde e o botão ia parar no pescoço do robô.
 *
 * Agora as duas peças são MALHAS 3D (plano + textura desenhada num
 * <canvas>), filhas da TV: giram, inclinam e se movem junto com ela em
 * qualquer navegador, porque fazem parte da própria cena.
 *
 *   EnterTvCue
 *     ├─ anel     → contorno da tela na cor dos olhos, "respirando"
 *     └─ etiqueta → a pílula "● ENTRAR NA TV" na moldura de baixo
 *
 * Clique/toque: a etiqueta chama onEnter; tocar em qualquer parte da TV
 * também entra (CharacterCarousel). Mouse em cima: cursor de "mãozinha",
 * etiqueta cresce um pouco e o robô para de seguir o mouse (onHover).
 */

const ETIQUETA = { w: 0.66, h: 0.13, pos: [-0.38, -0.712, 0.626] } // à esquerda dos LEDs
const ANEL = { w: 1.86, h: 1.43, pos: [0, 0.06, 0.6125] } // um pouco maior que a tela (1.72 × 1.29)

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

/** Contorno arredondado (só a borda, miolo transparente). */
function desenhaAnel(cor) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 394 // mesma proporção do anel (1.86 × 1.43)
  const g = c.getContext('2d')
  g.shadowColor = cor
  g.shadowBlur = 18
  g.strokeStyle = cor
  g.lineWidth = 10
  g.beginPath()
  g.roundRect(14, 14, c.width - 28, c.height - 28, 26)
  g.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export default function EnterTvCue({ eyeColor, onEnter, onHover }) {
  const etiqueta = useRef()
  const anel = useRef()
  const hover = useRef(false)

  const texEtiqueta = useMemo(() => desenhaEtiqueta(eyeColor), [eyeColor])
  const texAnel = useMemo(() => desenhaAnel(eyeColor), [eyeColor])

  // a textura é memória de GPU: libera quando o robô troca de cor/sai da tela
  useEffect(() => () => texEtiqueta.dispose(), [texEtiqueta])
  useEffect(() => () => texAnel.dispose(), [texAnel])

  // ao sumir (ex.: entrou na TV) com o mouse em cima, devolve o cursor normal
  useEffect(() => () => (document.body.style.cursor = ''), [])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    // "respiração": 0 → 1 → 0 a cada ~2.4 s (igual ao pulso antigo do CSS)
    const pulso = (Math.sin(t * 2.6) + 1) / 2
    if (anel.current) anel.current.material.opacity = 0.25 + pulso * 0.65
    if (etiqueta.current) {
      const alvo = hover.current ? 1.1 : 1 + pulso * 0.04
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
      {/* depthWrite false + transparente: o anel brilha sem "cortar" a tela */}
      <mesh ref={anel} position={ANEL.pos} raycast={() => null}>
        <planeGeometry args={[ANEL.w, ANEL.h]} />
        <meshBasicMaterial map={texAnel} transparent depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
      </mesh>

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
