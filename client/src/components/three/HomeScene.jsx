import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import Scene from './Scene'
import CharacterCarousel from './CharacterCarousel'
import CameraRig from './CameraRig'

/**
 * HOME SCENE — toda a parte 3D da Home num arquivo só.
 *
 * Por que separar? A Home carrega este arquivo com React.lazy. Assim o
 * Three.js (~240 kb comprimido, o arquivo mais pesado do site) baixa
 * EM PARALELO, e o texto, o campo de nome e os botões aparecem antes,
 * sem esperar o 3D. Quando ele chega, os robôs surgem no fundo.
 */
export default function HomeScene(props) {
  return (
    <Scene>
      <Stage {...props} />
    </Scene>
  )
}

/**
 * COMPOSIÇÃO RESPONSIVA — onde a roda fica e de que tamanho.
 *
 *   tela DEITADA (desktop, notebook, celular deitado)
 *       robô grande à direita, texto à esquerda (o layout original)
 *
 *   tela EM PÉ (celular, tablet em pé)
 *       o texto fica em cima, numa faixa só dele; o robô ocupa o espaço
 *       LIVRE embaixo do texto. A Home mede onde o texto termina
 *       (topoLivre: 0 = topo da tela, 1 = base) e a cena calcula:
 *         - tamanho: o maior que caiba (até 62% da largura e 46% da
 *           altura livre) → em tela baixa (dentro do Instagram/WhatsApp)
 *           o robô encolhe em vez de invadir o texto
 *         - posição: a TV começa logo abaixo do texto e o blusão "sai"
 *           pela borda de baixo
 *       Os outros robôs ficam atrás, nas laterais, na altura do ativo
 *       (e não em cima, onde está o texto).
 */
const VISTA = 2.58 // metade da altura visível no plano dos robôs (câmera fov 38°, a 7.5 de distância)
const CENTRO = -0.2 // altura para onde a câmera olha (CameraRig HOME_LOOK)
const TV = { largura: 2.3, altura: 1.82 } // moldura da TV (CrtTv)
const FOLGA = 0.38 // espaço entre o fim do texto e o topo da TV (a cabeça inclina e "sobe" um canto)

function composicao(aspect, topoLivre) {
  if (aspect >= 1) return { pos: [1.0, 0.1, 0], scale: 1.25, wheel: null }

  const meiaLargura = VISTA * aspect
  const yTopoLivre = CENTRO + VISTA - (topoLivre ?? 0.4) * VISTA * 2
  const alturaLivre = yTopoLivre - (CENTRO - VISTA)

  const scale = Math.min((0.62 * meiaLargura * 2) / TV.largura, (0.46 * alturaLivre) / TV.altura, 0.95)
  const y = yTopoLivre - FOLGA - (TV.altura / 2) * scale // centro da TV
  const x = 0.12 * meiaLargura // um pouco à direita do centro

  return {
    pos: [x, y, 0],
    scale,
    // raio e abertura médios: os vizinhos aparecem nas BORDAS, atrás do
    // ativo; lift baixo: ficam na altura dele, longe do texto
    wheel: { radius: 7, spread: 0.42, leftSpread: 1, lift: 0.9, shrink: 0.35 },
  }
}

function Stage({ characters, step, drag, topoLivre, phase, tvCharacter, onSelect, onEnter, onArrive }) {
  const aspect = useThree((s) => s.size.width / s.size.height)
  const alvo = composicao(aspect, topoLivre)
  const grupo = useRef()

  // girou o celular / redimensionou a janela? a roda DESLIZA até a nova
  // posição em vez de pular (damp = aproxima suavemente a cada frame)
  useFrame((_, delta) => {
    const g = grupo.current
    if (!g) return
    const d = THREE.MathUtils.damp
    g.position.x = d(g.position.x, alvo.pos[0], 4, delta)
    g.position.y = d(g.position.y, alvo.pos[1], 4, delta)
    g.scale.setScalar(d(g.scale.x, alvo.scale, 4, delta))
  })

  return (
    <>
      <group ref={grupo} position={alvo.pos} scale={alvo.scale}>
        <CharacterCarousel
          characters={characters}
          step={step}
          drag={drag}
          wheel={alvo.wheel}
          onSelect={onSelect}
          focusId={phase === 'idle' ? null : tvCharacter?.id}
          onEnter={onEnter}
        />
      </group>
      <CameraRig phase={phase} targetId={tvCharacter?.id} onArrive={onArrive} />
    </>
  )
}
