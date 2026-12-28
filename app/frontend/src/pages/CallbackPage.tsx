import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { finishLogin } from '../auth';
import { Loading } from '../components/Status';

// React can run an effect twice during development, but a login code works only once.
let running: Promise<string> | undefined;

// Cognito sends the customer to this page after the login.
export function CallbackPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    running ??= finishLogin(window.location.search).finally(() => (running = undefined));
    running.then(
      (next) => navigate(next, { replace: true }),
      (err: Error) => setError(err.message),
    );
  }, [navigate]);

  if (!error) return <Loading />;
  return (
    <div className="status" role="alert">
      <p>{error}</p>
      <Link className="button" to="/login">
        Back to login
      </Link>
    </div>
  );
}
