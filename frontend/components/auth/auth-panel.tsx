'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, BookOpen, LibraryBig, ShieldCheck } from 'lucide-react'
import { authClient } from '@/lib/auth-client'

type AuthMode = 'sign-in' | 'sign-up'

export function AuthPanel() {
  const router = useRouter()
  const [mode, setMode] = useState<AuthMode>('sign-in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const isSignUp = mode === 'sign-up'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const result = isSignUp
        ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
        : await authClient.signIn.email({ email: email.trim(), password })

      if (result.error) {
        setError('Não foi possível concluir o acesso. Confira os dados e tente novamente.')
        return
      }

      router.replace('/')
      router.refresh()
    } catch {
      setError('Não foi possível conectar ao serviço. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-svh bg-background px-4 py-6 sm:px-8 sm:py-6">
      <div className="mx-auto flex min-h-[calc(100svh-3rem)] max-w-6xl flex-col overflow-hidden rounded-[2rem] border border-border bg-card shadow-xl shadow-foreground/5 md:min-h-[calc(100svh-3rem)] md:flex-row">
        <section className="relative flex min-h-64 flex-1 flex-col justify-between overflow-hidden bg-primary p-8 text-primary-foreground sm:p-12 md:min-h-full md:p-8">
          <div className="relative z-10 flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-primary-foreground/10">
              <BookOpen aria-hidden="true" className="size-5" />
            </span>
            <span className="font-mono text-sm tracking-[0.18em]">ESTANTE</span>
          </div>
          <div className="relative z-10 mt-12 max-w-lg md:mt-0">
            <p className="mb-4 font-mono text-xs uppercase tracking-[0.22em] text-primary-foreground/70">Biblioteca comunitária</p>
            <h1 className="text-balance text-4xl font-medium leading-tight tracking-[-0.045em] sm:text-5xl md:text-4xl lg:text-6xl">
              Histórias circulam melhor.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-primary-foreground/75">
              Encontre seu próximo livro, acompanhe seus empréstimos e devolva quando terminar.
            </p>
          </div>
          <div className="relative z-10 mt-12 flex items-center gap-2 text-sm text-primary-foreground/70 md:mt-0">
            <ShieldCheck aria-hidden="true" className="size-4" />
            <span>Acesso protegido para cada leitor</span>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-14 -right-12 flex rotate-[-9deg] gap-3 opacity-20">
            <div className="h-56 w-20 rounded-t-lg border border-primary-foreground/70" />
            <div className="h-64 w-24 rounded-t-lg border border-primary-foreground/70" />
            <div className="h-48 w-16 rounded-t-lg border border-primary-foreground/70" />
          </div>
        </section>

        <section className="flex w-full flex-col justify-center p-7 sm:p-12 md:w-[27rem] md:shrink-0 md:p-8">
          <div className="mb-8 flex items-center gap-2 text-sm text-muted-foreground">
            <LibraryBig aria-hidden="true" className="size-4 text-primary" />
            Biblioteca digital
          </div>
          <h2 className="text-3xl font-medium tracking-tight text-foreground">
            {isSignUp ? 'Crie sua conta' : 'Bem-vindo de volta'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {isSignUp ? 'Cadastre-se para começar a explorar o catálogo.' : 'Entre para acessar o catálogo e seus empréstimos.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
            {isSignUp && (
              <div className="flex flex-col gap-2">
                <label htmlFor="name" className="text-sm font-medium">Nome</label>
                <input id="name" name="name" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="h-12 rounded-xl border border-input bg-background px-4 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="text-sm font-medium">E-mail</label>
              <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 rounded-xl border border-input bg-background px-4 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="password" className="text-sm font-medium">Senha</label>
              <input id="password" name="password" type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 rounded-xl border border-input bg-background px-4 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring" />
              {isSignUp && <span className="text-xs text-muted-foreground">Use pelo menos 8 caracteres.</span>}
            </div>
            {error && <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
            <button type="submit" disabled={loading} className="mt-1 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? 'Aguarde…' : isSignUp ? 'Criar conta' : 'Entrar'}
              {!loading && <ArrowRight aria-hidden="true" className="size-4" />}
            </button>
          </form>

          <p className="mt-7 text-sm text-muted-foreground">
            {isSignUp ? 'Já tem uma conta?' : 'Ainda não tem uma conta?'}{' '}
            <button type="button" onClick={() => { setError(null); setMode(isSignUp ? 'sign-in' : 'sign-up') }} className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {isSignUp ? 'Entrar' : 'Cadastre-se'}
            </button>
          </p>
          <p className="mt-10 text-xs text-muted-foreground">
            Sua senha é armazenada com hash seguro.
          </p>
        </section>
      </div>
    </main>
  )
}
