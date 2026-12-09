import { Navigate } from 'react-router-dom'
import { usePageTitle } from '../hooks/usePageTitle'
import { WrappedStory } from '../components/wrapped/WrappedStory'

export function Wrapped() {
  usePageTitle('Wrapped')
  if (new Date().getMonth() !== 11) return <Navigate to="/" replace />
  return <WrappedStory />
}
