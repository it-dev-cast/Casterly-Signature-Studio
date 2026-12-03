import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { tokenStorage } from '../services/tokenStorage'

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  tokenStorage.clear()
  document.documentElement.removeAttribute('style')
})
