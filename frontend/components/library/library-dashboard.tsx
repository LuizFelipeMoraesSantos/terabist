'use client'

import { useMemo, useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { useRouter } from 'next/navigation'
import { ArrowDownLeft, ArrowUpRight, BookOpen, Check, Clock3, LibraryBig, LogOut, Plus, Search, Sparkles, X } from 'lucide-react'
import { authClient } from '@/lib/auth-client'

type Book = { id: number; title: string; available: boolean }
type Loan = { id: number; bookId: number; title: string; borrowedAt: string; returnedAt: string | null; active: boolean }
type LibraryData = { books: Book[]; loans: Loan[] }
type View = 'catalog' | 'loans'

const fetcher = async (url: string): Promise<LibraryData> => {
  const response = await fetch(url, { credentials: 'same-origin' })
  if (!response.ok) throw new Error('Não foi possível carregar os dados da biblioteca.')
  return response.json()
}

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' })

export function LibraryDashboard({ userName, userEmail }: { userName: string; userEmail: string }) {
  const router = useRouter()
  const { data, error, isLoading, mutate } = useSWR<LibraryData>('/api/library', fetcher)
  const [view, setView] = useState<View>('catalog')
  const [query, setQuery] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [showBookForm, setShowBookForm] = useState(false)
  const [bookTitle, setBookTitle] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [savingBook, setSavingBook] = useState(false)

  const books = data?.books ?? []
  const loans = data?.loans ?? []
  const activeLoans = loans.filter((loan) => loan.active)
  const availableCount = books.filter((book) => book.available).length
  const filteredBooks = useMemo(() => books.filter((book) => {
    const matchesQuery = book.title.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'))
    return matchesQuery && (!availableOnly || book.available)
  }), [books, query, availableOnly])

  async function submitBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSavingBook(true)
    setActionError(null)
    setNotice(null)
    try {
      const response = await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: bookTitle }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        setActionError(payload.error ?? 'Não foi possível cadastrar o livro.')
        return
      }
      setBookTitle('')
      setShowBookForm(false)
      setNotice('Livro adicionado ao catálogo.')
      await mutate()
    } catch {
      setActionError('Não foi possível conectar ao serviço. Tente novamente.')
    } finally {
      setSavingBook(false)
    }
  }

  async function borrowBook(bookId: number) {
    setBusyId(bookId)
    setActionError(null)
    setNotice(null)
    try {
      const response = await fetch('/api/loans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        setActionError(payload.error ?? 'Não foi possível realizar o empréstimo.')
        return
      }
      setNotice('Empréstimo registrado. Boa leitura!')
      await mutate()
    } catch {
      setActionError('Não foi possível conectar ao serviço. Tente novamente.')
    } finally {
      setBusyId(null)
    }
  }

  async function returnBook(loanId: number) {
    setBusyId(loanId)
    setActionError(null)
    setNotice(null)
    try {
      const response = await fetch(`/api/loans/${loanId}/return`, { method: 'POST' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        setActionError(payload.error ?? 'Não foi possível registrar a devolução.')
        return
      }
      setNotice('Devolução registrada. Obrigado por compartilhar a leitura.')
      await mutate()
    } catch {
      setActionError('Não foi possível conectar ao serviço. Tente novamente.')
    } finally {
      setBusyId(null)
    }
  }

  async function signOut() {
    await authClient.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <main className="min-h-svh bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <a href="#inicio" className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><BookOpen aria-hidden="true" className="size-5" /></span>
            <span className="font-mono text-sm font-semibold tracking-[0.16em]">ESTANTE</span>
          </a>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium">{userName}</p>
              <p className="text-xs text-muted-foreground">{userEmail}</p>
            </div>
            <button type="button" onClick={signOut} className="inline-flex size-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Sair da conta" title="Sair">
              <LogOut aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <div id="inicio" className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-8 sm:pt-12">
        <section className="flex flex-col gap-8 border-b border-border pb-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-primary"><Sparkles aria-hidden="true" className="size-4" /> Seu próximo capítulo</p>
            <h1 className="text-balance text-4xl font-medium tracking-[-0.045em] sm:text-5xl">Um bom livro muda o ritmo do dia.</h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">Explore a estante, encontre uma leitura e acompanhe tudo o que está com você.</p>
          </div>
          <div className="flex gap-3 md:pb-1">
            <div className="min-w-28 rounded-2xl border border-border bg-card px-4 py-3">
              <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">No catálogo</p>
              <p className="mt-2 text-2xl font-medium tabular-nums">{isLoading ? '—' : books.length}</p>
            </div>
            <div className="min-w-28 rounded-2xl border border-border bg-card px-4 py-3">
              <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Disponíveis</p>
              <p className="mt-2 text-2xl font-medium tabular-nums">{isLoading ? '—' : availableCount}</p>
            </div>
            <div className="min-w-28 rounded-2xl border border-border bg-card px-4 py-3">
              <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Com você</p>
              <p className="mt-2 text-2xl font-medium tabular-nums">{isLoading ? '—' : activeLoans.length}</p>
            </div>
          </div>
        </section>

        <nav aria-label="Seções da biblioteca" className="mt-7 flex gap-2 border-b border-border">
          <button type="button" onClick={() => setView('catalog')} aria-current={view === 'catalog' ? 'page' : undefined} className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition ${view === 'catalog' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
            <LibraryBig aria-hidden="true" className="size-4" /> Catálogo
          </button>
          <button type="button" onClick={() => setView('loans')} aria-current={view === 'loans' ? 'page' : undefined} className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition ${view === 'loans' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
            <Clock3 aria-hidden="true" className="size-4" /> Meus empréstimos <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs">{activeLoans.length}</span>
          </button>
        </nav>

        {notice && <p role="status" className="mt-5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">{notice}</p>}
        {actionError && <p role="alert" className="mt-5 rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">{actionError}</p>}
        {error && <div role="alert" className="mt-6 rounded-2xl border border-destructive/20 bg-destructive/10 p-5 text-sm text-destructive">Não foi possível carregar a biblioteca. Atualize a página e tente novamente.</div>}

        {view === 'catalog' && !error && (
          <section aria-labelledby="catalog-title" className="pt-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="catalog-title" className="text-2xl font-medium tracking-tight">Todos os livros</h2>
                <p className="mt-1 text-sm text-muted-foreground">{isLoading ? 'Carregando catálogo…' : `${filteredBooks.length} ${filteredBooks.length === 1 ? 'título' : 'títulos'} na estante`}</p>
              </div>
              <button type="button" onClick={() => { setShowBookForm(true); setActionError(null) }} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                <Plus aria-hidden="true" className="size-4" /> Adicionar livro
              </button>
            </div>

            {showBookForm && (
              <form onSubmit={submitBook} className="mt-5 flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-end">
                <div className="flex flex-1 flex-col gap-2">
                  <label htmlFor="book-title" className="text-sm font-medium">Título do livro</label>
                  <input id="book-title" value={bookTitle} maxLength={180} required onChange={(event) => setBookTitle(event.target.value)} placeholder="Ex.: O nome do vento" className="h-11 rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setShowBookForm(false); setBookTitle('') }} className="inline-flex h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-medium transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><X aria-hidden="true" className="size-4" /> Cancelar</button>
                  <button type="submit" disabled={savingBook} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60">{savingBook ? 'Salvando…' : 'Salvar livro'}</button>
                </div>
              </form>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <label className="relative flex flex-1 items-center">
                <Search aria-hidden="true" className="absolute left-3 size-4 text-muted-foreground" />
                <input aria-label="Buscar no catálogo" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar pelo título" className="h-11 w-full rounded-xl border border-input bg-card pl-10 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </label>
              <button type="button" aria-pressed={availableOnly} onClick={() => setAvailableOnly((current) => !current)} className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${availableOnly ? 'border-primary bg-primary/5 text-primary' : 'border-border bg-card text-muted-foreground hover:text-foreground'}`}>
                <Check aria-hidden="true" className="size-4" /> Apenas disponíveis
              </button>
            </div>

            {isLoading ? (
              <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((item) => <div key={item} className="h-52 animate-pulse rounded-2xl border border-border bg-muted" />)}
              </div>
            ) : filteredBooks.length ? (
              <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredBooks.map((book, index) => <BookCard key={book.id} book={book} index={index} busy={busyId === book.id} onBorrow={borrowBook} />)}
              </div>
            ) : (
              <div className="mt-7 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
                <BookOpen aria-hidden="true" className="mx-auto size-8 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-medium">Nenhum livro encontrado</h3>
                <p className="mt-2 text-sm text-muted-foreground">Tente outro título ou adicione um novo à estante.</p>
              </div>
            )}
          </section>
        )}

        {view === 'loans' && !error && (
          <section aria-labelledby="loans-title" className="pt-7">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 id="loans-title" className="text-2xl font-medium tracking-tight">Meus empréstimos</h2>
                <p className="mt-1 text-sm text-muted-foreground">Acompanhe os livros que estão com você.</p>
              </div>
            </div>
            {isLoading ? <div className="mt-6 h-40 animate-pulse rounded-2xl bg-muted" /> : loans.length ? (
              <div className="mt-6 divide-y divide-border rounded-2xl border border-border bg-card">
                {loans.map((loan) => (
                  <article key={loan.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                    <div className="flex items-start gap-4">
                      <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${loan.active ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'}`}><BookOpen aria-hidden="true" className="size-5" /></span>
                      <div>
                        <h3 className="font-medium">{loan.title}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">Retirado em {dateFormatter.format(new Date(loan.borrowedAt))}</p>
                        {loan.returnedAt && <p className="mt-1 text-sm text-muted-foreground">Devolvido em {dateFormatter.format(new Date(loan.returnedAt))}</p>}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${loan.active ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'}`}>
                        {loan.active ? <Clock3 aria-hidden="true" className="size-3.5" /> : <Check aria-hidden="true" className="size-3.5" />}
                        {loan.active ? 'Em andamento' : 'Devolvido'}
                      </span>
                      {loan.active && <button type="button" onClick={() => returnBook(loan.id)} disabled={busyId === loan.id} className="inline-flex h-10 items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium transition hover:bg-muted disabled:opacity-60"><ArrowDownLeft aria-hidden="true" className="size-4" />{busyId === loan.id ? 'Devolvendo…' : 'Devolver'}</button>}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
                <Clock3 aria-hidden="true" className="mx-auto size-8 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-medium">Sua estante está livre</h3>
                <p className="mt-2 text-sm text-muted-foreground">Quando pegar um livro emprestado, ele aparecerá aqui.</p>
                <button type="button" onClick={() => setView('catalog')} className="mt-5 text-sm font-medium text-primary underline-offset-4 hover:underline">Explorar catálogo</button>
              </div>
            )}
          </section>
        )}

        <footer className="mt-14 flex flex-col gap-2 border-t border-border pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>Estante · Biblioteca comunitária</span>
          <span>Livros disponíveis para circular.</span>
        </footer>
      </div>
    </main>
  )
}

function BookCard({ book, index, busy, onBorrow }: { book: Book; index: number; busy: boolean; onBorrow: (bookId: number) => void }) {
  const covers = [
    'bg-primary text-primary-foreground',
    'bg-accent text-accent-foreground',
    'bg-secondary text-secondary-foreground',
    'bg-muted text-foreground',
  ]

  return (
    <article className="group flex min-h-52 flex-col justify-between rounded-2xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-foreground/5">
      <div className="flex gap-4">
        <div aria-hidden="true" className={`flex h-32 w-24 shrink-0 items-end rounded-lg p-3 shadow-sm ${covers[index % covers.length]}`}>
          <span className="line-clamp-4 font-mono text-[11px] leading-relaxed">{book.title}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-start">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${book.available ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground'}`}>
            <span aria-hidden="true" className={`size-1.5 rounded-full ${book.available ? 'bg-primary' : 'bg-muted-foreground'}`} />
            {book.available ? 'Disponível' : 'Emprestado'}
          </span>
          <h3 className="mt-3 line-clamp-4 text-base font-medium leading-snug">{book.title}</h3>
          <p className="mt-auto pt-3 font-mono text-xs text-muted-foreground">Nº {String(book.id).padStart(3, '0')}</p>
        </div>
      </div>
      <button type="button" onClick={() => onBorrow(book.id)} disabled={!book.available || busy} className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50">
        {busy ? 'Registrando…' : book.available ? <>Pegar emprestado <ArrowUpRight aria-hidden="true" className="size-4" /></> : 'Indisponível'}
      </button>
    </article>
  )
}
