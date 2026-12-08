import type { CSSProperties, FC } from 'react'
import { type LucideProps, GripVertical, Eye, EyeOff, Smartphone, WifiOff, UserX, Vibrate } from 'lucide-react'
import type { IconComponent } from './Icon'

// Same adapt shim as Icon.tsx, kept separate so new glyphs do not touch the shared file.
function adapt(LucideIcon: FC<LucideProps>): IconComponent {
  return ({ size = 20, color = 'currentColor', style, className }: { size?: number; color?: string; style?: CSSProperties; className?: string }) => (
    <LucideIcon size={size} color={color} style={{ display: 'block', flexShrink: 0, ...style }} className={className} strokeWidth={1.8} />
  )
}

export const GripIcon       = adapt(GripVertical)
export const EyeIcon        = adapt(Eye)
export const EyeOffIcon     = adapt(EyeOff)
export const SmartphoneIcon = adapt(Smartphone)
export const WifiOffIcon    = adapt(WifiOff)
export const UserXIcon      = adapt(UserX)
export const VibrateIcon    = adapt(Vibrate)
