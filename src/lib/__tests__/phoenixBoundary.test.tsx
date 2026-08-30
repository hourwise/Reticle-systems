import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';

describe('Phoenix route boundary', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/define');
  });

  it('loads /define without evaluating the legacy authenticated provider graph', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'What are you defining?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /other \/ future profiles/i })).toBeDisabled();
  });

  it('supports backtracking and persists a partial answer locally', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /website \/ web application/i }));

    const nameField = screen.getByLabelText('YOUR ANSWER');
    fireEvent.change(nameField, { target: { value: 'Atlas Desk' } });
    fireEvent.click(screen.getByRole('button', { name: '[ CONTINUE ]' }));
    expect(screen.getByRole('button', { name: 'What are you building?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '[ BACK ]' }));
    expect(screen.getByRole('button', { name: 'What is the project called?' })).toBeInTheDocument();

    const saved = JSON.parse(window.localStorage.getItem('reticle:phoenix:latest-spec') ?? '{}');
    expect(saved.profile.answers['common.project-name']).toBe('Atlas Desk');
  });

  it('warns before switching profiles and isolates the question set', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /website \/ web application/i }));
    fireEvent.click(screen.getByRole('button', { name: '[ SWITCH TO GAME ]' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/prunes answers/i);
    fireEvent.click(screen.getByRole('button', { name: '[ CONFIRM PROFILE SWITCH ]' }));
    expect(screen.getByRole('button', { name: 'What is the project called?' })).toBeInTheDocument();
    expect(screen.getByText('GAME PROFILE / LOCAL-FIRST')).toBeInTheDocument();
    expect(screen.queryByText('Which pages or routes must exist?')).not.toBeInTheDocument();
  });
});
