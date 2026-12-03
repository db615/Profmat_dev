export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

export const messageFor = (failure: unknown) =>
  failure instanceof Error ? failure.message : 'Something went wrong'
