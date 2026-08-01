import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

interface TypewriterTextProps {
  /** The full text to reveal character by character */
  text: string;
  /** Milliseconds between each character */
  speed?: number;
  /** Delay before typing starts, in ms */
  startDelay?: number;
  /** Called when typing completes */
  onComplete?: () => void;
  /** If true, shows blinking cursor after text */
  showCursor?: boolean;
  /** Additional class names */
  className?: string;
}

export default function TypewriterText({
  text,
  speed = 40,
  startDelay = 0,
  onComplete,
  showCursor = false,
  className = '',
}: TypewriterTextProps) {
  const [displayed, setDisplayed] = useState('');
  const [started, setStarted] = useState(false);
  const indexRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Start delay
  useEffect(() => {
    const delay = setTimeout(() => setStarted(true), startDelay);
    return () => clearTimeout(delay);
  }, [startDelay]);

  // Typing effect
  useEffect(() => {
    if (!started) return;

    indexRef.current = 0;
    setDisplayed('');

    timerRef.current = setInterval(() => {
      indexRef.current += 1;
      setDisplayed(text.slice(0, indexRef.current));

      if (indexRef.current >= text.length) {
        if (timerRef.current) clearInterval(timerRef.current);
        onComplete?.();
      }
    }, speed);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [text, speed, started, onComplete]);

  return (
    <span className={className}>
      {displayed}
      {showCursor && displayed.length < text.length && (
        <motion.span
          animate={{ opacity: [1, 0] }}
          transition={{ repeat: Infinity, duration: 0.6, repeatType: 'reverse' }}
          className="inline-block w-[2px] h-[1em] bg-foreground ml-0.5 align-middle"
        />
      )}
    </span>
  );
}
