import { useEffect, useState } from 'react'
import * as PopoverPrimitive from '@radix-ui/react-popover'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { controlClass } from '@/components/ui/field'
import { formatDisplay, formatLong, monthGrid, monthNames, parseISO, parseTyped, toISO, todayISO as todayWIB, weekdayLabels } from '@/lib/date'
import { cn } from '@/lib/cn'

/**
 * Pemilih tanggal buatan sendiri (bukan bawaan peramban).
 * value dan onChange memakai teks "YYYY-MM-DD"; teks kosong berarti belum dipilih.
 * min dan max (opsional) membatasi tanggal yang bisa dipilih. required: tanggal tidak bisa dikosongkan.
 * Tanggal bisa diketik atau dipilih dari kalender. Ketikan yang salah mengirim '' dan menandai kolom aria-invalid.
 */
export function DatePicker({ id, value, onChange, min, max, placeholder = 'Pilih tanggal', disabled, required, ...rest }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => {
    const base = parseISO(value) ?? new Date()
    return { year: base.getFullYear(), month: base.getMonth() }
  })

  const todayISO = todayWIB()
  const [draft, setDraft] = useState(null) // teks yang sedang diketik; null = tampilkan value
  const [error, setError] = useState('')

  // Nilai yang datang dari luar (reset formulir, pilih di kalender) menggantikan ketikan.
  useEffect(() => {
    if (value) {
      setDraft(null)
      setError('')
    }
  }, [value])

  function commit() {
    if (draft === null) return
    const typed = draft.trim()
    if (!typed) {
      setDraft(null)
      setError('')
      if (!required && value) onChange('')
      return
    }
    const result = parseTyped(typed, todayISO)
    let problem = result.error ?? ''
    if (!problem && max && result.iso > max) problem = `Tanggal setelah ${formatDisplay(max)} tidak bisa dipakai.`
    if (!problem && min && result.iso < min) problem = `Tanggal sebelum ${formatDisplay(min)} tidak bisa dipakai.`
    setError(problem)
    if (problem) {
      // Kosongkan nilai supaya formulir tidak diam-diam menyimpan tanggal lama.
      if (value) onChange('')
      return
    }
    setDraft(null)
    if (result.iso !== value) onChange(result.iso)
  }
  const isBlocked = (iso) => Boolean((min && iso < min) || (max && iso > max))

  function handleOpenChange(next) {
    if (next) {
      const base = parseISO(value) ?? new Date()
      setView({ year: base.getFullYear(), month: base.getMonth() })
    }
    setOpen(next)
  }

  function shiftMonth(delta) {
    setView((current) => {
      const date = new Date(current.year, current.month + delta, 1)
      return { year: date.getFullYear(), month: date.getMonth() }
    })
  }

  function pick(iso) {
    setDraft(null)
    setError('')
    onChange(iso)
    setOpen(false)
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <div className="min-w-0">
        <PopoverPrimitive.Anchor className="relative">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            disabled={disabled}
            placeholder={placeholder}
            value={draft ?? formatDisplay(value)}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={(event) => event.target.select()}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && draft !== null) {
                event.preventDefault()
                commit()
              }
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error && id ? `${id}-salah` : undefined}
            className={cn(controlClass, 'pr-8', error && 'border-bahaya')}
            {...rest}
          />
          <PopoverPrimitive.Trigger
            type="button"
            disabled={disabled}
            aria-label="Buka kalender"
            className="absolute inset-y-0 right-0 flex w-8 items-center justify-center rounded-r-lg text-tinta-redup hover:text-tinta disabled:opacity-50"
          >
            <CalendarDays className="size-4" aria-hidden="true" />
          </PopoverPrimitive.Trigger>
        </PopoverPrimitive.Anchor>
        {error ? (
          <p id={id ? `${id}-salah` : undefined} role="alert" className="mt-1 text-xs text-bahaya">
            {error}
          </p>
        ) : null}
      </div>

      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-[60] w-[17.5rem] rounded-xl border border-garis bg-lembar p-3 shadow-pop"
        >
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="icon-sm" aria-label="Bulan sebelumnya" onClick={() => shiftMonth(-1)}>
              <ChevronLeft />
            </Button>
            <p className="text-sm font-medium" aria-live="polite">
              {monthNames[view.month]} {view.year}
            </p>
            <Button variant="ghost" size="icon-sm" aria-label="Bulan berikutnya" onClick={() => shiftMonth(1)}>
              <ChevronRight />
            </Button>
          </div>

          <div className="mt-2 grid grid-cols-7 text-center text-xs text-tinta-redup">
            {weekdayLabels.map((label) => (
              <span key={label} className="py-1">
                {label}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {monthGrid(view.year, view.month).map((date) => {
              const iso = toISO(date)
              const selected = iso === value
              const inMonth = date.getMonth() === view.month
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isBlocked(iso)}
                  aria-label={formatLong(date)}
                  aria-pressed={selected}
                  onClick={() => pick(iso)}
                  className={cn(
                    'flex size-9 items-center justify-center rounded-lg text-sm tabular-nums disabled:pointer-events-none disabled:opacity-30',
                    selected
                      ? 'bg-tombol font-medium text-white'
                      : 'hover:bg-garis-halus',
                    !selected && !inMonth && 'text-tinta-redup/60',
                    !selected && iso === todayISO && 'font-semibold text-pena ring-1 ring-pena/40 ring-inset',
                  )}
                >
                  {date.getDate()}
                </button>
              )
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-garis pt-2">
            <Button variant="ghost" size="sm" disabled={isBlocked(todayISO)} onClick={() => pick(todayISO)}>
              Hari ini
            </Button>
            {required ? null : (
              <Button variant="ghost" size="sm" disabled={!value} onClick={() => pick('')}>
                Hapus
              </Button>
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
