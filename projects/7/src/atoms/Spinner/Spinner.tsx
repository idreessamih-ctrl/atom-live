/**
 * Spinner Atom Component
 * @description Loading indicator with accessibility support
 * @accessibility WCAG 2.1 AA compliant with reduced motion support
 */

import React from 'react';
import { SpinnerContainer, SpinnerCircle } from './Spinner.styles';

// Spinner sizes
export type SpinnerSize = 'sm' | 'md' | 'lg';

// Spinner props
export interface SpinnerProps {
  readonly size?: SpinnerSize;
  readonly color?: string;
  readonly label?: string;
  readonly className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({
  size = 'md',
  color,
  label = 'Loading...',
  className
}) => {
  return (
    <SpinnerContainer
      className={className}
      role="status"
      aria-label={label}
      aria-live="polite"
    >
      <SpinnerCircle size={size} color={color} />
      <span className="sr-only">{label}</span>
    </SpinnerContainer>
  );
};

Spinner.displayName = 'Spinner';