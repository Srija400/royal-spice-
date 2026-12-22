
import { useState } from 'react';
import {
  Link,
  useNavigate,
  useLocation
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { toast } from '../components/Toaster';
import { api } from '../utils/api';

function Layout({ title, children, footer }) {
  return (
    <section className="grid min-h-screen place-items-center bg-gradient-to-br from-navy-900 via-navy-800 to-navy-900 px-5 pt-40 pb-28">
      <div className="card w-full max-w-md rounded-2xl border border-gold-500/30 p-8 shadow-2xl">
        <h1 className="gold-text mb-7 text-center text-3xl font-bold">
          {title}
        </h1>

        {children}

        {footer && (
          <div className="mt-6 text-center text-sm text-white/60">
            {footer}
          </div>
        )}
      </div>
    </section>
  );
}

// ========================================
// LOGIN
// ========================================

export function Login() {
  const { login } = useAuth();

  const nav = useNavigate();
  const loc = useLocation();

  const role =
    loc.pathname === '/admin' ||
    loc.pathname === '/admin/login'
      ? 'admin'
      : loc.pathname === '/super-admin/login'
      ? 'super_admin'
      : loc.pathname === '/delivery/login'
      ? 'delivery'
      : undefined;

  const [email, setEmail] = useState(
    loc.state?.registeredEmail || ''
  );

  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();

    if (
      role === 'delivery' &&
      phone.replace(/\D/g, '').length !== 10
    ) {
      toast.error('Please enter your 10-digit mobile number.');
      return;
    }

    setBusy(true);

    try {
      const loggedInUser = await login(
        email,
        password,
        role,
        { name, phone }
      );

      toast.success(
        `Welcome back, ${loggedInUser.name?.split(' ')[0] || 'there'}!`,
        { title: 'Login Successful', duration: 2500 }
      );

      if (loggedInUser.role === 'super_admin') {
        nav('/super-admin', { replace: true });
      } else if (loggedInUser.role === 'admin') {
        nav('/admin/dashboard', { replace: true });
      } else if (loggedInUser.role === 'delivery') {
        nav('/delivery', { replace: true });
      } else {
        const destination =
          loc.state?.from?.pathname || '/';

        nav(destination, { replace: true });
      }
    } catch (err) {
      toast.error(
        err.message || 'Login failed. Please try again.',
        { title: 'Login Failed' }
      );
    } finally {
      setBusy(false);
    }
  }

  const title =
    role === 'admin'
      ? 'Admin Login'
      : role === 'super_admin'
      ? 'Super Admin Login'
      : role === 'delivery'
      ? 'Delivery Login'
      : 'Welcome Back';

  return (
    <Layout
      title={title}
      footer={
        role === 'delivery' ? (
          <>
            New Delivery Partner?{' '}
            <Link
              to="/delivery/register"
              className="text-gold-400 hover:text-gold-300 font-semibold"
            >
              Register Here
            </Link>
          </>
        ) : !role ? (
          <>
            New customer?{' '}
            <Link
              to="/register"
              className="text-gold-400 hover:text-gold-300"
            >
              Create account
            </Link>
          </>
        ) : null
      }
    >
      <form onSubmit={submit} className="mb-4 space-y-4">
        {role === 'delivery' && (
          <>
            <input
              type="text"
              required
              placeholder="Full Name"
              autoComplete="name"
              className="input w-full"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <input
              type="tel"
              required
              inputMode="tel"
              placeholder="Mobile Number"
              autoComplete="tel"
              className="input w-full"
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value.replace(/[^\d+\s-]/g, ''))
              }
            />
          </>
        )}

        <input
          type="email"
          required
          placeholder="Email Address"
          className="input w-full"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="password"
          required
          placeholder="Password"
          className="input w-full"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          type="submit"
          disabled={busy}
          className="btn-gold w-full disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Please wait...' : 'Login'}
        </button>
      </form>
    </Layout>
  );
}

// ========================================
// CUSTOMER REGISTER
// ========================================

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();

    setBusy(true);

    try {
      await register(name, email, password, phone);

      toast.success('Account created successfully. Please login.', {
        title: 'Registration Complete'
      });

      nav('/login', {
        state: { registeredEmail: email }
      });
    } catch (err) {
      toast.error(
        err.message || 'Registration failed. Please try again.',
        { title: 'Registration Failed' }
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      title="Create Account"
      footer={
        <>
          Already registered?{' '}
          <Link
            to="/login"
            className="text-gold-400 hover:text-gold-300"
          >
            Login
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="mb-4 space-y-4">
        <input
          type="text"
          required
          placeholder="Full Name"
          className="input w-full"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <input
          type="email"
          required
          placeholder="Email Address"
          className="input w-full"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="tel"
          placeholder="Phone Number"
          className="input w-full"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        <input
          type="password"
          required
          minLength={6}
          placeholder="Password (minimum 6 characters)"
          className="input w-full"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          type="submit"
          disabled={busy}
          className="btn-gold w-full disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Creating...' : 'Register'}
        </button>
      </form>
    </Layout>
  );
}

// ========================================
// DELIVERY PARTNER REGISTER
// ========================================

export function DeliveryRegister() {
  const nav = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();

    const cleanPhone = phone.replace(/\D/g, '');

    if (cleanPhone.length !== 10) {
      toast.error('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (password.length < 6) {
      toast.error('Password must contain at least 6 characters.');
      return;
    }

    setBusy(true);

    try {
      const result = await api('/auth/register-delivery', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({
          name,
          email,
          phone: cleanPhone,
          password
        })
      });

      toast.success(
        result.message || 'Registration successful. Please login.',
        { title: 'Registration Complete' }
      );

      nav('/delivery/login', {
        replace: true,
        state: { registeredEmail: email }
      });
    } catch (err) {
      toast.error(
        err.message || 'Delivery registration failed.',
        { title: 'Registration Failed' }
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout
      title="Delivery Partner Registration"
      footer={
        <>
          Already registered?{' '}
          <Link
            to="/delivery/login"
            className="text-gold-400 hover:text-gold-300"
          >
            Delivery Login
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="mb-4 space-y-4">
        <input
          type="text"
          required
          placeholder="Full Name"
          autoComplete="name"
          className="input w-full"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <input
          type="email"
          required
          placeholder="Email Address"
          autoComplete="email"
          className="input w-full"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="tel"
          required
          inputMode="numeric"
          maxLength={10}
          placeholder="10-Digit Mobile Number"
          autoComplete="tel"
          className="input w-full"
          value={phone}
          onChange={(e) =>
            setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
          }
        />

        <input
          type="password"
          required
          minLength={6}
          placeholder="Password (minimum 6 characters)"
          className="input w-full"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          type="submit"
          disabled={busy}
          className="btn-gold w-full disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Registering...' : 'Register as Delivery Partner'}
        </button>
      </form>
    </Layout>
  );
}
