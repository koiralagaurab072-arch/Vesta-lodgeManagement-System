import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { api, setToken } from '../api';

export default function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.login(username.trim(), password);
      if (data?.token) {
        setToken(data.token);
        onLoginSuccess();
      } else {
        setError('Login failed.');
      }
    } catch (err) {
      setError(err.message || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-brand-header">
          <svg
            viewBox="0 0 68 68"
            width="56"
            height="56"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            role="img"
            aria-label="Vesta lodge logo"
            className="login-lodge-icon"
          >
            <path d="M6 34 L34 10 L62 34" stroke="#143d30" strokeWidth="4.8" />
            <path d="M16 30 L16 58 L52 58 L52 30" stroke="#143d30" strokeWidth="4.5" />
            <path d="M27 58 L27 42 A7 7 0 0 1 41 42 L41 58" fill="#c97b28" stroke="none" />
            <line x1="48" y1="22" x2="48" y2="11" stroke="#143d30" strokeWidth="4.5" />
            <line x1="6" y1="58" x2="62" y2="58" stroke="#143d30" strokeWidth="4.2" />
          </svg>
          <span className="login-wordmark">Vesta</span>
        </div>

        <form noValidate className="login-card-new" onSubmit={handleSubmit}>
          <h1 className="login-heading">Sign in</h1>

          {error && <div className="alert alert-error">{error}</div>}

          <div className="field">
            <label htmlFor="login-user">Username</label>
            <input
              id="login-user"
              className="input login-input"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
            />
          </div>

          <div className="field">
            <label htmlFor="login-pass">Password</label>
            <div className="password-wrap">
              <input
                id="login-pass"
                className="input login-input password-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary login-submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
