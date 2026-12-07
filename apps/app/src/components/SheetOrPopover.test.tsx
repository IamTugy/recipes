import { describe, expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SheetOrPopover } from './SheetOrPopover'
import { setViewport } from '@/test/viewport'

function renderFilters() {
  render(
    <SheetOrPopover title="Filters" trigger={<button type="button">Open filters</button>}>
      <p>Quick</p>
    </SheetOrPopover>,
  )
  return userEvent.click(screen.getByRole('button', { name: 'Open filters' }))
}

describe('SheetOrPopover', () => {
  test('on a phone it opens a bottom sheet', async () => {
    setViewport({ width: 390, touch: true })
    await renderFilters()
    expect(await screen.findByText('Quick')).toBeVisible()
    expect(document.querySelector('[data-slot="drawer-popup"]')).not.toBeNull()
    expect(document.querySelector('[data-slot="popover-content"]')).toBeNull()
  })

  test('with a pointer on a wide screen it opens a popover', async () => {
    setViewport({ width: 1280, touch: false })
    await renderFilters()
    expect(await screen.findByText('Quick')).toBeVisible()
    expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull()
    expect(document.querySelector('[data-slot="drawer-popup"]')).toBeNull()
  })
})
