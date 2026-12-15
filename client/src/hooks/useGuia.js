import { useCallback, useEffect, useRef, useState } from 'react'
import { aconteceu, historico, ouvir, registrar } from '../services/guiaLog'

/**
 * GUIA — a sequência de pop-ups que ensina a usar o site.
 *
 * Cada passo é uma REGRA guiada por EVENTOS (nada fecha ou avança sozinho):
 *   abreQuando → o evento do log que dispara o passo
 *   atraso     → quanto esperar depois do evento (ms), só para a entrada
 *   depois     → evento registrado quando a pessoa clica "Próximo"
 *                (encadeia o passo seguinte)
 *
 * Botões do pop-up:
 *   Próximo → fecha e registra `depois` (abre o próximo cartão)
 *   Entendi → APENAS fecha o pop-up; nenhuma outra ação
 *
 * Para criar um pop-up novo: acrescente um passo aqui e o conteúdo dele
 * no GuiaPopup. Ex.: { abreQuando: 'tv:fechada', atraso: 800 }.
 */
export const PASSOS = {
  robos: { abreQuando: 'intro:fechada', atraso: 1000, depois: 'guia:robos-lido' },
  'tocar-tv': { abreQuando: 'guia:robos-lido', atraso: 400 },
}

// Qualquer um destes no log encerra o guia (e nenhum passo abre mais):
// quem já entrou na TV não precisa ser ensinado a entrar; quem pulou, pulou.
const ENCERRA = ['tv:aberta', 'guia:pulado']

/**
 * @param {boolean} bloqueado  true enquanto algo ocupa a tela (intro aberta,
 *                             TV ligando/ligada). Um passo que "vence" nessa
 *                             hora NÃO abre: evita pop-up sem motivo.
 */
export function useGuia({ bloqueado }) {
  const [aberto, setAberto] = useState(null) // id do passo na tela (ou null)
  const abertoRef = useRef(null) // a mesma info, legível dentro de timers
  const bloqueadoRef = useRef(bloqueado)
  bloqueadoRef.current = bloqueado
  const timers = useRef(new Set())

  const agendar = useCallback((fn, ms) => {
    const id = setTimeout(() => {
      timers.current.delete(id)
      fn()
    }, ms)
    timers.current.add(id)
  }, [])

  const fechar = useCallback((motivo) => {
    const id = abertoRef.current
    if (!id) return
    abertoRef.current = null
    setAberto(null)
    registrar('guia:fechou', { id, motivo })
  }, [])

  const jaMostrado = (id) => historico().some((e) => e.nome === 'guia:abriu' && e.dados?.id === id)

  // TODAS as condições para um passo abrir. Se qualquer uma falhar, o
  // passo é descartado (e o motivo vai para o log, para você conferir).
  const podeAbrir = useCallback((id) => {
    if (ENCERRA.some(aconteceu)) return 'guia encerrado'
    if (bloqueadoRef.current) return 'tela ocupada'
    if (jaMostrado(id)) return 'já mostrado'
    if (abertoRef.current) return 'outro pop-up aberto'
    return null
  }, [])

  useEffect(() => {
    const desligar = ouvir((evento) => {
      if (ENCERRA.includes(evento.nome)) {
        timers.current.forEach(clearTimeout)
        timers.current.clear()
        fechar(evento.nome)
        return
      }
      for (const [id, passo] of Object.entries(PASSOS)) {
        if (passo.abreQuando !== evento.nome) continue
        agendar(() => {
          const impedido = podeAbrir(id)
          if (impedido) return registrar('guia:ignorado', { id, motivo: impedido })
          abertoRef.current = id
          setAberto(id)
          registrar('guia:abriu', { id })
        }, passo.atraso)
      }
    })
    const pendentes = timers.current
    return () => {
      desligar()
      pendentes.forEach(clearTimeout)
      pendentes.clear()
    }
  }, [agendar, fechar, podeAbrir])

  // ação do usuário: "Entendi" → só tira o pop-up da tela, mais nada
  const entendi = useCallback(() => fechar('entendi'), [fechar])

  // ação do usuário: "Próximo" → fecha e dispara o evento do passo seguinte
  const proximo = useCallback(() => {
    const id = abertoRef.current
    if (!id) return
    fechar('proximo')
    if (PASSOS[id].depois) registrar(PASSOS[id].depois)
  }, [fechar])

  const pular = useCallback(() => registrar('guia:pulado'), [])

  return { aberto, entendi, proximo, pular }
}
