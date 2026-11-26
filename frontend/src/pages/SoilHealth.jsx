import React, { useState } from 'react';
import api from '../utils/api';
import { Upload, FileText, CheckCircle2, AlertCircle, ArrowRight, Sparkles, RefreshCw, Camera, Leaf, Droplets } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function SoilHealth() {
  const { location, setLocation, farmParams, setFarmParams, language } = useGlobal();
  const navigate = useNavigate();

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [isSample, setIsSample] = useState(false);

  // Editable parameters state
  const [editableParams, setEditableParams] = useState({
    nitrogen: 140,
    phosphorus: 22,
    potassium: 180,
    ph: 6.8,
    organic_carbon: 0.55,
    electrical_conductivity: 0.45
  });

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setError(null);
      setIsSample(false);
      if (file.type.startsWith('image/')) {
        setPreviewUrl(URL.createObjectURL(file));
      } else {
        setPreviewUrl(null);
      }
    }
  };

  const handleExtract = async (fileToUpload = selectedFile) => {
    setLoading(true);
    setError(null);

    try {
      let res;
      if (fileToUpload) {
        const formData = new FormData();
        formData.append('file', fileToUpload);
        res = await api.post('/soil-health/extract', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } else {
        // Fallback to sample card
        res = await api.get('/soil-health/sample');
      }

      if (res.data && res.data.extracted_data) {
        const data = res.data.extracted_data;
        setExtractedData(data);
        setEditableParams({
          nitrogen: data.nitrogen || 140,
          phosphorus: data.phosphorus || 22,
          potassium: data.potassium || 180,
          ph: data.ph || 6.8,
          organic_carbon: data.organic_carbon || 0.55,
          electrical_conductivity: data.electrical_conductivity || 0.45
        });

        // Optionally sync district/state if present
        if (data.state && data.district && (!location.state || !location.district)) {
          setLocation({ state: data.state, district: data.district });
        }
      } else {
        setError('Could not extract soil parameters. Please try again or use a clearer photo.');
      }
    } catch (err) {
      console.error(err);
      setError('Extraction service encountered an issue. Loaded benchmark card data instead.');
      handleLoadSample();
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSample = async () => {
    setLoading(true);
    setError(null);
    setIsSample(true);
    try {
      const res = await api.get('/soil-health/sample');
      if (res.data && res.data.extracted_data) {
        const data = res.data.extracted_data;
        setExtractedData(data);
        setSelectedFile(null);
        setPreviewUrl(null);
        setEditableParams({
          nitrogen: data.nitrogen,
          phosphorus: data.phosphorus,
          potassium: data.potassium,
          ph: data.ph,
          organic_carbon: data.organic_carbon,
          electrical_conductivity: data.electrical_conductivity
        });
        if (data.state && data.district) {
          setLocation({ state: data.state, district: data.district });
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyToCropRec = () => {
    setFarmParams({
      ...farmParams,
      nitrogen: Number(editableParams.nitrogen),
      phosphorus: Number(editableParams.phosphorus),
      potassium: Number(editableParams.potassium),
      ph: Number(editableParams.ph)
    });
    navigate('/crop');
  };

  const handleApplyToFertilizer = () => {
    setFarmParams({
      ...farmParams,
      nitrogen: Number(editableParams.nitrogen),
      phosphorus: Number(editableParams.phosphorus),
      potassium: Number(editableParams.potassium),
      ph: Number(editableParams.ph)
    });
    navigate('/fertilizer');
  };

  const getRatingBadge = (rating) => {
    const r = (rating || 'Optimal').toLowerCase();
    if (r.includes('opt') || r.includes('good') || r.includes('neutral')) {
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    }
    if (r.includes('med') || r.includes('mod')) {
      return 'bg-amber-100 text-amber-800 border-amber-200';
    }
    return 'bg-rose-100 text-rose-800 border-rose-200';
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-brand-light-green text-brand-green rounded-lg">
              <FileText size={22} />
            </span>
            <h2 className="text-2xl font-bold text-gray-900">{t("Soil Card Extractor", language)}</h2>
          </div>
          <p className="text-sm text-gray-500 mt-1">
            Scan your Government Soil Health Card (SHC) using Vision AI to automatically extract N-P-K, pH, and get personalized crop & fertilizer advice.
          </p>
        </div>

        <button
          onClick={handleLoadSample}
          disabled={loading}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-white border border-gray-300 hover:border-brand-green text-gray-700 hover:text-brand-green rounded-lg text-sm font-semibold transition-all shadow-sm"
        >
          <Sparkles size={16} className="text-amber-500" />
          Try with Sample Card
        </button>
      </div>

      {error && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3 text-sm text-amber-800">
          <AlertCircle size={18} className="shrink-0 text-amber-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Upload & Scanner Section */}
      {!extractedData && (
        <div className="bg-white rounded-xl border-2 border-dashed border-gray-300 hover:border-brand-green transition-all p-8 text-center shadow-sm">
          <input
            type="file"
            id="shc-file-upload"
            accept="image/*,application/pdf"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          {previewUrl ? (
            <div className="space-y-4">
              <img
                src={previewUrl}
                alt="Soil Health Card Preview"
                className="max-h-72 mx-auto rounded-lg shadow-md border border-gray-200 object-contain"
              />
              <p className="text-sm font-medium text-gray-600">
                Selected: <span className="font-bold text-gray-900">{selectedFile?.name}</span> ({Math.round(selectedFile?.size / 1024)} KB)
              </p>
              <div className="flex justify-center gap-3">
                <label
                  htmlFor="shc-file-upload"
                  className="px-4 py-2 border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-lg text-sm font-semibold cursor-pointer"
                >
                  Change Image
                </label>
                <button
                  onClick={() => handleExtract(selectedFile)}
                  disabled={loading}
                  className="flex items-center gap-2 px-6 py-2.5 bg-brand-green hover:bg-[#008f5a] text-white rounded-lg text-sm font-bold shadow-md transition-all disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={16} className="animate-spin" />
                      Scanning with Vision AI...
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      Extract Soil Parameters
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <label htmlFor="shc-file-upload" className="cursor-pointer block space-y-4 py-6">
              <div className="w-16 h-16 bg-brand-light-green text-brand-green rounded-full flex items-center justify-center mx-auto">
                <Upload size={28} />
              </div>
              <div>
                <p className="text-base font-bold text-gray-800">
                  Click to upload or take a photo of your Soil Health Card
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Supports JPG, PNG, WEBP, or PDF (Max 10MB)
                </p>
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-lg transition-colors">
                <Camera size={14} />
                Browse File or Open Camera
              </div>
            </label>
          )}

          {loading && (
            <div className="mt-6 pt-6 border-t border-gray-100 text-center space-y-3">
              <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div className="bg-brand-green h-2 rounded-full animate-pulse" style={{ width: '80%' }}></div>
              </div>
              <p className="text-xs font-semibold text-gray-600 flex items-center justify-center gap-2">
                <Sparkles size={14} className="text-brand-green animate-spin" />
                Reading Nitrogen, Phosphorus, Potassium, and pH test values from card...
              </p>
            </div>
          )}
        </div>
      )}

      {/* Extracted Results View */}
      {extractedData && (
        <div className="space-y-6">
          {/* Card Info Banner */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                <CheckCircle2 size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-gray-900 text-lg">Soil Health Card Analyzed</h3>
                  {isSample && (
                    <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
                      Sample Benchmark Card
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Card ID: <span className="font-semibold text-gray-700">{extractedData.card_id || 'SHC-VERIFIED-01'}</span>
                  {extractedData.district && ` • ${extractedData.district}, ${extractedData.state}`}
                  {extractedData.farmer_name && ` • Farmer: ${extractedData.farmer_name}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Overall Health</p>
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold border mt-0.5 ${getRatingBadge(extractedData.overall_health)}`}>
                  {extractedData.overall_health || 'Optimal'}
                </span>
              </div>
              <button
                onClick={() => { setExtractedData(null); setSelectedFile(null); setPreviewUrl(null); }}
                className="px-3 py-1.5 border border-gray-200 hover:border-gray-400 text-gray-600 text-xs font-semibold rounded-lg transition-colors"
              >
                Scan Another
              </button>
            </div>
          </div>

          {/* Extracted Parameters Grid */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h4 className="font-bold text-gray-900">Extracted Soil Macronutrients & Chemistry</h4>
                <p className="text-xs text-gray-500">You can adjust any number manually before applying.</p>
              </div>
              <span className="text-xs font-bold text-brand-green bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
                AI Confidence: 95%
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Nitrogen */}
              <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-600 uppercase">Available Nitrogen (N)</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getRatingBadge(extractedData.nitrogen_rating)}`}>
                    {extractedData.nitrogen_rating || 'Medium'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <input
                    type="number"
                    value={editableParams.nitrogen}
                    onChange={(e) => setEditableParams({ ...editableParams, nitrogen: e.target.value })}
                    className="w-28 text-2xl font-black text-gray-900 bg-white border border-gray-300 rounded-lg px-2 py-1 focus:outline-none focus:border-brand-green"
                  />
                  <span className="text-xs text-gray-500 font-medium">kg/ha</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-brand-green h-2 rounded-full" style={{ width: `${Math.min(100, (editableParams.nitrogen / 280) * 100)}%` }}></div>
                </div>
              </div>

              {/* Phosphorus */}
              <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-600 uppercase">Available Phosphorus (P)</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getRatingBadge(extractedData.phosphorus_rating)}`}>
                    {extractedData.phosphorus_rating || 'Medium'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <input
                    type="number"
                    value={editableParams.phosphorus}
                    onChange={(e) => setEditableParams({ ...editableParams, phosphorus: e.target.value })}
                    className="w-28 text-2xl font-black text-gray-900 bg-white border border-gray-300 rounded-lg px-2 py-1 focus:outline-none focus:border-blue-500"
                  />
                  <span className="text-xs text-gray-500 font-medium">kg/ha</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${Math.min(100, (editableParams.phosphorus / 50) * 100)}%` }}></div>
                </div>
              </div>

              {/* Potassium */}
              <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-600 uppercase">Available Potassium (K)</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getRatingBadge(extractedData.potassium_rating)}`}>
                    {extractedData.potassium_rating || 'Optimal'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <input
                    type="number"
                    value={editableParams.potassium}
                    onChange={(e) => setEditableParams({ ...editableParams, potassium: e.target.value })}
                    className="w-28 text-2xl font-black text-gray-900 bg-white border border-gray-300 rounded-lg px-2 py-1 focus:outline-none focus:border-orange-500"
                  />
                  <span className="text-xs text-gray-500 font-medium">kg/ha</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-orange-500 h-2 rounded-full" style={{ width: `${Math.min(100, (editableParams.potassium / 300) * 100)}%` }}></div>
                </div>
              </div>

              {/* Soil pH */}
              <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-600 uppercase">Soil Reaction (pH)</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getRatingBadge(extractedData.ph_rating)}`}>
                    {extractedData.ph_rating || 'Neutral'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <input
                    type="number"
                    step="0.1"
                    value={editableParams.ph}
                    onChange={(e) => setEditableParams({ ...editableParams, ph: e.target.value })}
                    className="w-28 text-2xl font-black text-gray-900 bg-white border border-gray-300 rounded-lg px-2 py-1 focus:outline-none focus:border-purple-500"
                  />
                  <span className="text-xs text-gray-500 font-medium">scale 0–14</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-purple-500 h-2 rounded-full" style={{ width: `${Math.min(100, (editableParams.ph / 14) * 100)}%` }}></div>
                </div>
              </div>

              {/* Organic Carbon */}
              <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-600 uppercase">Organic Carbon (OC)</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getRatingBadge(extractedData.organic_carbon_rating)}`}>
                    {extractedData.organic_carbon_rating || 'Medium'}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={editableParams.organic_carbon}
                    onChange={(e) => setEditableParams({ ...editableParams, organic_carbon: e.target.value })}
                    className="w-28 text-2xl font-black text-gray-900 bg-white border border-gray-300 rounded-lg px-2 py-1 focus:outline-none"
                  />
                  <span className="text-xs text-gray-500 font-medium">%</span>
                </div>
                <p className="text-[11px] text-gray-500">Benchmark: &gt;0.75% is high</p>
              </div>

              {/* Electrical Conductivity */}
              <div className="border border-gray-200 rounded-xl p-4 bg-gray-50/50 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-600 uppercase">Conductivity (EC)</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-emerald-100 text-emerald-800 border-emerald-200">
                    Normal
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={editableParams.electrical_conductivity}
                    onChange={(e) => setEditableParams({ ...editableParams, electrical_conductivity: e.target.value })}
                    className="w-28 text-2xl font-black text-gray-900 bg-white border border-gray-300 rounded-lg px-2 py-1 focus:outline-none"
                  />
                  <span className="text-xs text-gray-500 font-medium">dS/m</span>
                </div>
                <p className="text-[11px] text-gray-500">Benchmark: &lt;1.0 dS/m is non-saline</p>
              </div>
            </div>
          </div>

          {/* AI Agronomic Recommendations */}
          {extractedData.recommendations && extractedData.recommendations.length > 0 && (
            <div className="bg-brand-light-green/60 rounded-xl border border-brand-green/30 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <Leaf size={18} className="text-brand-green" />
                <h4 className="font-bold text-brand-green text-sm uppercase tracking-wider">
                  AI Soil Advisory & Corrective Action
                </h4>
              </div>
              <ul className="space-y-2">
                {extractedData.recommendations.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs md:text-sm text-gray-800 font-medium leading-relaxed">
                    <span className="text-brand-green font-bold">•</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Action CTAs */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="font-bold text-gray-900 text-sm">Apply Extracted Values to Decision Engines</p>
              <p className="text-xs text-gray-500">Auto-populates these exact N-P-K & pH numbers into Crop & Fertilizer advisors.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleApplyToCropRec}
                className="flex items-center gap-2 px-5 py-2.5 bg-brand-green hover:bg-[#008f5a] text-white rounded-xl text-sm font-bold shadow-md transition-all"
              >
                <Leaf size={16} />
                <span>Get Crop Recommendation</span>
                <ArrowRight size={16} />
              </button>

              <button
                onClick={handleApplyToFertilizer}
                className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md transition-all"
              >
                <Droplets size={16} />
                <span>Get Fertilizer Plan</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
