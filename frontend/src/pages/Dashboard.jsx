import React, { useState, useEffect, useMemo } from 'react';
import { 
  Leaf, MapPin, Plus, Trash2, ArrowUpRight, Droplets, 
  TrendingUp, Calendar, Layers, CheckCircle2, X, Award, 
  DollarSign, ArrowRight, Sprout, ShieldAlert, Sparkles 
} from 'lucide-react';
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
    activeCrops,
    harvestedCrops,
    activeCropId,
    activeCrop,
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
    crop_name: '',
    commodity: 'Wheat',
    area: 2.0,
    area_unit: 'Acres',
    season: 'Rabi',
    sowing_date: new Date().toISOString().split('T')[0],
    current_stage: 'Vegetative Growth',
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
    const payload = {
      ...newCrop,
      crop_name: newCrop.crop_name || newCrop.name || `${newCrop.commodity} Plot`,
      name: newCrop.crop_name || newCrop.name || `${newCrop.commodity} Plot`
    };
    const res = await addCrop(payload);
    setModalLoading(false);
    if (res.success) {
      setIsModalOpen(false);
      setNewCrop({
        name: '',
        crop_name: '',
        commodity: 'Wheat',
        area: 2.0,
        area_unit: 'Acres',
        season: 'Rabi',
        sowing_date: new Date().toISOString().split('T')[0],
        current_stage: 'Vegetative Growth',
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
    if (window.confirm("Are you sure you want to remove this crop from your active farm?")) {
      await deleteCrop(cropId);
    }
  };

  // Calculations for dashboard telemetry
  const totalActiveAcres = useMemo(() => {
    return activeCrops.reduce((acc, c) => acc + (parseFloat(c.area_acres) || parseFloat(c.area) || 0), 0);
  }, [activeCrops]);

  const totalGrossRevenue = useMemo(() => {
    return harvestedCrops.reduce((acc, c) => acc + (parseFloat(c.harvest?.total_revenue) || 0), 0);
  }, [harvestedCrops]);

  // Current selected active crop object
  const currentCropObj = useMemo(() => {
    if (activeCropId === 'all') return null;
    return activeCrops.find(c => (c.id === activeCropId || c.crop_id === activeCropId)) || null;
  }, [activeCrops, activeCropId]);

  // Recent harvests (latest 3)
  const recentHarvests = useMemo(() => {
    return [...harvestedCrops]
      .sort((a, b) => new Date(b.harvest?.actual_harvest_date || 0) - new Date(a.harvest?.actual_harvest_date || 0))
      .slice(0, 3);
  }, [harvestedCrops]);

  if (!location.state) {
    return (
      <div className="max-w-6xl mx-auto flex flex-col items-center justify-center py-20 text-center">
        <MapPin size={48} className="text-gray-300 mb-4" />
        <h2 className="text-xl font-bold text-gray-700">{t("Select Location", language)}</h2>
        <p className="text-sm text-gray-500 mt-2">Please select your state and district from the top menu to view your dashboard.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      
      {/* Top Agricultural Telemetry Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        
        {/* Metric 1: Active Crops */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">Active Field Crops</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-extrabold text-brand-green">{activeCrops.length}</span>
              <span className="text-xs text-gray-500 font-medium">Plots</span>
            </div>
            <span className="text-[10px] text-gray-400 mt-0.5 block">Currently in cultivation</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-brand-green flex items-center justify-center shrink-0">
            <Leaf size={24} />
          </div>
        </div>

        {/* Metric 2: Total Cultivated Area */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">Cultivated Land</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-extrabold text-gray-900">{totalActiveAcres.toFixed(1)}</span>
              <span className="text-xs text-gray-500 font-medium">Acres</span>
            </div>
            <span className="text-[10px] text-gray-400 mt-0.5 block">
              {(totalActiveAcres / 2.47105).toFixed(1)} Hectares equivalent
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Layers size={24} />
          </div>
        </div>

        {/* Metric 3: Harvested Crops Count */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">Harvested Records</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-extrabold text-amber-600">{harvestedCrops.length}</span>
              <span className="text-xs text-gray-500 font-medium">Batches</span>
            </div>
            <span className="text-[10px] text-gray-400 mt-0.5 block">Archived to ledger</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Award size={24} />
          </div>
        </div>

        {/* Metric 4: Total Gross Revenue */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">Gross Revenue</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-extrabold text-gray-900">₹{totalGrossRevenue.toLocaleString('en-IN')}</span>
            </div>
            <span className="text-[10px] text-gray-400 mt-0.5 block">Yield × Price (Gross INR)</span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-brand-green flex items-center justify-center shrink-0">
            <DollarSign size={24} />
          </div>
        </div>

      </div>

      {/* Multi-Crop Header & Selector */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900">Farm Crops Portfolio</h2>
              <span className="bg-emerald-100 text-brand-green text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                {activeCrops.length} Active {activeCrops.length === 1 ? 'Crop' : 'Crops'}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Cultivating {totalActiveAcres.toFixed(1)} Total Acres across {location.district}, {location.state}
            </p>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            {/* Prominent Manage Crops Button */}
            <Link
              to="/crops"
              className="flex-1 sm:flex-none bg-gray-900 hover:bg-black text-white text-xs font-bold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Sprout size={16} />
              <span>Manage Crops</span>
              <ArrowRight size={14} />
            </Link>

            <button
              onClick={() => setIsModalOpen(true)}
              className="flex-1 sm:flex-none bg-brand-green hover:bg-[#008f5a] text-white text-xs font-bold py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Plus size={16} />
              <span>Add Crop</span>
            </button>
          </div>
        </div>

        {/* Crop Tabs Navigation (Only Active Crops) */}
        {activeCrops.length > 0 ? (
          <div className="flex items-center gap-2 pt-4 overflow-x-auto no-scrollbar">
            <button
              onClick={() => selectCrop('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
                activeCropId === 'all'
                  ? 'bg-brand-green text-white shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <Layers size={14} />
              <span>All Crops Overview ({activeCrops.length})</span>
            </button>

            {activeCrops.map((c) => {
              const cropId = c.id || c.crop_id;
              const isSelected = activeCropId === cropId;
              const cropName = c.crop_name || c.name;
              return (
                <button
                  key={cropId}
                  onClick={() => selectCrop(cropId)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer shrink-0 border ${
                    isSelected
                      ? 'border-brand-green bg-emerald-50 text-brand-green shadow-xs'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Leaf size={14} className={isSelected ? 'text-brand-green' : 'text-gray-400'} />
                  <span>{cropName}</span>
                  <span className="text-[10px] text-gray-400 font-normal">
                    ({c.area || c.area_acres} {c.area_unit || 'Ac'})
                  </span>
                  <span className="text-[9px] bg-emerald-100 text-brand-green px-1.5 py-0.2 rounded font-semibold uppercase">
                    {c.current_stage || c.stage || 'Sown'}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          /* Empty State for Newly Registered Farmers */
          <div className="py-8 text-center bg-gray-50/50 rounded-xl mt-4 border border-dashed border-gray-200">
            <Sprout size={36} className="text-gray-300 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-gray-800">No active crops registered yet</h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto mt-1 mb-4">
              Add your first crop to unlock AI disease diagnostic history, fertilizer dosage guidance, and real-time APMC price benchmarks.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setIsModalOpen(true)}
                className="bg-brand-green hover:bg-[#008f5a] text-white text-xs font-bold py-2 px-4 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus size={15} />
                <span>Register First Crop</span>
              </button>
              <Link
                to="/crops"
                className="bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-bold py-2 px-4 rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Go to Crop Management</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* VIEW 1: ALL CROPS GRID OVERVIEW */}
      {activeCropId === 'all' && activeCrops.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider">
              Field Telemetry & Growth Stages
            </h3>
            <Link to="/crops" className="text-xs font-bold text-brand-green hover:underline flex items-center gap-1">
              <span>Full Crop Lifecycle View</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeCrops.map((c) => {
              const cropId = c.id || c.crop_id;
              const cropName = c.crop_name || c.name;
              const stage = c.current_stage || c.stage || 'Sowing';
              return (
                <div
                  key={cropId}
                  onClick={() => selectCrop(cropId)}
                  className="bg-white rounded-2xl border border-gray-200 hover:border-brand-green shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between cursor-pointer group"
                >
                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h4 className="font-bold text-gray-900 group-hover:text-brand-green transition-colors text-base">
                          {cropName}
                        </h4>
                        <p className="text-xs text-gray-500 capitalize font-medium mt-0.5">
                          Commodity: <strong className="text-gray-800">{c.commodity}</strong> {c.variety && `• ${c.variety}`}
                        </p>
                      </div>

                      <span className="bg-emerald-50 text-brand-green border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                        {stage}
                      </span>
                    </div>

                    {/* Field Specs */}
                    <div className="grid grid-cols-2 gap-2 text-xs bg-gray-50 p-2.5 rounded-xl mb-4">
                      <div className="flex items-center gap-1.5 text-gray-600">
                        <Layers size={13} className="text-gray-400" />
                        <span>Plot: <strong>{c.area || c.area_acres} {c.area_unit || 'Acres'}</strong></span>
                      </div>
                      <div className="flex items-center gap-1.5 text-gray-600">
                        <Calendar size={13} className="text-gray-400" />
                        <span>Sown: <strong>{c.sowing_date || 'N/A'}</strong></span>
                      </div>
                    </div>

                    {/* Soil Nutrients Mini Bar */}
                    <div className="space-y-1.5 mb-4 text-xs">
                      <div className="flex justify-between text-[11px] text-gray-600 font-medium">
                        <span>Soil Health (N-P-K)</span>
                        <span className="font-bold text-gray-800">
                          N:{c.nitrogen ?? 40} P:{c.phosphorus ?? 20} K:{c.potassium ?? 20}
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden flex">
                        <div className="bg-emerald-500 h-full" style={{ width: `${Math.min(100, (c.nitrogen ?? 40))}%` }}></div>
                        <div className="bg-blue-500 h-full" style={{ width: `${Math.min(100, (c.phosphorus ?? 20) * 1.5)}%` }}></div>
                        <div className="bg-amber-500 h-full" style={{ width: `${Math.min(100, (c.potassium ?? 20) * 1.5)}%` }}></div>
                      </div>
                      <div className="flex justify-between text-[10px] text-gray-500 pt-0.5">
                        <span>pH: <strong>{c.ph ?? 6.5}</strong></span>
                        <span>Moisture: <strong>{c.moisture ?? 30}%</strong></span>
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
                      onClick={(e) => handleDeleteCrop(e, cropId)}
                      title="Archive Crop"
                      className="text-gray-400 hover:text-red-600 p-1.5 rounded hover:bg-red-50 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Quick Add Card */}
            <div
              onClick={() => setIsModalOpen(true)}
              className="border-2 border-dashed border-gray-200 hover:border-brand-green rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-emerald-50/40 transition-all min-h-[200px]"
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
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="bg-brand-green text-white p-2 rounded-xl shrink-0">
                <Leaf size={20} />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-sm">
                  Active Crop: {currentCropObj.crop_name || currentCropObj.name} ({currentCropObj.area || currentCropObj.area_acres} {currentCropObj.area_unit || 'Acres'})
                </h3>
                <p className="text-xs text-emerald-800">
                  Showing tailored recommendations, fertilizer dosage, and APMC benchmark for <strong>{currentCropObj.commodity}</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end sm:self-auto">
              <Link
                to="/crops"
                className="text-xs font-bold bg-white text-gray-700 border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Crop Management →
              </Link>
              <button
                onClick={() => selectCrop('all')}
                className="text-xs font-bold text-brand-green hover:underline cursor-pointer"
              >
                ← All Crops
              </button>
            </div>
          </div>

          {/* Farm Overview Panel */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xs p-5">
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
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-gray-200 shadow-xs p-4">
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
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden flex flex-col md:flex-row">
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
            <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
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
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-gray-900 mb-2">Crop Management</h3>
                <p className="text-xs text-gray-500 mb-4">Quick tools for {currentCropObj.crop_name || currentCropObj.name}:</p>
                
                <div className="space-y-3">
                  <Link to="/fertilizer" className="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors">
                    <div className="flex items-center gap-2.5">
                      <Droplets size={16} className="text-brand-green" />
                      <span className="text-xs font-semibold text-gray-800">Fertilizer Advisor</span>
                    </div>
                    <ArrowUpRight size={14} className="text-gray-400" />
                  </Link>

                  <Link to="/disease" className="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors">
                    <div className="flex items-center gap-2.5">
                      <Leaf size={16} className="text-brand-green" />
                      <span className="text-xs font-semibold text-gray-800">Crop Disease Doctor</span>
                    </div>
                    <ArrowUpRight size={14} className="text-gray-400" />
                  </Link>

                  <Link to="/market" className="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors">
                    <div className="flex items-center gap-2.5">
                      <TrendingUp size={16} className="text-brand-green" />
                      <span className="text-xs font-semibold text-gray-800">Mandi Benchmark</span>
                    </div>
                    <ArrowUpRight size={14} className="text-gray-400" />
                  </Link>
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100">
                <Link
                  to="/crops"
                  className="w-full py-2.5 bg-gray-900 hover:bg-black text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <Sprout size={15} />
                  <span>Open Full Crop Manager</span>
                </Link>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* RECENT HARVESTS SECTION (If any exist) */}
      {recentHarvests.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award size={18} className="text-amber-600" />
              <h3 className="font-bold text-gray-900 text-sm">Recent Farm Harvests</h3>
            </div>
            <Link to="/crops" className="text-xs font-bold text-brand-green hover:underline">
              View All Past Harvests →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {recentHarvests.map((h) => {
              const harvest = h.harvest || {};
              const cropId = h.crop_id || h.id;
              return (
                <div key={cropId} className="bg-gray-50 border border-gray-100 p-3.5 rounded-xl text-xs">
                  <div className="flex justify-between items-start">
                    <span className="font-bold text-gray-900">{h.crop_name || h.name}</span>
                    <span className="bg-emerald-100 text-brand-green font-bold text-[10px] px-2 py-0.5 rounded">
                      ₹{harvest.total_revenue?.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">
                    {h.commodity} • Yield: <strong>{harvest.yield_quintals} Quintals</strong>
                  </p>
                  <span className="text-[10px] text-gray-400 mt-1 block">
                    Harvested: {harvest.actual_harvest_date || 'Recent'}
                  </span>
                </div>
              );
            })}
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
                  Plot / Crop Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. West Plot Mustard, South Field Paddy"
                  value={newCrop.name}
                  onChange={(e) => setNewCrop({ ...newCrop, name: e.target.value, crop_name: e.target.value })}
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
                    value={newCrop.area}
                    onChange={(e) => setNewCrop({ ...newCrop, area: parseFloat(e.target.value) || 1.0, area_acres: parseFloat(e.target.value) || 1.0 })}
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
                    value={newCrop.current_stage}
                    onChange={(e) => setNewCrop({ ...newCrop, current_stage: e.target.value, stage: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green bg-white"
                  >
                    <option value="Sowing">Sowing</option>
                    <option value="Germination">Germination</option>
                    <option value="Vegetative Growth">Vegetative Growth</option>
                    <option value="Flowering">Flowering</option>
                    <option value="Fruiting / Grain Formation">Fruiting / Grain Formation</option>
                    <option value="Maturity">Maturity</option>
                    <option value="Harvest Ready">Harvest Ready</option>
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
                  className="flex-1 py-2 text-xs font-bold border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="flex-1 py-2 text-xs font-bold bg-brand-green hover:bg-[#008f5a] text-white rounded-lg transition-colors cursor-pointer"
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
