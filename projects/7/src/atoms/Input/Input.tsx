/**
 * Input Atom Component
 * @description Base input component with validation and accessibility
 * @accessibility WCAG 2.1 AA compliant with ARIA labels
 */

import React, { forwardRef, useCallback, useId, useState } from 'react';
import {
  InputContainer,
  InputField,
  InputLabel,
  InputError,
  InputHint,
  InputIcon,
  InputWrapper
} from './Input.styles';

// Input variants
export type InputVariant = 'outlined' | 'filled' | 'underlined';

// Input props
export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  readonly label?: string;
  readonly hint?: string;
  readonly error?: string;
  readonly variant?: InputVariant;
  readonly leftIcon?: React.ReactNode;
  readonly rightIcon?: React.ReactNode;
  readonly isRequired?: boolean;
  readonly 'aria-label'?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      hint,
      error,
      variant = 'outlined',
      leftIcon,
      rightIcon,
      isRequired = false,
      disabled = false,
      id: externalId,
      'aria-label': ariaLabel,
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = externalId ?? generatedId;
    const [isFocused, setIsFocused] = useState(false);
    const hasError = Boolean(error);
    const hasValue = Boolean(rest.value) || Boolean(rest.defaultValue);

    const handleFocus = useCallback(
      (event: React.FocusEvent<HTMLInputElement>) => {
        setIsFocused(true);
        rest.onFocus?.(event);
      },
      [rest.onFocus]
    );

    const handleBlur = useCallback(
      (event: React.FocusEvent<HTMLInputElement>) => {
        setIsFocused(false);
        rest.onBlur?.(event);
      },
      [rest.onBlur]
    );

    const errorId = `${inputId}-error`;
    const hintId = `${inputId}-hint`;
    const labelId = `${inputId}-label`;

    return (
      <InputContainer>
        {label && (
          <InputLabel
            id={labelId}
            htmlFor={inputId}
            hasError={hasError}
            isRequired={isRequired}
          >
            {label}
            {isRequired && (
              <span aria-hidden="true" className="required-indicator">
                *
              </span>
            )}
          </InputLabel>
        )}

        <InputWrapper
          variant={variant}
          hasError={hasError}
          isFocused={isFocused}
          isDisabled={disabled}
        >
          {leftIcon && (
            <InputIcon position="left" aria-hidden="true">
              {leftIcon}
            </InputIcon>
          )}

          <InputField
            ref={ref}
            id={inputId}
            disabled={disabled}
            aria-invalid={hasError}
            aria-describedby={
              [error ? errorId : null, hint ? hintId : null]
                .filter(Boolean)
                .join(' ') || undefined
            }
            aria-label={ariaLabel ?? label ?? undefined}
            aria-required={isRequired}
            onFocus={handleFocus}
            onBlur={handleBlur}
            {...rest}
          />

          {rightIcon && (
            <InputIcon position="right" aria-hidden="true">
              {rightIcon}
            </InputIcon>
          )}
        </InputWrapper>

        {error && (
          <InputError id={errorId} role="alert">
            {error}
          </InputError>
        )}

        {hint && !error && (
          <InputHint id={hintId}>{hint}</InputHint>
        )}
      </InputContainer>
    );
  }
);

Input.displayName = 'Input';