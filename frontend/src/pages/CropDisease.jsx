import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  ScanLine, Upload, CheckCircle2, AlertTriangle, 
  RefreshCw, X, ShieldCheck, Bug, Info, 
  Sparkles, History, ChevronDown, ChevronUp, Layers 
} from 'lucide-react';
import api from '../utils/api';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function CropDisease() {
  const { language, activeCrops = [], activeCropId, activeCrop, selectCrop } = useGlobal();

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showSupportedCrops, setShowSupportedCrops] = useState(false);
  const [classesInfo, setClassesInfo] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedCropId, setSelectedCropId] = useState(
    activeCropId !== 'all' ? activeCropId : (activeCrops[0]?.id || activeCrops[0]?.crop_id || '')
  );

  useEffect(() => {
    if (activeCropId && activeCropId !== 'all') {
      setSelectedCropId(activeCropId);
    }
  }, [activeCropId]);

  const fileInputRef = useRef(null);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await api.get('/disease-detection/history');
      if (res.data && res.data.history) {
        setHistory(res.data.history);
      }
    } catch (err) {
      console.warn("Could not load diagnosis history:", err);
    }
  }, []);

  // Fetch supported crops metadata on mount
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const res = await api.get('/disease-detection/classes');
        if (res.data) {
          setClassesInfo(res.data);
        }
      } catch (err) {
        console.warn("Could not load classes metadata:", err);
      }
    };
    fetchMetadata();
    fetchHistory();
  }, [fetchHistory]);

  const handleFileSelect = (file) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError("Please select a valid image file (JPEG, PNG, or WEBP).");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setError("Image size exceeds 15 MB limit. Please upload a smaller photo.");
      return;
    }

    setSelectedFile(file);
    setError(null);
    setResult(null);

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    handleFileSelect(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    handleFileSelect(file);
  };

  const handleClearImage = () => {
    setSelectedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setResult(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError("Please select or drop a crop leaf image first.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      if (selectedCropId && selectedCropId !== 'none') {
        formData.append('crop_id', selectedCropId);
      }

      const res = await api.post('/disease-detection/predict', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (res.data && res.data.success) {
        setResult(res.data);
        fetchHistory(); // Refresh history
      } else {
        throw new Error("Invalid response format received from inference service.");
      }
    } catch (err) {
      console.error("Diagnosis request failed:", err);
      const msg = err.response?.data?.detail || err.message || "Unable to diagnose image. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Helper to load sample test leaves
  const handleLoadSample = async (type = 'tomato_blight') => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      // Create a canvas-based realistic colored test swatch if network sample is offline
      const canvas = document.createElement('canvas');
      canvas.width = 224;
      canvas.height = 224;
      const ctx = canvas.getContext('2d');

      if (type === 'healthy_apple') {
        // Green healthy leaf gradient
        const grad = ctx.createLinearGradient(0, 0, 224, 224);
        grad.addColorStop(0, '#2d7a32');
        grad.addColorStop(1, '#4caf50');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 224, 224);
      } else {
        // Diseased leaf simulation with brown necrotic patches
        const grad = ctx.createLinearGradient(0, 0, 224, 224);
        grad.addColorStop(0, '#4b5320');
        grad.addColorStop(0.5, '#786d3b');
        grad.addColorStop(1, '#3b2f2f');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 224, 224);

        ctx.fillStyle = '#2b1d0c';
        ctx.beginPath();
        ctx.arc(80, 80, 45, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#614126';
        ctx.beginPath();
        ctx.arc(140, 130, 35, 0, Math.PI * 2);
        ctx.fill();
      }

      canvas.toBlob((blob) => {
        const file = new File([blob], `${type}_sample.jpg`, { type: 'image/jpeg' });
        handleFileSelect(file);
        setLoading(false);
      }, 'image/jpeg');

    } catch (err) {
      setError("Failed to generate test sample leaf: " + err.message);
      setLoading(false);
    }
  };

  const supportedCropsList = classesInfo?.supported_crops || [
    "Apple", "Bell Pepper", "Blueberry", "Cherry (including sour)", "Corn (Maize)",
    "Grape", "Orange", "Peach", "Potato", "Raspberry", "Soybean", "Squash", "Strawberry", "Tomato"
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-gray-200">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-gray-900">
              {t("Crop Disease Doctor", language) || "Crop Disease Doctor"}
            </h2>
            <span className="bg-emerald-100 text-brand-green text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-200">
              ResNet50 Vision AI
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Pretrained Hugging Face Vision Model (38 PlantVillage Classes) for Instant Leaf Pathology Diagnosis
          </p>
        </div>

        {/* Quick Action Badges */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowSupportedCrops(!showSupportedCrops)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 transition cursor-pointer shadow-2xs"
          >
            <Layers size={14} className="text-brand-green" />
            <span>Supported Crops (14)</span>
            {showSupportedCrops ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          <button
            onClick={() => setShowHistory(!showHistory)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 transition cursor-pointer shadow-2xs"
          >
            <History size={14} className="text-blue-600" />
            <span>History ({history.length})</span>
          </button>
        </div>
      </div>

      {/* Supported Crops Banner (Expandable) */}
      {showSupportedCrops && (
        <div className="bg-white rounded-xl border border-emerald-200 p-5 shadow-xs transition-all animate-in fade-in duration-200">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-emerald-50 rounded-lg text-brand-green shrink-0 mt-0.5">
              <Info size={18} />
            </div>
            <div className="space-y-3">
              <div>
                <h4 className="text-sm font-bold text-gray-900">Supported Plant Categories (38 Pathologies across 14 Crops)</h4>
                <p className="text-xs text-gray-600 mt-0.5">
                  This ResNet50 model was trained exclusively on the standardized PlantVillage dataset. It accurately identifies:
                </p>
              </div>

              {/* Crop Pills */}
              <div className="flex flex-wrap gap-1.5">
                {supportedCropsList.map((cropName, i) => (
                  <span key={i} className="text-xs font-medium px-2.5 py-1 bg-emerald-50 text-emerald-800 rounded-md border border-emerald-100">
                    🌱 {cropName}
                  </span>
                ))}
              </div>

              <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-lg text-[11px] text-amber-900">
                <strong>⚠️ Unsupported Crops Notice:</strong> Crops such as <strong>Rice (Paddy), Cotton, Wheat, Banana, Sugarcane, Mango, Onion, and Mustard</strong> are absent from this model's training distribution. Uploading unsupported species or non-leaf photos will yield low confidence or uncertain diagnoses.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Diagnosis History Drawer (Expandable) */}
      {showHistory && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-3">
            <div className="flex items-center gap-2">
              <History size={16} className="text-blue-600" />
              <h4 className="text-sm font-bold text-gray-900">Recent Leaf Diagnoses</h4>
            </div>
            <span className="text-[11px] text-gray-500">Stored in MongoDB / Local Storage</span>
          </div>

          {history.length === 0 ? (
            <p className="text-xs text-gray-500 py-4 text-center">No past diagnoses recorded yet. Upload a leaf image below to start.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {history.slice(0, 6).map((h, i) => (
                <div key={i} className="p-3 rounded-lg border border-gray-100 bg-gray-50/70 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-800">
                      {h.crop_name ? `${h.crop_name} (${h.crop})` : h.crop}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      h.status === 'Healthy' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {h.status}
                    </span>
                  </div>
                  <p className="text-gray-600 truncate">{h.disease}</p>
                  <div className="flex items-center justify-between text-[10px] text-gray-400 pt-1 border-t border-gray-200/60">
                    <span>Conf: {h.confidence}%</span>
                    <span>{h.timestamp ? new Date(h.timestamp).toLocaleDateString() : 'Recent'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Crop Selector Bar */}
      {activeCrops.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">
                Associate Diagnosis with Active Farm Crop:
              </span>
              <p className="text-xs text-gray-500">
                Link this leaf scan directly to your crop health telemetry.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCropId('none')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  selectedCropId === 'none'
                    ? 'bg-gray-800 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                General / Unlinked
              </button>
              {activeCrops.map((c) => {
                const cid = c.id || c.crop_id;
                const isSelected = selectedCropId === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => {
                      setSelectedCropId(cid);
                      selectCrop(cid);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                    }`}
                  >
                    <span>🌾 {c.crop_name}</span>
                    <span className="text-[10px] opacity-80">({c.area_acres} ac)</span>
                    {isSelected && <CheckCircle2 size={12} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Model compatibility note if outside 14 species */}
          {selectedCropId !== 'none' && (() => {
            const chosen = activeCrops.find(c => (c.id === selectedCropId || c.crop_id === selectedCropId));
            const cName = chosen?.crop_name || chosen?.commodity || '';
            const isSupported = ["apple", "blueberry", "cherry", "corn", "maize", "grape", "orange", "peach", "pepper", "potato", "raspberry", "soybean", "squash", "strawberry", "tomato"]
              .some(s => cName.toLowerCase().includes(s));
            if (!isSupported && cName) {
              return (
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
                  <Info size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Model Specialization Notice:</strong> <em>{cName}</em> is outside the 14 species specialized by this ResNet50 model (Apple, Corn, Grape, Potato, Tomato, Pepper, etc.). Foliar symptom diagnosis will proceed, but symptom classification will be mapped to the closest trained phenotype.
                  </div>
                </div>
              );
            }
            return null;
          })()}
        </div>
      )}

      {/* Main Grid: Upload & Analysis Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Upload Zone (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
            <div>
              <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                <ScanLine size={18} className="text-brand-green" />
                <span>Upload Leaf Image</span>
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Upload a clear close-up photo of the affected plant leaf for ResNet50 neural classification.
              </p>
            </div>

            {/* Hidden File Input */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleInputChange}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
            />

            {/* Drag & Drop Box */}
            {!previewUrl ? (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                  isDragOver 
                    ? 'border-brand-green bg-emerald-50/50 scale-[1.01]' 
                    : 'border-gray-300 hover:border-brand-green hover:bg-gray-50/60'
                }`}
              >
                <div className="w-14 h-14 rounded-full bg-emerald-50 text-brand-green flex items-center justify-center mx-auto mb-3 shadow-2xs">
                  <Upload size={24} />
                </div>
                <h4 className="text-sm font-bold text-gray-800">
                  Click to browse or drag & drop
                </h4>
                <p className="text-xs text-gray-500 mt-1">
                  Supports JPEG, PNG, or WEBP (Max 15 MB)
                </p>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs text-brand-green font-semibold bg-emerald-50 px-3 py-1 rounded-full">
                  <Sparkles size={13} />
                  <span>224 × 224 Neural Input</span>
                </div>
              </div>
            ) : (
              /* Image Preview Card */
              <div className="space-y-3">
                <div className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-900 max-h-72 flex items-center justify-center group">
                  <img
                    src={previewUrl}
                    alt="Leaf Preview"
                    className="w-full h-64 object-contain"
                  />
                  
                  {/* Remove Button Overlay */}
                  <button
                    onClick={handleClearImage}
                    title="Remove Image"
                    className="absolute top-3 right-3 p-1.5 bg-black/70 hover:bg-red-600 text-white rounded-full transition shadow cursor-pointer"
                  >
                    <X size={16} />
                  </button>

                  <div className="absolute bottom-2 left-2 right-2 bg-black/60 backdrop-blur-xs text-white text-[11px] px-3 py-1 rounded-md truncate">
                    {selectedFile?.name || "leaf_photo.jpg"} ({((selectedFile?.size || 0) / 1024).toFixed(1)} KB)
                  </div>
                </div>

                {/* Change Button */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-2 px-3 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer text-center"
                  >
                    Change Image
                  </button>
                  <button
                    type="button"
                    onClick={handleClearImage}
                    className="py-2 px-3 border border-red-200 text-red-600 rounded-lg text-xs font-semibold hover:bg-red-50 transition cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            {/* Analyze Action Button */}
            <button
              onClick={handleAnalyze}
              disabled={!selectedFile || loading}
              className="w-full py-3.5 px-4 bg-brand-green hover:bg-emerald-700 text-white font-bold text-sm rounded-xl transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw size={18} className="animate-spin" />
                  <span>Running ResNet50 Inference...</span>
                </>
              ) : (
                <>
                  <ScanLine size={18} />
                  <span>Diagnose Leaf Disease</span>
                </>
              )}
            </button>

            {/* Sample Test Options */}
            <div className="pt-2 border-t border-gray-100">
              <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-2">
                Quick Test Samples:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleLoadSample('diseased_leaf')}
                  disabled={loading}
                  className="px-3 py-1.5 border border-amber-200 bg-amber-50/60 hover:bg-amber-100/60 text-amber-900 rounded-lg text-xs font-medium text-left truncate transition cursor-pointer"
                >
                  🍂 Test Diseased Leaf
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSample('healthy_apple')}
                  disabled={loading}
                  className="px-3 py-1.5 border border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/60 text-emerald-900 rounded-lg text-xs font-medium text-left truncate transition cursor-pointer"
                >
                  🍃 Test Healthy Leaf
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Prediction Results (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          
          {loading ? (
            /* Shimmer Loading Skeleton */
            <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm space-y-6 animate-pulse">
              <div className="h-6 bg-gray-200 rounded w-1/3"></div>
              <div className="h-28 bg-emerald-50 rounded-xl"></div>
              <div className="space-y-3">
                <div className="h-4 bg-gray-100 rounded w-full"></div>
                <div className="h-4 bg-gray-100 rounded w-5/6"></div>
                <div className="h-4 bg-gray-100 rounded w-4/6"></div>
              </div>
            </div>
          ) : result ? (
            /* Analysis Result Card */
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-6">
              
              {/* Header Status Hero */}
              <div className={`p-5 rounded-2xl border ${
                result.status === 'Healthy'
                  ? 'bg-gradient-to-br from-emerald-50 to-green-50 border-emerald-200'
                  : 'bg-gradient-to-br from-red-50 to-rose-50 border-red-200'
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                      result.status === 'Healthy'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-red-600 text-white shadow-xs'
                    }`}>
                      {result.status === 'Healthy' ? <ShieldCheck size={28} /> : <Bug size={28} />}
                    </div>
                    <div>
                      <span className={`text-[11px] font-bold uppercase tracking-wider ${
                        result.status === 'Healthy' ? 'text-emerald-800' : 'text-red-800'
                      }`}>
                        Diagnosis Status: {result.status}
                      </span>
                      <h3 className="text-2xl font-black text-gray-900 leading-tight">
                        {result.disease}
                      </h3>
                      <p className="text-xs text-gray-600 font-medium">
                        Plant Host: <span className="font-bold text-gray-800">{result.crop}</span>
                        {result.crop_name && (
                          <span className="ml-2 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            🌾 Farm Plot: {result.crop_name}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Confidence Badge */}
                  <div className="text-right sm:text-right shrink-0 bg-white/80 backdrop-blur-xs p-3 rounded-xl border border-gray-200/80">
                    <span className="text-[10px] font-bold uppercase text-gray-500 block">Model Confidence</span>
                    <span className="text-2xl font-black text-gray-900">{result.confidence}%</span>
                  </div>
                </div>

                {/* Softmax Disclaimer */}
                <p className="text-[10px] text-gray-500 mt-3 pt-2 border-t border-gray-200/50 italic">
                  * {result.disclaimer}
                </p>
              </div>

              {/* Model Specialization / Compatibility Note */}
              {result.model_compatibility_note && (
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 space-y-1">
                  <div className="flex items-center gap-2 font-bold text-blue-950">
                    <Info size={16} className="text-blue-600" />
                    <span>Cross-Species Compatibility Note</span>
                  </div>
                  <p>{result.model_compatibility_note}</p>
                </div>
              )}

              {/* Uncertainty Warning if Confidence < 45% */}
              {result.is_uncertain && (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-amber-950">
                    <AlertTriangle size={16} className="text-amber-600" />
                    <span>Uncertain Leaf Classification</span>
                  </div>
                  <p>{result.uncertainty_reason}</p>
                </div>
              )}

              {/* Top 3 Predictions Progress Bars */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={14} className="text-brand-green" />
                  <span>Top Candidate Class Probabilities</span>
                </h4>

                <div className="space-y-2">
                  {result.top_predictions?.map((pred, i) => (
                    <div key={i} className="p-3 bg-gray-50/80 rounded-xl border border-gray-100 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between font-semibold">
                        <span className="text-gray-800">
                          #{pred.rank}. {pred.crop} — <span className="font-bold">{pred.disease}</span>
                        </span>
                        <span className="font-black text-gray-900">{pred.confidence}%</span>
                      </div>
                      
                      {/* Bar */}
                      <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-500 ${
                            pred.status === 'Healthy' ? 'bg-brand-green' : 'bg-red-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(2, pred.confidence))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Agronomic Treatment Advice (if diseased) */}
              {result.treatment && (
                <div className="bg-emerald-50/40 rounded-xl border border-emerald-100 p-5 space-y-4">
                  <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-brand-green" />
                    <span>Agronomic Management & Field Treatment</span>
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 bg-white rounded-lg border border-emerald-100 space-y-1">
                      <span className="text-[10px] font-bold text-brand-green uppercase tracking-wide block">
                        🌿 Organic Control
                      </span>
                      <p className="text-gray-700 text-[11px] leading-relaxed">
                        {result.treatment.organic}
                      </p>
                    </div>

                    <div className="p-3 bg-white rounded-lg border border-emerald-100 space-y-1">
                      <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wide block">
                        🧪 Chemical Action
                      </span>
                      <p className="text-gray-700 text-[11px] leading-relaxed">
                        {result.treatment.chemical}
                      </p>
                    </div>

                    <div className="p-3 bg-white rounded-lg border border-emerald-100 space-y-1">
                      <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wide block">
                        🛡️ Field Prevention
                      </span>
                      <p className="text-gray-700 text-[11px] leading-relaxed">
                        {result.treatment.prevention}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Diagnostic Metadata Footer */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-gray-400 pt-2 border-t border-gray-100">
                <span>Model: {result.model}</span>
                <span>Diagnosis Time: {new Date(result.timestamp).toLocaleTimeString()}</span>
              </div>
            </div>
          ) : (
            /* Standby Empty State */
            <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-12 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-brand-green flex items-center justify-center mx-auto shadow-2xs">
                <ScanLine size={32} />
              </div>
              <h4 className="text-base font-bold text-gray-800">Awaiting Crop Leaf Image</h4>
              <p className="text-xs text-gray-500 max-w-md mx-auto leading-relaxed">
                Upload or drop a clear photograph of a plant leaf on the left, then click <strong>Diagnose Leaf Disease</strong> to run real-time ResNet50 neural pathology detection.
              </p>
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
