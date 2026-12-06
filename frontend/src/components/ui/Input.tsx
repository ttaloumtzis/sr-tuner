import { InputHTMLAttributes, forwardRef } from "react";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
  size?: "sm" | "md" | "lg";
  mono?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      hint,
      error,
      size = "md",
      mono = false,
      className = "",
      id,
      ...props
    },
    ref
  ) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");
    const errorId = error ? `${inputId}-error` : undefined;
    const hintId = hint ? `${inputId}-hint` : undefined;

    const cls = [
      "input",
      `input-${size}`,
      mono && "input-mono",
      error && "input-error",
      className,
    ].filter(Boolean).join(" ");

    const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

    return (
      <div className="field">
        {label && (
          <label htmlFor={inputId} className="field-label">
            <span className="field-label-text">{label}</span>
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cls}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          aria-errormessage={errorId}
          {...props}
        />
        {hint && <span id={hintId} className="field-hint">{hint}</span>}
        {error && <span id={errorId} className="field-error" role="alert">{error}</span>}
      </div>
    );
  }
);

Input.displayName = "Input";