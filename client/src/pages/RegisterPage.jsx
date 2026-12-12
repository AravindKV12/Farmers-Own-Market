import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sprout,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  CheckCircle2,
  UserPlus,
  ArrowLeft,
  User,
  Mail,
  Phone,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const HERO_FARM_BG =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1600&q=80';

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const [role, setRole] = useState('customer');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Farmer-specific fields
  const [farmName, setFarmName] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');

  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const validateFields = () => {
    const nextErrors = {};
    const cleanName = name.trim();
    const cleanUsername = username.trim();
    const cleanEmail = email.trim();
    const phoneDigits = phone.replace(/\D/g, '');

    if (cleanName.length < 2) {
      nextErrors.name = 'Full Name must be at least 2 characters.';
    }
    if (!USERNAME_REGEX.test(cleanUsername)) {
      nextErrors.username =
        'Username must be 3–30 characters (letters, numbers, ., _, -).';
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      nextErrors.phone = 'Enter a valid 10–15 digit mobile number.';
    }
    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Password and Confirm Password do not match.';
    }
    if (role === 'farmer') {
      if (!farmName.trim()) nextErrors.farmName = 'Farm Name is required.';
      if (!location.trim()) nextErrors.location = 'Location is required.';
    }
    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const fieldErrors = validateFields();
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await register({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        confirm_password: confirmPassword,
        role,
        farm_name: farmName.trim(),
        location: location.trim(),
        bio: bio.trim(),
      });

      const msg =
        role === 'farmer'
          ? 'Farmer account created (pending admin verification)! Please log in.'
          : res.message || 'Account created successfully! Please log in.';

      showToast(msg);
      navigate('/login', {
        state: {
          registeredUsername: res.user?.username || username.trim().toLowerCase(),
          registrationSuccess: msg,
        },
      });
    } catch (err) {
      setFormError(err.message);
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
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

      <div className="relative z-10 max-w-2xl w-full mx-auto animate-fade-slide-up">
        <div className="bg-white/98 backdrop-blur-md border border-[#E6E0D0] rounded-3xl p-6 sm:p-9 shadow-2xl space-y-6">
          {/* Farmers Own Market Logo Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2ECE0] pb-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#1B4332] text-white flex items-center justify-center shadow-md">
                <Sprout className="w-6 h-6 text-[#B7E4C7]" />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-[#2D6A4F] block">
                  Farmers Own Market
                </span>
                <h1 className="font-display text-2xl font-bold text-[#1B4332] leading-tight">
                  Create New Account
                </h1>
              </div>
            </div>

            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F] hover:text-[#1B4332] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Login
            </Link>
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Account Type (Farmer / Customer) */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#52796F] mb-1.5">
                Account Type
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRole('customer')}
                  className={`py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                    role === 'customer'
                      ? 'bg-[#D8F3DC] border-[#1B4332] text-[#1B4332] shadow-xs'
                      : 'bg-[#FAF7F0] border-[#E6E0D0] text-[#52796F] hover:bg-[#EFE9DA]'
                  }`}
                >
                  Customer
                </button>
                <button
                  type="button"
                  onClick={() => setRole('farmer')}
                  className={`py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer ${
                    role === 'farmer'
                      ? 'bg-[#D8F3DC] border-[#1B4332] text-[#1B4332] shadow-xs'
                      : 'bg-[#FAF7F0] border-[#E6E0D0] text-[#52796F] hover:bg-[#EFE9DA]'
                  }`}
                >
                  Farmer
                </button>
              </div>
            </div>

            {/* Full Name & Username */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setErrors((p) => ({ ...p, name: undefined }));
                      setFormError('');
                    }}
                    placeholder="e.g. Karthik Rao"
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F] focus:bg-white transition-all"
                  />
                </div>
                {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Username *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setErrors((p) => ({ ...p, username: undefined }));
                      setFormError('');
                    }}
                    placeholder="e.g. karthik_rao"
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F] focus:bg-white transition-all"
                  />
                </div>
                {errors.username && <p className="text-xs text-red-600 mt-1">{errors.username}</p>}
              </div>
            </div>

            {/* Email Address & Mobile Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setErrors((p) => ({ ...p, email: undefined }));
                      setFormError('');
                    }}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F] focus:bg-white transition-all"
                  />
                </div>
                {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Mobile Number *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setErrors((p) => ({ ...p, phone: undefined }));
                      setFormError('');
                    }}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F] focus:bg-white transition-all"
                  />
                </div>
                {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone}</p>}
              </div>
            </div>

            {/* Farmer Details */}
            {role === 'farmer' && (
              <div className="space-y-4 p-4 rounded-2xl bg-[#F4FAF5] border border-[#CFE8D5]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#344E41] mb-1">
                      Farm Name *
                    </label>
                    <input
                      type="text"
                      value={farmName}
                      onChange={(e) => {
                        setFarmName(e.target.value);
                        setErrors((p) => ({ ...p, farmName: undefined }));
                      }}
                      placeholder="e.g. Kaveri Eco Farm"
                      className="w-full rounded-xl border border-[#DCD4C0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F]"
                    />
                    {errors.farmName && (
                      <p className="text-xs text-red-600 mt-1">{errors.farmName}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#344E41] mb-1">
                      Location *
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => {
                        setLocation(e.target.value);
                        setErrors((p) => ({ ...p, location: undefined }));
                      }}
                      placeholder="e.g. Mysuru, Karnataka"
                      className="w-full rounded-xl border border-[#DCD4C0] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F]"
                    />
                    {errors.location && (
                      <p className="text-xs text-red-600 mt-1">{errors.location}</p>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#344E41] mb-1">
                    Farm Bio
                  </label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell buyers about your farming practices..."
                    className="w-full rounded-xl border border-[#DCD4C0] bg-white px-3.5 py-2 text-sm focus:outline-none focus:border-[#2D6A4F]"
                  />
                </div>
              </div>
            )}

            {/* Password & Confirm Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Password * <span className="text-[#52796F] font-normal">(min 6 chars)</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrors((p) => ({ ...p, password: undefined, confirmPassword: undefined }));
                      setFormError('');
                    }}
                    placeholder="Create password"
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F] focus:bg-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52796F] hover:text-[#1B4332] cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#344E41] mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#52796F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setErrors((p) => ({ ...p, confirmPassword: undefined }));
                      setFormError('');
                    }}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-[#DCD4C0] bg-[#FAF7F0] pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:border-[#2D6A4F] focus:bg-white transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#52796F] hover:text-[#1B4332] cursor-pointer"
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="text-xs text-red-600 mt-1">{errors.confirmPassword}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#2D6A4F] bg-[#E8F5E9] px-3.5 py-2.5 rounded-xl">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Your password is securely hashed before saving. You will be redirected to Login after registration.
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              Create Account
            </button>

            <p className="text-center text-sm text-[#52796F] pt-1">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-bold text-[#1B4332] hover:text-[#2D6A4F] underline underline-offset-4"
              >
                Return to Login
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
