import React, { useState, useEffect } from 'react';
import { 
  User, Mail, Phone, MapPin, Droplets, Layers, 
  Globe, Save, RotateCcw, CheckCircle2, AlertCircle, 
  Lock, Edit3, ShieldCheck, Calendar, Sprout, Check 
} from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';
import { SUPPORTED_LOCATIONS } from '../utils/locations';

const SOIL_TYPES = [
  'Loamy',
  'Alluvial',
  'Black (Regur)',
  'Red & Yellow',
  'Clayey',
  'Sandy Loam',
  'Laterite'
];

const IRRIGATION_TYPES = [
  'Rainfed',
  'Borewell',
  'Canal',
  'Drip',
  'Sprinkler',
  'Other'
];

export default function FarmerProfile() {
  const { profile, profileLoading, updateProfile, refreshProfile, language, setLanguage } = useGlobal();

  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    preferred_language: 'hi',
    farm_name: '',
    state: 'Punjab',
    district: 'Ludhiana',
    village: '',
    total_land_area: 5.0,
    land_unit: 'Acres',
    primary_soil_type: 'Loamy',
    irrigation_type: 'Borewell'
  });

  // Populate form data whenever profile is fetched or updated
  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name || '',
        email: profile.email || '',
        phone: profile.phone || '',
        preferred_language: profile.preferred_language || language || 'hi',
        farm_name: profile.farm?.farm_name || '',
        state: profile.farm?.state || 'Punjab',
        district: profile.farm?.district || 'Ludhiana',
        village: profile.farm?.village || '',
        total_land_area: profile.farm?.total_land_area !== undefined && profile.farm?.total_land_area !== null 
          ? profile.farm.total_land_area 
          : 5.0,
        land_unit: profile.farm?.land_unit || 'Acres',
        primary_soil_type: profile.farm?.primary_soil_type || 'Loamy',
        irrigation_type: profile.farm?.irrigation_type || 'Borewell'
      });
    }
  }, [profile, language]);

  // Land Conversion calculation (1 Hectare = 2.47105 Acres)
  const convertedLand = React.useMemo(() => {
    const area = parseFloat(formData.total_land_area) || 0;
    if (formData.land_unit === 'Hectares') {
      const inAcres = (area * 2.47105).toFixed(2);
      return {
        value: inAcres,
        unit: 'Acres',
        explanation: `${area} Hectares = ${inAcres} Acres`
      };
    } else {
      const inHectares = (area / 2.47105).toFixed(2);
      return {
        value: inHectares,
        unit: 'Hectares',
        explanation: `${area} Acres = ${inHectares} Hectares`
      };
    }
  }, [formData.total_land_area, formData.land_unit]);

  // Available districts for chosen state
  const availableDistricts = React.useMemo(() => {
    const list = SUPPORTED_LOCATIONS.filter(l => l.state === formData.state).map(l => l.district);
    return list.length > 0 ? list : [formData.district];
  }, [formData.state, formData.district]);

  const uniqueStates = React.useMemo(() => {
    return Array.from(new Set(SUPPORTED_LOCATIONS.map(l => l.state)));
  }, []);

  const handleStateChange = (e) => {
    const newState = e.target.value;
    const matching = SUPPORTED_LOCATIONS.find(l => l.state === newState);
    setFormData(prev => ({
      ...prev,
      state: newState,
      district: matching ? matching.district : prev.district
    }));
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleCancel = () => {
    setIsEditing(false);
    setErrorMessage('');
    setSuccessMessage('');
    if (profile) {
      setFormData({
        name: profile.name || '',
        email: profile.email || '',
        phone: profile.phone || '',
        preferred_language: profile.preferred_language || 'hi',
        farm_name: profile.farm?.farm_name || '',
        state: profile.farm?.state || 'Punjab',
        district: profile.farm?.district || 'Ludhiana',
        village: profile.farm?.village || '',
        total_land_area: profile.farm?.total_land_area || 0,
        land_unit: profile.farm?.land_unit || 'Acres',
        primary_soil_type: profile.farm?.primary_soil_type || 'Loamy',
        irrigation_type: profile.farm?.irrigation_type || 'Borewell'
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    // Form Validations
    if (!formData.name.trim()) {
      setErrorMessage('Full Name is required.');
      return;
    }

    if (formData.total_land_area < 0) {
      setErrorMessage('Total land area cannot be negative.');
      return;
    }

    setSaving(true);

    const payload = {
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      preferred_language: formData.preferred_language,
      farm_name: formData.farm_name.trim() || undefined,
      state: formData.state,
      district: formData.district,
      village: formData.village.trim() || undefined,
      total_land_area: parseFloat(formData.total_land_area),
      land_unit: formData.land_unit,
      primary_soil_type: formData.primary_soil_type,
      irrigation_type: formData.irrigation_type
    };

    const res = await updateProfile(payload);
    setSaving(false);

    if (res.success) {
      setSuccessMessage('Farmer profile and farm parameters updated successfully!');
      setIsEditing(false);
      setTimeout(() => setSuccessMessage(''), 4000);
    } else {
      setErrorMessage(res.error || 'Failed to update profile.');
    }
  };

  if (profileLoading && !profile) {
    return (
      <div className="max-w-4xl mx-auto py-12 flex flex-col items-center justify-center">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-sm text-gray-500 font-medium">Loading farmer profile telemetry...</p>
      </div>
    );
  }

  const initial = formData.name ? formData.name.charAt(0).toUpperCase() : 'K';

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      
      {/* Profile Header Banner */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {/* Initials-based Avatar (No upload as required) */}
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-brand-green flex items-center justify-center font-extrabold text-2xl shadow-inner shrink-0 border-2 border-emerald-300">
              {initial}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-gray-900">{formData.name || 'Registered Farmer'}</h1>
                <span className="bg-emerald-50 text-brand-green text-xs font-bold px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                  <ShieldCheck size={13} /> Verified
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1.5">
                <Mail size={13} className="text-gray-400" />
                <span>{formData.email}</span>
                <span className="text-gray-300">•</span>
                <span className="text-gray-400">ID: {profile?.farmer_id || 'KI-FARMER'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="bg-brand-green hover:bg-[#008f5a] text-white text-xs font-bold px-4 py-2.5 rounded-lg flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <Edit3 size={15} />
                <span>Edit Profile</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCancel}
                className="border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Summary Telemetry Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-gray-100 text-xs">
          <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
            <span className="text-gray-400 font-semibold block text-[11px] uppercase">Active Crops</span>
            <span className="text-lg font-bold text-gray-800">{profile?.crops_summary?.active ?? 0}</span>
          </div>
          <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
            <span className="text-gray-400 font-semibold block text-[11px] uppercase">Harvested Records</span>
            <span className="text-lg font-bold text-gray-800">{profile?.crops_summary?.harvested ?? 0}</span>
          </div>
          <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
            <span className="text-gray-400 font-semibold block text-[11px] uppercase">Registered Farm Area</span>
            <span className="text-lg font-bold text-brand-green">
              {formData.total_land_area} {formData.land_unit}
            </span>
          </div>
          <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
            <span className="text-gray-400 font-semibold block text-[11px] uppercase">Telemetry State</span>
            <span className="text-lg font-bold text-gray-800">{formData.district}, {formData.state}</span>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 size={18} className="text-brand-green shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center gap-2 animate-fadeIn">
          <AlertCircle size={18} className="text-red-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* SECTION 1: PERSONAL INFORMATION */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
            <User size={18} className="text-brand-green" />
            <h2 className="font-bold text-gray-900 text-sm uppercase tracking-wide">
              {t("Personal Information", language)}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                disabled={!isEditing}
                required
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-gray-700 uppercase">
                  Email Address
                </label>
                <span className="text-[10px] text-gray-400 flex items-center gap-1 font-semibold">
                  <Lock size={10} /> Read-only
                </span>
              </div>
              <input
                type="email"
                disabled
                value={formData.email}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg bg-gray-50 text-gray-500 cursor-not-allowed"
                title="Email is permanent and tied to your account authentication."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                disabled={!isEditing}
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Preferred Language
              </label>
              <select
                disabled={!isEditing}
                value={formData.preferred_language}
                onChange={(e) => handleInputChange('preferred_language', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600 bg-white"
              >
                <option value="en">English (English)</option>
                <option value="hi">हिंदी (Hindi)</option>
              </select>
            </div>
          </div>
        </div>

        {/* SECTION 2: FARM INFORMATION */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
            <Sprout size={18} className="text-brand-green" />
            <h2 className="font-bold text-gray-900 text-sm uppercase tracking-wide">
              {t("Farm Information", language)}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Farm Name
              </label>
              <input
                type="text"
                disabled={!isEditing}
                placeholder="e.g. Kisan Vihar Agricultural Estate"
                value={formData.farm_name}
                onChange={(e) => handleInputChange('farm_name', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Village / Tehsil
              </label>
              <input
                type="text"
                disabled={!isEditing}
                placeholder="e.g. Baddowal"
                value={formData.village}
                onChange={(e) => handleInputChange('village', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                State
              </label>
              <select
                disabled={!isEditing}
                value={formData.state}
                onChange={handleStateChange}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600 bg-white"
              >
                {uniqueStates.map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                District
              </label>
              <select
                disabled={!isEditing}
                value={formData.district}
                onChange={(e) => handleInputChange('district', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600 bg-white"
              >
                {availableDistricts.map(dst => (
                  <option key={dst} value={dst}>{dst}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Primary Soil Type
              </label>
              <select
                disabled={!isEditing}
                value={formData.primary_soil_type}
                onChange={(e) => handleInputChange('primary_soil_type', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600 bg-white"
              >
                {SOIL_TYPES.map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Irrigation System
              </label>
              <select
                disabled={!isEditing}
                value={formData.irrigation_type}
                onChange={(e) => handleInputChange('irrigation_type', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600 bg-white"
              >
                {IRRIGATION_TYPES.map(it => (
                  <option key={it} value={it}>{it}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* SECTION 3: LAND DETAILS & REAL-TIME CONVERSION */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
            <Layers size={18} className="text-brand-green" />
            <h2 className="font-bold text-gray-900 text-sm uppercase tracking-wide">
              {t("Land Details", language)}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Total Land Area <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={!isEditing}
                required
                value={formData.total_land_area}
                onChange={(e) => handleInputChange('total_land_area', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600 font-semibold text-gray-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Measurement Unit
              </label>
              <select
                disabled={!isEditing}
                value={formData.land_unit}
                onChange={(e) => handleInputChange('land_unit', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green disabled:bg-gray-50 disabled:text-gray-600 bg-white"
              >
                <option value="Acres">Acres (एकड़)</option>
                <option value="Hectares">Hectares (हेक्टेयर)</option>
              </select>
            </div>
          </div>

          {/* Dynamic Land Conversion Banner */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider block">
                Automatic Area Conversion
              </span>
              <p className="text-sm font-semibold text-brand-green mt-0.5">
                {convertedLand.explanation}
              </p>
              <span className="text-[11px] text-gray-500">
                Standard Agricultural Metric: 1 Hectare = 2.47105 Acres
              </span>
            </div>
            <div className="text-right">
              <span className="text-xs text-gray-500 block">Equivalent Metric</span>
              <span className="text-base font-extrabold text-gray-800">
                {convertedLand.value} {convertedLand.unit}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        {isEditing && (
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleCancel}
              className="px-5 py-2.5 text-xs font-bold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Cancel Changes
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-xs font-bold text-white bg-brand-green hover:bg-[#008f5a] rounded-lg shadow-sm transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Saving Profile...</span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span>Save Profile</span>
                </>
              )}
            </button>
          </div>
        )}

      </form>
    </div>
  );
}
