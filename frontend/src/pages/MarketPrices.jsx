import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { TrendingUp, Search, Activity } from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';
import { SUPPORTED_LOCATIONS } from '../utils/locations';

export default function MarketPrices() {
  const { location, language, farmParams } = useGlobal();
  const [market, setMarket] = useState(null);
  const [commodity, setCommodity] = useState(farmParams.commodity || 'Wheat');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const fetchMarket = async (searchCommodity) => {
    if (!location.district) {
      setError(t("Select Location", language));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await axios.post('http://localhost:8000/api/v1/market-price', { 
        commodity: searchCommodity,
        district: location.district,
        state: location.state
      });
      setMarket(res.data);
    } catch (err) {
      console.error(err);
      setError(t("No Data Available", language));
      setMarket(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (location.district) {
      fetchMarket(commodity);
    }
  }, [location.district, location.state]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchMarket(commodity);
  };

  if (!location.state) {
    return (
      <div className="max-w-4xl mx-auto flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-xl font-bold text-gray-700">{t("Select Location", language)}</h2>
        <p className="text-sm text-gray-500 mt-2">Please select your location from the top menu to view Mandi prices.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{t("Mandi Prices", language)}</h2>
          <p className="text-sm text-gray-500">Market Intelligence Terminal</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="space-y-1.5">
             <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">State</label>
             <input type="text" readOnly value={location.state} className="w-full px-4 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-600" />
          </div>
          <div className="space-y-1.5">
             <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">District</label>
             <input type="text" readOnly value={location.district} className="w-full px-4 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-600" />
          </div>
          <div className="space-y-1.5">
             <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Commodity</label>
             <input 
                type="text" 
                value={commodity}
                onChange={(e) => setCommodity(e.target.value)}
                placeholder="e.g. Wheat"
                className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green text-sm"
             />
          </div>
          <div>
            <button type="submit" className="w-full bg-brand-green hover:bg-[#008f5a] text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 font-bold text-sm transition-colors">
               <Search size={16} /> Search
            </button>
          </div>
        </form>
      </div>

      {loading ? (
        <div className="p-12 text-center text-gray-500 font-medium">Fetching live market data...</div>
      ) : market ? (
        <div className="space-y-6">
          <div className="bg-green-800 text-white rounded-xl p-8 flex flex-col items-center justify-center text-center shadow-lg relative overflow-hidden">
             <TrendingUp size={160} className="absolute -left-10 -bottom-10 opacity-5" />
             <h3 className="text-sm font-bold text-brand-light-green uppercase tracking-widest mb-4">
               {market.commodity || commodity} — {location.district}
             </h3>
             <p className="text-sm text-gray-300 uppercase tracking-wider mb-2">Predicted / Available Modal Price</p>
             <div className="flex items-baseline gap-2">
               <span className="text-6xl font-black">₹{market.modal_price}</span>
             </div>
             <p className="text-sm font-medium text-gray-400 mt-2">/ Quintal</p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
               <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Min Price</p>
               <p className="text-2xl font-bold text-gray-800">₹{market.min_price || Math.floor(market.modal_price * 0.9)}</p>
            </div>
            <div className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
               <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Max Price</p>
               <p className="text-2xl font-bold text-gray-800">₹{market.max_price || Math.ceil(market.modal_price * 1.1)}</p>
            </div>
            <div className="bg-white border border-brand-green/30 rounded-xl p-6 text-center shadow-sm relative overflow-hidden">
               <div className="absolute top-0 left-0 w-full h-1 bg-brand-green"></div>
               <p className="text-xs font-bold text-brand-green uppercase tracking-wider mb-2">Modal Price</p>
               <p className="text-2xl font-bold text-gray-800">₹{market.modal_price}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center text-gray-500 font-medium bg-white rounded-xl border border-dashed border-gray-300">
          {error || 'No active ML prediction found.'}
        </div>
      )}
    </div>
  );
}
