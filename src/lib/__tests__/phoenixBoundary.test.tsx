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
    expect(screen.getByRole('button', { name: /mobile app/i })).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: /other \/ future profiles/i })
    ).not.toBeInTheDocument();
  });

  it('supports backtracking and persists a partial answer locally', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /website/i }));

    const nameField = screen.getByLabelText('Your answer');
    fireEvent.change(nameField, { target: { value: 'Atlas Desk' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save this answer' }));
    expect(
      screen.getByRole('button', { name: 'What is this website mainly for?' })
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Your answer')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      screen.getByRole('button', { name: 'What should we call this project?' })
    ).toBeInTheDocument();

    const saved = JSON.parse(window.localStorage.getItem('reticle:phoenix:latest-spec') ?? '{}');
    expect(saved.profile.answers['common.project-name']).toBe('Atlas Desk');
  });

  it('warns before switching profiles and isolates the question set', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /website/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Game' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/removes answers/i);
    fireEvent.click(screen.getByRole('button', { name: 'Switch project type' }));
    expect(
      screen.getByRole('button', { name: 'What should we call this project?' })
    ).toBeInTheDocument();
    expect(screen.getByText('Game definition · LOCAL-FIRST')).toBeInTheDocument();
    expect(screen.queryByText('Which pages or routes must exist?')).not.toBeInTheDocument();
  });

  it('uses guided controls for Website visitor actions', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /website/i }));

    const textAnswer = (value: string) => {
      fireEvent.change(screen.getByLabelText('Your answer'), { target: { value } });
      fireEvent.click(screen.getByRole('button', { name: 'Save this answer' }));
    };
    textAnswer('Atlas Desk');
    fireEvent.click(screen.getByRole('button', { name: 'Share or present something' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anyone' }));

    expect(
      screen.getByRole('heading', { name: 'What should visitors be able to do?' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Browse content/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload something/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Something else/ })).toBeInTheDocument();
  });

  it('starts Game with bounded genre choices rather than a genre essay', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Game/i }));
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'Lantern Loop' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save this answer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Explore or discover' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save these choices' }));
    fireEvent.click(screen.getByRole('button', { name: 'A broad range of players' }));
    expect(screen.getByRole('heading', { name: 'What kind of game is it?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Puzzle' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Your answer')).not.toBeInTheDocument();
  });

  it('starts Mobile app with device-shaped choices rather than Website or Game questions', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Mobile app/i }));
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'Pocket Pantry' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save this answer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Help people do something' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anyone' }));

    expect(
      screen.getByRole('heading', { name: 'What should the app help people do?' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Track or organise something' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'What kind of game is it?' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /search engines/i })).not.toBeInTheDocument();
  });
});
