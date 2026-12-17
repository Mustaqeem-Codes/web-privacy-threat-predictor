import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import '../styles/TextField.css';

export default function TextField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  error,
  helperText,
  autoComplete,
  required = false,
  inputMode,
  disabled = false,
  readOnly = false,
  placeholder,
  inputRef,
}) {
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === 'password';
  const resolvedType = isPassword ? (showPassword ? 'text' : 'password') : type;

  const helperId = helperText ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [helperId, errorId].filter(Boolean).join(' ') || undefined;

  const handleTogglePassword = () => {
    setShowPassword((prev) => !prev);
  };

  return (
    <div className={`text-field ${error ? 'text-field--invalid' : ''} ${disabled ? 'text-field--disabled' : ''}`.trim()}>
      <label htmlFor={id} className="text-field__label">
        {label}
      </label>

      <div className="text-field__control-wrap">
        <input
          ref={inputRef}
          id={id}
          name={id}
          type={resolvedType}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          autoComplete={autoComplete}
          required={required}
          inputMode={inputMode}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={placeholder}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={describedBy}
          className={`text-field__input ${isPassword ? 'text-field__input--password' : ''}`.trim()}
        />

        {isPassword && (
          <button
            type="button"
            className="text-field__toggle-btn"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            disabled={disabled || readOnly}
            onClick={handleTogglePassword}
          >
            {showPassword ? (
              <EyeOff size={20} aria-hidden="true" />
            ) : (
              <Eye size={20} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {helperText && (
        <p id={helperId} className="text-field__helper">
          {helperText}
        </p>
      )}

      {error && (
        <p id={errorId} className="text-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
