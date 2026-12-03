/**
 * Cloudflare bindings (R2 bucket, rate limiters) only exist inside the Worker
 * runtime. They are loaded lazily so plain `vite dev` keeps working for the rest
 * of the API; `npm run preview` and production get the real bindings.
 */
export async function getBinding<T = unknown>(name: string): Promise<T | null> {
  try {
    const specifier = 'cloudflare:workers'
    const mod: any = await import(/* @vite-ignore */ specifier)
    return (mod?.env?.[name] as T | undefined) ?? null
  } catch {
    return null
  }
}
