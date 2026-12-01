import { useEffect, useState } from 'react'

/**
 * State that survives page reloads. `isValid` guards against stale or
 * hand-edited values: anything that fails it falls back to `initial`.
 */
export function useLocalStorage<T>(key: string, initial: T, isValid: (value: unknown) => value is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw != null) {
        const parsed: unknown = JSON.parse(raw)
        if (isValid(parsed)) return parsed
      }
    } catch {
      // Private mode or corrupt JSON: use the default.
    }
    return initial
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage full or unavailable; state still works for this session.
    }
  }, [key, value])

  return [value, setValue] as const
}
