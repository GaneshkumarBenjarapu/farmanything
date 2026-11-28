import React, { useState, useEffect, useCallback } from 'react';
import { Droplets, CheckCircle, Clock, Sparkles, ChevronRight, AlertCircle, RefreshCw } from 'lucide-react';
import api from '../utils/api';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

// Supported crops for the fertilizer ML model
const FERTILIZER_CROPS = [
  'wheat', 'rice', 'maize', 'sugarcane', 'cotton',
  'groundnut', 'oil seeds', 'tobacco', 'millets', 'pulses', 'barley'
];

function normalizeCropForFertilizer(name) {
  if (!name) return 'wheat';
  const lower = name.toLowerCase().trim();
  if (FERTILIZER_CROPS.includes(lower)) return lower;
  if (lower.includes('mustard') || lower.includes('sarson') || lower.includes('sunflower')) return 'oil seeds';
  if (lower.includes('gram') || lower.includes('chana') || lower.includes('moong') || lower.includes('urad') || lower.includes('lentil') || lower.includes('arhar')) return 'pulses';
  if (lower.includes('bajra') || lower.includes('jowar') || lower.includes('ragi')) return 'millets';
  if (lower.includes('paddy')) return 'rice';
  if (lower.includes('corn')) return 'maize';
  return 'wheat';
}

export default function FertilizerAdvisor() {
  const { 
    farmParams, 
    language, 
    token, 
    activeCrops = [], 
    activeCropId, 
    activeCrop, 
    selectCrop 
  } = useGlobal();

  const [formData, setFormData] = useState({
    Crop_Type: farmParams.cropType || 'wheat',
    Soil_Type: farmParams.soilType || 'Loamy',
    Nitrogen: farmParams.nitrogen ?? 40,
    Phosphorous: farmParams.phosphorus ?? 20,
    Potassium: farmParams.potassium ?? 20,
    Moisture: farmParams.moisture ?? 30,
    Temperature: farmParams.temperature || 26,
    Humidity: farmParams.humidity || 60
  });

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [autoFilledCrop, setAutoFilledCrop] = useState(null);

  // Fetch recent fertilizer advisory history
  const fetchHistory = useCallback(async () => {
    if (!token) return;
    setHistoryLoading(true);
    try {
      const res = await api.get('/fertilizer/history?limit=5');
      if (res.data && res.data.success) {
        setHistory(res.data.advisories || []);
      }
    } catch (err) {
      console.warn("Could not load fertilizer history:", err);
    } finally {
      setHistoryLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Sync form when activeCrop changes or mounts
  useEffect(() => {
    if (activeCrop) {
      const cropName = activeCrop.crop_name || activeCrop.commodity || '';
      const normCrop = normalizeCropForFertilizer(activeCrop.crop_type || cropName);
      setFormData(prev => ({
        ...prev,
        Crop_Type: normCrop,
        Soil_Type: activeCrop.soil_type || prev.Soil_Type || 'Loamy',
        Nitrogen: activeCrop.nitrogen !== undefined ? activeCrop.nitrogen : prev.Nitrogen,
        Phosphorous: activeCrop.phosphorus !== undefined ? activeCrop.phosphorus : prev.Phosphorous,
        Potassium: activeCrop.potassium !== undefined ? activeCrop.potassium : prev.Potassium,
        Moisture: activeCrop.moisture !== undefined ? activeCrop.moisture : prev.Moisture,
        Temperature: farmParams.temperature || prev.Temperature || 26,
        Humidity: farmParams.humidity || prev.Humidity || 60
      }));
      setAutoFilledCrop(activeCrop);
    }
  }, [activeCrop, farmParams.temperature, farmParams.humidity]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    const payload = {
      ...formData,
      crop_id: activeCrop ? (activeCrop.id || activeCrop.crop_id) : undefined,
      crop_name: activeCrop ? (activeCrop.crop_name || activeCrop.commodity) : undefined
    };

    try {
      const res = await api.post('/fertilizer-recommendation', payload);
      setResult(res.data);
      fetchHistory(); // Refresh history
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || 'Error calculating recommendation. Check if all required fields are filled.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const val = e.target.type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value;
    setFormData(prev => ({ ...prev, [e.target.name]: val }));
  };

  const handleSelectActiveCrop = (crop) => {
    const cid = crop.id || crop.crop_id;
    selectCrop(cid);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="bg-blue-50 text-blue-600 p-2.5 rounded-lg">
              <Droplets size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{t("Fertilizer Advisor", language)}</h2>
              <p className="text-sm text-gray-500">ML-powered nutrient balancing tailored to your crops and field conditions.</p>
            </div>
          </div>
          {token && (
            <button
              type="button"
              onClick={fetchHistory}
              disabled={historyLoading}
              className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1 font-medium"
              title="Refresh History"
            >
              <RefreshCw size={14} className={historyLoading ? "animate-spin" : ""} />
              {t("Refresh History", language)}
            </button>
          )}
        </div>

        {/* Multi-Crop Quick Selector Bar */}
        {activeCrops.length > 0 && (
          <div className="mb-6 p-3.5 bg-gradient-to-r from-blue-50 via-indigo-50 to-emerald-50 rounded-xl border border-blue-100">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles size={14} className="text-blue-600" />
                Select Farm Crop for Auto-fill:
              </span>
              <span className="text-xs text-blue-700 font-medium">
                {activeCrops.length} active crop{activeCrops.length > 1 ? 's' : ''}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {activeCrops.map((c) => {
                const cid = c.id || c.crop_id;
                const isSelected = activeCrop && (activeCrop.id === cid || activeCrop.crop_id === cid);
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => handleSelectActiveCrop(c)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-blue-200'
                        : 'bg-white text-gray-700 hover:bg-blue-50 hover:text-blue-700 border border-gray-200'
                    }`}
                  >
                    <span>🌾 {c.crop_name || c.commodity}</span>
                    <span className="opacity-75 text-[10px]">({c.area_acres} ac • {c.growth_stage || 'growing'})</span>
                    {isSelected && <CheckCircle size={12} className="ml-0.5 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Auto-filled indicator banner */}
        {autoFilledCrop && (
          <div className="mb-6 p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs text-emerald-800">
            <div className="flex items-center gap-2">
              <CheckCircle size={15} className="text-emerald-600" />
              <span>
                Auto-filled with details for <strong>{autoFilledCrop.crop_name}</strong>
                {autoFilledCrop.season ? ` (${autoFilledCrop.season} ${autoFilledCrop.sowing_date ? new Date(autoFilledCrop.sowing_date).getFullYear() : ''})` : ''}
                {autoFilledCrop.soil_type ? ` • Soil: ${autoFilledCrop.soil_type}` : ''}
              </span>
            </div>
            <span className="text-[11px] text-emerald-600 italic">Editable below</span>
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm font-medium flex items-center gap-2">
            <AlertCircle size={18} className="text-red-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4 bg-gray-50 rounded-lg border border-gray-100">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Crop Type</label>
              <select 
                name="Crop_Type"
                value={formData.Crop_Type} 
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all text-sm font-medium">
                <option value="wheat">Wheat (गेहूं)</option>
                <option value="rice">Rice (धान / चावल)</option>
                <option value="maize">Maize (मक्का)</option>
                <option value="sugarcane">Sugarcane (गन्ना)</option>
                <option value="cotton">Cotton (कपास)</option>
                <option value="groundnut">Groundnut (मूंगफली)</option>
                <option value="oil seeds">Oil seeds (तिलहन / सरसों)</option>
                <option value="tobacco">Tobacco (तंबाकू)</option>
                <option value="millets">Millets (बाजरा / ज्वार)</option>
                <option value="pulses">Pulses (दालें / चना / मूंग)</option>
                <option value="barley">Barley (जौ)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Soil Type</label>
              <select 
                name="Soil_Type"
                value={formData.Soil_Type} 
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all text-sm font-medium">
                <option value="Loamy">Loamy (दोमट)</option>
                <option value="Sandy">Sandy (बलुई)</option>
                <option value="Clayey">Clayey (चिकनी)</option>
                <option value="Black">Black (काली)</option>
                <option value="Red">Red (लाल)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 p-4 border border-gray-100 rounded-lg">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Nitrogen (N)</label>
              <input type="number" name="Nitrogen" value={formData.Nitrogen} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-sm font-semibold" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Phosphorus (P)</label>
              <input type="number" name="Phosphorous" value={formData.Phosphorous} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-sm font-semibold" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Potassium (K)</label>
              <input type="number" name="Potassium" value={formData.Potassium} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-sm font-semibold" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Moisture (%)</label>
              <input type="number" name="Moisture" value={formData.Moisture} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-sm font-semibold" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 p-4 border border-gray-100 rounded-lg">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Temperature (°C)</label>
              <input type="number" name="Temperature" value={formData.Temperature} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Humidity (%)</label>
              <input type="number" name="Humidity" value={formData.Humidity} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 text-sm" />
            </div>
          </div>

          <div className="pt-2">
            <button 
              type="submit" 
              disabled={loading} 
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-lg transition-colors flex justify-center items-center gap-2 shadow-sm"
            >
              <Droplets size={18} />
              {loading ? t("Calculating...", language) : t("Calculate Recommendation", language)}
            </button>
          </div>
        </form>

        {/* Calculation Result */}
        {result && (
          <div className="mt-8 p-6 bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-xl animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-xs font-bold text-blue-600 uppercase tracking-widest text-center mb-3">Recommended Fertilizer</h3>
            
            <div className="flex justify-center mb-6">
              <div className="bg-white border-2 border-blue-400 shadow-md px-8 py-4 rounded-xl text-center">
                <span className="text-3xl font-black text-blue-900 uppercase tracking-wider">{result.fertilizer}</span>
                {result.crop_name && (
                  <p className="text-xs text-blue-600 font-medium mt-1">For Crop: {result.crop_name}</p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-lg p-5 border border-blue-100">
              <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-4">Nutrient Balance Assessment:</h4>
              
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span className="text-gray-600">Nitrogen Balance (Current: {formData.Nitrogen})</span>
                    <span className="text-blue-600 font-bold">{Math.round(Math.min(100, Math.max(10, 100 - formData.Nitrogen)))}% Deficit</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(10, 100 - formData.Nitrogen))}%` }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span className="text-gray-600">Phosphorus Balance (Current: {formData.Phosphorous})</span>
                    <span className="text-blue-500 font-bold">{Math.round(Math.min(100, Math.max(10, 100 - formData.Phosphorous)))}% Deficit</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-blue-500 h-2 rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(10, 100 - formData.Phosphorous))}%` }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-medium mb-1">
                    <span className="text-gray-600">Potassium Balance (Current: {formData.Potassium})</span>
                    <span className="text-blue-400 font-bold">{Math.round(Math.min(100, Math.max(10, 100 - formData.Potassium)))}% Deficit</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-blue-400 h-2 rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(10, 100 - formData.Potassium))}%` }}></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Recent Recommendations History */}
        {token && history.length > 0 && (
          <div className="mt-8 pt-6 border-t border-gray-100">
            <div className="flex items-center gap-2 mb-4">
              <Clock size={16} className="text-gray-500" />
              <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider">
                Recent Fertilizer Advisories
              </h3>
            </div>
            <div className="space-y-2.5">
              {history.map((item, idx) => {
                const rec = item.recommendation || {};
                const cropLabel = item.crop_name || rec.crop_name || item.crop_type || 'Farm Plot';
                const fert = rec.recommended_fertilizer || item.recommended_fertilizer || rec.fertilizer || 'Fertilizer';
                const dateStr = item.created_at ? new Date(item.created_at).toLocaleDateString(undefined, {
                  month: 'short', day: 'numeric', year: 'numeric'
                }) : 'Recent';

                return (
                  <div 
                    key={idx}
                    className="p-3 bg-gray-50 hover:bg-blue-50/50 rounded-lg border border-gray-200 transition-all flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                      <div>
                        <div className="font-bold text-gray-900 flex items-center gap-2">
                          <span>{cropLabel}</span>
                          <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-semibold">
                            {fert}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Soil: {item.soil_type || 'Loamy'} • NPK: {item.nitrogen || 0}-{item.phosphorus || 0}-{item.potassium || 0}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-gray-400 font-medium">{dateStr}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
