import type { PetanqueApi } from '../shared/api'

declare global {
  interface Window {
    pm: PetanqueApi
  }
}

export {}
