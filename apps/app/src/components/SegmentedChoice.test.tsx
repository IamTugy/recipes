import { describe, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SegmentedChoice } from './SegmentedChoice'

const OPTIONS = [
  { value: 'grid', label: 'Grid' },
  { value: 'list', label: 'List' },
] as const

describe('SegmentedChoice', () => {
  test('picking an option reports its value', async () => {
    const onChange = vi.fn()
    render(<SegmentedChoice label="View" options={OPTIONS} value="grid" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'List' }))
    expect(onChange).toHaveBeenCalledWith('list')
  })

  test('tapping the selected option keeps a value instead of clearing it', async () => {
    const onChange = vi.fn()
    render(<SegmentedChoice label="View" options={OPTIONS} value="grid" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Grid' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Grid' })).toHaveAttribute('aria-pressed', 'true')
  })
})
