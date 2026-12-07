interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string | undefined
  hint?: string
}

export function FormField({ label, error, hint, id, ...input }: FormFieldProps) {
  const campo = id ?? input.name
  return (
    <div>
      <label htmlFor={campo} className="block text-sm font-medium text-slate-800">{label}</label>
      <input
        id={campo}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${campo}-erro` : undefined}
        className={`mt-1 block min-h-11 w-full rounded-lg border bg-white px-3 text-base shadow-sm outline-none focus:ring-2 focus:ring-slate-400 ${error ? 'border-red-400' : 'border-slate-300'}`}
        {...input}
      />
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${campo}-erro`} className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  )
}
