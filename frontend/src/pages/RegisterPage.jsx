import { useState, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../utils/useDocumentTitle';
import { API_ERROR_CODES } from '../services/api';
import AuthCard from '../components/AuthCard';
import TextField from '../components/TextField';
import Alert from '../components/Alert';
import Spinner from '../components/Spinner';
import '../styles/RegisterPage.css';

const UTF8_ENCODER = new TextEncoder();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALREADY_REGISTERED_MSG = 'This email is already registered.';

function getByteLength(value) {
  return UTF8_ENCODER.encode(value).length;
}

function validateEmail(value) {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Enter your email address.';
  }
  if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
    return 'Enter a valid email address, like name@example.com.';
  }
  return '';
}

function validatePassword(value) {
  if (!value) {
    return 'Choose a password.';
  }
  if (value.length < 8) {
    return 'Use at least 8 characters.';
  }
  if (getByteLength(value) > 72) {
    return 'That password is too long. Use 72 bytes or less (about 72 letters or numbers).';
  }
  return '';
}

function validateConfirmPassword(confirmValue, passwordValue) {
  if (!confirmValue) {
    return 'Type your password again.';
  }
  if (confirmValue !== passwordValue) {
    return "The passwords don't match.";
  }
  return '';
}

export default function RegisterPage() {
  useDocumentTitle('Create account');

  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [touched, setTouched] = useState({
    email: false,
    password: false,
    confirmPassword: false,
  });

  const [errors, setErrors] = useState({
    email: '',
    password: '',
    confirmPassword: '',
  });

  const [serverAlert, setServerAlert] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);

  const emailInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const confirmInputRef = useRef(null);
  const alertRef = useRef(null);

  const destination =
    location.state &&
    location.state.from &&
    typeof location.state.from.pathname === 'string' &&
    location.state.from.pathname !== '/login' &&
    location.state.from.pathname !== '/register'
      ? `${location.state.from.pathname}${location.state.from.search || ''}${location.state.from.hash || ''}`
      : '/dashboard';

  const focusAlertIfNeeded = () => {
    window.requestAnimationFrame(() => {
      alertRef.current?.focus();
    });
  };

  const handleEmailChange = (e) => {
    const nextValue = e.target.value;
    setEmail(nextValue);
    if (serverAlert) {
      setServerAlert(null);
    }
    if (touched.email || errors.email) {
      setErrors((prev) => ({ ...prev, email: validateEmail(nextValue) }));
    }
  };

  const handleEmailBlur = () => {
    setTouched((prev) => ({ ...prev, email: true }));
    setErrors((prev) => ({ ...prev, email: validateEmail(email) }));
  };

  const handlePasswordChange = (e) => {
    const nextValue = e.target.value;
    setPassword(nextValue);
    if (serverAlert) {
      setServerAlert(null);
    }
    setErrors((prev) => {
      const nextErrors = { ...prev };
      if (touched.password || prev.password) {
        nextErrors.password = validatePassword(nextValue);
      }
      if (touched.confirmPassword || prev.confirmPassword) {
        nextErrors.confirmPassword = validateConfirmPassword(confirmPassword, nextValue);
      }
      return nextErrors;
    });
  };

  const handlePasswordBlur = () => {
    setTouched((prev) => ({ ...prev, password: true }));
    setErrors((prev) => ({ ...prev, password: validatePassword(password) }));
  };

  const handleConfirmChange = (e) => {
    const nextValue = e.target.value;
    setConfirmPassword(nextValue);
    if (serverAlert) {
      setServerAlert(null);
    }
    if (touched.confirmPassword || errors.confirmPassword) {
      setErrors((prev) => ({
        ...prev,
        confirmPassword: validateConfirmPassword(nextValue, password),
      }));
    }
  };

  const handleConfirmBlur = () => {
    setTouched((prev) => ({ ...prev, confirmPassword: true }));
    setErrors((prev) => ({
      ...prev,
      confirmPassword: validateConfirmPassword(confirmPassword, password),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLockRef.current || isSubmitting) {
      return;
    }

    setServerAlert(null);
    setTouched({
      email: true,
      password: true,
      confirmPassword: true,
    });

    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    const confirmError = validateConfirmPassword(confirmPassword, password);

    const nextErrors = {
      email: emailError,
      password: passwordError,
      confirmPassword: confirmError,
    };
    setErrors(nextErrors);

    if (emailError) {
      emailInputRef.current?.focus();
      return;
    }
    if (passwordError) {
      passwordInputRef.current?.focus();
      return;
    }
    if (confirmError) {
      confirmInputRef.current?.focus();
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);

    try {
      await register(email.trim(), password);
      navigate(destination, { replace: true });
    } catch (err) {
      const code = err && err.code ? err.code : API_ERROR_CODES.INTERNAL_ERROR;
      const details = err && err.details && typeof err.details === 'object' ? err.details : {};

      if (code === API_ERROR_CODES.VALIDATION_ERROR) {
        const fieldErrs = {
          email: typeof details.email === 'string' ? details.email : '',
          password: typeof details.password === 'string' ? details.password : '',
          confirmPassword: '',
        };
        setErrors(fieldErrs);

        if (fieldErrs.email) {
          emailInputRef.current?.focus();
        } else if (fieldErrs.password) {
          passwordInputRef.current?.focus();
        } else {
          setServerAlert({
            variant: 'error',
            message: err.message || 'Check your details and try again.',
          });
          focusAlertIfNeeded();
        }
      } else if (code === API_ERROR_CODES.RATE_LIMITED) {
        setServerAlert({
          variant: 'error',
          message: 'Too many sign-up attempts. Please wait a few minutes and try again.',
        });
        focusAlertIfNeeded();
      } else if (code === API_ERROR_CODES.NETWORK) {
        setServerAlert({
          variant: 'error',
          message: err.message || "Can't reach the server. Check your connection and try again.",
        });
        focusAlertIfNeeded();
      } else if (code === API_ERROR_CODES.STORAGE_UNAVAILABLE) {
        setServerAlert({
          variant: 'error',
          storageWarning: true,
          message:
            "Your account was created, but this browser couldn't save your login. Please log in on the next page.",
        });
        focusAlertIfNeeded();
      } else {
        setServerAlert({
          variant: 'error',
          message: 'Something went wrong on our side. Please try again in a moment.',
        });
        focusAlertIfNeeded();
      }
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const isDuplicateEmail = errors.email === ALREADY_REGISTERED_MSG;

  return (
    <AuthCard
      title="Create your account"
      subtitle="It's free. Your scan history stays private to you."
      headingId="register-heading"
      footer={
        <>
          <p className="register-page__switch-row">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
          <p className="register-page__data-note">
            We store your email and the scan results of the sites you check.{' '}
            <Link to="/how-it-works">See what we collect.</Link>
          </p>
        </>
      }
    >
      <form
        className="register-form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={isSubmitting ? 'true' : 'false'}
      >
        <div className="register-form__fields">
          <div className="register-form__field-group">
            <TextField
              id="register-email"
              label="Email address"
              type="email"
              value={email}
              onChange={handleEmailChange}
              onBlur={handleEmailBlur}
              error={errors.email}
              autoComplete="email"
              required
              inputMode="email"
              readOnly={isSubmitting}
              inputRef={emailInputRef}
            />
            {isDuplicateEmail && (
              <p className="register-form__inline-action">
                <Link to="/login">Log in instead</Link>
              </p>
            )}
          </div>

          <TextField
            id="register-password"
            label="Password"
            type="password"
            value={password}
            onChange={handlePasswordChange}
            onBlur={handlePasswordBlur}
            error={errors.password}
            helperText="At least 8 characters."
            autoComplete="new-password"
            required
            readOnly={isSubmitting}
            inputRef={passwordInputRef}
          />

          <TextField
            id="register-confirm-password"
            label="Confirm password"
            type="password"
            value={confirmPassword}
            onChange={handleConfirmChange}
            onBlur={handleConfirmBlur}
            error={errors.confirmPassword}
            autoComplete="new-password"
            required
            readOnly={isSubmitting}
            inputRef={confirmInputRef}
          />
        </div>

        {serverAlert && (
          <Alert variant={serverAlert.variant} alertRef={alertRef}>
            <p>{serverAlert.message}</p>
            {serverAlert.storageWarning && (
              <p>
                <Link to="/login">Go to log in</Link>
              </p>
            )}
          </Alert>
        )}

        <button
          type="submit"
          className="btn btn--primary btn--lg register-form__submit"
          disabled={isSubmitting}
        >
          {isSubmitting && <Spinner label="Creating account" />}
          <span>{isSubmitting ? 'Creating account...' : 'Create account'}</span>
        </button>
      </form>
    </AuthCard>
  );
}
