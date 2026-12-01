import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { AuthContext } from './authContext'
import type { Auth, AuthUser } from './authContext'
import { friendlyAuthError, normalizeUsername, passwordError, usernameError, usernameToEmail } from './username'

function toUser(session: Session | null): AuthUser | null {
  if (!session) return null
  const meta = session.user.user_metadata as { username?: unknown }
  const username = typeof meta.username === 'string' ? meta.username : (session.user.email ?? '').split('@')[0]
  return { id: session.user.id, username }
}

export function AuthProvider({ client, children }: { client: SupabaseClient | null; children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  // Without Supabase there is nothing to load: start as a guest.
  const [loaded, setLoaded] = useState(client == null)

  useEffect(() => {
    if (!client) return
    let active = true
    client.auth.getSession().then(({ data }) => {
      if (!active) return
      setUser(toUser(data.session))
      setLoaded(true)
    })
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      // Only react to a different user, so token refreshes don't remount the song store.
      setUser((prev) => {
        const next = toUser(session)
        return prev?.id === next?.id ? prev : next
      })
      setLoaded(true)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [client])

  const signIn = useCallback<Auth['signIn']>(
    async (rawUsername, password) => {
      if (!client) return 'Accounts are not available on this site.'
      const username = normalizeUsername(rawUsername)
      if (!username || !password) return 'Enter your username and password.'
      const { error } = await client.auth.signInWithPassword({ email: usernameToEmail(username), password })
      return error ? friendlyAuthError(error.message) : null
    },
    [client],
  )

  const signUp = useCallback<Auth['signUp']>(
    async (rawUsername, password) => {
      if (!client) return 'Accounts are not available on this site.'
      const username = normalizeUsername(rawUsername)
      const invalid = usernameError(username) ?? passwordError(password)
      if (invalid) return invalid
      const { data, error } = await client.auth.signUp({
        email: usernameToEmail(username),
        password,
        options: { data: { username } },
      })
      if (error) return friendlyAuthError(error.message)
      // With email confirmation on, Supabase creates the user without logging in.
      if (!data.session) return friendlyAuthError('Email not confirmed')
      return null
    },
    [client],
  )

  const signOut = useCallback(async () => {
    if (client) await client.auth.signOut()
  }, [client])

  const value = useMemo<Auth>(
    () => ({
      configured: client != null,
      status: !loaded ? 'loading' : user ? 'user' : 'guest',
      user,
      signIn,
      signUp,
      signOut,
    }),
    [client, loaded, user, signIn, signUp, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
