import { useCallback, useEffect, useRef, useState } from 'react'
import { messageFor } from '../app/asyncState'

export type QueryFilters = Record<string, string | number | boolean | null | undefined>

export type PageResult<T> = {
  items: T[]
  total: number
  limit?: number
  offset?: number
}

type UsePaginatedResourceOptions<T, F extends QueryFilters> = {
  load: (query: F & { limit: number; offset: number }) => Promise<PageResult<T>>
  initialFilters?: F
  initialPageSize?: number
  onError?: (error: unknown) => void
}

export function usePaginatedResource<T, F extends QueryFilters = QueryFilters>({
  load,
  initialFilters,
  initialPageSize = 25,
  onError,
}: UsePaginatedResourceOptions<T, F>) {
  const [rows, setRows] = useState<T[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSizeState] = useState(initialPageSize)
  const [filters, setFiltersState] = useState<F>((initialFilters || {}) as F)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const requestId = useRef(0)
  const loadRef = useRef(load)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    loadRef.current = load
  }, [load])

  useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(page, pageCount)

  useEffect(() => {
    const id = ++requestId.current
    let active = true
    loadRef
      .current({
        ...filters,
        limit: pageSize,
        offset: (safePage - 1) * pageSize,
      } as F & { limit: number; offset: number })
      .then(result => {
        if (!active || id !== requestId.current) return
        setRows(result.items)
        setTotal(result.total)
        setError('')
      })
      .catch(failure => {
        if (!active || id !== requestId.current) return
        setError(messageFor(failure))
        onErrorRef.current?.(failure)
      })
      .finally(() => {
        if (active && id === requestId.current) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [safePage, pageSize, filters, reloadKey])

  const setFilters = useCallback((next: F | ((current: F) => F)) => {
    setFiltersState(current => (typeof next === 'function' ? next(current) : next))
    setLoading(true)
    setError('')
    setPage(1)
  }, [])

  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    setReloadKey(current => current + 1)
  }, [])

  const changePage = useCallback((next: number) => {
    setLoading(true)
    setError('')
    setPage(Math.max(1, next))
  }, [])

  const changePageSize = useCallback((next: number) => {
    setPageSizeState(next)
    setLoading(true)
    setError('')
    setPage(1)
  }, [])

  return {
    rows,
    total,
    page: safePage,
    pageSize,
    pageCount,
    filters,
    loading,
    error,
    setPage: changePage,
    setPageSize: changePageSize,
    setFilters,
    reload,
  }
}
