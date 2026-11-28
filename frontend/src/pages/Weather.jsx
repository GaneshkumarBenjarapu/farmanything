import React, { useState } from 'react';
import { CloudRain, Droplet, Sun, AlertTriangle, Wind, ShieldCheck, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function Weather() {
  const { location, language, weather, weatherLoading, activeCrops = [], activeCrop, selectCrop } = useGlobal();

  const [selectedCropIndex, setSelectedCropIndex] = useState(0);

  if (!location.state) {
    return (
      <div className="max-w-5xl mx-auto flex items-center justify-center py-20 text-center">
        <div>
          <h2 className="text-xl font-bold text-gray-700">{t("Select Location", language)}</h2>
          <p className="text-sm text-gray-500 mt-2">Please select your location from the top menu or complete your farmer profile.</p>
        </div>
      </div>
    );
  }

  // Derive general field advisory
  let advisoryTitle = "Normal Conditions";
  let advisoryText = `Current weather conditions in ${location.district} are stable.`;
  let advisoryIcon = <Sun className="text-brand-green" size={24} />;
  let advisoryBg = "bg-brand-light-green border-brand-green/20";
  
  if (weather) {
    const alertValue = weather.Weather_Alert || '';
    if (alertValue && alertValue !== 'No Alert' && alertValue !== 'No_Alert' && alertValue !== 'Normal') {
      advisoryTitle = "Weather Alert";
      advisoryText = `IMD Alert: ${alertValue.replace('_', ' ')}. Please take necessary precautions for your field operations.`;
      advisoryIcon = <AlertTriangle className="text-red-500" size={24} />;
      advisoryBg = "bg-red-50 border-red-200";
    } else if (weather.Rainfall > 20) {
      advisoryTitle = "Heavy Rainfall Expected";
      advisoryText = `Significant rainfall (${weather.Rainfall} mm) detected. Delay spraying and ensure proper field drainage.`;
      advisoryIcon = <CloudRain className="text-blue-500" size={24} />;
      advisoryBg = "bg-blue-50 border-blue-200";
    } else if (weather.Temperature > 35) {
      advisoryTitle = "High Temperature";
      advisoryText = `Heat stress possible for standing crops. Consider light irrigation if topsoil moisture is depleted.`;
      advisoryIcon = <Sun className="text-orange-500" size={24} />;
      advisoryBg = "bg-orange-50 border-orange-200";
    }
  }

  // Spray Suitability Evaluation
  const currentRain = weather?.Rainfall || 0;
  const currentTemp = weather?.Temperature || 25;
  const alertStr = (weather?.Weather_Alert || '').toLowerCase();
  const hasStormWind = alertStr.includes('storm') || alertStr.includes('wind') || alertStr.includes('cyclone');

  let spraySuitability = 'SUITABLE';
  let sprayBadgeColor = 'bg-emerald-100 text-emerald-800 border-emerald-300';
  let spraySummary = 'Favorable weather window for pesticide or foliar nutrient application.';
  let sprayReason = 'Calm winds and no immediate rain threat enable optimum leaf adhesion and chemical absorption.';

  if (currentRain > 2.0) {
    spraySuitability = 'UNSUITABLE';
    sprayBadgeColor = 'bg-red-100 text-red-800 border-red-300';
    spraySummary = `Rain Expected (${currentRain} mm) — Delay Chemical Spraying`;
    sprayReason = 'Rainfall will dilute or wash off chemical solutions before plant uptake, leading to wasted inputs and waterway runoff.';
  } else if (hasStormWind) {
    spraySuitability = 'UNSUITABLE';
    sprayBadgeColor = 'bg-red-100 text-red-800 border-red-300';
    spraySummary = 'High Wind / Storm Alert — Drift Risk';
    sprayReason = 'Turbulent wind causes severe droplet drift, reducing target coverage and posing hazards to adjacent fields.';
  } else if (currentTemp > 35) {
    spraySuitability = 'CAUTION';
    sprayBadgeColor = 'bg-amber-100 text-amber-800 border-amber-300';
    spraySummary = `High Heat (${currentTemp}°C) — Evaporation Hazard`;
    sprayReason = 'Extreme heat accelerates droplet evaporation and may cause foliar burn. Schedule spraying strictly between 6:00 AM – 8:00 AM or after 5:00 PM.';
  }

  const currentCrop = activeCrops[selectedCropIndex] || activeCrop || null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-200">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{t("Weather & Field Advisory", language)}</h2>
          <p className="text-xs text-gray-500 mt-0.5">Live IMD Telemetry, Agronomic Intelligence & Precision Spray Advisory</p>
        </div>
      </div>

      {/* Weather Telemetry Banner */}
      <div className="space-y-6">
        <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-8 text-white shadow-md relative overflow-hidden">
          <CloudRain size={160} className="absolute -right-10 -top-10 opacity-10" />
          
          <div className="relative z-10 flex flex-col md:flex-row justify-between md:items-end gap-6">
            <div>
              <p className="text-blue-100 font-medium tracking-wide uppercase text-sm mb-1">{location.district}, {location.state}</p>
              <h3 className="text-5xl font-black mb-2">
                {weatherLoading ? '...' : (weather?.Temperature || '--')}°C
              </h3>
              <p className="text-xl font-medium text-blue-100">
                {weather?.Weather_Alert && weather.Weather_Alert !== 'No Alert' && weather.Weather_Alert !== 'No_Alert' && weather.Weather_Alert !== 'Normal' ? weather.Weather_Alert.replace('_', ' ') : 'Clear & Stable Conditions'}
              </p>
            </div>
            
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 flex gap-8">
              <div className="flex flex-col items-center">
                <Droplet size={24} className="mb-2 text-blue-200" />
                <span className="text-sm font-bold">{weatherLoading ? '...' : (weather?.Humidity || '--')}%</span>
                <span className="text-[10px] text-blue-200 uppercase">Humidity</span>
              </div>
              <div className="flex flex-col items-center">
                <CloudRain size={24} className="mb-2 text-blue-200" />
                <span className="text-sm font-bold">{weatherLoading ? '...' : (weather?.Rainfall || '--')} mm</span>
                <span className="text-[10px] text-blue-200 uppercase">Rainfall</span>
              </div>
            </div>
          </div>
        </div>

        {/* Crop-Specific Spraying Advisory Card */}
        {activeCrops.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-50 text-brand-green rounded-lg">
                  <Wind size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Crop Spray & Chemical Application Window</h3>
                  <p className="text-xs text-gray-500">Real-time agro-meteorological spray suitability analysis</p>
                </div>
              </div>

              {/* Suitability Badge */}
              <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border self-start sm:self-auto ${sprayBadgeColor}`}>
                {spraySuitability} FOR SPRAYING
              </span>
            </div>

            {/* Active Crop Selector Tabs */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block">
                Active Crop Selection:
              </label>
              <div className="flex flex-wrap gap-2">
                {activeCrops.map((c, idx) => (
                  <button
                    key={c.id || c.crop_id || idx}
                    type="button"
                    onClick={() => {
                      setSelectedCropIndex(idx);
                      selectCrop(c.id || c.crop_id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      selectedCropIndex === idx
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <span>🌾 {c.crop_name}</span>
                    <span className="text-[10px] opacity-75">({c.growth_stage || 'vegetative'})</span>
                    {selectedCropIndex === idx && <CheckCircle2 size={12} />}
                  </button>
                ))}
              </div>
            </div>

            {/* Spray Suitability Details */}
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 space-y-3">
              <div>
                <h4 className="font-bold text-gray-900 text-sm">{spraySummary}</h4>
                <p className="text-xs text-gray-600 mt-1">{sprayReason}</p>
              </div>

              {/* Stage-specific guidance for the chosen crop */}
              {currentCrop && (
                <div className="p-3 bg-white rounded-lg border border-gray-200 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-brand-green">
                    <Sparkles size={14} />
                    <span>Stage Advisory for {currentCrop.crop_name} ({currentCrop.growth_stage || 'Vegetative'}):</span>
                  </div>
                  {(() => {
                    const stage = (currentCrop.growth_stage || '').toLowerCase();
                    if (stage.includes('flower') || stage.includes('bloom')) {
                      return (
                        <p className="text-amber-900">
                          <strong>⚠️ Pollinator Caution:</strong> During flowering, avoid broad-spectrum insecticides to protect bees. If spraying is critical for aphid or borer control, apply strictly in late evening with bee-safe formulations.
                        </p>
                      );
                    } else if (stage.includes('mature') || stage.includes('ripen') || stage.includes('harvest')) {
                      return (
                        <p className="text-purple-900">
                          <strong>⏱️ Pre-Harvest Interval (PHI):</strong> Check waiting periods before any pesticide application to ensure zero residue at harvest. Avoid chemical fungicides within 14 days of cutting.
                        </p>
                      );
                    } else if (stage.includes('sow') || stage.includes('germinat') || stage.includes('seedling')) {
                      return (
                        <p className="text-blue-900">
                          <strong>🌱 Seedling Protection:</strong> Sensitive tender foliage. Use lower chemical concentrations to avoid scorching young leaf margins.
                        </p>
                      );
                    }
                    return (
                      <p className="text-gray-700">
                        <strong>🌿 Vegetative Boost:</strong> Prime stage for micronutrient foliar spray (Zinc, Boron) and prophylactic bio-fungicide application before humidity spikes.
                      </p>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        )}

        {/* General Field Advisory */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h3 className="font-bold text-gray-900 mb-4">🌾 General Field Operations Advisory</h3>
          
          {weatherLoading ? (
            <p className="text-gray-500 text-sm">Loading advisories...</p>
          ) : (
            <div className={`flex items-start gap-4 p-4 border rounded-lg ${advisoryBg}`}>
              <div className="mt-1">{advisoryIcon}</div>
              <div>
                <p className="font-bold text-gray-900">{advisoryTitle}</p>
                <p className="text-sm text-gray-700 mt-1">{advisoryText}</p>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
