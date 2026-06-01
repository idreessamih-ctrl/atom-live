/**
 * Input Styles
 * @description Styled components for Input atom
 */

import styled, { css, keyframes } from 'styled-components';

// Shake animation for error state
const shakeAnimation = keyframes`
  0%, 100% { transform: translateX(0); }
  10%, 30%, 50%, 70%, 90% { transform: translateX(-2px); }
  20%, 40%, 60%, 80% { transform: translateX(2px); }
`;

// Input container
export const InputContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  width: 100%;
`;

// Input label
interface InputLabelProps {
  readonly hasError: boolean;
  readonly isRequired: boolean;
}

export const InputLabel = styled.label<InputLabelProps>`
  font-size: 0.875rem;
  font-weight: 500;
  color: ${({ hasError }) => (hasError ? '#ef4444' : '#374151')};
  margin-bottom: 0.125rem;

  .required-indicator {
    color: #ef4444;
    margin-left: 0.125rem;
  }
`;

// Input wrapper
interface InputWrapperProps {
  readonly variant: 'outlined' | 'filled' | 'underlined';
  readonly hasError: boolean;
  readonly isFocused: boolean;
  readonly isDisabled: boolean;
}

const variantStyles = {
  outlined: css`
    border: 2px solid #d1d5db;
    border-radius: 0.5rem;
    background-color: #ffffff;

    &:focus-within {
      border-color: #2563eb;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
    }
  `,
  filled: css`
    border: 2px solid transparent;
    border-radius: 0.5rem;
    background-color: #f3f4f6;

    &:focus-within {
      background-color: #ffffff;
      border-color: #2563eb;
    }
  `,
  underlined: css`
    border: none;
    border-bottom: 2px solid #d1d5db;
    border-radius: 0;
    background-color: transparent;

    &:focus-within {
      border-bottom-color: #2563eb;
    }
  `
};

export const InputWrapper = styled.div<InputWrapperProps>`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  transition: all 0.15s ease-in-out;

  ${({ variant }) => variantStyles[variant]}

  ${({ hasError }) =>
    hasError &&
    css`
      border-color: #ef4444 !important;
      animation: ${shakeAnimation} 0.3s ease-in-out;
    `}

  ${({ isFocused, hasError }) =>
    isFocused &&
    !hasError &&
    css`
      border-color: #2563eb;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
    `}

  ${({ isDisabled }) =>
    isDisabled &&
    css`
      opacity: 0.5;
      cursor: not-allowed;
    `}
`;

// Input field
export const InputField = styled.input`
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-size: 1rem;
  line-height: 1.5rem;
  color: #111827;
  width: 100%;

  &::placeholder {
    color: #9ca3af;
  }

  &:disabled {
    cursor: not-allowed;
  }
`;

// Input icon
interface InputIconProps {
  readonly position: 'left' | 'right';
}

export const InputIcon = styled.span<InputIconProps>`
  display: inline-flex;
  align-items: center;
  color: #6b7280;
  font-size: 1.25rem;
  flex-shrink: 0;
`;

// Input error
export const InputError = styled.span`
  font-size: 0.75rem;
  color: #ef4444;
  margin-top: 0.125rem;
`;

// Input hint
export const InputHint = styled.span`
  font-size: 0.75rem;
  color: #6b7280;
  margin-top: 0.125rem;
`;