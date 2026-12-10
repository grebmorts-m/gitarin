import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { EMPTY_LIBRARY } from '../gear'
import type { GearLibrary } from '../gear'
import type { GearRepository } from './GearRepository'
import { GearStoreContext } from './gearStoreContext'
import type { StoreStatus } from './songStoreContext'

const SAVE_DELAY_MS = 400

/** Holds the user's gear library in memory and writes it back shortly after each change. */
export function GearStoreProvider({ repo, children }: { repo: GearRepository; children: ReactNode }) {
  const [status, setStatus] = useState<StoreStatus>('loading')
  const [library, setLibrary] = useState<GearLibrary>(EMPTY_LIBRARY)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const libraryRef = useRef<GearLibrary>(EMPTY_LIBRARY)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlight = useRef(0)
  const [loadCount, setLoadCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    repo.load().then(
      (lib) => {
        // A change still waiting to be saved wins over what's stored.
        if (cancelled || timer.current) return
        libraryRef.current = lib
        setLibrary(lib)
        setLoadError(null)
        setStatus('ready')
      },
      (e: unknown) => {
        if (cancelled) return
        setLoadError(e instanceof Error ? e.message : String(e))
        setStatus('error')
      },
    )
    return () => {
      cancelled = true
    }
  }, [repo, loadCount])

  const refresh = useCallback(() => setLoadCount((n) => n + 1), [])
  useEffect(() => repo.subscribe?.(refresh), [repo, refresh])

  const persist = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    inFlight.current++
    repo
      .save(libraryRef.current)
      .then(
        () => setSaveError(null),
        (e: unknown) => setSaveError(e instanceof Error ? e.message : 'Saving failed'),
      )
      .finally(() => {
        inFlight.current--
        setSaving(timer.current !== null || inFlight.current > 0)
      })
  }, [repo])

  // Write a pending change right away when the tab is hidden or closed.
  useEffect(() => {
    const flush = () => timer.current && persist()
    const onVisibility = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [persist])

  const update = useCallback<(change: (lib: GearLibrary) => GearLibrary) => void>(
    (change) => {
      const next = change(libraryRef.current)
      if (next === libraryRef.current) return
      libraryRef.current = next
      setLibrary(next)
      setSaving(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(persist, SAVE_DELAY_MS)
    },
    [persist],
  )

  const value = useMemo(
    () => ({ status, loadError, library, saving, saveError, update, refresh }),
    [status, loadError, library, saving, saveError, update, refresh],
  )
  return <GearStoreContext.Provider value={value}>{children}</GearStoreContext.Provider>
}
