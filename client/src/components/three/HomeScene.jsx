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

// fração da tela (0..1) → altura no plano dos robôs
const yDaTela = (f) => CENTRO + VISTA - f * VISTA * 2

/**
 * fundoLivre (opcional): até onde a TV pode descer (0..1). A Home manda
 * enquanto o guia "toque na TV" está aberto, para sobrar espaço para o
 * cartão + seta EMBAIXO da TV. A TV encolhe/sobe só o necessário e volta
 * ao normal quando o guia fecha (o damp faz a transição suave).
 */
function composicao(aspect, topoLivre, fundoLivre) {
  if (aspect >= 1) {
    let y = 0.1
    let scale = 1.25
    if (fundoLivre != null) {
      const yFundo = yDaTela(fundoLivre)
      const yTeto = CENTRO + VISTA - 0.45 // fica abaixo do cabeçalho (SHTECH / Vamos conversar)
      // 1º sobe a TV; se não couber, encolhe entre o teto e o fundo
      y = Math.max(y, yFundo + (TV.altura / 2) * scale)
      if (y + (TV.altura / 2) * scale > yTeto) {
        scale = Math.max(0.6, (yTeto - yFundo) / TV.altura)
        y = (yTeto + yFundo) / 2
      }
    }
    return { pos: [1.0, y, 0], scale, wheel: null }
  }

  const meiaLargura = VISTA * aspect
  const yTopoLivre = CENTRO + VISTA - (topoLivre ?? 0.4) * VISTA * 2
  const alturaLivre = yTopoLivre - (CENTRO - VISTA)

  let scale = Math.min((0.62 * meiaLargura * 2) / TV.largura, (0.46 * alturaLivre) / TV.altura, 0.95)
  if (fundoLivre != null) {
    // a TV começa logo abaixo do texto; o fundo dela não passa de yFundo
    const caber = (yTopoLivre - FOLGA - yDaTela(fundoLivre)) / TV.altura
    scale = Math.max(0.35, Math.min(scale, caber))
  }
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

// onde a TV ativa aparece NA TELA (para o guia apontar para ela).
// O robô ativo fica no centro do grupo; a TV tem ~1.82 de altura, então a
// borda de baixo está a meia altura (0.91) abaixo do centro, vezes a escala.
const _ponto = new THREE.Vector3()
function projetar(x, y, camera) {
  _ponto.set(x, y, 0).project(camera) // 3D → -1..1 na tela
  return { x: (_ponto.x + 1) / 2, y: (1 - _ponto.y) / 2 } // → 0..1 (0 = topo/esquerda)
}

function Stage({ characters, step, drag, topoLivre, fundoLivre, phase, tvCharacter, onSelect, onEnter, onArrive, onTvTela }) {
  const aspect = useThree((s) => s.size.width / s.size.height)
  const camera = useThree((s) => s.camera)
  const alvo = composicao(aspect, topoLivre, fundoLivre)
  const grupo = useRef()
  const ultimo = useRef(null)

  // girou o celular / redimensionou a janela? a roda DESLIZA até a nova
  // posição em vez de pular (damp = aproxima suavemente a cada frame)
  useFrame((_, delta) => {
    const g = grupo.current
    if (!g) return
    const d = THREE.MathUtils.damp
    g.position.x = d(g.position.x, alvo.pos[0], 4, delta)
    g.position.y = d(g.position.y, alvo.pos[1], 4, delta)
    g.scale.setScalar(d(g.scale.x, alvo.scale, 4, delta))

    // avisa a Home só quando a TV mexe de verdade (> 0.3% da tela):
    // nada de setState a cada frame, que re-renderizaria a página toda
    if (!onTvTela) return
    const meia = (TV.altura / 2) * g.scale.x
    const base = projetar(g.position.x, g.position.y - meia, camera)
    const topo = projetar(g.position.x, g.position.y + meia, camera)
    const novo = { x: base.x, base: base.y, topo: topo.y }
    const u = ultimo.current
    if (!u || Math.abs(u.x - novo.x) > 0.003 || Math.abs(u.base - novo.base) > 0.003 || Math.abs(u.topo - novo.topo) > 0.003) {
      ultimo.current = novo
      onTvTela(novo)
    }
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
