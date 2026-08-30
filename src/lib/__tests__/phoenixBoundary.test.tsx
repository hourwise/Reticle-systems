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

    const nameField = screen.getByLabelText('Your answer');
    fireEvent.change(nameField, { target: { value: 'Atlas Desk' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(
      screen.getByRole('button', { name: 'What is this website mainly for?' })
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Your answer')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '[ BACK ]' }));
    expect(
      screen.getByRole('button', { name: 'What should we call this project?' })
    ).toBeInTheDocument();

    const saved = JSON.parse(window.localStorage.getItem('reticle:phoenix:latest-spec') ?? '{}');
    expect(saved.profile.answers['common.project-name']).toBe('Atlas Desk');
  });

  it('warns before switching profiles and isolates the question set', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /website \/ web application/i }));
    fireEvent.click(screen.getByRole('button', { name: '[ SWITCH TO GAME ]' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/prunes answers/i);
    fireEvent.click(screen.getByRole('button', { name: '[ CONFIRM PROFILE SWITCH ]' }));
    expect(
      screen.getByRole('button', { name: 'What should we call this project?' })
    ).toBeInTheDocument();
    expect(screen.getByText('Game definition · LOCAL-FIRST')).toBeInTheDocument();
    expect(screen.queryByText('Which pages or routes must exist?')).not.toBeInTheDocument();
  });

  it('uses guided controls for Website visitor actions', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /website \/ web application/i }));

    const textAnswer = (value: string) => {
      fireEvent.change(screen.getByLabelText('Your answer'), { target: { value } });
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    };
    textAnswer('Atlas Desk');
    fireEvent.click(screen.getByRole('button', { name: 'Show photos, videos or other content' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anyone' }));

    expect(
      screen.getByRole('heading', { name: 'What should people be able to do?' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Browse content/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload something/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Something else/ })).toBeInTheDocument();
  });

  it('starts Game with bounded genre choices rather than a genre essay', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Game/i }));
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'Lantern Loop' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show photos, videos or other content' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anyone' }));
    expect(screen.getByRole('heading', { name: 'What kind of game is it?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Puzzle' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Your answer')).not.toBeInTheDocument();
  });
});
