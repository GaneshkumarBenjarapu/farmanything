import React, { useState, useEffect } from 'react';
import { Droplets } from 'lucide-react';
import axios from 'axios';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function FertilizerAdvisor() {
  const { farmParams, language } = useGlobal();
  
  const [formData, setFormData] = useState({
    Crop_Type: farmParams.cropType || 'wheat',
    Soil_Type: farmParams.soilType || 'Loamy',
    Nitrogen: farmParams.nitrogen,
    Phosphorous: farmParams.phosphorus,
    Potassium: farmParams.potassium,
    Moisture: farmParams.moisture,
    Temperature: farmParams.temperature,
    Humidity: farmParams.humidity
  });
  
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Sync when global context updates (if they just navigated here from dashboard)
  useEffect(() => {
    setFormData({
      Crop_Type: farmParams.cropType || 'wheat',
      Soil_Type: farmParams.soilType || 'Loamy',
      Nitrogen: farmParams.nitrogen,
      Phosphorous: farmParams.phosphorus,
      Potassium: farmParams.potassium,
      Moisture: farmParams.moisture,
      Temperature: farmParams.temperature,
      Humidity: farmParams.humidity
    });
  }, [farmParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await axios.post('http://localhost:8000/api/v1/fertilizer-recommendation', formData);
      setResult(res.data);
    } catch (err) {
      console.error(err);
      setError('Error fetching recommendation. Check if all required fields are filled.');
    }
    setLoading(false);
  };

  const handleChange = (e) => {
    const val = e.target.type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value;
    setFormData({...formData, [e.target.name]: val});
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-blue-50 text-blue-600 p-2 rounded-lg">
             <Droplets size={24} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900">{t("Fertilizer Advisor", language)}</h2>
            <p className="text-sm text-gray-500">Get fertilizer recommendations based on your crop, soil and nutrient conditions.</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm font-medium">
            {error}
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
                className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all">
                <option value="wheat">Wheat</option>
                <option value="rice">Rice</option>
                <option value="maize">Maize</option>
                <option value="sugarcane">Sugarcane</option>
                <option value="cotton">Cotton</option>
                <option value="groundnut">Groundnut</option>
                <option value="oil seeds">Oil seeds</option>
                <option value="tobacco">Tobacco</option>
                <option value="millets">Millets</option>
                <option value="pulses">Pulses</option>
                <option value="barley">Barley</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Soil Type</label>
              <select 
                name="Soil_Type"
                value={formData.Soil_Type} 
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 transition-all">
                <option value="Loamy">Loamy</option>
                <option value="Sandy">Sandy</option>
                <option value="Clayey">Clayey</option>
                <option value="Black">Black</option>
                <option value="Red">Red</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 p-4 border border-gray-100 rounded-lg">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">N</label>
              <input type="number" name="Nitrogen" value={formData.Nitrogen} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">P</label>
              <input type="number" name="Phosphorous" value={formData.Phosphorous} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">K</label>
              <input type="number" name="Potassium" value={formData.Potassium} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Moisture (%)</label>
              <input type="number" name="Moisture" value={formData.Moisture} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 p-4 border border-gray-100 rounded-lg">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Temperature (°C)</label>
              <input type="number" name="Temperature" value={formData.Temperature} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Humidity (%)</label>
              <input type="number" name="Humidity" value={formData.Humidity} onChange={handleChange} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500" />
            </div>
          </div>

          <div className="pt-2">
            <button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-lg transition-colors flex justify-center items-center gap-2">
               {loading ? t("Calculating...", language) : t("Calculate Requirement", language)}
            </button>
          </div>
        </form>

        {result && (
          <div className="mt-10 p-8 bg-blue-50 border border-blue-200 rounded-xl animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h3 className="text-xs font-bold text-blue-500 uppercase tracking-widest text-center mb-6">Recommended Fertilizer</h3>
            
            <div className="flex justify-center mb-8">
              <div className="bg-white border-2 border-blue-400 shadow-md px-10 py-5 rounded-xl">
                <span className="text-4xl font-black text-blue-800 uppercase tracking-wider">{result.fertilizer}</span>
              </div>
            </div>

            <div className="bg-white rounded-lg p-6 border border-blue-100">
              <h4 className="text-sm font-bold text-gray-700 mb-4">Based on your current soil & crop profile:</h4>
              
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-gray-600">N Requirement Pattern</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${Math.min(100, Math.max(10, 100 - formData.Nitrogen))}%` }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-gray-600">P Requirement Pattern</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${Math.min(100, Math.max(10, 100 - formData.Phosphorous))}%` }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="text-gray-600">K Requirement Pattern</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className="bg-blue-400 h-2 rounded-full" style={{ width: `${Math.min(100, Math.max(10, 100 - formData.Potassium))}%` }}></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
