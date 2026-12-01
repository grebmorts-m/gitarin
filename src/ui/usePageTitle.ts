import { useEffect } from 'react'

/** Sets the browser tab title, e.g. "Sunday Song · Gitarin". */
export function usePageTitle(title: string | null | undefined): void {
  useEffect(() => {
    document.title = title ? `${title} · Gitarin` : 'Gitarin'
  }, [title])
}
