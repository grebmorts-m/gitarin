import { describe, expect, it } from 'vitest'
import { friendlyAuthError, normalizeUsername, passwordError, usernameError, usernameToEmail } from './username'

describe('usernames', () => {
  it('normalizes case and whitespace', () => {
    expect(normalizeUsername('  Miklos.S ')).toBe('miklos.s')
  })

  it('validates like the database does', () => {
    expect(usernameError('ab')).toMatch(/too short/)
    expect(usernameError('a'.repeat(31))).toMatch(/too long/)
    expect(usernameError('bad name')).toMatch(/aren’t allowed/)
    expect(usernameError('åsa')).toMatch(/aren’t allowed/)
    expect(usernameError('guitar_hero-1.0')).toBeNull()
  })

  it('maps to a reserved, unroutable email domain', () => {
    expect(usernameToEmail('Strummer')).toBe('strummer@users.gitarin.invalid')
  })

  it('requires 8-character passwords', () => {
    expect(passwordError('1234567')).toMatch(/at least 8/)
    expect(passwordError('12345678')).toBeNull()
  })

  it('rewrites auth errors for usernames', () => {
    expect(friendlyAuthError('Invalid login credentials')).toBe('Wrong username or password.')
    expect(friendlyAuthError('User already registered')).toMatch(/taken/)
    expect(friendlyAuthError('Email not confirmed')).toMatch(/email confirmation/)
    expect(friendlyAuthError('TypeError: Failed to fetch')).toMatch(/reach the server/)
    expect(friendlyAuthError('weird')).toBe('Something went wrong: weird')
  })
})
