import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useApi } from '../api';
import { loginPageUrl, safePath, setToken, useLoggedIn, type LoginConfig } from '../auth';
import { LoadError, Loading } from '../components/Status';

export function LoginPage() {
  const { data, error, retry } = useApi<{ login: LoginConfig }>('/config');
  const next = safePath(useSearchParams()[0].get('next'));
  const navigate = useNavigate();

  if (useLoggedIn()) return <Navigate to={next} replace />;
  if (error) return <LoadError message={error} onRetry={retry} />;
  if (!data) return <Loading />;
  const { login } = data;

  if (!login) return <p className="status">Login is not set up yet, so you can look around but not order.</p>;

  if (login.mode === 'demo') {
    return (
      <div className="status">
        <h1>Log in</h1>
        <p>This shop runs on your laptop, so there are no real accounts.</p>
        <button
          className="button"
          onClick={() => {
            setToken('demo-anna');
            void navigate(next, { replace: true });
          }}
        >
          Log in as demo customer
        </button>
      </div>
    );
  }

  // Browsers allow the login only on a secure page.
  if (!window.isSecureContext) return <p className="status">Open the shop at its https:// address to log in.</p>;
  return (
    <div className="status">
      <h1>Log in</h1>
      <p>You need an account to order. You can create one on the next page.</p>
      <button className="button" onClick={async () => window.location.assign(await loginPageUrl(login, next))}>
        Log in or sign up
      </button>
    </div>
  );
}
