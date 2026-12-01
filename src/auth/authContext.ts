import { createContext, useContext } from 'react'

export interface AuthUser {
  id: string
  username: string
}

export interface Auth {
  /** False when the site was built without Supabase settings (guest mode only). */
  configured: boolean
  status: 'loading' | 'guest' | 'user'
  user: AuthUser | null
  /** Each returns an error message, or null on success. */
  signIn: (username: string, password: string) => Promise<string | null>
  signUp: (username: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<Auth | null>(null)

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}
