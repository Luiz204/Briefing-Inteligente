// Telas do formulário do cliente: apresentação, estados especiais e conclusão.
import type { LoadError } from '../../hooks/useBriefingForm'

const TEXTOS_ESTADO: Record<LoadError | 'submitted-now', { titulo: string; texto: string; tentar?: boolean }> = {
  invalid: { titulo: 'Link inválido', texto: 'Não encontramos este questionário. Confira se o endereço está completo ou peça um novo link a quem o enviou.' },
  expired: { titulo: 'Este link expirou', texto: 'O prazo para responder terminou. Peça um novo link a quem enviou o questionário; suas respostas salvas continuam guardadas.' },
  submitted: { titulo: 'Questionário já enviado', texto: 'As respostas deste questionário já foram enviadas. Obrigado! Se precisar alterar algo, fale com quem enviou o link.' },
  network: { titulo: 'Sem conexão', texto: 'Não conseguimos carregar o questionário. Verifique sua internet e tente de novo.', tentar: true },
  generic: { titulo: 'Algo deu errado', texto: 'Não conseguimos carregar o questionário agora. Tente de novo em alguns instantes.', tentar: true },
  'submitted-now': { titulo: '', texto: '' },
}

export function StateScreen({ kind, onRetry }: { kind: LoadError; onRetry?: () => void }) {
  const t = TEXTOS_ESTADO[kind]
  return (
    <div role="alert" className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">{t.titulo}</h1>
      <p className="mt-2 text-slate-700">{t.texto}</p>
      {t.tentar && onRetry && (
        <button type="button" onClick={onRetry} className="mt-5 min-h-12 rounded-xl bg-slate-900 px-5 font-medium text-white hover:bg-slate-700">
          Tentar de novo
        </button>
      )}
    </div>
  )
}

interface IntroProps {
  firstName: string
  companyName: string
  minutes: number
  resuming: boolean
  onStart: () => void
}

export function IntroScreen({ firstName, companyName, minutes, resuming, onStart }: IntroProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm font-medium text-slate-500">{companyName}</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Olá, {firstName}!</h1>
      <div className="mt-4 space-y-3 text-base leading-relaxed text-slate-700">
        <p>Vamos conhecer melhor sua empresa para entender como podemos desenvolver uma solução que realmente atenda às suas necessidades.</p>
        <p>Não existem respostas certas ou erradas. Quanto mais detalhes você compartilhar, melhor poderemos compreender seu negócio.</p>
      </div>
      <ul className="mt-5 space-y-1 text-sm text-slate-600">
        <li>Tempo estimado: cerca de {minutes} minutos.</li>
        <li>Suas respostas são salvas automaticamente: você pode parar e continuar depois pelo mesmo link.</li>
      </ul>
      <button type="button" onClick={onStart} className="mt-6 min-h-12 w-full rounded-xl bg-slate-900 px-6 font-medium text-white hover:bg-slate-700 sm:w-auto">
        {resuming ? 'Continuar de onde parei' : 'Começar'}
      </button>
    </div>
  )
}

export function DoneScreen({ firstName }: { firstName: string }) {
  return (
    <div role="status" className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
      <div aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-emerald-100 text-xl text-emerald-700">✓</div>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Obrigado, {firstName}!</h1>
      <div className="mt-3 space-y-3 text-base leading-relaxed text-slate-700">
        <p>Obrigado por compartilhar as informações sobre sua empresa!</p>
        <p>Recebemos seu briefing. Nossa equipe irá analisar as respostas para compreender suas necessidades e estruturar a solução mais adequada.</p>
      </div>
    </div>
  )
}
