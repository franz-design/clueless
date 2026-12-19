import type { ReactNode } from 'react'
import { cn } from '@clueless/ui/lib/utils'
import { MinusIcon, PlusIcon } from 'lucide-react'

interface SegmentedOption<Value extends string> {
  value: Value
  label: string
}

interface SegmentedControlProps<Value extends string> {
  label: string
  options: readonly SegmentedOption<Value>[]
  value: Value
  onChange: (value: Value) => void
  disabled?: boolean
}

export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: SegmentedControlProps<Value>) {
  return (
    <div className="flex gap-1.5 rounded-md border border-primary-border bg-primary p-1" role="radiogroup" aria-label={label}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex-1 rounded-[5px] px-2 py-1 text-xs font-bold transition-colors disabled:opacity-50',
            value === option.value
              ? 'bg-blue-dark text-white shadow-[1px_1px_0_0_#243449]'
              : 'bg-white/60 text-primary-foreground hover:bg-white',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

interface NumberStepperProps {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  suffix?: string
  disabled?: boolean
}

export function NumberStepper({ label, value, min, max, onChange, suffix, disabled = false }: NumberStepperProps) {
  const stepButton = 'flex size-7 items-center justify-center rounded-[5px] text-primary-foreground transition-colors hover:bg-white disabled:opacity-40 disabled:hover:bg-transparent'

  return (
    <div className="flex items-center rounded-md border border-primary-border bg-primary p-0.5" role="group" aria-label={label}>
      <button
        type="button"
        className={stepButton}
        onClick={() => onChange(value - 1)}
        disabled={disabled || value <= min}
        aria-label={`${label} : moins`}
      >
        <MinusIcon className="size-3.5" />
      </button>
      <output className="min-w-9 text-center text-sm font-bold tabular-nums" aria-live="polite">
        {value}
        {suffix && <span className="ml-0.5 text-xs font-medium text-muted-foreground">{suffix}</span>}
      </output>
      <button
        type="button"
        className={stepButton}
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        aria-label={`${label} : plus`}
      >
        <PlusIcon className="size-3.5" />
      </button>
    </div>
  )
}

interface SettingRowProps {
  label: ReactNode
  hint?: ReactNode
  children: ReactNode
}

/** Label on the left, control on the right, an optional hint underneath */
export function SettingRow({ label, hint, children }: SettingRowProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        {children}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

interface SettingSectionProps {
  title: string
  children: ReactNode
}

export function SettingSection({ title, children }: SettingSectionProps) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  )
}
