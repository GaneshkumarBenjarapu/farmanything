import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Leaf, Mail, Lock, Eye, EyeOff, ArrowRight, RefreshCw, CheckCircle, AlertCircle, X, KeyRound } from 'lucide-react';
import { Link, useNavigate, useLocation, Navigate } from 'react-router-dom';
import api from '../utils/api';
import { useGlobal } from '../context/GlobalContext';

export default function Login() {
  const { token, login } = useGlobal();
  const navigate = useNavigate();
  const routerLocation = useLocation();

  // Credentials
  const [email, setEmail] = useState(() => routerLocation.state?.registeredEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Status & Notifications
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(() => {
    if (routerLocation.state?.registeredEmail) {
      return 'Account created successfully! Please sign in with your credentials.';
    }
    return '';
  });

  // Forgot Password Modal State
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotFeedback, setForgotFeedback] = useState({ type: '', text: '' });

  // Google Sign-In
  const googleBtnRef = useRef(null);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  // Handle Real Google Credential
  const handleGoogleCredentialResponse = useCallback(async (response) => {
    if (!response.credential) {
      setError('Google authentication was cancelled or failed.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/auth/google', { credential: response.credential });
      if (res.data?.success) {
        login(res.data.token, res.data.user);
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Google authentication failed.');
    } finally {
      setLoading(false);
    }
  }, [login, navigate]);

  // Real Google Identity Services (GIS) integration
  useEffect(() => {
    if (!googleClientId) return;

    const loadGoogleScript = () => {
      if (document.getElementById('google-client-script')) {
        initializeGoogle();
        return;
      }
      const script = document.createElement('script');
      script.id = 'google-client-script';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initializeGoogle;
      document.body.appendChild(script);
    };

    const initializeGoogle = () => {
      if (!window.google?.accounts?.id) return;
      try {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: handleGoogleCredentialResponse,
        });

        if (googleBtnRef.current) {
          window.google.accounts.id.renderButton(googleBtnRef.current, {
            theme: 'outline',
            size: 'large',
            width: '100%',
            text: 'continue_with',
            shape: 'rectangular',
          });
        }
      } catch (err) {
        console.error('Google Auth initialization error:', err);
      }
    };

    loadGoogleScript();
  }, [googleClientId, handleGoogleCredentialResponse]);

  // Direct Password Login Submission
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!email.trim() || !password) {
      setError('Please provide both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/login', {
        email: email.trim().toLowerCase(),
        password: password,
      });

      if (res.data?.success && res.data.token) {
        login(res.data.token, res.data.user);
        navigate('/');
      } else {
        setError('Unexpected response from authentication server.');
      }
    } catch (err) {
      const status = err.response?.status;
      if (status === 401) {
        setError('Invalid email or password. Please verify your credentials and try again.');
      } else {
        setError(err.response?.data?.detail || 'Failed to sign in. Please check your network connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Forgot Password Request Handler
  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim() || !/\S+@\S+\.\S+/.test(forgotEmail)) {
      setForgotFeedback({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }

    setForgotLoading(true);
    setForgotFeedback({ type: '', text: '' });

    try {
      const res = await api.post('/auth/forgot-password', { email: forgotEmail.trim().toLowerCase() });
      setForgotFeedback({
        type: 'success',
        text: res.data?.message || 'Password reset instructions have been dispatched.'
      });
    } catch (err) {
      setForgotFeedback({
        type: 'error',
        text: err.response?.data?.detail || 'Unable to process password reset at this time.'
      });
    } finally {
      setForgotLoading(false);
    }
  };

  // If already authenticated, redirect to Dashboard
  if (token) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#f0f9f4] via-[#f7fcf9] to-[#e8f5ec] flex flex-col justify-center items-center p-4">
      
      {/* Brand Header */}
      <div className="mb-6 text-center">
        <div className="inline-flex items-center justify-center p-3 bg-brand-green text-white rounded-2xl shadow-md mb-3">
          <Leaf size={32} />
        </div>
        <h1 className="text-2xl font-black text-gray-900 tracking-tight">KISAN AI SAHAYAK</h1>
        <p className="text-xs font-semibold text-brand-green uppercase tracking-widest mt-0.5">
          Sampurn Kisan Agricultural Intelligence
        </p>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 shadow-xl overflow-hidden">
        
        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-100 bg-gray-50/50">
          <div className="flex-1 py-3 text-sm font-bold text-center border-b-2 border-brand-green text-brand-green bg-white">
            Sign In
          </div>
          <Link
            to="/register"
            className="flex-1 py-3 text-sm font-bold text-center border-b-2 border-transparent text-gray-400 hover:text-gray-700 transition-colors"
          >
            Create Account
          </Link>
        </div>

        <div className="p-6 md:p-8">
          
          <div className="mb-5">
            <h2 className="text-lg font-bold text-gray-900">Welcome Back</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Sign in to access your farm telemetry, advisory models, and mandi prices.
            </p>
          </div>

          {/* Notifications */}
          {error && (
            <div className="mb-4 p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold flex items-start gap-2.5 leading-relaxed">
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-semibold flex items-start gap-2.5 leading-relaxed">
              <CheckCircle size={17} className="shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          {/* Direct Login Form */}
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            
            {/* Email Address */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-3 text-gray-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="farmer@example.com"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  disabled={loading}
                />
              </div>
            </div>

            {/* Password with Show/Hide Toggle */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-gray-700 uppercase">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(email);
                    setForgotFeedback({ type: '', text: '' });
                    setForgotModalOpen(true);
                  }}
                  className="text-xs font-semibold text-brand-green hover:underline cursor-pointer focus:outline-none"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-3 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-700 cursor-pointer focus:outline-none"
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Login Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-brand-green hover:bg-[#008f5a] text-white font-bold py-2.5 rounded-lg text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            {/* Divider */}
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200"></div>
              </div>
              <div className="relative flex justify-center text-[10px] uppercase">
                <span className="bg-white px-2 text-gray-400 font-semibold">Or</span>
              </div>
            </div>

            {/* Real Google Sign-In Container */}
            {googleClientId ? (
              <div ref={googleBtnRef} className="w-full flex justify-center min-h-[44px]"></div>
            ) : (
              <div className="text-center">
                <Link
                  to="/register"
                  className="w-full border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold py-2 rounded-lg text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer block text-center"
                >
                  New to Kisan AI? Register a Free Account
                </Link>
              </div>
            )}
          </form>

          {/* Link to Registration */}
          <div className="mt-5 text-center text-xs text-gray-500">
            Don't have an account yet?{' '}
            <Link to="/register" className="font-bold text-brand-green hover:underline">
              Create an account
            </Link>
          </div>

        </div>

        {/* Card Footer */}
        <div className="bg-gray-50 p-4 text-center border-t border-gray-100 text-xs text-gray-500 font-medium">
          🌱 Secure two-step verified agriculture portal
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-50 text-brand-green rounded-lg">
                  <KeyRound size={18} />
                </div>
                <h3 className="font-bold text-gray-900 text-sm">Reset Your Password</h3>
              </div>
              <button
                onClick={() => setForgotModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed mb-4">
              Enter the email address associated with your account and we will assist you with password recovery.
            </p>

            {forgotFeedback.text && (
              <div
                className={`mb-4 p-3 rounded-lg text-xs font-semibold flex items-start gap-2 ${
                  forgotFeedback.type === 'error'
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                {forgotFeedback.type === 'error' ? (
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle size={16} className="shrink-0 mt-0.5" />
                )}
                <span>{forgotFeedback.text}</span>
              </div>
            )}

            <form onSubmit={handleForgotPasswordSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Registered Email
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3 top-3 text-gray-400" />
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="farmer@example.com"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                    disabled={forgotLoading}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(false)}
                  className="flex-1 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="flex-1 py-2 bg-brand-green text-white text-xs font-bold rounded-lg hover:bg-[#008f5a] transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {forgotLoading ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    'Send Instructions'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
