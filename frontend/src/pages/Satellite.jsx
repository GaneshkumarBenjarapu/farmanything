import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Shield, MapPin, Satellite as SatelliteIcon } from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function Satellite() {
  const { location, language } = useGlobal();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchSatellite = async () => {
      setLoading(true);
      try {
        const res = await axios.get('http://localhost:8000/api/v1/satellite');
        setData(res.data);
      } catch (err) {
        console.error(err);
      }
      setLoading(false);
    };
    fetchSatellite();
  }, [location.district]);

  if (!location.state) {
    return (
      <div className="max-w-4xl mx-auto flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-xl font-bold text-gray-700">{t("Select Location", language)}</h2>
        <p className="text-sm text-gray-500 mt-2">Please select your location from the top menu to view satellite data.</p>
      </div>
    );
  }

  const getStatus = (val, type) => {
    if (val === undefined || val === null) return "Unknown";
    if (type === 'NDVI' || type === 'EVI' || type === 'SAVI') {
      if (val > 0.6) return "Good";
      if (val > 0.4) return "Moderate";
      return "Low";
    }
    if (type === 'NDWI' || type === 'Soil_Moisture_Index') {
      if (val > 0.3) return "Good";
      if (val > 0.1) return "Moderate";
      return "Low";
    }
    return "Unknown";
  };

  const getPercent = (val) => {
    if (val === undefined || val === null) return 0;
    // Map -1 to 1 into 0 to 100 for indices
    return Math.max(0, Math.min(100, (val + 1) * 50));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">{t("Satellite", language)} & Crop Monitoring</h2>
        <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
          <MapPin size={14} /> {location.district}, {location.state}
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-gray-500">Fetching Sentinel-2 data...</div>
      ) : data && data.NDVI !== undefined ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
             <div className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">NDVI</p>
                <p className="text-3xl font-black text-gray-800 mb-1">{data.NDVI?.toFixed(2)}</p>
                <p className={`text-sm font-bold ${getStatus(data.NDVI, 'NDVI') === 'Good' ? 'text-brand-green' : 'text-orange-500'}`}>{getStatus(data.NDVI, 'NDVI')}</p>
             </div>
             <div className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">EVI</p>
                <p className="text-3xl font-black text-gray-800 mb-1">{data.EVI?.toFixed(2)}</p>
                <p className={`text-sm font-bold ${getStatus(data.EVI, 'EVI') === 'Good' ? 'text-brand-green' : 'text-orange-500'}`}>{getStatus(data.EVI, 'EVI')}</p>
             </div>
             <div className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">NDWI</p>
                <p className="text-3xl font-black text-gray-800 mb-1">{data.NDWI?.toFixed(2)}</p>
                <p className={`text-sm font-bold ${getStatus(data.NDWI, 'NDWI') === 'Good' ? 'text-blue-500' : 'text-orange-500'}`}>{getStatus(data.NDWI, 'NDWI')}</p>
             </div>
          </div>

          <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-8 flex flex-col items-center justify-center text-center shadow-sm border border-green-200 min-h-[300px]">
             <SatelliteIcon size={64} className="text-green-300 mb-4" />
             <h3 className="text-green-800 font-bold tracking-widest uppercase text-sm mb-2">Satellite Index View Active</h3>
             <p className="text-green-600 text-xs">Simulated view for {location.district}</p>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-sm">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-6">Crop Monitoring Insights</h3>
            
            <div className="space-y-6">
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-gray-700">Vegetation Health (NDVI)</span>
                  <span className={`font-bold ${getStatus(data.NDVI, 'NDVI') === 'Good' ? 'text-brand-green' : 'text-orange-500'}`}>{getStatus(data.NDVI, 'NDVI')}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3">
                  <div className="bg-brand-green h-3 rounded-full" style={{ width: `${getPercent(data.NDVI)}%` }}></div>
                </div>
              </div>
              
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-gray-700">Canopy Status (SAVI)</span>
                  <span className={`font-bold ${getStatus(data.SAVI, 'SAVI') === 'Good' ? 'text-brand-green' : 'text-orange-500'}`}>{getStatus(data.SAVI, 'SAVI')}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3">
                  <div className="bg-emerald-500 h-3 rounded-full" style={{ width: `${getPercent(data.SAVI)}%` }}></div>
                </div>
              </div>
              
              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-gray-700">Water Status (NDWI)</span>
                  <span className={`font-bold ${getStatus(data.NDWI, 'NDWI') === 'Good' ? 'text-blue-500' : 'text-orange-500'}`}>{getStatus(data.NDWI, 'NDWI')}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3">
                  <div className="bg-blue-500 h-3 rounded-full" style={{ width: `${getPercent(data.NDWI)}%` }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm font-semibold mb-2">
                  <span className="text-gray-700">Soil Moisture Index</span>
                  <span className={`font-bold ${getStatus(data.Soil_Moisture_Index, 'Soil_Moisture_Index') === 'Good' ? 'text-blue-600' : 'text-orange-500'}`}>{getStatus(data.Soil_Moisture_Index, 'Soil_Moisture_Index')}</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3">
                  <div className="bg-blue-600 h-3 rounded-full" style={{ width: `${getPercent(data.Soil_Moisture_Index)}%` }}></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center text-gray-500 font-medium bg-white rounded-xl border border-dashed border-gray-300">
          No satellite data available for this location.
        </div>
      )}
    </div>
  );
}
