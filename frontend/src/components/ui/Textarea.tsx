import { TextareaHTMLAttributes, forwardRef } from "react";

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      hint,
      error,
      className = "",
      id,
      ...props
    },
    ref
  ) => {
    const textareaId = id || label?.toLowerCase().replace(/\s+/g, "-");
    const errorId = error ? `${textareaId}-error` : undefined;
    const hintId = hint ? `${textareaId}-hint` : undefined;

    const cls = [
      "textarea",
      error && "input-error",
      className,
    ].filter(Boolean).join(" ");

    const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

    return (
      <div className="field">
        {label && (
          <label htmlFor={textareaId} className="field-label">
            <span className="field-label-text">{label}</span>
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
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

Textarea.displayName = "Textarea";