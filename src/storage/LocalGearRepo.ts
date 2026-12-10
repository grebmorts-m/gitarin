import { EMPTY_LIBRARY, readLibrary } from '../gear'
import type { GearLibrary } from '../gear'
import type { GearRepository } from './GearRepository'

export const LOCAL_GEAR_KEY = 'gitarin.gear.v1'

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** The gear library saved in this browser (localStorage). Used in guest mode. */
export class LocalGearRepo implements GearRepository {
  private readonly injected: KeyValueStore | undefined
  private readonly key: string

  constructor(storage?: KeyValueStore, key = LOCAL_GEAR_KEY) {
    this.injected = storage
    this.key = key
  }

  /** Read lazily so importing this module never touches localStorage (absent in Node < 25). */
  private get storage(): KeyValueStore {
    return this.injected ?? localStorage
  }

  async load(): Promise<GearLibrary> {
    try {
      const raw = this.storage.getItem(this.key)
      return (raw && readLibrary(JSON.parse(raw))) || EMPTY_LIBRARY
    } catch {
      return EMPTY_LIBRARY
    }
  }

  async save(library: GearLibrary): Promise<void> {
    this.storage.setItem(this.key, JSON.stringify(library))
  }

  /** Empties the browser's library (after it was moved into an account). */
  async clear(): Promise<void> {
    this.storage.removeItem(this.key)
  }

  subscribe(onChange: () => void): () => void {
    if (typeof window === 'undefined') return () => {}
    const onStorage = (e: StorageEvent) => {
      if (e.key === this.key || e.key === null) onChange()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }
}

export const localGearRepo = new LocalGearRepo()
