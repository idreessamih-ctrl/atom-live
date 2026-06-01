/**
 * Button Styles
 * @description Styled components for Button atom
 */

import styled, { css, keyframes } from 'styled-components';
import type { ButtonVariant, ButtonSize } from './Button';

// Size mappings
const sizeStyles: Record<ButtonSize, ReturnType<typeof css>> = {
  sm: css`
    padding: 0.375rem 0.75rem;
    font-size: 0.875rem;
    line-height: 1.25rem;
    border-radius: 0.375rem;
  `,
  md: css`
    padding: 0.5rem 1rem;
    font-size: 1rem;
    line-height: 1.5rem;
    border-radius: 0.5rem;
  `,
  lg: css`
    padding: 0.75rem 1.5rem;
    font-size: 1.125rem;
    line-height: 1.75rem;
    border-radius: 0.5rem;
  `
};

// Variant styles
const variantStyles: Record<ButtonVariant, ReturnType<typeof css>> = {
  primary: css`
    background-color: #2563eb;
    color: #ffffff;
    border: 2px solid #2563eb;

    &:hover:not(:disabled) {
      background-color: #1d4ed8;
      border-color: #1d4ed8;
    }

    &:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
    }

    &:active:not(:disabled) {
      background-color: #1e40af;
    }
  `,
  secondary: css`
    background-color: #f3f4f6;
    color: #374151;
    border: 2px solid #d1d5db;

    &:hover:not(:disabled) {
      background-color: #e5e7eb;
      border-color: #9ca3af;
    }

    &:focus-visible {
      outline: 2px solid #6b7280;
      outline-offset: 2px;
    }

    &:active:not(:disabled) {
      background-color: #d1d5db;
    }
  `,
  danger: css`
    background-color: #ef4444;
    color: #ffffff;
    border: 2px solid #ef4444;

    &:hover:not(:disabled) {
      background-color: #dc2626;
      border-color: #dc2626;
    }

    &:focus-visible {
      outline: 2px solid #ef4444;
      outline-offset: 2px;
    }

    &:active:not(:disabled) {
      background-color: #b91c1c;
    }
  `,
  ghost: css`
    background-color: transparent;
    color: #374151;
    border: 2px solid transparent;

    &:hover:not(:disabled) {
      background-color: #f3f4f6;
    }

    &:focus-visible {
      outline: 2px solid #6b7280;
      outline-offset: 2px;
    }

    &:active:not(:disabled) {
      background-color: #e5e7eb;
    }
  `,
  link: css`
    background-color: transparent;
    color: #2563eb;
    border: 2px solid transparent;
    text-decoration: underline;
    padding: 0;

    &:hover:not(:disabled) {
      color: #1d4ed8;
    }

    &:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
    }
  `
};

// Button container
interface ButtonContainerProps {
  readonly variant: ButtonVariant;
  readonly size: ButtonSize;
  readonly fullWidth: boolean;
  readonly isLoading: boolean;
}

export const ButtonContainer = styled.button<ButtonContainerProps>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease-in-out;
  user-select: none;
  white-space: nowrap;
  text-decoration: none;

  ${({ size }) => sizeStyles[size]}
  ${({ variant }) => variantStyles[variant]}
  ${({ fullWidth }) =>
    fullWidth &&
    css`
      width: 100%;
    `}

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &:focus:not(:focus-visible) {
    outline: none;
  }
`;

// Button content wrapper
export const ButtonContent = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
`;

// Button icon
interface ButtonIconProps {
  readonly position: 'left' | 'right';
}

export const ButtonIcon = styled.span<ButtonIconProps>`
  display: inline-flex;
  align-items: center;
  font-size: 1.25em;
`;

// Button label
export const ButtonLabel = styled.span`
  display: inline-flex;
  align-items: center;
`;