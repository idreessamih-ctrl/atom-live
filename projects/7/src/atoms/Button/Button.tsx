/**
 * Button Atom Component
 * @description Base button component with full accessibility support
 * @accessibility WCAG 2.1 AA compliant
 */

import React, { forwardRef, useCallback } from 'react';
import { Spinner } from '../Spinner/Spinner';
import {
  ButtonContainer,
  ButtonContent,
  ButtonIcon,
  ButtonLabel
} from './Button.styles';

// Button variants
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'link';

// Button sizes
export type ButtonSize = 'sm' | 'md' | 'lg';

// Button props
export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly isLoading?: boolean;
  readonly leftIcon?: React.ReactNode;
  readonly rightIcon?: React.ReactNode;
  readonly fullWidth?: boolean;
  readonly children: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled = false,
      children,
      onClick,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const handleClick = useCallback(
      (event: React.MouseEvent<HTMLButtonElement>) => {
        if (isLoading || disabled) return;
        onClick?.(event);
      },
      [isLoading, disabled, onClick]
    );

    const isDisabled = disabled || isLoading;

    return (
      <ButtonContainer
        ref={ref}
        variant={variant}
        size={size}
        fullWidth={fullWidth}
        disabled={isDisabled}
        isLoading={isLoading}
        onClick={handleClick}
        type={type}
        aria-disabled={isDisabled}
        aria-busy={isLoading}
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        {...rest}
      >
        <ButtonContent>
          {isLoading ? (
            <Spinner size="sm" aria-label="Loading" />
          ) : (
            <>
              {leftIcon && (
                <ButtonIcon position="left" aria-hidden="true">
                  {leftIcon}
                </ButtonIcon>
              )}
              <ButtonLabel>{children}</ButtonLabel>
              {rightIcon && (
                <ButtonIcon position="right" aria-hidden="true">
                  {rightIcon}
                </ButtonIcon>
              )}
            </>
          )}
        </ButtonContent>
      </ButtonContainer>
    );
  }
);

Button.displayName = 'Button';