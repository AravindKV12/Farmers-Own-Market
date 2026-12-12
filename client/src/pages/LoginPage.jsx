import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sprout,
  UserCheck,
  Tractor,
  ShieldCheck,
  ArrowRight,
  Loader2,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  LogOut,
  KeyRound,
  X,
  User,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const HERO_FARM_BG =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1600&q=80';

const DEMO_ROLES = [
  {
    role: 'customer',
    title: 'Customer Demo',
    name: 'Ananya Sharma',
    desc: 'Browse produce, checkout with UPI/Cards/COD, track orders.',
    redirect: '/',
    Icon: UserCheck,
    badge: 'Buyer',
  },
  {
    role: 'farmer',
    title: 'Farmer Demo',
    name: 'Ramesh Gowda',
    desc: 'Add/edit crops and update customer order delivery status.',
    redirect: '/farmer',
    Icon: Tractor,
    badge: 'Grower',
  },
  {
    role: 'admin',
    title: 'Admin Demo',
    name: 'Priya Menon',
    desc: 'View platform metrics, orders, and verify new farmers.',
    redirect: '/admin',
    Icon: ShieldCheck,
    badge: 'Admin',
  },
];

export default function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const [username, setUsername] = useState(location.state?.registeredUsername || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loadingRole, setLoadingRole] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successBanner, setSuccessBanner] = useState(
    location.state?.registrationSuccess || ''
  );

  // Forgot Password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [fpIdentifier, setFpIdentifier] = useState('');
  const [fpEmail, setFpEmail] = useState('');
  const [fpPhone, setFpPhone] = useState('');
  const [fpPassword, setFpPassword] = useState('');
  const [fpConfirm, setFpConfirm] = useState('');
  const [fpError, setFpError] = useState('');
  const [fpLoading, setFpLoading] = useState(false);

  const { user, login, demoLogin, forgotPassword, logout } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    if (location.state?.registeredUsername) {
      setUsername(location.state.registeredUsername);
    }
    if (location.state?.registrationSuccess) {
      setSuccessBanner(location.state.registrationSuccess);
    }
  }, [location.state]);

  const handleDemoLogin = async (demo) => {
    setFormError('');
    setLoadingRole(demo.role);
    try {
      const loggedInUser = await demoLogin(demo.role);
      showToast(`Signed in as ${loggedInUser.name} (${loggedInUser.role}).`);
      navigate(demo.redirect);
    } catch (err) {
      setFormError(err.message);
      showToast(err.message, 'error');
    } finally {
      setLoadingRole('');
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSuccessBanner('');

    if (!username.trim() || !password) {
      setFormError('Please enter both username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(username.trim(), password, rememberMe);
      showToast(`Login successful! Welcome back, ${loggedInUser.name}.`);
      navigate('/');
    } catch (err) {
      setFormError(err.message);
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setFpError('');
    if (fpPassword.length < 6) {
      setFpError('New password must be at least 6 characters.');
      return;
    }
    if (fpPassword !== fpConfirm) {
      setFpError('New password and confirm password do not match.');
      return;
    }

    setFpLoading(true);
    try {
      const res = await forgotPassword({
        username_or_email: fpIdentifier.trim(),
        email: fpEmail.trim(),
        phone: fpPhone.trim(),
        new_password: fpPassword,
        confirm_password: fpConfirm,
      });
      setForgotOpen(false);
      setSuccessBanner(res.message);
      setUsername(fpIdentifier.trim());
      setFpIdentifier('');
      setFpEmail('');
      setFpPhone('');
      setFpPassword('');
      setFpConfirm('');
      showToast('Password reset successfully! Please log in.');
    } catch (err) {
      setFpError(err.message);
    } finally {
      setFpLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center py-10 px-4 sm:px-6 overflow-hidden">
      {/* Agricultural / Fresh Vegetables Background Image + Organic Overlay */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url("${HERO_FARM_BG}")` }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-br from-[#1B4332]/85 via-[#24553F]/75 to-[#FAF7F0]/90 backdrop-blur-[2px]"
        aria-hidden="true"
      />

      <div className="relative z-10 max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-fade-slide-up">
        {/* Login Card */}
        <section className="lg:col-span-7 bg-white/98 backdrop-blur-md border border-[#E6E0D0] rounded-3xl p-6 sm:p-9 shadow-2xl space-y-6">
          {/* Farmers Own Market Logo at Top */}
          <div className="flex flex-col items-center text-center space-y-2 border-b border-[#F2ECE0] pb-6">
            <div className="w-14 h-14 rounded-2xl bg-[#1B4332] text-white flex items-center justify-center shadow-md">
              <Sprout className="w-7 h-7 text-[#B7E4C7]" />
            </div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#2D6A4F]">
              Farmers Own Market
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B4332]">
              Welcome Back!
            </h1>
            <p className="text-sm text-[#52796F]">
              Login to your Farmers Own Market Account
            </p>
          </div>

          {user && (
            <div className="p-3.5 rounded-2xl bg-[#D8F3DC]/75 border border-[#B7E4C7] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-[#1B4332]">
                Currently signed in as <span className="font-bold">{user.name}</span> ({user.role} ·{' '}
                <span className="font-medium">@{user.username || user.email}</span>)
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  showToast('Signed out.', 'info');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-[#1B4332] font-semibold border border-[#B7E4C7] hover:bg-[#FAF7F0] cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}

          {successBanner && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#E8F5E9] border border-[#B7E4C7] text-[#1B4332] text-xs sm:text-sm font-medium animate-fade-slide-up"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#2D6A4F]" />
              <span>{successBanner}</span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium animate-fade-slide-up"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-[#344E41] mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Enter your username"
                  className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] pl-10 pr-4 py-3 text-sm text-[#1F2D24] placeholder:text-[#8C9990] focus:outline-none focus:border-[#2D6A4F] focus:bg-white transition-all shadow-2xs"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#344E41] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] pl-10 pr-11 py-3 text-sm text-[#1F2D24] placeholder:text-[#8C9990] focus:outline-none focus:border-[#2D6A4F] focus:bg-white transition-all shadow-2xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#52796F] hover:text-[#1B4332] cursor-pointer transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm pt-0.5">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-[#344E41] font-medium">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#1B4332]"
                />
                Remember Me
              </label>

              <button
                type="button"
                onClick={() => {
                  setFpError('');
                  setFpIdentifier(username);
                  setForgotOpen(true);
                }}
                className="font-semibold text-[#2D6A4F] hover:text-[#1B4332] hover:underline cursor-pointer transition-colors"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Login
            </button>
          </form>

          {/* New User Registration Prompt Below Login Button */}
          <div className="pt-4 border-t border-[#F2ECE0] text-center space-y-1.5">
            <p className="text-sm text-[#52796F]">Don&apos;t have an account?</p>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1B4332] hover:text-[#2D6A4F] underline underline-offset-4 transition-colors"
            >
              Create New Account
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* Quick 1-Click Demo Access Panel */}
        <section className="lg:col-span-5">
          <div className="bg-[#1B4332]/95 backdrop-blur-md text-white rounded-3xl p-6 shadow-2xl border border-white/15 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                <Sprout className="w-5 h-5 text-[#B7E4C7]" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold leading-tight">
                  Quick Role Demo
                </h2>
                <p className="text-xs text-[#B7E4C7]">
                  Explore Customer, Farmer, or Admin views in one click
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              {DEMO_ROLES.map((demo) => {
                const { Icon } = demo;
                const isLoading = loadingRole === demo.role;
                return (
                  <button
                    key={demo.role}
                    type="button"
                    disabled={Boolean(loadingRole)}
                    onClick={() => handleDemoLogin(demo)}
                    className="w-full text-left p-4 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 transition-all flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#D8F3DC] text-[#1B4332] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm">{demo.title}</span>
                          <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider text-[#D8F3DC]">
                            {demo.badge}
                          </span>
                        </div>
                        <p className="text-xs text-[#E8F5E9]/85 mt-0.5">{demo.desc}</p>
                        <p className="text-[11px] text-[#B7E4C7] mt-1 font-medium">
                          {demo.name}
                        </p>
                      </div>
                    </div>
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <ArrowRight className="w-4 h-4 shrink-0 opacity-80" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setForgotOpen(false)}
        >
          <div
            className="bg-white border border-[#E6E0D0] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-fade-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#D8F3DC] text-[#1B4332] flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1B4332]">
                    Reset Password
                  </h2>
                  <p className="text-xs text-[#52796F]">
                    Verify your account details to set a new password.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#FAF7F0] cursor-pointer"
                aria-label="Close reset password modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {fpError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{fpError}</span>
              </div>
            )}

            <form onSubmit={handleForgotSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Username
                </label>
                <input
                  type="text"
                  required
                  value={fpIdentifier}
                  onChange={(e) => setFpIdentifier(e.target.value)}
                  placeholder="Your username"
                  className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Registered Email Address
                </label>
                <input
                  type="email"
                  required
                  value={fpEmail}
                  onChange={(e) => setFpEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Registered Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  value={fpPhone}
                  onChange={(e) => setFpPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  New Password (min 6 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={fpPassword}
                  onChange={(e) => setFpPassword(e.target.value)}
                  placeholder="New password"
                  className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={fpConfirm}
                  onChange={(e) => setFpConfirm(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] px-3 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-[#DCD4C0] text-xs font-semibold text-[#52796F] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={fpLoading}
                  className="flex-1 py-2.5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {fpLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Reset Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
