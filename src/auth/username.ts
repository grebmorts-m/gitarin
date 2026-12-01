/**
 * Supabase Auth needs an email address, but Gitarin only asks for a username.
 * Each username maps to a placeholder address on a reserved domain (".invalid"
 * can never receive mail), so no email is ever sent to a real person.
 */
export const AUTH_EMAIL_DOMAIN = 'users.gitarin.invalid'

export const USERNAME_RULES = 'Use 3–30 letters, digits, dots, dashes or underscores.'
export const MIN_PASSWORD = 8

/** Usernames are case-insensitive: "Miklos" and "miklos" are the same account. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase()
}

/** Error message, or null when the (normalized) username is fine. Mirrors the database check. */
export function usernameError(username: string): string | null {
  if (username.length < 3) return 'Username is too short. ' + USERNAME_RULES
  if (username.length > 30) return 'Username is too long. ' + USERNAME_RULES
  if (!/^[a-z0-9_.-]+$/.test(username)) return 'Username has characters that aren’t allowed. ' + USERNAME_RULES
  return null
}

export function passwordError(password: string): string | null {
  return password.length < MIN_PASSWORD ? `Password must be at least ${MIN_PASSWORD} characters.` : null
}

export function usernameToEmail(username: string): string {
  return `${normalizeUsername(username)}@${AUTH_EMAIL_DOMAIN}`
}

/** Turns Supabase Auth errors into messages that make sense for usernames. */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Wrong username or password.'
  if (m.includes('already registered') || m.includes('already exists')) return 'That username is taken. Try another one.'
  if (m.includes('email not confirmed')) return 'This account isn’t active yet. (The app owner needs to turn off email confirmation in Supabase.)'
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many attempts. Wait a minute and try again.'
  if (m.includes('password')) return message
  if (m.includes('fetch') || m.includes('network')) return 'Can’t reach the server. Check your connection.'
  return 'Something went wrong: ' + message
}
