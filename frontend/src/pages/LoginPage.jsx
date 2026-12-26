import React, { useState } from 'react';
import { api, setToken } from '../api';

export default function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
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
      <form noValidate className="login-card" onSubmit={handleSubmit}>
        <div className="row-inline">
          <div className="brand-mark">V</div>
          <div>
            <div className="brand-name">Vesta</div>
            <div className="brand-sub">Lodge Management System</div>
          </div>
        </div>

        <hr className="divider" />

        {error && <div className="alert alert-error">{error}</div>}

        <div className="field">
          <label htmlFor="login-user">Username</label>
          <input
            id="login-user"
            className="input"
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="admin"
          />
        </div>

        <div className="field">
          <label htmlFor="login-pass">Password</label>
          <input
            id="login-pass"
            className="input"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>
    </div>
  );
}
