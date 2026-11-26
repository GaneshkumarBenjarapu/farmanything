import React, { useState } from 'react';
import { Leaf, Mail, Lock, User, MapPin, Eye, EyeOff, ArrowRight, RefreshCw, CheckCircle, AlertCircle, Phone } from 'lucide-react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import api from '../utils/api';
import { useGlobal } from '../context/GlobalContext';
import { SUPPORTED_LOCATIONS } from '../utils/locations';

export default function Register() {
  const { token, login } = useGlobal();
  const navigate = useNavigate();

  // Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [state, setState] = useState('Punjab');
  const [district, setDistrict] = useState('Ludhiana');

  // Password Visibility Toggles
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status & Feedback
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const validateForm = () => {
    if (!name.trim()) {
      setError('Please enter your full name.');
      return false;
    }
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) {
      setError('Please provide a valid email address.');
      return false;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return false;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify both password fields.');
      return false;
    }
    return true;
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!validateForm()) return;

    setLoading(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirm_password: confirmPassword,
        phone: phone.trim(),
        state,
        district,
      };

      const res = await api.post('/auth/register', payload);

      if (res.data?.success) {
        setSuccessMessage('Registration successful! Setting up your agricultural workspace...');
        
        // If JWT token returned, log user in directly; otherwise redirect to login
        if (res.data.token && res.data.user) {
          setTimeout(() => {
            login(res.data.token, res.data.user);
            navigate('/');
          }, 800);
        } else {
          setTimeout(() => {
            navigate('/login', { state: { registeredEmail: email } });
          }, 1200);
        }
      }
    } catch (err) {
      const errMsg = err.response?.data?.detail || 'Registration failed. Please check your details and try again.';
      setError(errMsg);
    } finally {
      setLoading(false);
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
          <Link
            to="/login"
            className="flex-1 py-3 text-sm font-bold text-center border-b-2 border-transparent text-gray-400 hover:text-gray-700 transition-colors"
          >
            Sign In
          </Link>
          <div className="flex-1 py-3 text-sm font-bold text-center border-b-2 border-brand-green text-brand-green bg-white">
            Create Account
          </div>
        </div>

        <div className="p-6 md:p-8">
          
          <div className="mb-5">
            <h2 className="text-lg font-bold text-gray-900">Farmer Registration</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Create an account to manage crops, track mandi prices, and receive AI advisories.
            </p>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="mb-4 p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold flex items-start gap-2.5 leading-relaxed">
              <AlertCircle size={17} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Success Alert */}
          {successMessage && (
            <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-semibold flex items-start gap-2.5 leading-relaxed">
              <CheckCircle size={17} className="shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            
            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <User size={16} className="absolute left-3 top-3 text-gray-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  disabled={loading}
                />
              </div>
            </div>

            {/* Email Address */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Email Address <span className="text-red-500">*</span>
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

            {/* Phone (Optional) */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Mobile Number <span className="text-gray-400 font-normal">(Optional)</span>
              </label>
              <div className="relative">
                <Phone size={16} className="absolute left-3 top-3 text-gray-400" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  disabled={loading}
                />
              </div>
            </div>

            {/* Password with Show/Hide toggle */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-3 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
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

            {/* Confirm Password with Show/Hide toggle */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-3 text-gray-400" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className={`w-full pl-9 pr-10 py-2 text-sm border rounded-lg focus:outline-none ${
                    confirmPassword && password !== confirmPassword
                      ? 'border-red-300 focus:border-red-500'
                      : 'border-gray-200 focus:border-brand-green'
                  }`}
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-700 cursor-pointer focus:outline-none"
                  tabIndex={-1}
                  aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="text-[11px] text-red-600 mt-1">Passwords do not match.</p>
              )}
            </div>

            {/* Location Selector */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Farm District & State
              </label>
              <div className="relative">
                <MapPin size={16} className="absolute left-3 top-3 text-gray-400" />
                <select
                  value={`${state}|${district}`}
                  onChange={(e) => {
                    const [s, d] = e.target.value.split('|');
                    setState(s);
                    setDistrict(d);
                  }}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green bg-white cursor-pointer"
                  disabled={loading}
                >
                  {SUPPORTED_LOCATIONS.map((loc, idx) => (
                    <option key={idx} value={`${loc.state}|${loc.district}`}>
                      {loc.district}, {loc.state}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Register Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-brand-green hover:bg-[#008f5a] text-white font-bold py-2.5 rounded-lg text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>Register Account</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {/* Link to Login */}
          <div className="mt-5 text-center text-xs text-gray-500">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-brand-green hover:underline">
              Sign In here
            </Link>
          </div>

        </div>

        {/* Card Footer */}
        <div className="bg-gray-50 p-4 text-center border-t border-gray-100 text-xs text-gray-500 font-medium">
          🌱 Secure two-step verified agriculture portal
        </div>
      </div>

    </div>
  );
}
