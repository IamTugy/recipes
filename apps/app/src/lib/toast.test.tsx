import { describe, expect, test, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toaster } from 'sonner'
import { toastWithUndo } from './toast'

describe('toastWithUndo', () => {
  test('shows the message with an Undo button that calls back', async () => {
    const onUndo = vi.fn()
    render(<Toaster />)
    toastWithUndo({ message: 'Removed from the shopping list', undoLabel: 'Undo', onUndo })
    expect(await screen.findByText('Removed from the shopping list')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(onUndo).toHaveBeenCalledOnce()
  })
})
