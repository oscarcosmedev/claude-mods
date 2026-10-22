// Una solicitud al modelo: tokens leídos de caché, escritos en caché y nuevos (sin caché).
export type CacheRequest = { turnId: string; read: number; write: number; fresh: number }

declare module 'claude-code' {
  interface PluginState {
    'cache-meter': {
      requests: CacheRequest[]
      // Última vez (ms epoch) que una solicitud leyó o escribió caché; null si está fría.
      lastCacheAt: number | null
      // Reloj de 1 s que redibuja la cuenta regresiva.
      now: number
    }
  }
}
