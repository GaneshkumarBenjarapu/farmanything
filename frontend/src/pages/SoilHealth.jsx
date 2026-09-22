import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Activity, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGlobal } from '../context/GlobalContext';

export default function SoilHealth() {
  const { location, farmParams, setFarmParams } = useGlobal();
  const [soil, setSoil] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchSoil = async () => {
      if (!location.state) return;
      setLoading(true);
      try {
        const res = await axios.get(`http://localhost:8000/api/v1/soil-health?district=${location.district}&state=${location.state}`);
        if (res.data && res.data.N) {
          setSoil(res.data);
        } else {
          setSoil(null);
        }
      } catch (err) {
        console.error(err);
        setSoil(null);
      }
      setLoading(false);
    };
    fetchSoil();
  }, [location]);

  if (!location.state) {
    return (
      <div className="max-w-4xl mx-auto flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-xl font-bold text-gray-700">Select Location</h2>
        <p className="text-sm text-gray-500 mt-2">Please select your location from the top menu.</p>
      </div>
    );
  }

  // Use backend data if available, otherwise fallback to formParams (which user might have entered manually)
  const n = soil?.N || farmParams.nitrogen;
  const p = soil?.P || farmParams.phosphorus;
  const k = soil?.K || farmParams.potassium;
  const ph = soil?.pH || farmParams.ph;

  const getStatus = (val, type) => {
    if (type === 'ph') {
      if (val < 6.0) return "Acidic";
      if (val > 7.5) return "Alkaline";
      return "Neutral";
    }
    // Dummy logic for NPK status for visualization
    if (val < 30) return "Low";
    if (val > 80) return "High";
    return "Optimal";
  };

  const handleUseData = () => {
    setFarmParams({
      ...farmParams,
      nitrogen: n,
      phosphorus: p,
      potassium: k,
      ph: ph
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Soil Health</h2>
        <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
          <MapPin size={14} /> {location.district}, {location.state}
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-sm">
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-6">SOIL CHEMISTRY</h3>
        
        {loading ? (
          <p className="text-gray-500 py-10 text-center">Loading diagnostic data...</p>
        ) : (
          <div className="space-y-6">
            <div>
              <div className="flex justify-between text-sm font-semibold mb-2">
                <span className="text-gray-700">Nitrogen</span>
                <span className="text-gray-900">{n}</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-3">
                <div className="bg-brand-green h-3 rounded-full" style={{ width: `${Math.min(100, n)}%` }}></div>
              </div>
            </div>
            
            <div>
              <div className="flex justify-between text-sm font-semibold mb-2">
                <span className="text-gray-700">Phosphorus</span>
                <span className="text-gray-900">{p}</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-3">
                <div className="bg-blue-500 h-3 rounded-full" style={{ width: `${Math.min(100, p * 1.5)}%` }}></div>
              </div>
            </div>
            
            <div>
              <div className="flex justify-between text-sm font-semibold mb-2">
                <span className="text-gray-700">Potassium</span>
                <span className="text-gray-900">{k}</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-3">
                <div className="bg-orange-500 h-3 rounded-full" style={{ width: `${Math.min(100, k * 1.5)}%` }}></div>
              </div>
            </div>
            
            <div>
              <div className="flex justify-between text-sm font-semibold mb-2">
                <span className="text-gray-700">pH</span>
                <span className="text-gray-900">{ph}</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-3">
                <div className="bg-purple-500 h-3 rounded-full" style={{ width: `${Math.min(100, (ph / 14) * 100)}%` }}></div>
              </div>
            </div>
          </div>
        )}
      </div>

      {!loading && (
        <>
          <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-sm">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-6">SOIL STATUS</h3>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
               <div className="border border-gray-100 rounded-lg p-4 bg-gray-50 text-center">
                 <p className="text-xs text-gray-500 uppercase font-bold mb-1">Nitrogen</p>
                 <p className={`font-bold ${getStatus(n, 'n') === 'Optimal' ? 'text-brand-green' : 'text-orange-500'}`}>{getStatus(n, 'n')}</p>
               </div>
               <div className="border border-gray-100 rounded-lg p-4 bg-gray-50 text-center">
                 <p className="text-xs text-gray-500 uppercase font-bold mb-1">Phosphorus</p>
                 <p className={`font-bold ${getStatus(p, 'p') === 'Optimal' ? 'text-brand-green' : 'text-orange-500'}`}>{getStatus(p, 'p')}</p>
               </div>
               <div className="border border-gray-100 rounded-lg p-4 bg-gray-50 text-center">
                 <p className="text-xs text-gray-500 uppercase font-bold mb-1">Potassium</p>
                 <p className={`font-bold ${getStatus(k, 'k') === 'Optimal' ? 'text-brand-green' : 'text-orange-500'}`}>{getStatus(k, 'k')}</p>
               </div>
               <div className="border border-gray-100 rounded-lg p-4 bg-gray-50 text-center">
                 <p className="text-xs text-gray-500 uppercase font-bold mb-1">pH</p>
                 <p className={`font-bold ${getStatus(ph, 'ph') === 'Neutral' ? 'text-brand-green' : 'text-orange-500'}`}>{getStatus(ph, 'ph')}</p>
               </div>
            </div>
          </div>
          
          <div className="text-center pt-4">
             <Link 
               to="/crop" 
               onClick={handleUseData}
               className="inline-block bg-green-800 hover:bg-black text-white font-bold py-3 px-8 rounded-full transition-colors shadow-md"
             >
               Use this data for Crop Recommendation
             </Link>
          </div>
        </>
      )}
    </div>
  );
}
