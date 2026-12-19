import usePageTitle from '../../hooks/usePageTitle.js';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { signup } from '../../api/auth';
import { errorMessage } from '../../api/client';
import Button from '../../components/Button.jsx';
import Input from '../../components/Input.jsx';
import { IconAlert } from '../../components/icons.jsx';

/** Đăng ký tài khoản (user-service). Thành công → về Login, điền sẵn tên đăng nhập. */
export default function Signup() {
  usePageTitle('Sign up');
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', displayName: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={homeFor(user)} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function validate() {
    const e = {};
    if (!/^[A-Za-z0-9_.]{3,30}$/.test(form.username.trim())) e.username = '3–30 characters: unaccented letters, digits, _ or .';
    if (form.displayName.trim().length > 50) e.displayName = 'Display name must be at most 50 characters.';
    if (form.password.length < 6) e.password = 'Password must be at least 6 characters.';
    if (form.confirm !== form.password) e.confirm = 'Passwords do not match.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function onSubmit(ev) {
    ev.preventDefault();
    setError('');
    if (!validate()) return;
    setLoading(true);
    try {
      await signup(form.username.trim(), form.password, form.displayName.trim());
      toast.success('Account created! Please sign in.');
      navigate('/login', { state: { username: form.username.trim() } });
    } catch (err) {
      setError(errorMessage(err, { 409: 'Username already exists, please choose another one.' }));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="animate-fade-in">
      <h2 className="text-2xl font-bold tracking-tight">Create account</h2>
      <p className="text-sm text-muted mt-1.5">Sign up to get video recommendations and save playlists.</p>
      {error && (
        <div className="mt-6 flex items-start gap-2.5 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-danger-fg">
          <IconAlert className="w-4 h-4 mt-0.5 shrink-0" />{error}
        </div>
      )}
      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        <Input label="Username" autoFocus autoComplete="username" value={form.username} onChange={set('username')}
          error={errors.username} placeholder="vd. nguyenvana" />
        <Input label="Display name (optional)" autoComplete="name" value={form.displayName} onChange={set('displayName')}
          error={errors.displayName} placeholder="e.g. John Smith" hint="Shown on your channel and comments" />
        <Input label="Password" type="password" autoComplete="new-password" value={form.password} onChange={set('password')}
          error={errors.password} placeholder="At least 6 characters" />
        <Input label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')}
          error={errors.confirm} placeholder="Re-enter your password" />
        <Button type="submit" size="lg" loading={loading} className="w-full">Sign up</Button>
      </form>
      <p className="mt-6 text-sm text-muted text-center">
        Already have an account? <Link to="/login" className="link font-semibold">Sign in</Link>
      </p>
    </div>
  );
}
