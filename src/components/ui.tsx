import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { Gate, Grade } from '../lib/nba';
import { round } from '../lib/nba';
import type { SourceKind } from '../lib/model';
import type { Reality } from '../types';

export const cn = clsx;

/* table styles shared by all registers */
export const th = 'px-2 py-2 text-left text-xs font-semibold text-navy bg-navy-50 whitespace-nowrap';
export const td = 'px-2 py-1.5 text-sm text-slate-800 border-t border-slate-100';
export const tdNum = cn(td, 'text-right tabular-nums');

/** The one spinner used everywhere. Spins only when the user has not asked for reduced motion. */
export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className={cn('motion-safe:animate-spin', className)}>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Full-page loading state: spinner, what is loading, and a quiet skeleton of the page. */
export function PageLoader({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex min-h-[calc(100vh-14rem)] flex-col items-center justify-center gap-3 text-center">
      <Spinner size={44} className="text-sky" />
      <p className="text-sm font-medium text-navy">Loading {label}…</p>
    </div>
  );
}

/** The one page header: title, one plain line, optional tags on the right. */
export function PageHeader({ title, description, tags, icon, children }: { title: ReactNode; description?: ReactNode; tags?: ReactNode; icon?: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-bold text-navy">{icon}{title}</h1>
          {description && <p className="mt-0.5 max-w-2xl text-sm text-slate-600">{description}</p>}
        </div>
        {tags && <div className="flex flex-wrap items-center gap-2">{tags}</div>}
      </div>
      {children}
    </div>
  );
}

/** The one empty state: say what is empty and, if there is one, what to do next. */
export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-md border border-dashed border-slate-300 bg-white px-4 py-6 text-center">
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-600">{hint}</p>}
    </div>
  );
}

export function Card({ title, right, children, className, pad = true }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cn('rounded-lg border border-slate-200 bg-white shadow-sm', className)}>
      {(title || right) && (
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-slate-100 px-3 py-2.5 sm:px-4">
          <h3 className="text-sm font-semibold text-navy">{title}</h3>
          {right}
        </header>
      )}
      <div className={pad ? 'p-3 sm:p-4' : ''}>{children}</div>
    </section>
  );
}

const GRADE_STYLE: Record<Grade, string> = {
  Y: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  C: 'bg-amber-100 text-amber-900 border-amber-300',
  W: 'bg-orange-100 text-orange-900 border-orange-300',
  D: 'bg-red-100 text-red-900 border-red-300',
};
const GRADE_WORD: Record<Grade, string> = { Y: 'Yes, 75% or above', C: 'Conditional, 60 to 75%', W: 'Weak, 40 to 60%', D: 'Deficient, below 40%' };

/** Grade chip: always shows the letter, never colour alone. */
export function GradeChip({ grade, size = 'md' }: { grade: Grade; size?: 'sm' | 'md' }) {
  return (
    <span
      title={GRADE_WORD[grade]}
      aria-label={`Grade ${grade}: ${GRADE_WORD[grade]}`}
      className={cn('inline-flex items-center justify-center rounded border font-bold', GRADE_STYLE[grade], size === 'md' ? 'h-6 w-6 text-sm' : 'h-5 w-5 text-xs')}
    >
      {grade}
    </span>
  );
}

/** One visible line explaining the grade letters, so nobody has to hover to learn what Y, C, W and D mean. */
export function GradeLegend({ className }: { className?: string }) {
  return (
    <p className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600', className)}>
      <span className="font-semibold text-slate-700">Grades:</span>
      {(['Y', 'C', 'W', 'D'] as Grade[]).map((g) => <span key={g} className="inline-flex items-center gap-1"><GradeChip grade={g} size="sm" /> {GRADE_WORD[g]}</span>)}
    </p>
  );
}

const SOURCE_STYLE: Record<SourceKind, string> = {
  CALC: 'bg-navy text-white',
  MIXED: 'bg-sky-100 text-sky-800 border border-sky-200',
  SELF: 'bg-slate-100 text-slate-700 border border-slate-300',
};
const SOURCE_HELP: Record<SourceKind, string> = {
  CALC: 'CALC: marks computed from data entered in this prototype',
  MIXED: 'MIXED: computed part plus judgement',
  SELF: 'SELF: self-scored against the rubric (sample baseline)',
};
/** P8 Source badge */
export function SourceBadge({ kind }: { kind: SourceKind }) {
  return <span title={SOURCE_HELP[kind]} className={cn('inline-block rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide', SOURCE_STYLE[kind])}>{kind}</span>;
}

/** Reality tag (mandatory on every module header) */
export function RealityTag({ tag }: { tag: Reality }) {
  const live = tag === 'PARTLY LIVE';
  return (
    <span
      title={live ? 'Backed by working software in the pilot, with limits. Safe to say "working in pilot".' : 'Designed to show direction. Say "this is what we are building", not "this is live".'}
      className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold tracking-wide', live ? 'border-sky bg-sky-50 text-sky-800' : 'border-slate-400 bg-white text-slate-700')}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', live ? 'bg-sky' : 'bg-slate-400')} aria-hidden />
      {tag}
    </span>
  );
}

export function SampleChip({ className }: { className?: string }) {
  return <span className={cn('inline-block rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-[11px] font-bold tracking-wide text-amber-900', className)}>SAMPLE DATA</span>;
}

export function Chip({ children, tone = 'slate', className, title }: { children: ReactNode; tone?: 'slate' | 'sky' | 'green' | 'amber' | 'red' | 'navy'; className?: string; title?: string }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    sky: 'bg-sky-50 text-sky-800 border-sky-200',
    green: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    amber: 'bg-amber-100 text-amber-900 border-amber-300',
    red: 'bg-red-100 text-red-900 border-red-300',
    navy: 'bg-navy text-white border-navy',
  };
  return <span title={title} className={cn('inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium', tones[tone], className)}>{children}</span>;
}

export function Btn({ variant = 'primary', size = 'md', className, loading, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'outline' | 'danger'; size?: 'sm' | 'md'; loading?: boolean }) {
  const v = {
    primary: 'bg-navy text-white hover:bg-navy-700 disabled:bg-slate-300',
    outline: 'border border-navy text-navy hover:bg-navy-50 disabled:border-slate-300 disabled:text-slate-400',
    ghost: 'text-sky-700 hover:bg-sky-50 disabled:text-slate-400',
    danger: 'border border-red-300 text-red-800 hover:bg-red-50 disabled:text-slate-400',
  }[variant];
  return (
    <button
      type="button"
      {...p}
      disabled={p.disabled || loading}
      aria-busy={loading || undefined}
      className={cn('inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky disabled:cursor-not-allowed', size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm', loading && variant === 'primary' && 'disabled:!bg-navy disabled:opacity-80', v, className)}
    >
      {loading && <Spinner size={size === 'sm' ? 12 : 15} />}
      {children}
    </button>
  );
}

/** Number input that lets the user clear and retype; commits valid numbers immediately. */
export function NumInput({ value, onChange, min, max, step = 1, className, ariaLabel, disabled }: {
  value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; className?: string; ariaLabel: string; disabled?: boolean;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => { setText((t) => (Number(t) === value && t !== '' ? t : String(value))); }, [value]);
  return (
    <input
      type="number"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={text}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== '' && Number.isFinite(n)) onChange(min !== undefined && n < min ? min : max !== undefined && n > max ? max : n);
      }}
      onBlur={() => setText(String(value))}
      className={cn('w-20 rounded border border-slate-300 bg-white px-1.5 py-1 text-right text-sm tabular-nums focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky disabled:bg-slate-50 disabled:text-slate-500', className)}
    />
  );
}

export function TextInput({ value, onChange, ariaLabel, className, placeholder, type = 'text', autoComplete, disabled }: { value: string; onChange: (s: string) => void; ariaLabel: string; className?: string; placeholder?: string; type?: 'text' | 'email' | 'password'; autoComplete?: string; disabled?: boolean }) {
  return (
    <input
      aria-label={ariaLabel}
      type={type}
      autoComplete={autoComplete}
      disabled={disabled}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={cn('w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky disabled:bg-slate-50', className)}
    />
  );
}

export function Select<T extends string | number>({ value, onChange, options, ariaLabel, className, disabled }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; ariaLabel: string; className?: string; disabled?: boolean;
}) {
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      onChange={(e) => {
        const raw = e.target.value;
        const match = options.find((o) => String(o.value) === raw);
        if (match) onChange(match.value);
      }}
      className={cn('rounded border border-slate-300 bg-white px-2 py-1 text-sm focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky disabled:bg-slate-50', className)}
    >
      {options.map((o) => <option key={String(o.value)} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Callout({ tone = 'info', children, className, title }: { tone?: 'info' | 'warn' | 'ok' | 'bad'; children: ReactNode; className?: string; title?: string }) {
  const t = {
    info: 'border-sky-200 bg-sky-50 text-sky-900',
    warn: 'border-amber-300 bg-amber-50 text-amber-900',
    ok: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    bad: 'border-red-300 bg-red-50 text-red-900',
  }[tone];
  return (
    <div role="note" className={cn('rounded-md border px-3 py-2 text-sm', t, className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children}
    </div>
  );
}

/** Hover / focus tooltip for formula inputs (keyboard accessible). */
export function Tip({ content, children, align = 'left' }: { content: ReactNode; children: ReactNode; align?: 'left' | 'right' }) {
  return (
    <span className="group relative inline-flex" tabIndex={0}>
      {children}
      <span role="tooltip" className={cn('pointer-events-none absolute top-full z-30 mt-1 hidden w-64 rounded-md bg-navy-900 px-2.5 py-2 text-xs font-normal text-white shadow-lg group-hover:block group-focus:block', align === 'left' ? 'left-0' : 'right-0')}>
        {content}
      </span>
    </span>
  );
}

/** P7 Gate chip: tick or cross, computed value and threshold, inputs on hover. */
export function GateChip({ gate, compact }: { gate: Gate; compact?: boolean }) {
  return (
    <Tip content={<><span className="font-semibold">{gate.label}</span><br />Required: {gate.required}<br />Actual: {gate.actual}<br /><span className="text-slate-300">{gate.detail}</span></>}>
      <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold', gate.pass ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-red-300 bg-red-50 text-red-900')}>
        {gate.pass ? <Check size={13} aria-hidden /> : <X size={13} aria-hidden />}
        <span>{gate.pass ? 'Complied' : 'Not complied'}</span>
        {!compact && <span className="font-normal">· {gate.actual}</span>}
      </span>
    </Tip>
  );
}

export function Tabs<T extends string>({ tabs, active, onChange, label }: { tabs: { key: T; label: string; sub?: string }[]; active: T; onChange: (k: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-1 border-b border-slate-200">
      {tabs.map((t, i) => (
        <button
          key={t.key}
          role="tab"
          type="button"
          id={`tab-${t.key}`}
          aria-selected={active === t.key}
          tabIndex={active === t.key ? 0 : -1}
          onClick={() => onChange(t.key)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') onChange(tabs[(i + 1) % tabs.length].key);
            if (e.key === 'ArrowLeft') onChange(tabs[(i - 1 + tabs.length) % tabs.length].key);
          }}
          className={cn('-mb-px rounded-t-md border border-b-0 px-3 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', active === t.key ? 'border-slate-200 bg-white text-navy' : 'border-transparent text-slate-600 hover:text-navy')}
        >
          {t.sub && <span className="mr-1.5 text-[10px] font-bold text-sky-700">{t.sub}</span>}
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ pct, tone = 'sky', label }: { pct: number; tone?: 'sky' | 'green' | 'amber' | 'red'; label?: string }) {
  const c = { sky: 'bg-sky', green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-red-500' }[tone];
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn('h-full rounded-full', c)} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
  );
}

export const fmt = (n: number, d = 2): string => (Number.isFinite(n) ? round(n, d).toFixed(d) : '—');
export const fmt1 = (n: number): string => fmt(n, 1);

export function Delta({ now, base, d = 2 }: { now: number; base: number; d?: number }) {
  const diff = now - base;
  if (Math.abs(diff) < 0.005) return <span className="text-xs text-slate-500">= sample baseline</span>;
  return (
    <span className={cn('text-xs font-semibold', diff > 0 ? 'text-emerald-800' : 'text-red-800')}>
      {diff > 0 ? '▲ +' : '▼ '}{fmt(diff, d)} vs sample
    </span>
  );
}

/** A table that scrolls sideways inside its own box on narrow screens instead of widening the whole page. */
export function ScrollTable({ children, ...rest }: React.ComponentProps<'table'>) {
  return <div className="relative max-w-full overflow-x-auto"><table {...rest}>{children}</table></div>;
}
