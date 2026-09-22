import React, { useState, useEffect } from 'react';
import { Leaf, MapPin, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function Dashboard() {
  const { location, language, farmParams, setFarmParams, weather, weatherLoading } = useGlobal();

  const [formData, setFormData] = useState(farmParams);
  const [crop, setCrop] = useState(null);
  const [market, setMarket] = useState(null);
  const [soil, setSoil] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Sync formData with farmParams when weather updates it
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
        axios.post('http://localhost:8000/api/v1/crop-recommendation', farmParams).catch(() => ({data: null})),
        axios.post('http://localhost:8000/api/v1/market-price', { 
          commodity: farmParams.commodity, 
          district: location.district,
          state: location.state
        }).catch(() => ({data: null})),
        axios.get(`http://localhost:8000/api/v1/soil-health?district=${location.district}&state=${location.state}`).catch(() => ({data: null}))
      ]);
      setCrop(cropRes.data);
      setMarket(marketRes.data);
      setSoil(soilRes.data);
    } catch (e) {
      console.error(e);
      setError(t("Loading...", language)); // Generic error or handle specifically
    }
    setLoading(false);
  };

  // Initial fetch if location exists
  useEffect(() => {
    if (location.state && location.district) {
      fetchData();
    }
  }, [location.district, farmParams.commodity]); 
  // Rerun if district or commodity changes. We don't trigger on every farmParams change to avoid spam.

  const handleChange = (e) => {
    const value = e.target.type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value;
    setFormData({...formData, [e.target.name]: value});
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFarmParams(formData);
    fetchData();
  };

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
      
      {/* Farm Overview Panel */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 flex items-center justify-between">
        <div className="flex gap-8">
           <div>
             <p className="text-xs text-gray-500 font-bold uppercase mb-1">Location</p>
             <p className="font-semibold text-gray-900">{location.district}, {location.state}</p>
           </div>
           <div>
             <p className="text-xs text-gray-500 font-bold uppercase mb-1">Crop</p>
             <p className="font-semibold text-gray-900 capitalize">{farmParams.commodity}</p>
           </div>
           <div>
             <p className="text-xs text-gray-500 font-bold uppercase mb-1">Soil Status</p>
             <p className="font-semibold text-gray-900">
               {soil ? `N:${soil.N || formData.nitrogen} P:${soil.P || formData.phosphorus} K:${soil.K || formData.potassium}` : `N:${formData.nitrogen} P:${formData.phosphorus} K:${formData.potassium}`}
             </p>
           </div>
           <div>
             <p className="text-xs text-gray-500 font-bold uppercase mb-1">Weather</p>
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
            <button type="submit" disabled={loading} className="w-full bg-brand-green hover:bg-[#008f5a] text-white font-bold py-1.5 rounded text-sm transition-colors">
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
            <p className="text-sm text-gray-300 font-medium opacity-90">Based on active soil profile & weather</p>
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
               <h3 className="font-bold text-gray-900">{t("Soil Health", language)}</h3>
               <p className="text-xs text-gray-500">Macronutrient profile based on your input</p>
             </div>
             <Link to="/soil" className="text-xs font-bold text-brand-green">View Details →</Link>
           </div>

           <div className="space-y-5">
              {/* N */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-2">
                  <span className="text-gray-700">Nitrogen (N)</span>
                  <span className="text-brand-green">{formData.nitrogen}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div className="bg-brand-green h-2 rounded-full" style={{ width: `${Math.min(100, formData.nitrogen)}%` }}></div>
                </div>
              </div>
              {/* P */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-2">
                  <span className="text-gray-700">Phosphorus (P)</span>
                  <span className="text-blue-600">{formData.phosphorus}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${Math.min(100, formData.phosphorus * 1.5)}%` }}></div>
                </div>
              </div>
              {/* K */}
              <div>
                <div className="flex justify-between text-xs font-semibold mb-2">
                  <span className="text-gray-700">Potassium (K)</span>
                  <span className="text-orange-500">{formData.potassium}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div className="bg-orange-500 h-2 rounded-full" style={{ width: `${Math.min(100, formData.potassium * 1.5)}%` }}></div>
                </div>
              </div>
              {/* pH */}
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

        {/* AI Insight */}
        <div className="bg-brand-light-green rounded-xl border border-brand-green/30 p-6 relative shadow-sm">
           <div className="absolute top-6 right-6 w-2 h-2 rounded-full bg-brand-green"></div>
           <div className="flex items-center gap-2 mb-4">
             <Leaf size={16} className="text-brand-green" />
             <h3 className="font-bold text-brand-green text-xs tracking-widest uppercase">{t("Kisan AI Insight", language)}</h3>
           </div>
           
           <p className="text-gray-900 font-bold leading-relaxed mb-6">
             "Based on your soil and seasonal conditions in {location.district}, <span className="capitalize text-brand-green">{crop?.crop || 'this crop'}</span> is currently the strongest match. 
             {weather?.Weather_Alert && weather.Weather_Alert !== 'No Alert' && ` Alert: ${weather.Weather_Alert}.`}
             "
           </p>
           
           <h4 className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2">Agronomic Rationale:</h4>
           <ul className="list-disc pl-4 space-y-2 text-xs text-gray-600 mb-8 marker:text-brand-green">
             <li>Soil pH is {formData.ph}</li>
             <li>Rainfall profile is {weather?.Rainfall || formData.rainfall} mm</li>
             <li>Market modal price is {market?.modal_price ? `₹${market.modal_price}` : 'unknown'}</li>
           </ul>

           <div className="flex gap-2">
             <Link to="/copilot" className="flex-1 text-center bg-brand-green hover:bg-[#008f5a] text-white text-sm font-semibold py-2.5 rounded-lg transition-colors">{t("Ask Kisan AI", language)}</Link>
           </div>
        </div>
      </div>
      
      {/* Quick Actions */}
      <div className="pt-4 border-t border-gray-200">
         <h4 className="text-xs font-bold text-gray-500 uppercase mb-4">Quick Actions</h4>
         <div className="flex flex-wrap gap-2">
            <Link to="/crop" className="px-3 py-1.5 bg-white border border-gray-200 rounded text-sm text-gray-700 hover:bg-gray-50">🌱 Crop</Link>
            <Link to="/fertilizer" className="px-3 py-1.5 bg-white border border-gray-200 rounded text-sm text-gray-700 hover:bg-gray-50">💧 Fertilizer</Link>
            <Link to="/weather" className="px-3 py-1.5 bg-white border border-gray-200 rounded text-sm text-gray-700 hover:bg-gray-50">🌦 Weather</Link>
            <Link to="/market" className="px-3 py-1.5 bg-white border border-gray-200 rounded text-sm text-gray-700 hover:bg-gray-50">📈 Mandi</Link>
            <Link to="/soil" className="px-3 py-1.5 bg-white border border-gray-200 rounded text-sm text-gray-700 hover:bg-gray-50">🧬 Soil</Link>
            <Link to="/satellite" className="px-3 py-1.5 bg-white border border-gray-200 rounded text-sm text-gray-700 hover:bg-gray-50">🛰 Satellite</Link>
            <Link to="/schemes" className="px-3 py-1.5 bg-white border border-gray-200 rounded text-sm text-gray-700 hover:bg-gray-50">🏛 Schemes</Link>
            <Link to="/copilot" className="px-3 py-1.5 bg-brand-green text-white rounded text-sm font-bold hover:bg-[#008f5a]">🤖 Ask AI</Link>
         </div>
      </div>
    </div>
  );
}
