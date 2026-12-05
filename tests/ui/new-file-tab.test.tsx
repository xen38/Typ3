import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { NewFileTab } from '../../src/ui/components/NewFileTab';

describe('NewFileTab (Phase 4)', () => {
  it('renders nothing when closed', () => {
    render(<NewFileTab open={false} onClose={() => {}} onDone={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows validation error when name is empty', () => {
    const onDone = vi.fn();
    render(
      <NewFileTab open={true} onClose={() => {}} onDone={onDone} />
    );
    fireEvent.click(screen.getByText('Done'));
    expect(screen.getByText('File name is required.')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('shows validation error when directory is empty', () => {
    const onDone = vi.fn();
    render(
      <NewFileTab open={true} onClose={() => {}} onDone={onDone} />
    );
    const nameInput = screen.getByPlaceholderText('e.g. notes.md');
    fireEvent.change(nameInput, { target: { value: 'notes.md' } });
    fireEvent.click(screen.getByText('Done'));
    expect(screen.getByText('Directory is required.')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('calls onDone with values when name and directory are set', () => {
    const onDone = vi.fn();
    render(
      <NewFileTab open={true} onClose={() => {}} onDone={onDone} />
    );
    fireEvent.change(screen.getByPlaceholderText('e.g. notes.md'), {
      target: { value: 'notes.md' },
    });
    fireEvent.change(screen.getByPlaceholderText('e.g. /home/user/projects'), {
      target: { value: '/home/user/projects' },
    });
    fireEvent.click(screen.getByText('Done'));
    expect(onDone).toHaveBeenCalledWith({
      name: 'notes.md',
      directory: '/home/user/projects',
      format: 'plain-text',
    });
  });
});
