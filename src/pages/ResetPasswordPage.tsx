import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/Button/Button';
import { LinkButton } from '../components/Button/LinkButton';
import { PageShell } from '../components/PageShell/PageShell';
import { Spinner } from '../components/Spinner/Spinner';
import { PasswordField } from '../components/TextField/PasswordField';
import { PASSWORD_MIN_LENGTH, useAuth } from '../features/auth/authContext';
import { describeAuthError } from '../features/auth/describeAuthError';
import styles from './AuthForm.module.css';

/**
 * Where the emailed reset link lands. Supabase turns the link into a session before this
 * renders, so "signed in" means the link was good and "signed out" means it was not.
 */
export function ResetPasswordPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const passwordError =
    password.length > 0 && password.length < PASSWORD_MIN_LENGTH
      ? `Use at least ${PASSWORD_MIN_LENGTH} characters.`
      : null;

  if (auth.status === 'loading') {
    return (
      <PageShell centered>
        <Spinner label="Checking your reset link" />
      </PageShell>
    );
  }

  if (auth.status === 'signed-out') {
    return (
      <PageShell centered>
        <div className={styles.card}>
          <h1 className="t-display-md">This link no longer works</h1>
          <p className="t-lead t-secondary">
            Reset links work once and expire after an hour. Request a new one to continue.
          </p>
          <div>
            <LinkButton to="/forgot-password" variant="primary">
              Send a new link
            </LinkButton>
          </div>
        </div>
      </PageShell>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Use at least ${PASSWORD_MIN_LENGTH} characters.`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await auth.updatePassword(password);
      await navigate('/home', { replace: true });
    } catch (cause) {
      setError(describeAuthError(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell centered>
      <form className={styles.card} onSubmit={(event) => void submit(event)} noValidate>
        <h1 className="t-display-md">Set a new password</h1>
        <PasswordField
          label="New password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={submitting}
          helper={`At least ${PASSWORD_MIN_LENGTH} characters.`}
          error={passwordError ?? undefined}
        />
        {error ? (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          Save new password
        </Button>
      </form>
    </PageShell>
  );
}
