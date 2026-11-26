import React, { useState, useEffect } from 'react';
import { Leaf, MapPin, Plus, Trash2, ArrowUpRight, Droplets, TrendingUp, Calendar, Layers, CheckCircle2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function Dashboard() {
  const {
    location,
    language,
    farmParams,
    setFarmParams,
    weather,
    weatherLoading,
    crops,
    activeCropId,
    selectCrop,
    addCrop,
    deleteCrop
  } = useGlobal();

  const [formData, setFormData] = useState(farmParams);
  const [crop, setCrop] = useState(null);
  const [market, setMarket] = useState(null);
  const [soil, setSoil] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Add Crop Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newCrop, setNewCrop] = useState({
    name: '',
    commodity: 'Wheat',
    area_acres: 2.0,
    sowing_date: '2026-10-15',
    stage: 'Vegetative',
    soil_type: 'Loamy',
    nitrogen: 40,
    phosphorus: 20,
    potassium: 20,
    ph: 6.5,
    moisture: 30
  });
  const [modalLoading, setModalLoading] = useState(false);

  // Sync formData with farmParams
  useEffect(() => {
    setFormData(farmParams);
  }, [farmParams]);

  const fetchData = async () => {
    if (!location.state || !location.district) {
      setError(t("Please provide the required farm parameters.", language));
      return;
    }
    
    setLoading(true);
    setError('');
    
    try {
      const [cropRes, marketRes, soilRes] = await Promise.all([
        api.post('/crop-recommendation', farmParams).catch(() => ({data: null})),
        api.post('/market-price', { 
          commodity: farmParams.commodity, 
          district: location.district,
          state: location.state
        }).catch(() => ({data: null})),
        api.get(`/soil-health?district=${location.district}&state=${location.state}`).catch(() => ({data: null}))
      ]);
      setCrop(cropRes.data);
      setMarket(marketRes.data);
      setSoil(soilRes.data);
    } catch (e) {
      console.error(e);
      setError(t("Loading...", language));
    }
    setLoading(false);
  };

  useEffect(() => {
    if (location.state && location.district) {
      fetchData();
    }
  }, [location.district, farmParams.commodity]);

  const handleChange = (e) => {
    const value = e.target.type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value;
    setFormData({...formData, [e.target.name]: value});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFarmParams(formData);
    fetchData();
  };

  const handleCreateCrop = async (e) => {
    e.preventDefault();
    setModalLoading(true);
    const res = await addCrop(newCrop);
    setModalLoading(false);
    if (res.success) {
      setIsModalOpen(false);
      setNewCrop({
        name: '',
        commodity: 'Wheat',
        area_acres: 2.0,
        sowing_date: '2026-10-15',
        stage: 'Vegetative',
        soil_type: 'Loamy',
        nitrogen: 40,
        phosphorus: 20,
        potassium: 20,
        ph: 6.5,
        moisture: 30
      });
    }
  };

  const handleDeleteCrop = async (e, cropId) => {
    e.stopPropagation();
    if (window.confirm("Are you sure you want to remove this crop from your farm?")) {
      await deleteCrop(cropId);
    }
  };

  const totalAcres = crops.reduce((acc, c) => acc + (parseFloat(c.area_acres) || 0), 0);

  if (!location.state) {
    return (
      <div className="max-w-6xl mx-auto flex flex-col items-center justify-center py-20 text-center">
        <MapPin size={48} className="text-gray-300 mb-4" />
        <h2 className="text-xl font-bold text-gray-700">{t("Select Location", language)}</h2>
        <p className="text-sm text-gray-500 mt-2">Please select your state and district from the top menu to view your dashboard.</p>
      </div>
    );
  }

  const currentCropObj = crops.find(c => c.id === activeCropId);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      
      {/* Multi-Crop Header & Selector */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-gray-100">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900">Farm Crops Portfolio</h2>
              <span className="bg-emerald-100 text-brand-green text-[11px] font-bold px-2 py-0.5 rounded-full">
                {crops.length} Active {crops.length === 1 ? 'Crop' : 'Crops'}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Cultivating {totalAcres.toFixed(1)} Total Acres across {location.district}, {location.state}
            </p>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-brand-green hover:bg-[#008f5a] text-white text-xs font-bold py-2 px-3.5 rounded-lg flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Plus size={16} />
            <span>Grow Another Crop</span>
          </button>
        </div>

        {/* Crop Tabs Navigation */}
        <div className="flex items-center gap-2 pt-3 overflow-x-auto no-scrollbar">
          <button
            onClick={() => selectCrop('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
              activeCropId === 'all'
                ? 'bg-brand-green text-white shadow-sm'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Layers size={14} />
            <span>All Crops Overview</span>
          </button>

          {crops.map((c) => {
            const isSelected = activeCropId === c.id;
            return (
              <button
                key={c.id}
                onClick={() => selectCrop(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer shrink-0 border ${
                  isSelected
                    ? 'border-brand-green bg-emerald-50 text-brand-green shadow-xs'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Leaf size={14} className={isSelected ? 'text-brand-green' : 'text-gray-400'} />
                <span>{c.name}</span>
                <span className="text-[10px] text-gray-400 font-normal">({c.area_acres} Ac)</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* VIEW 1: ALL CROPS GRID OVERVIEW */}
      {activeCropId === 'all' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider">
              Multi-Crop Field Telemetry
            </h3>
            <span className="text-xs text-gray-500">
              Click any crop card to focus and view detailed AI predictions
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {crops.map((c) => (
              <div
                key={c.id}
                onClick={() => selectCrop(c.id)}
                className="bg-white rounded-xl border border-gray-200 hover:border-brand-green shadow-sm hover:shadow-md transition-all p-5 flex flex-col justify-between cursor-pointer group"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-gray-900 group-hover:text-brand-green transition-colors text-base">
                          {c.name}
                        </h4>
                      </div>
                      <p className="text-xs text-gray-500 capitalize font-medium mt-0.5">
                        Commodity: <strong className="text-gray-800">{c.commodity}</strong>
                      </p>
                    </div>

                    <span className="bg-emerald-50 text-brand-green border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                      {c.stage || 'Active'}
                    </span>
                  </div>

                  {/* Field Specs */}
                  <div className="grid grid-cols-2 gap-2 text-xs bg-gray-50 p-2.5 rounded-lg mb-4">
                    <div className="flex items-center gap-1.5 text-gray-600">
                      <Layers size={13} className="text-gray-400" />
                      <span>Plot Area: <strong>{c.area_acres} Acres</strong></span>
                    </div>
                    <div className="flex items-center gap-1.5 text-gray-600">
                      <Calendar size={13} className="text-gray-400" />
                      <span>Sown: <strong>{c.sowing_date || 'Oct 2026'}</strong></span>
                    </div>
                  </div>

                  {/* Soil Nutrients Mini Bar */}
                  <div className="space-y-1.5 mb-4 text-xs">
                    <div className="flex justify-between text-[11px] text-gray-600 font-medium">
                      <span>Soil Health (N-P-K)</span>
                      <span className="font-bold text-gray-800">
                        N:{c.nitrogen} P:{c.phosphorus} K:{c.potassium}
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden flex">
                      <div className="bg-emerald-500 h-full" style={{ width: `${Math.min(100, c.nitrogen)}%` }}></div>
                      <div className="bg-blue-500 h-full" style={{ width: `${Math.min(100, c.phosphorus * 1.5)}%` }}></div>
                      <div className="bg-amber-500 h-full" style={{ width: `${Math.min(100, c.potassium * 1.5)}%` }}></div>
                    </div>
                    <div className="flex justify-between text-[10px] text-gray-500 pt-0.5">
                      <span>pH: <strong>{c.ph}</strong></span>
                      <span>Moisture: <strong>{c.moisture}%</strong></span>
                      <span>Soil: <strong>{c.soil_type || 'Loamy'}</strong></span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-brand-green group-hover:translate-x-1 transition-transform flex items-center gap-1">
                    Focus Diagnostics →
                  </span>

                  <button
                    onClick={(e) => handleDeleteCrop(e, c.id)}
                    title="Remove Crop"
                    className="text-gray-400 hover:text-red-600 p-1.5 rounded hover:bg-red-50 transition-colors"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}

            {/* Quick Add Card */}
            <div
              onClick={() => setIsModalOpen(true)}
              className="border-2 border-dashed border-gray-200 hover:border-brand-green rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-emerald-50/40 transition-all min-h-[200px]"
            >
              <div className="p-3 bg-gray-100 text-gray-500 rounded-full mb-3 group-hover:bg-brand-green group-hover:text-white transition-colors">
                <Plus size={24} />
              </div>
              <p className="font-bold text-sm text-gray-800">Plant Another Crop</p>
              <p className="text-xs text-gray-500 mt-1">Track multiple plots with dedicated telemetry & advice</p>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: SINGLE ACTIVE CROP FOCUSED VIEW */}
      {activeCropId !== 'all' && currentCropObj && (
        <div className="space-y-6">
          
          {/* Active Crop Notice Banner */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-brand-green text-white p-2 rounded-lg">
                <Leaf size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-sm">
                  Active Crop: {currentCropObj.name} ({currentCropObj.area_acres} Acres)
                </h3>
                <p className="text-xs text-emerald-800">
                  Showing tailored recommendations, fertilizer dosage, and APMC benchmark for {currentCropObj.commodity}.
                </p>
              </div>
            </div>

            <button
              onClick={() => selectCrop('all')}
              className="text-xs font-bold text-brand-green hover:underline cursor-pointer"
            >
              ← Back to All Crops
            </button>
          </div>

          {/* Farm Overview Panel */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex items-center justify-between">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 w-full">
               <div>
                 <p className="text-xs text-gray-400 font-bold uppercase mb-1">Location</p>
                 <p className="font-semibold text-gray-900">{location.district}, {location.state}</p>
               </div>
               <div>
                 <p className="text-xs text-gray-400 font-bold uppercase mb-1">Active Commodity</p>
                 <p className="font-semibold text-gray-900 capitalize">{farmParams.commodity}</p>
               </div>
               <div>
                 <p className="text-xs text-gray-400 font-bold uppercase mb-1">Soil Status</p>
                 <p className="font-semibold text-gray-900">
                   {`N:${formData.nitrogen} P:${formData.phosphorus} K:${formData.potassium}`}
                 </p>
               </div>
               <div>
                 <p className="text-xs text-gray-400 font-bold uppercase mb-1">Weather</p>
                 <p className="font-semibold text-gray-900">
                    {weatherLoading ? "..." : (weather ? `${weather.Temperature}°C | ${weather.Humidity}% Hum` : "No data")}
                 </p>
               </div>
            </div>
          </div>

          {/* Farm Context Editor Form */}
          <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
            <h3 className="text-sm font-bold text-gray-900 mb-3 uppercase tracking-wider">{t("Update Farm Parameters", language)}</h3>
            {error && <div className="text-red-500 text-xs mb-3 font-semibold">{error}</div>}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">N</label>
                <input type="number" name="nitrogen" value={formData.nitrogen} onChange={handleChange} className="w-full border rounded px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">P</label>
                <input type="number" name="phosphorus" value={formData.phosphorus} onChange={handleChange} className="w-full border rounded px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">K</label>
                <input type="number" name="potassium" value={formData.potassium} onChange={handleChange} className="w-full border rounded px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">pH</label>
                <input type="number" step="0.1" name="ph" value={formData.ph} onChange={handleChange} className="w-full border rounded px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Rain (mm)</label>
                <input type="number" name="rainfall" value={formData.rainfall} onChange={handleChange} className="w-full border rounded px-3 py-1.5 text-sm" />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-gray-600 mb-1">Target Commodity (Market)</label>
                <input type="text" name="commodity" value={formData.commodity} onChange={handleChange} className="w-full border rounded px-3 py-1.5 text-sm" />
              </div>
              <div className="flex items-end">
                <button type="submit" disabled={loading} className="w-full bg-brand-green hover:bg-[#008f5a] text-white font-bold py-1.5 rounded text-sm transition-colors cursor-pointer">
                  {loading ? t("Calculating...", language) : t("Update Models", language)}
                </button>
              </div>
            </div>
          </form>

          {/* Hero Metrics Row */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col md:flex-row">
             <div className="bg-green-800 text-white p-8 md:w-1/3 flex flex-col justify-center relative overflow-hidden">
                <Leaf size={120} className="absolute -right-6 -bottom-6 opacity-10" />
                <span className="text-brand-light-green font-bold tracking-widest text-[10px] uppercase mb-2">{t("Primary Recommendation", language)}</span>
                <h3 className="text-4xl font-black mb-2 capitalize">{crop?.crop ? crop.crop : '...'}</h3>
                <p className="text-sm text-gray-300 font-medium opacity-90">Tailored to this plot's soil & weather</p>
                <Link to="/crop" className="mt-4 inline-block text-xs bg-brand-light-green text-green-800 font-bold py-1 px-3 rounded w-max">View Model Result →</Link>
             </div>

             <div className="flex-1 flex flex-col sm:flex-row divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
                
                <div className="flex-1 p-4 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">{t("Crop Feasibility", language)}</p>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-bold text-brand-green text-lg capitalize">{crop?.crop ? crop.crop : (loading ? 'Calculating...' : 'No Data')}</span>
                    </div>
                    {crop?.confidence && (
                      <p className="text-xs text-gray-500 font-medium mt-1">AI Confidence: {(crop.confidence * 100).toFixed(1)}%</p>
                    )}
                  </div>
                </div>

                <div className="flex-1 p-4 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">{t("APMC Benchmark", language)}</p>
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold text-gray-900 text-lg">
                        {market?.modal_price ? `₹${market.modal_price}` : '...'}
                      </span>
                      <span className="text-xs font-medium text-gray-500">/ Quintal</span>
                    </div>
                    <p className="text-xs text-gray-500 font-medium mt-1 capitalize">{farmParams.commodity} • {location.district}</p>
                  </div>
                  <Link to="/market" className="text-xs font-bold text-brand-green mt-2">View Market →</Link>
                </div>

                <div className="flex-1 p-4 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">{t("Microclimate", language)}</p>
                    <div className="flex items-baseline gap-2">
                      <span className="font-bold text-gray-900 text-lg">{weather?.Temperature ? `${weather.Temperature}°C` : '...'}</span>
                    </div>
                    <p className="text-xs text-gray-500 font-medium mt-1">
                      Hum {weather?.Humidity || formData.humidity}% • Rain {weather?.Rainfall || formData.rainfall}mm
                    </p>
                  </div>
                  <Link to="/weather" className="text-xs font-bold text-brand-green mt-2">View Weather →</Link>
                </div>
             </div>
          </div>

          {/* Two Column Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Soil Health Matrix */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
               <div className="flex justify-between items-start mb-6">
                 <div>
                   <h3 className="font-bold text-gray-900">{t("Soil Card Extractor", language)}</h3>
                   <p className="text-xs text-gray-500">Scan your Soil Health Card with Vision AI to auto-fill crop & fertilizer parameters</p>
                 </div>
                 <Link to="/soil" className="text-xs font-bold text-brand-green">Scan Card →</Link>
               </div>

               <div className="space-y-5">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-2">
                      <span className="text-gray-700">Nitrogen (N)</span>
                      <span className="text-brand-green">{formData.nitrogen}</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div className="bg-brand-green h-2 rounded-full" style={{ width: `${Math.min(100, formData.nitrogen)}%` }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-2">
                      <span className="text-gray-700">Phosphorus (P)</span>
                      <span className="text-blue-600">{formData.phosphorus}</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${Math.min(100, formData.phosphorus * 1.5)}%` }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-2">
                      <span className="text-gray-700">Potassium (K)</span>
                      <span className="text-orange-500">{formData.potassium}</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div className="bg-orange-500 h-2 rounded-full" style={{ width: `${Math.min(100, formData.potassium * 1.5)}%` }}></div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-2">
                      <span className="text-gray-700">Soil Reaction (pH)</span>
                      <span className="text-brand-green">{formData.ph}</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div className="bg-brand-green h-2 rounded-full" style={{ width: `${Math.min(100, (formData.ph / 14) * 100)}%` }}></div>
                    </div>
                  </div>
               </div>
            </div>

            {/* Quick Navigation Panel */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-gray-900 mb-2">Crop Management</h3>
                <p className="text-xs text-gray-500 mb-4">Quick tools for {currentCropObj.name}:</p>
                
                <div className="space-y-3">
                  <Link to="/fertilizer" className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors">
                    <div className="flex items-center gap-2.5">
                      <Droplets size={16} className="text-brand-green" />
                      <span className="text-xs font-semibold text-gray-800">Fertilizer Advisor</span>
                    </div>
                    <ArrowUpRight size={14} className="text-gray-400" />
                  </Link>

                  <Link to="/market" className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors">
                    <div className="flex items-center gap-2.5">
                      <TrendingUp size={16} className="text-brand-green" />
                      <span className="text-xs font-semibold text-gray-800">Mandi Benchmark</span>
                    </div>
                    <ArrowUpRight size={14} className="text-gray-400" />
                  </Link>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100">
                <button
                  onClick={() => selectCrop('all')}
                  className="w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-lg text-xs transition-colors"
                >
                  View All Field Crops
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ADD NEW CROP MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-100 text-brand-green rounded-lg">
                  <Leaf size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Add New Crop to Farm</h3>
                  <p className="text-xs text-gray-500">Track a new plot or simultaneous crop</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1 rounded"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateCrop} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Plot / Crop Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. West Plot Mustard, South Field Paddy"
                  value={newCrop.name}
                  onChange={(e) => setNewCrop({ ...newCrop, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Commodity
                  </label>
                  <select
                    value={newCrop.commodity}
                    onChange={(e) => setNewCrop({ ...newCrop, commodity: e.target.value, crop_type: e.target.value.toLowerCase() })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green bg-white"
                  >
                    <option value="Wheat">Wheat (गेंहू)</option>
                    <option value="Mustard">Mustard (सरसों)</option>
                    <option value="Rice">Rice / Paddy (चावल)</option>
                    <option value="Cotton">Cotton (कपास)</option>
                    <option value="Maize">Maize (मक्का)</option>
                    <option value="Gram">Gram / Chana (चना)</option>
                    <option value="Tomato">Tomato (टमाटर)</option>
                    <option value="Potato">Potato (आलू)</option>
                    <option value="Sugarcane">Sugarcane (गन्ना)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Plot Area (Acres)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={newCrop.area_acres}
                    onChange={(e) => setNewCrop({ ...newCrop, area_acres: parseFloat(e.target.value) || 1.0 })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Sowing Date
                  </label>
                  <input
                    type="date"
                    required
                    value={newCrop.sowing_date}
                    onChange={(e) => setNewCrop({ ...newCrop, sowing_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Growth Stage
                  </label>
                  <select
                    value={newCrop.stage}
                    onChange={(e) => setNewCrop({ ...newCrop, stage: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green bg-white"
                  >
                    <option value="Germination">Germination</option>
                    <option value="Seedling">Seedling</option>
                    <option value="Vegetative">Vegetative</option>
                    <option value="Tillering">Tillering</option>
                    <option value="Flowering">Flowering</option>
                    <option value="Maturity">Maturity / Harvesting</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-3">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Plot Soil Profile</p>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-0.5">N</label>
                    <input
                      type="number"
                      value={newCrop.nitrogen}
                      onChange={(e) => setNewCrop({ ...newCrop, nitrogen: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-0.5">P</label>
                    <input
                      type="number"
                      value={newCrop.phosphorus}
                      onChange={(e) => setNewCrop({ ...newCrop, phosphorus: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-0.5">K</label>
                    <input
                      type="number"
                      value={newCrop.potassium}
                      onChange={(e) => setNewCrop({ ...newCrop, potassium: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-0.5">pH</label>
                    <input
                      type="number"
                      step="0.1"
                      value={newCrop.ph}
                      onChange={(e) => setNewCrop({ ...newCrop, ph: parseFloat(e.target.value) || 6.5 })}
                      className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2 text-xs font-bold border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="flex-1 py-2 text-xs font-bold bg-brand-green hover:bg-[#008f5a] text-white rounded-lg transition-colors"
                >
                  {modalLoading ? 'Adding Crop...' : 'Save & Track Crop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
