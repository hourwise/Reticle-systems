import { useEffect, useState, type KeyboardEvent } from 'react';

interface TypewriterQuestionProps {
  text: string;
  className?: string;
  questionId?: string;
}

const MAX_REVEAL_DURATION_MS = 1200;
const DEFAULT_CHARACTER_DELAY_MS = 24;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

export default function TypewriterQuestion({
  text,
  className = '',
  questionId,
}: TypewriterQuestionProps) {
  const [visibleCharacters, setVisibleCharacters] = useState(
    prefersReducedMotion() ? text.length : 0
  );
  const [isRevealing, setIsRevealing] = useState(!prefersReducedMotion());

  useEffect(() => {
    if (prefersReducedMotion()) {
      setVisibleCharacters(text.length);
      setIsRevealing(false);
      return;
    }
    setVisibleCharacters(0);
    setIsRevealing(true);
    const characterDelay = Math.min(
      DEFAULT_CHARACTER_DELAY_MS,
      MAX_REVEAL_DURATION_MS / Math.max(text.length, 1)
    );
    const interval = window.setInterval(() => {
      setVisibleCharacters((current) => {
        const next = Math.min(current + 1, text.length);
        if (next === text.length) setIsRevealing(false);
        return next;
      });
    }, characterDelay);
    return () => window.clearInterval(interval);
  }, [text]);

  function reveal(): void {
    setVisibleCharacters(text.length);
    setIsRevealing(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      reveal();
    }
  }

  return (
    <button
      type="button"
      className={`reticle-typewriter reticle-question-text ${className}`}
      aria-label={text}
      data-question-id={questionId}
      onClick={reveal}
      onKeyDown={handleKeyDown}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, visibleCharacters)}</span>
      <span
        className={`reticle-typewriter-cursor ${isRevealing ? '' : 'opacity-70'}`}
        aria-hidden="true"
      />
    </button>
  );
}
