import { match } from 'ts-pattern'
import { useDevice } from './useDevice'

// Recipe grid columns per device (docs/DESIGN.md §5): two photo cards side by side on a phone, three on a tablet,
// four once there is room. The virtualised grid needs the number, not just a CSS class.
export function useGridColumns(): number {
  const device = useDevice()
  return match(device)
    .with({ roomy: true }, () => 4)
    .with({ kind: 'phone' }, () => 2)
    .with({ kind: 'tablet' }, () => 3)
    .with({ kind: 'desktop' }, () => 3)
    .exhaustive()
}
