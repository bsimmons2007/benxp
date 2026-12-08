import { usePageTitle } from '../hooks/usePageTitle'
import { WrappedStory } from '../components/wrapped/WrappedStory'

export function Wrapped() {
  usePageTitle('Wrapped')
  return <WrappedStory />
}
