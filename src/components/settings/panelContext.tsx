import { createContext, useContext } from 'react'

export const PanelContext = createContext(false)

export function usePanelForced() {
  return useContext(PanelContext)
}
