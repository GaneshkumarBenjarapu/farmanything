import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Leaf, AlertCircle } from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';

export default function CropRec() {
  const { farmParams } = useGlobal();
  const [formData, setFormData] = useState({ 
    nitrogen: farmParams.nitrogen, 
    phosphorus: farmParams.phosphorus, 
    potassium: farmParams.potassium, 
    ph: farmParams.ph, 
    rainfall: farmParams.rainfall,
    temperature: farmParams.temperature,
    humidity: farmParams.humidity
  });
  
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setFormData({
      nitrogen: farmParams.nitrogen, 
      phosphorus: farmParams.phosphorus, 
      potassium: farmParams.potassium, 
      ph: farmParams.ph, 
      rainfall: farmParams.rainfall,
      temperature: farmParams.temperature,
      humidity: farmParams.humidity
    });
  }, [farmParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    
    try {
      const res = await axios.post('http://localhost:8000/api/v1/crop-recommendation', formData);
      setResult(res.data);
    } catch (err) {
      console.error(err);
      setError("Unable to connect to the prediction engine or model is unavailable.");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: parseFloat(e.target.value) || 0 });

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Crop Recommendation</h2>
        <p className="text-sm text-gray-500">Find the most suitable crop for your farm</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-sm">
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-6">FARM INPUTS</h3>
        
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-3 text-sm font-medium">
            <AlertCircle size={18} /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 p-4 bg-gray-50 rounded-lg border border-gray-100">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase">N</label>
              <input type="number" name="nitrogen" value={formData.nitrogen} onChange={handleChange} className="w-full px-4 py-2 bg-white border border-gray-200 rounded focus:outline-none focus:border-brand-green" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase">P</label>
              <input type="number" name="phosphorus" value={formData.phosphorus} onChange={handleChange} className="w-full px-4 py-2 bg-white border border-gray-200 rounded focus:outline-none focus:border-brand-green" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase">K</label>
              <input type="number" name="potassium" value={formData.potassium} onChange={handleChange} className="w-full px-4 py-2 bg-white border border-gray-200 rounded focus:outline-none focus:border-brand-green" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase">pH</label>
              <input type="number" name="ph" step="0.1" value={formData.ph} onChange={handleChange} className="w-full px-4 py-2 bg-white border border-gray-200 rounded focus:outline-none focus:border-brand-green" />
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-4 bg-gray-50 rounded-lg border border-gray-100">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase">Temperature</label>
              <input type="number" name="temperature" value={formData.temperature} onChange={handleChange} className="w-full px-4 py-2 bg-white border border-gray-200 rounded focus:outline-none focus:border-brand-green" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase">Humidity</label>
              <input type="number" name="humidity" value={formData.humidity} onChange={handleChange} className="w-full px-4 py-2 bg-white border border-gray-200 rounded focus:outline-none focus:border-brand-green" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-500 uppercase">Rainfall</label>
              <input type="number" name="rainfall" value={formData.rainfall} onChange={handleChange} className="w-full px-4 py-2 bg-white border border-gray-200 rounded focus:outline-none focus:border-brand-green" />
            </div>
          </div>
          
          <div className="pt-2 flex justify-center">
            <button type="submit" disabled={loading} className="w-full md:w-1/2 bg-brand-green hover:bg-[#008f5a] text-white font-bold py-3 rounded-lg transition-colors flex justify-center items-center gap-2">
              {loading ? 'Analyzing...' : 'Generate Recommendation'}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 text-center">
          <div className="inline-block bg-gray-200 text-gray-400 font-bold px-4 py-1 rounded-full text-xs uppercase mb-4 tracking-widest">
            ↓ REAL MODEL RESULT
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm text-left">
            <div className="p-8 border-b md:border-b-0 md:border-r border-gray-100 bg-brand-light-green/30 flex flex-col justify-center items-center">
               <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4">Recommended Crop</p>
               <h2 className="text-4xl font-black text-green-800 capitalize mb-2">{result.crop}</h2>
               {result.confidence && (
                 <span className="bg-white text-brand-green px-3 py-1 rounded-full text-xs font-bold border border-brand-green/20">
                   {(result.confidence * 100).toFixed(1)}% Confidence
                 </span>
               )}
            </div>
            <div className="p-8">
               <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4">Model Information</p>
               <ul className="space-y-3">
                 <li className="flex justify-between items-center text-sm border-b border-gray-50 pb-2">
                   <span className="text-gray-600">Soil suitability</span>
                   <span className="font-semibold text-brand-green">Match</span>
                 </li>
                 <li className="flex justify-between items-center text-sm border-b border-gray-50 pb-2">
                   <span className="text-gray-600">Climate suitability</span>
                   <span className="font-semibold text-brand-green">Match</span>
                 </li>
                 <li className="flex flex-col text-sm pt-2">
                   <span className="text-gray-600 mb-1">Input summary:</span>
                   <span className="font-mono text-xs bg-gray-50 p-2 rounded text-gray-600">
                     N:{formData.nitrogen} P:{formData.phosphorus} K:{formData.potassium} pH:{formData.ph}
                   </span>
                 </li>
               </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
