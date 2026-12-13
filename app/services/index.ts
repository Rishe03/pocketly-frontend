import type { PocketlyApi } from '~/services/api'
import { createHttpApi } from '~/services/httpApi'

// The app's single way to reach the backend. Stores call useApi(); pages call the stores.
// The address comes from runtimeConfig.public.apiBase (NUXT_PUBLIC_API_BASE in .env).
let api: PocketlyApi | undefined

export function useApi(): PocketlyApi {
  api ??= createHttpApi(useRuntimeConfig().public.apiBase)
  return api
}
