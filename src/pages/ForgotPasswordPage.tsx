import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../components/Button/Button';
import { LinkButton } from '../components/Button/LinkButton';
import { PageShell } from '../components/PageShell/PageShell';
import { TextField } from '../components/TextField/TextField';
import { useAuth } from '../features/auth/authContext';
import { describeAuthError } from '../features/auth/describeAuthError';
import styles from './AuthForm.module.css';

export function ForgotPasswordPage() {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const address = email.trim();
    if (address.length === 0) {
      setError('Enter the email you signed up with.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await auth.requestPasswordReset(address);
      setSentTo(address);
    } catch (cause) {
      setError(describeAuthError(cause));
    } finally {
      setSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <PageShell centered>
        <div className={styles.card}>
          <h1 className="t-display-md">Check your inbox</h1>
          {/* Deliberately the same whether or not the address has an account. */}
          <p className="t-lead t-secondary">
            If {sentTo} has an account, a link to set a new password is on its way. The link works
            for one hour.
          </p>
          <div>
            <LinkButton to="/login" variant="ghost">
              Back to log in
            </LinkButton>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell centered>
      <form className={styles.card} onSubmit={(event) => void submit(event)} noValidate>
        <h1 className="t-display-md">Reset your password</h1>
        <p className="t-secondary">
          Enter your email and we will send you a link to set a new one.
        </p>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={submitting}
        />
        {error ? (
          <p className={styles.formError} role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          Send reset link
        </Button>
        <p className={styles.alt}>
          Remembered it? <Link to="/login">Log in</Link>
        </p>
      </form>
    </PageShell>
  );
}
