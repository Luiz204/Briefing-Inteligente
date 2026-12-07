// Estado do formulário do cliente: respostas, perguntas visíveis, erros, etapas e salvamento automático.
// As regras condicionais NÃO são avaliadas aqui: a visibilidade vem sempre do motor do backend
// (GET /public/briefing, POST /public/briefing/evaluate e o retorno do rascunho).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError } from '../services/api'
import {
  evaluateAnswers,
  openPublicBriefing,
  saveDraft,
  submitAnswers,
  type AnswerError,
  type Answers,
  type Evaluation,
  type PublicBriefing,
  type PublicSection,
} from '../services/public-briefing.service'
import type { Condition, Question } from '../types/questionnaire'

/** Tempos do formulário (os testes podem reduzir). */
export const FORM_TIMING = {
  /** Espera depois da última alteração para salvar o rascunho. */
  autosaveMs: 1500,
  /** Espera depois de mudar uma resposta usada por regras para reavaliar a visibilidade. */
  evaluateMs: 250,
  /** Nova tentativa depois de falha ao salvar. */
  retryMs: 8000,
}

export type LoadError = 'invalid' | 'expired' | 'submitted' | 'network' | 'generic'
export type SaveState =
  | { state: 'idle' }
  | { state: 'pending' }
  | { state: 'saving' }
  | { state: 'saved'; at: string }
  | { state: 'error'; offline: boolean }

export interface Step {
  id: string
  /** Primeira parte (universal) ou segunda (módulo do segmento). */
  part: 'UNIVERSAL' | 'SEGMENT'
  section: PublicSection
  /** Só as perguntas visíveis, na ordem do snapshot. */
  questions: Question[]
}

export function isAnswered(v: unknown): boolean {
  if (v === undefined || v === null) return false
  if (typeof v === 'string') return v.trim().length > 0
  if (Array.isArray(v)) return v.length > 0
  return true
}

function errorKind(e: unknown): LoadError {
  if (!(e instanceof ApiError)) return 'generic'
  if (e.code === 'NETWORK_ERROR') return 'network'
  if (e.code === 'LINK_NOT_FOUND') return 'invalid'
  if (e.code === 'LINK_EXPIRED') return 'expired'
  if (e.code === 'BRIEFING_SUBMITTED') return 'submitted'
  return 'generic'
}

/** Chaves das perguntas usadas por alguma regra: só mudar essas exige reavaliar a visibilidade. */
function referencedKeys(data: PublicBriefing): Set<string> {
  const refs = new Set<string>()
  const add = (c: Condition) => {
    const lista = 'all' in c ? c.all : 'any' in c ? c.any : [c]
    for (const s of lista) refs.add(s.question)
  }
  for (const q of data.questionnaires) for (const s of q.sections) for (const p of s.questions) if (p.showIf) add(p.showIf)
  return refs
}

/** Etapas com pelo menos uma pergunta visível, na ordem do snapshot (universal, depois o segmento). */
export function buildSteps(data: PublicBriefing, visible: ReadonlySet<string>): Step[] {
  return data.questionnaires.flatMap((q, i) =>
    q.sections
      .map((s) => ({ id: `${i}:${s.key}`, part: q.kind, section: s, questions: s.questions.filter((p) => visible.has(p.key)) }))
      .filter((s) => s.questions.length > 0),
  )
}

const MENSAGENS: Record<AnswerError['code'], (m: string) => string> = {
  REQUIRED: () => 'Esta pergunta precisa de uma resposta.',
  INVALID_VALUE: (m) => `${m.charAt(0).toUpperCase()}${m.slice(1)}.`,
  UNKNOWN_QUESTION: () => 'Pergunta não reconhecida.',
}

export function useBriefingForm(token: string | null) {
  const [data, setData] = useState<PublicBriefing | null>(null)
  const [loadError, setLoadError] = useState<LoadError | null>(token ? null : 'invalid')
  const [answers, setAnswers] = useState<Answers>({})
  const [visible, setVisible] = useState<Set<string>>(new Set())
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [save, setSave] = useState<SaveState>({ state: 'idle' })
  const [closed, setClosed] = useState<'submitted' | 'expired' | null>(null)
  const [tentativa, setTentativa] = useState(0)

  const answersRef = useRef<Answers>({})
  const versao = useRef(0) // muda a cada alteração local
  const versaoSalva = useRef(0)
  const salvando = useRef<Promise<boolean> | null>(null)
  const timerSalvar = useRef<ReturnType<typeof setTimeout> | null>(null)
  const timerAvaliar = useRef<ReturnType<typeof setTimeout> | null>(null)
  const seqAvaliacao = useRef(0)
  // Os timers chamam sempre a versão atual de salvar (evita fechar sobre uma versão antiga).
  const salvarRef = useRef<() => Promise<boolean>>(async () => false)
  const refs = useMemo(() => (data ? referencedKeys(data) : new Set<string>()), [data])

  const atualizarRespostas = useCallback((fn: (a: Answers) => Answers) => {
    answersRef.current = fn(answersRef.current)
    setAnswers(answersRef.current)
  }, [])

  // Carrega o questionário (snapshot) e o rascunho salvo.
  useEffect(() => {
    if (!token) return
    let ativo = true
    openPublicBriefing(token)
      .then((d) => {
        if (!ativo) return
        answersRef.current = d.answers
        setAnswers(d.answers)
        setVisible(new Set(d.evaluation.visibleQuestions))
        setData(d)
        setLoadError(null)
      })
      .catch((e: unknown) => { if (ativo) setLoadError(errorKind(e)) })
    return () => { ativo = false }
  }, [token, tentativa])

  /** Aplica a visibilidade calculada pelo motor e descarta respostas de perguntas que ficaram escondidas. */
  const aplicarAvaliacao = useCallback(
    (ev: Pick<Evaluation, 'visibleQuestions' | 'ignored'>) => {
      const vis = new Set(ev.visibleQuestions)
      setVisible(vis)
      if (ev.ignored.length) {
        atualizarRespostas((a) => {
          const r = { ...a }
          for (const k of ev.ignored) if (!vis.has(k)) delete r[k]
          return r
        })
      }
      setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => vis.has(k))))
    },
    [atualizarRespostas],
  )

  const tratarFechamento = useCallback((e: unknown): boolean => {
    const tipo = errorKind(e)
    if (tipo === 'submitted' || tipo === 'expired') {
      setClosed(tipo)
      return true
    }
    return false
  }, [])

  /** Salva o rascunho agora (ou espera o salvamento em andamento e salva de novo se houve mudanças). */
  const salvar = useCallback(async (): Promise<boolean> => {
    if (!token) return false
    if (timerSalvar.current) { clearTimeout(timerSalvar.current); timerSalvar.current = null }
    if (salvando.current) await salvando.current
    if (versaoSalva.current === versao.current) return true
    const enviada = versao.current
    setSave({ state: 'saving' })
    const tarefa = saveDraft(token, answersRef.current)
      .then((r) => {
        versaoSalva.current = Math.max(versaoSalva.current, enviada)
        aplicarAvaliacao(r)
        setSave(versaoSalva.current === versao.current ? { state: 'saved', at: r.savedAt } : { state: 'pending' })
        return true
      })
      .catch((e: unknown) => {
        if (!tratarFechamento(e)) {
          setSave({ state: 'error', offline: e instanceof ApiError && e.code === 'NETWORK_ERROR' })
          timerSalvar.current = setTimeout(() => void salvarRef.current(), FORM_TIMING.retryMs)
        }
        return false
      })
      .finally(() => { salvando.current = null })
    salvando.current = tarefa
    const ok = await tarefa
    // Mudou algo enquanto salvava: agenda outro salvamento.
    if (ok && versaoSalva.current !== versao.current && !timerSalvar.current) {
      timerSalvar.current = setTimeout(() => void salvarRef.current(), FORM_TIMING.autosaveMs)
    }
    return ok
  }, [token, aplicarAvaliacao, tratarFechamento])

  useEffect(() => {
    salvarRef.current = salvar
  }, [salvar])

  const avaliar = useCallback(async (): Promise<Evaluation | null> => {
    if (!token) return null
    if (timerAvaliar.current) { clearTimeout(timerAvaliar.current); timerAvaliar.current = null }
    const seq = ++seqAvaliacao.current
    try {
      const ev = await evaluateAnswers(token, answersRef.current)
      if (seq === seqAvaliacao.current) aplicarAvaliacao(ev) // ignora respostas antigas
      return ev
    } catch (e) {
      tratarFechamento(e)
      return null
    }
  }, [token, aplicarAvaliacao, tratarFechamento])

  const setAnswer = useCallback(
    (key: string, value: unknown) => {
      atualizarRespostas((a) => {
        const r = { ...a }
        if (isAnswered(value)) r[key] = value
        else delete r[key]
        return r
      })
      versao.current++
      setErrors((e) => {
        if (!(key in e)) return e
        const r = { ...e }
        delete r[key]
        return r
      })
      setSave({ state: 'pending' })
      if (timerSalvar.current) clearTimeout(timerSalvar.current)
      timerSalvar.current = setTimeout(() => void salvarRef.current(), FORM_TIMING.autosaveMs)
      if (refs.has(key)) {
        if (timerAvaliar.current) clearTimeout(timerAvaliar.current)
        timerAvaliar.current = setTimeout(() => void avaliar(), FORM_TIMING.evaluateMs)
      }
    },
    [atualizarRespostas, avaliar, refs],
  )

  /**
   * Valida no backend as perguntas de uma etapa. Devolve também as etapas recalculadas com a visibilidade nova
   * (as respostas desta etapa podem abrir perguntas em etapas seguintes).
   */
  const validarEtapa = useCallback(
    async (keys: string[]): Promise<{ result: 'ok' | 'invalid' | 'offline'; steps: Step[] }> => {
      const ev = await avaliar()
      if (!ev || !data) return { result: 'offline', steps: [] }
      const vis = new Set(ev.visibleQuestions)
      const daEtapa = ev.errors.filter((e) => keys.includes(e.question) && vis.has(e.question))
      setErrors((atual) => {
        const r = Object.fromEntries(Object.entries(atual).filter(([k]) => !keys.includes(k)))
        for (const e of daEtapa) r[e.question] = MENSAGENS[e.code](e.message)
        return r
      })
      return { result: daEtapa.length ? 'invalid' : 'ok', steps: buildSteps(data, vis) }
    },
    [avaliar, data],
  )

  /** Envio final, validado pelo motor no backend. */
  const enviar = useCallback(async (): Promise<{ ok: true } | { ok: false; reason: 'invalid'; keys: string[] } | { ok: false; reason: 'network' | 'generic' }> => {
    if (!token) return { ok: false, reason: 'generic' }
    if (timerSalvar.current) { clearTimeout(timerSalvar.current); timerSalvar.current = null }
    if (salvando.current) await salvando.current
    try {
      await submitAnswers(token, answersRef.current)
      versaoSalva.current = versao.current
      setClosed('submitted')
      return { ok: true }
    } catch (e) {
      if (tratarFechamento(e)) return { ok: true }
      if (e instanceof ApiError && e.code === 'INVALID_ANSWERS' && Array.isArray(e.details)) {
        const lista = e.details as AnswerError[]
        setErrors(Object.fromEntries(lista.map((x) => [x.question, MENSAGENS[x.code](x.message)])))
        return { ok: false, reason: 'invalid', keys: lista.map((x) => x.question) }
      }
      return { ok: false, reason: e instanceof ApiError && e.code === 'NETWORK_ERROR' ? 'network' : 'generic' }
    }
  }, [token, tratarFechamento])

  // Avisa antes de sair da página com respostas ainda não salvas.
  useEffect(() => {
    const aviso = (ev: BeforeUnloadEvent) => {
      if (versaoSalva.current !== versao.current && !closed) ev.preventDefault()
    }
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [closed])

  // Voltou a conexão: tenta salvar o que ficou pendente.
  useEffect(() => {
    const online = () => { if (versaoSalva.current !== versao.current) void salvar() }
    window.addEventListener('online', online)
    return () => window.removeEventListener('online', online)
  }, [salvar])

  useEffect(() => () => {
    if (timerSalvar.current) clearTimeout(timerSalvar.current)
    if (timerAvaliar.current) clearTimeout(timerAvaliar.current)
  }, [])

  /** Etapas com pelo menos uma pergunta visível, na ordem do snapshot (universal, depois o segmento). */
  const steps = useMemo<Step[]>(() => (data ? buildSteps(data, visible) : []), [data, visible])

  return {
    data,
    loadError,
    retryLoad: () => { setLoadError(null); setTentativa((t) => t + 1) },
    answers,
    setAnswer,
    visible,
    errors,
    save,
    saveNow: salvar,
    validateStep: validarEtapa,
    submit: enviar,
    closed,
    steps,
  }
}
export type BriefingForm = ReturnType<typeof useBriefingForm>
