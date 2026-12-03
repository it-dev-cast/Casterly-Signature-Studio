// Session token kept in memory only (same as Renew; CAS-IT-SIG-2026-001 A8): no script on the page
// can read it from browser storage. Reloading the page signs in again (one click through Nexus Core).
let token: string | null = null

export const tokenStorage = {
  get(): string | null {
    return token
  },
  set(value: string) {
    token = value
  },
  clear() {
    token = null
  },
}
