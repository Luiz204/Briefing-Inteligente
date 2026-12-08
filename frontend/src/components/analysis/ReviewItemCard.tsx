// Item revisável da análise (requisito, regra, integração, módulo, risco, pendência ou pergunta).
// Mostra o texto da IA com as edições do administrador por cima (o original continua disponível).
import { useState } from 'react'
import type { Decision, ItemReview, Priority } from '../../types/analysis'
import { DECISION, EDITABLE, LABELS, PRIORITY, WITH_PRIORITY } from '../../utils/analysis'
import { Badge } from '../Badge'
import { ClassificationBadge, SourceList } from './Origin'

export type AnyItem = { id: string } & Record<string, unknown>

interface Props {
  group: string
  item: AnyItem
  review: ItemReview | undefined
  titles: Record<string, string>
  readOnly: boolean
  onSave: (body: { decision?: Decision; edits?: Record<string, string>; note?: string }) => Promise<void>
}

const texto = (v: unknown) => (typeof v === 'string' ? v : '')
const lista = (v: unknown) => (Array.isArray(v) ? (v as string[]) : [])

export function ReviewItemCard({ group, item, review, titles, readOnly, onSave }: Props) {
  const edits = review?.edits ?? {}
  const valor = (campo: string) => edits[campo] ?? texto(item[campo])
  const decisao: Decision = review?.decision ?? 'PENDING'
  const [editando, setEditando] = useState(false)
  const [rascunho, setRascunho] = useState<Record<string, string>>({})
  const [nota, setNota] = useState(review?.note ?? '')
  const [verOriginal, setVerOriginal] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const titulo = valor('name') || valor('question') || valor('description')
  const prioridade = (edits.priority ?? texto(item.priority)) as Priority | ''
  const editado = Object.keys(edits).length > 0
  const campos = EDITABLE[group] ?? []

  async function salvar(body: Parameters<Props['onSave']>[0]) {
    setSalvando(true)
    setErro(null)
    try {
      await onSave(body)
      return true
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      return false
    } finally {
      setSalvando(false)
    }
  }

  const corDecisao = decisao === 'APPROVED' ? 'border-l-emerald-500' : decisao === 'REJECTED' ? 'border-l-rose-400' : 'border-l-slate-200'

  return (
    <article aria-label={`${item.id} ${titulo}`} className={`space-y-3 rounded-xl border border-l-4 border-slate-200 bg-white p-4 shadow-sm ${corDecisao} ${decisao === 'REJECTED' ? 'opacity-75' : ''}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 flex-1 font-medium">
          <span className="mr-2 font-mono text-xs text-slate-500">{item.id}</span>
          {group === 'businessRules' ? LABELS[texto(item.category)] ?? 'Regra' : titulo}
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {typeof item.classification === 'string' && <ClassificationBadge value={item.classification as never} />}
          {prioridade && <Badge tone={prioridade === 'HIGH' ? 'vermelho' : 'neutro'}>{PRIORITY[prioridade]}</Badge>}
          {editado && <Badge tone="azul">Editado</Badge>}
          <Badge tone={decisao === 'APPROVED' ? 'verde' : decisao === 'REJECTED' ? 'vermelho' : 'neutro'}>{DECISION[decisao]}</Badge>
        </div>
      </header>

      {!editando && (
        <dl className="space-y-2 text-sm">
          {typeof item.category === 'string' && group !== 'businessRules' && <div><dt className="text-slate-500">Categoria</dt><dd>{LABELS[item.category] ?? item.category}</dd></div>}
          {typeof item.kind === 'string' && <div><dt className="text-slate-500">Tipo</dt><dd>{LABELS[item.kind] ?? item.kind}</dd></div>}
          {typeof item.type === 'string' && <div><dt className="text-slate-500">Tipo</dt><dd>{LABELS[item.type] ?? item.type}</dd></div>}
          {campos.filter((c) => c.campo !== 'name' && !(c.campo === 'question' && titulo === valor('question'))).map((c) => (
            valor(c.campo) ? <div key={c.campo}><dt className="text-slate-500">{c.rotulo}</dt><dd className="whitespace-pre-line text-slate-900">{valor(c.campo)}</dd></div> : null
          ))}
          {lista(item.features).length > 0 && <div><dt className="text-slate-500">Funcionalidades</dt><dd><ul className="list-disc pl-5">{lista(item.features).map((f) => <li key={f}>{f}</li>)}</ul></dd></div>}
          {lista(item.toConfirm).length > 0 && <div><dt className="text-slate-500">A confirmar</dt><dd><ul className="list-disc pl-5">{lista(item.toConfirm).map((f) => <li key={f}>{f}</li>)}</ul></dd></div>}
          {texto(item.priorityRationale) && <div><dt className="text-slate-500">Por que esta prioridade (sugestão)</dt><dd>{texto(item.priorityRationale)}</dd></div>}
          {[...lista(item.relatedRequirements), ...lista(item.dependsOn), ...lista(item.relatedIds)].length > 0 && (
            <div><dt className="text-slate-500">Relacionado a</dt><dd className="font-mono text-xs">{[...lista(item.relatedRequirements), ...lista(item.dependsOn), ...lista(item.relatedIds)].join(', ')}</dd></div>
          )}
        </dl>
      )}

      {Array.isArray(item.sources) && <SourceList sources={item.sources as never} titles={titles} />}

      {editado && !editando && (
        <div className="text-xs">
          <button type="button" className="min-h-8 text-slate-600 underline" onClick={() => setVerOriginal((v) => !v)}>
            {verOriginal ? 'Ocultar texto original da IA' : 'Ver texto original da IA'}
          </button>
          {verOriginal && (
            <dl className="mt-2 space-y-1 rounded-md bg-slate-50 p-2">
              {Object.keys(edits).map((c) => <div key={c}><dt className="text-slate-500">{c === 'priority' ? 'Prioridade' : (campos.find((x) => x.campo === c)?.rotulo ?? c)}</dt><dd>{c === 'priority' ? PRIORITY[texto(item.priority) as Priority] : texto(item[c])}</dd></div>)}
            </dl>
          )}
        </div>
      )}

      {editando && (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const mudou = Object.fromEntries(Object.entries(rascunho).filter(([c, v]) => v.trim() && v !== valor(c)))
            if (Object.keys(mudou).length === 0) return setEditando(false)
            if (await salvar({ edits: mudou })) setEditando(false)
          }}
        >
          {campos.map((c) => (
            <label key={c.campo} className="block text-sm">
              <span className="text-slate-600">{c.rotulo}</span>
              {c.longo ? (
                <textarea rows={3} defaultValue={valor(c.campo)} onChange={(e) => setRascunho((r) => ({ ...r, [c.campo]: e.target.value }))} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
              ) : (
                <input defaultValue={valor(c.campo)} onChange={(e) => setRascunho((r) => ({ ...r, [c.campo]: e.target.value }))} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3" />
              )}
            </label>
          ))}
          {WITH_PRIORITY.has(group) && (
            <label className="block text-sm">
              <span className="text-slate-600">Prioridade</span>
              <select defaultValue={prioridade || 'MEDIUM'} onChange={(e) => setRascunho((r) => ({ ...r, priority: e.target.value }))} className="mt-1 block min-h-11 rounded-lg border border-slate-300 bg-white px-3">
                <option value="HIGH">Alta</option><option value="MEDIUM">Média</option><option value="LOW">Baixa</option>
              </select>
            </label>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={salvando} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white disabled:opacity-50">Salvar edição</button>
            <button type="button" onClick={() => setEditando(false)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm">Cancelar</button>
          </div>
        </form>
      )}

      {readOnly ? (
        review?.note && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-950"><span className="font-medium">Observação:</span> {review.note}</p>
      ) : (
        !editando && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={salvando || decisao === 'APPROVED'} onClick={() => salvar({ decision: 'APPROVED' })} className="min-h-11 rounded-lg border border-emerald-600 px-3 text-sm font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-40">Aprovar</button>
              <button type="button" disabled={salvando || decisao === 'REJECTED'} onClick={() => salvar({ decision: 'REJECTED' })} className="min-h-11 rounded-lg border border-rose-500 px-3 text-sm font-medium text-rose-800 hover:bg-rose-50 disabled:opacity-40">Rejeitar</button>
              {decisao !== 'PENDING' && <button type="button" disabled={salvando} onClick={() => salvar({ decision: 'PENDING' })} className="min-h-11 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100">Desfazer decisão</button>}
              <button type="button" onClick={() => { setRascunho({}); setEditando(true) }} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm hover:bg-slate-50">Editar</button>
            </div>
            <label className="block text-sm">
              <span className="sr-only">Observação sobre {item.id}</span>
              <textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Observação (opcional)" className="block w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            {nota !== (review?.note ?? '') && (
              <button type="button" disabled={salvando} onClick={() => salvar({ note: nota })} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm hover:bg-slate-50">Salvar observação</button>
            )}
          </div>
        )
      )}
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
    </article>
  )
}
