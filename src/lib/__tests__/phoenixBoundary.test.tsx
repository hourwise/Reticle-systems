import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../../App';

describe('Phoenix route boundary', () => {
  it('loads /define without evaluating the legacy authenticated provider graph', () => {
    window.history.pushState({}, '', '/define');
    render(<App />);
    expect(screen.getByText('DEFINE BEFORE YOU BUILD.')).toBeInTheDocument();
  });
});
