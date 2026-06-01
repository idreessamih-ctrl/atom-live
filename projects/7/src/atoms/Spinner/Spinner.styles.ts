/**
 * Spinner Styles
 * @description Styled components for Spinner atom
 */

import styled, { css, keyframes } from 'styled-components';
import type { SpinnerSize } from './Spinner';

// Spin animation
const spinAnimation = keyframes`
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
`;

// Size mappings
const sizeStyles: Record<SpinnerSize, ReturnType<typeof css>> = {
  sm: css`
    width: 1rem;
    height: 1rem;
    border-width: 2px;
  `,
  md: css`
    width: 1.5rem;
    height: 1.5rem;
    border-width: 3px;
  `,
  lg: css`
    width: 2.5rem;
    height: 2.5rem;
    border-width: 4px;
  `
};

// Spinner container
export const SpinnerContainer = styled.div`
  display: inline-flex;
  align-items: center;
  justify-content: center;

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border-width: 0;
  }
`;

// Spinner circle
interface SpinnerCircleProps {
  readonly size: SpinnerSize;
  readonly color?: string;
}

export const SpinnerCircle = styled.div<SpinnerCircleProps>`
  border-style: solid;
  border-color: ${({ color }) => color ?? '#e5e7eb'};
  border-top-color: ${({ color }) => color ?? '#2563eb'};
  border-radius: 50%;
  animation: ${spinAnimation} 0.6s linear infinite;

  ${({ size }) => sizeStyles[size]}

  @media (prefers-reduced-motion: reduce) {
    animation-duration: 1.5s;
  }
`;