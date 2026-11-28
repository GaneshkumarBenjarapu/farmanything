import React, { useState, useMemo } from 'react';
import { 
  Leaf, Plus, Search, Filter, Calendar, Layers, 
  Trash2, Edit3, ArrowRight, CheckCircle2, TrendingUp, 
  Clock, X, AlertCircle, DollarSign, History, ShieldAlert,
  ChevronRight, Award, Check
} from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';
import api from '../utils/api';

// 7 Growth Stages as required
const GROWTH_STAGES = [
  'Sowing',
  'Germination',
  'Vegetative Growth',
  'Flowering',
  'Fruiting / Grain Formation',
  'Maturity',
  'Harvest Ready'
];

const COMMODITIES = [
  'Wheat',
  'Mustard',
  'Rice',
  'Cotton',
  'Maize',
  'Gram',
  'Tomato',
  'Potato',
  'Sugarcane',
  'Soybean',
  'Onion',
  'Groundnut',
  'Other'
];

const SEASONS = ['Kharif', 'Rabi', 'Zaid', 'Other'];

export default function CropManagement() {
  const { 
    crops, 
    activeCrops, 
    harvestedCrops, 
    addCrop, 
    updateCrop, 
    harvestCrop, 
    deleteCrop, 
    language,
    selectCrop,
    activeCropId
  } = useGlobal();

  // Active Tab: 'active' or 'harvested'
  const [activeTab, setActiveTab] = useState('active');

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [seasonFilter, setSeasonFilter] = useState('all');
  const [commodityFilter, setCommodityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('date-desc');

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isHarvestModalOpen, setIsHarvestModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  // Selected Crop for Edit / Harvest / History
  const [targetCrop, setTargetCrop] = useState(null);
  const [cropHistoryData, setCropHistoryData] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Notifications
  const [successBanner, setSuccessBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  // Form Loading states
  const [submitting, setSubmitting] = useState(false);

  // Add / Edit Form State
  const defaultCropForm = {
    crop_name: '',
    commodity: 'Wheat',
    variety: '',
    area: 2.0,
    area_unit: 'Acres',
    season: 'Rabi',
    sowing_date: new Date().toISOString().split('T')[0],
    expected_harvest_date: '',
    current_stage: 'Sowing',
    soil_type: 'Loamy',
    nitrogen: 40,
    phosphorus: 20,
    potassium: 20,
    ph: 6.5,
    moisture: 30
  };

  const [cropFormData, setCropFormData] = useState(defaultCropForm);

  // Harvest Form State
  const [harvestFormData, setHarvestFormData] = useState({
    actual_harvest_date: new Date().toISOString().split('T')[0],
    yield_quintals: 35.0,
    selling_price_per_quintal: 2450.0
  });

  // Calculate projected revenue for Harvest Modal
  const calculatedHarvestRevenue = useMemo(() => {
    const yieldQ = parseFloat(harvestFormData.yield_quintals) || 0;
    const priceQ = parseFloat(harvestFormData.selling_price_per_quintal) || 0;
    return Math.round(yieldQ * priceQ);
  }, [harvestFormData.yield_quintals, harvestFormData.selling_price_per_quintal]);

  // Summary Metrics
  const summaryMetrics = useMemo(() => {
    const totalActiveAcres = activeCrops.reduce((acc, c) => acc + (parseFloat(c.area_acres) || parseFloat(c.area) || 0), 0);
    const totalHarvestedAcres = harvestedCrops.reduce((acc, c) => acc + (parseFloat(c.area_acres) || parseFloat(c.area) || 0), 0);
    const totalYieldQuintals = harvestedCrops.reduce((acc, c) => acc + (parseFloat(c.harvest?.yield_quintals) || 0), 0);
    const totalGrossRevenue = harvestedCrops.reduce((acc, c) => acc + (parseFloat(c.harvest?.total_revenue) || 0), 0);

    return {
      totalActiveCrops: activeCrops.length,
      totalActiveAcres: totalActiveAcres.toFixed(1),
      totalHarvestedCrops: harvestedCrops.length,
      totalHarvestedAcres: totalHarvestedAcres.toFixed(1),
      totalYieldQuintals: totalYieldQuintals.toFixed(1),
      totalGrossRevenue: totalGrossRevenue.toLocaleString('en-IN')
    };
  }, [activeCrops, harvestedCrops]);

  // Filtered Active Crops
  const filteredActiveCrops = useMemo(() => {
    return activeCrops
      .filter(c => {
        const nameMatch = (c.crop_name || c.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (c.commodity || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (c.variety || '').toLowerCase().includes(searchQuery.toLowerCase());
        const seasonMatch = seasonFilter === 'all' || c.season === seasonFilter;
        const commMatch = commodityFilter === 'all' || c.commodity === commodityFilter;
        return nameMatch && seasonMatch && commMatch;
      })
      .sort((a, b) => {
        if (sortBy === 'date-desc') return new Date(b.sowing_date || 0) - new Date(a.sowing_date || 0);
        if (sortBy === 'date-asc') return new Date(a.sowing_date || 0) - new Date(b.sowing_date || 0);
        if (sortBy === 'area-desc') return (b.area_acres || b.area || 0) - (a.area_acres || a.area || 0);
        if (sortBy === 'name') return (a.crop_name || a.name || '').localeCompare(b.crop_name || b.name || '');
        return 0;
      });
  }, [activeCrops, searchQuery, seasonFilter, commodityFilter, sortBy]);

  // Filtered Harvested Crops
  const filteredHarvestedCrops = useMemo(() => {
    return harvestedCrops.filter(c => {
      const nameMatch = (c.crop_name || c.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (c.commodity || '').toLowerCase().includes(searchQuery.toLowerCase());
      const seasonMatch = seasonFilter === 'all' || c.season === seasonFilter;
      return nameMatch && seasonMatch;
    });
  }, [harvestedCrops, searchQuery, seasonFilter]);

  // Modal Handlers
  const handleOpenAddModal = () => {
    setCropFormData(defaultCropForm);
    setErrorBanner('');
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (crop) => {
    setTargetCrop(crop);
    setCropFormData({
      crop_name: crop.crop_name || crop.name || '',
      commodity: crop.commodity || 'Wheat',
      variety: crop.variety || '',
      area: crop.area || crop.area_acres || 1.0,
      area_unit: crop.area_unit || 'Acres',
      season: crop.season || 'Rabi',
      sowing_date: crop.sowing_date || new Date().toISOString().split('T')[0],
      expected_harvest_date: crop.expected_harvest_date || '',
      current_stage: crop.current_stage || crop.stage || 'Sowing',
      soil_type: crop.soil_type || 'Loamy',
      nitrogen: crop.nitrogen ?? 40,
      phosphorus: crop.phosphorus ?? 20,
      potassium: crop.potassium ?? 20,
      ph: crop.ph ?? 6.5,
      moisture: crop.moisture ?? 30
    });
    setErrorBanner('');
    setIsEditModalOpen(true);
  };

  const handleOpenHarvestModal = (crop) => {
    setTargetCrop(crop);
    setHarvestFormData({
      actual_harvest_date: new Date().toISOString().split('T')[0],
      yield_quintals: 30.0,
      selling_price_per_quintal: 2500.0
    });
    setErrorBanner('');
    setIsHarvestModalOpen(true);
  };

  const handleOpenHistoryModal = async (crop) => {
    setTargetCrop(crop);
    setCropHistoryData(null);
    setHistoryLoading(true);
    setIsHistoryModalOpen(true);
    try {
      const cropId = crop.crop_id || crop.id;
      const res = await api.get(`/farmer/crops/${cropId}/history`);
      if (res.data) {
        setCropHistoryData(res.data);
      }
    } catch (err) {
      console.error("Error loading crop history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Form Submissions
  const handleAddCropSubmit = async (e) => {
    e.preventDefault();
    setErrorBanner('');

    // Validations
    if (!cropFormData.crop_name.trim()) {
      setErrorBanner('Crop Name is required.');
      return;
    }

    if (parseFloat(cropFormData.area) <= 0) {
      setErrorBanner('Cultivated Area must be greater than zero.');
      return;
    }

    if (cropFormData.expected_harvest_date && cropFormData.sowing_date) {
      if (new Date(cropFormData.expected_harvest_date) < new Date(cropFormData.sowing_date)) {
        setErrorBanner('Expected Harvest Date cannot precede the Sowing Date.');
        return;
      }
    }

    setSubmitting(true);
    const res = await addCrop(cropFormData);
    setSubmitting(false);

    if (res.success) {
      setIsAddModalOpen(false);
      setSuccessBanner(`Successfully added ${cropFormData.crop_name} to your farm portfolio!`);
      setTimeout(() => setSuccessBanner(''), 4000);
    } else {
      setErrorBanner(res.error || 'Failed to add crop.');
    }
  };

  const handleEditCropSubmit = async (e) => {
    e.preventDefault();
    if (!targetCrop) return;
    setErrorBanner('');

    if (!cropFormData.crop_name.trim()) {
      setErrorBanner('Crop Name is required.');
      return;
    }

    if (parseFloat(cropFormData.area) <= 0) {
      setErrorBanner('Area must be greater than zero.');
      return;
    }

    if (cropFormData.expected_harvest_date && cropFormData.sowing_date) {
      if (new Date(cropFormData.expected_harvest_date) < new Date(cropFormData.sowing_date)) {
        setErrorBanner('Expected Harvest Date cannot precede Sowing Date.');
        return;
      }
    }

    setSubmitting(true);
    const cropId = targetCrop.crop_id || targetCrop.id;
    const res = await updateCrop(cropId, cropFormData);
    setSubmitting(false);

    if (res.success) {
      setIsEditModalOpen(false);
      setSuccessBanner(`Updated ${cropFormData.crop_name} details successfully.`);
      setTimeout(() => setSuccessBanner(''), 4000);
    } else {
      setErrorBanner(res.error || 'Failed to update crop.');
    }
  };

  const handleHarvestSubmit = async (e) => {
    e.preventDefault();
    if (!targetCrop) return;
    setErrorBanner('');

    const yieldVal = parseFloat(harvestFormData.yield_quintals);
    const priceVal = parseFloat(harvestFormData.selling_price_per_quintal);

    if (isNaN(yieldVal) || yieldVal <= 0) {
      setErrorBanner('Yield in quintals must be greater than zero.');
      return;
    }

    if (isNaN(priceVal) || priceVal <= 0) {
      setErrorBanner('Selling price per quintal must be greater than zero.');
      return;
    }

    setSubmitting(true);
    const cropId = targetCrop.crop_id || targetCrop.id;
    const res = await harvestCrop(cropId, {
      actual_harvest_date: harvestFormData.actual_harvest_date,
      yield_quintals: yieldVal,
      selling_price_per_quintal: priceVal
    });
    setSubmitting(false);

    if (res.success) {
      setIsHarvestModalOpen(false);
      setActiveTab('harvested'); // Switch to Past Harvests to see the newly harvested crop
      setSuccessBanner(`Harvest recorded! Total gross revenue: ₹${calculatedHarvestRevenue.toLocaleString('en-IN')}`);
      setTimeout(() => setSuccessBanner(''), 5000);
    } else {
      setErrorBanner(res.error || 'Failed to record crop harvest.');
    }
  };

  // Quick Growth Stage Advance
  const handleStageSelect = async (crop, newStage) => {
    const cropId = crop.crop_id || crop.id;
    const res = await updateCrop(cropId, { current_stage: newStage });
    if (res.success) {
      setSuccessBanner(`Growth stage for ${crop.crop_name || crop.name} updated to "${newStage}".`);
      setTimeout(() => setSuccessBanner(''), 3000);
    }
  };

  const handleDeleteCropConfirm = async (crop) => {
    const cropId = crop.crop_id || crop.id;
    if (window.confirm(`Are you sure you want to remove and archive ${crop.crop_name || crop.name}?`)) {
      const res = await deleteCrop(cropId);
      if (res.success) {
        setSuccessBanner(`Crop archived successfully.`);
        setTimeout(() => setSuccessBanner(''), 3000);
      }
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      
      {/* Top Header & Quick Action */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-gray-900">Multi-Crop Management System</h1>
              <span className="bg-emerald-100 text-brand-green text-xs font-bold px-2.5 py-0.5 rounded-full">
                {activeCrops.length} Active Field Plots
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              End-to-end lifecycle tracking from sowing to harvest with gross revenue realization
            </p>
          </div>

          <button
            onClick={handleOpenAddModal}
            className="bg-brand-green hover:bg-[#008f5a] text-white text-xs font-bold py-2.5 px-4 rounded-xl flex items-center gap-2 shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus size={16} />
            <span>Register New Crop</span>
          </button>
        </div>

        {/* Top Summary Metrics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-5 border-t border-gray-100 text-xs">
          <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-100">
            <span className="text-gray-500 font-semibold block text-[11px] uppercase tracking-wider">Active Plots</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-extrabold text-brand-green">{summaryMetrics.totalActiveCrops}</span>
              <span className="text-gray-500 text-[11px]">Crops</span>
            </div>
            <span className="text-[10px] text-emerald-800 font-medium">Cultivating {summaryMetrics.totalActiveAcres} Acres</span>
          </div>

          <div className="bg-blue-50/60 p-3.5 rounded-xl border border-blue-100">
            <span className="text-gray-500 font-semibold block text-[11px] uppercase tracking-wider">Harvest Records</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-extrabold text-blue-700">{summaryMetrics.totalHarvestedCrops}</span>
              <span className="text-gray-500 text-[11px]">Harvests</span>
            </div>
            <span className="text-[10px] text-blue-800 font-medium">{summaryMetrics.totalHarvestedAcres} Acres Completed</span>
          </div>

          <div className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-100">
            <span className="text-gray-500 font-semibold block text-[11px] uppercase tracking-wider">Total Yield Recorded</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-extrabold text-amber-700">{summaryMetrics.totalYieldQuintals}</span>
              <span className="text-gray-500 text-[11px]">Quintals</span>
            </div>
            <span className="text-[10px] text-amber-800 font-medium">Historical production</span>
          </div>

          <div className="bg-gray-50 p-3.5 rounded-xl border border-gray-200">
            <span className="text-gray-500 font-semibold block text-[11px] uppercase tracking-wider">Total Gross Revenue</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-extrabold text-gray-900">₹{summaryMetrics.totalGrossRevenue}</span>
            </div>
            <span className="text-[10px] text-gray-500 font-medium">Yield × Price (Gross INR)</span>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {successBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm flex items-center gap-2">
          <CheckCircle2 size={18} className="text-brand-green shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {errorBanner && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle size={18} className="text-red-600 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Section Tabs: Active Crops vs Past Harvests */}
      <div className="flex items-center gap-2 border-b border-gray-200 pb-1">
        <button
          onClick={() => setActiveTab('active')}
          className={`px-4 py-2.5 text-xs font-bold rounded-lg flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'active'
              ? 'bg-brand-green text-white shadow-xs'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Leaf size={15} />
          <span>Active Crops ({activeCrops.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('harvested')}
          className={`px-4 py-2.5 text-xs font-bold rounded-lg flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'harvested'
              ? 'bg-brand-green text-white shadow-xs'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Award size={15} />
          <span>Past Harvests ({harvestedCrops.length})</span>
        </button>
      </div>

      {/* TAB 1: ACTIVE CROPS SECTION */}
      {activeTab === 'active' && (
        <div className="space-y-4">
          
          {/* Filters & Search Toolbar */}
          <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
            <div className="relative w-full md:w-72">
              <Search size={15} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                type="text"
                placeholder="Search by crop, variety, or commodity..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              {/* Season Filter */}
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-lg shrink-0">
                <span className="text-gray-500 font-semibold">Season:</span>
                <select
                  value={seasonFilter}
                  onChange={(e) => setSeasonFilter(e.target.value)}
                  className="bg-transparent font-bold text-gray-800 border-none focus:outline-none cursor-pointer"
                >
                  <option value="all">All Seasons</option>
                  {SEASONS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              {/* Commodity Filter */}
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-lg shrink-0">
                <span className="text-gray-500 font-semibold">Commodity:</span>
                <select
                  value={commodityFilter}
                  onChange={(e) => setCommodityFilter(e.target.value)}
                  className="bg-transparent font-bold text-gray-800 border-none focus:outline-none cursor-pointer"
                >
                  <option value="all">All Commodities</option>
                  {COMMODITIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {/* Sort By */}
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-lg shrink-0">
                <span className="text-gray-500 font-semibold">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-transparent font-bold text-gray-800 border-none focus:outline-none cursor-pointer"
                >
                  <option value="date-desc">Newest Sown</option>
                  <option value="date-asc">Oldest Sown</option>
                  <option value="area-desc">Largest Plot Area</option>
                  <option value="name">Name (A-Z)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Active Crops List / Grid */}
          {filteredActiveCrops.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-12 text-center">
              <Leaf size={48} className="text-gray-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-gray-700">No active crops match your criteria</h3>
              <p className="text-xs text-gray-500 mt-1 mb-4">
                {activeCrops.length === 0 
                  ? "You don't have any active crops registered on your farm yet." 
                  : "Try clearing your search or season filters."}
              </p>
              {activeCrops.length === 0 && (
                <button
                  onClick={handleOpenAddModal}
                  className="bg-brand-green hover:bg-[#008f5a] text-white text-xs font-bold py-2 px-4 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus size={15} />
                  <span>Register First Crop</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5">
              {filteredActiveCrops.map((crop) => {
                const cropId = crop.crop_id || crop.id;
                const cropName = crop.crop_name || crop.name;
                const currentStage = crop.current_stage || crop.stage || 'Sowing';
                const currentStageIdx = GROWTH_STAGES.indexOf(currentStage);

                return (
                  <div 
                    key={cropId} 
                    className="bg-white rounded-2xl border border-gray-200 shadow-xs hover:border-brand-green transition-all p-5 space-y-4"
                  >
                    {/* Card Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-extrabold text-gray-900 text-base">{cropName}</h3>
                          <span className="bg-emerald-50 text-brand-green border border-emerald-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                            {crop.season || 'Rabi'}
                          </span>
                          {crop.variety && (
                            <span className="bg-gray-100 text-gray-600 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                              Var: {crop.variety}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Commodity: <strong className="text-gray-800">{crop.commodity}</strong> • Plot Area: <strong className="text-gray-800">{crop.area} {crop.area_unit || 'Acres'}</strong> {crop.area_unit === 'Hectares' && `(${(crop.area * 2.47105).toFixed(2)} Acres)`}
                        </p>
                      </div>

                      {/* Card Action Buttons */}
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          onClick={() => handleOpenHarvestModal(crop)}
                          className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                        >
                          <DollarSign size={14} />
                          <span>Harvest Crop</span>
                        </button>

                        <button
                          onClick={() => handleOpenHistoryModal(crop)}
                          title="View Lifecycle & Disease History"
                          className="text-gray-600 hover:text-brand-green border border-gray-200 p-1.5 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                        >
                          <History size={16} />
                        </button>

                        <button
                          onClick={() => handleOpenEditModal(crop)}
                          title="Edit Crop"
                          className="text-gray-600 hover:text-blue-600 border border-gray-200 p-1.5 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                        >
                          <Edit3 size={16} />
                        </button>

                        <button
                          onClick={() => handleDeleteCropConfirm(crop)}
                          title="Archive Crop"
                          className="text-gray-400 hover:text-red-600 border border-gray-200 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Timeline & Growth Stage Stepper */}
                    <div className="bg-gray-50/70 p-4 rounded-xl border border-gray-100 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-gray-600 gap-2">
                        <div className="flex items-center gap-4">
                          <span className="flex items-center gap-1">
                            <Calendar size={13} className="text-gray-400" />
                            <span>Sown: <strong>{crop.sowing_date || 'N/A'}</strong></span>
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock size={13} className="text-gray-400" />
                            <span>Expected Harvest: <strong>{crop.expected_harvest_date || 'Flexible'}</strong></span>
                          </span>
                        </div>

                        {/* Stage Selector Dropdown */}
                        <div className="flex items-center gap-1.5 self-start sm:self-auto">
                          <span className="font-semibold text-gray-500 text-[11px]">Current Stage:</span>
                          <select
                            value={currentStage}
                            onChange={(e) => handleStageSelect(crop, e.target.value)}
                            className="bg-white border border-gray-200 text-xs font-bold text-brand-green rounded px-2 py-1 focus:outline-none focus:border-brand-green cursor-pointer"
                          >
                            {GROWTH_STAGES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Visual Growth-Stage Stepper (7 Stages) */}
                      <div className="pt-2">
                        <div className="flex items-center justify-between relative">
                          {/* Connecting Bar */}
                          <div className="absolute top-3 left-4 right-4 h-0.5 bg-gray-200 -z-0"></div>
                          <div 
                            className="absolute top-3 left-4 h-0.5 bg-brand-green transition-all -z-0"
                            style={{ 
                              width: `${(Math.max(0, currentStageIdx) / (GROWTH_STAGES.length - 1)) * 96}%` 
                            }}
                          ></div>

                          {GROWTH_STAGES.map((st, idx) => {
                            const isPassed = idx < currentStageIdx;
                            const isCurrent = idx === currentStageIdx;
                            return (
                              <button
                                key={st}
                                onClick={() => handleStageSelect(crop, st)}
                                title={`Set growth stage to ${st}`}
                                className="flex flex-col items-center group cursor-pointer relative z-10"
                              >
                                <div 
                                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                                    isCurrent 
                                      ? 'bg-brand-green text-white ring-4 ring-emerald-100 scale-110' 
                                      : isPassed 
                                        ? 'bg-emerald-600 text-white' 
                                        : 'bg-white border-2 border-gray-300 text-gray-400 group-hover:border-gray-400'
                                  }`}
                                >
                                  {isPassed ? <Check size={12} /> : idx + 1}
                                </div>
                                <span className={`text-[10px] mt-1.5 hidden md:block max-w-[70px] text-center leading-tight transition-colors ${
                                  isCurrent ? 'font-bold text-brand-green' : 'text-gray-400'
                                }`}>
                                  {st}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Plot Soil Health Mini Indicators */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] pt-1">
                      <div className="bg-gray-50 px-2.5 py-1.5 rounded border border-gray-100">
                        <span className="text-gray-400 block text-[9px] uppercase font-bold">Soil Type</span>
                        <strong className="text-gray-700">{crop.soil_type || 'Loamy'}</strong>
                      </div>
                      <div className="bg-gray-50 px-2.5 py-1.5 rounded border border-gray-100">
                        <span className="text-gray-400 block text-[9px] uppercase font-bold">Nitrogen (N)</span>
                        <strong className="text-emerald-700">{crop.nitrogen ?? 40} kg/ha</strong>
                      </div>
                      <div className="bg-gray-50 px-2.5 py-1.5 rounded border border-gray-100">
                        <span className="text-gray-400 block text-[9px] uppercase font-bold">Phosphorus (P)</span>
                        <strong className="text-blue-700">{crop.phosphorus ?? 20} kg/ha</strong>
                      </div>
                      <div className="bg-gray-50 px-2.5 py-1.5 rounded border border-gray-100">
                        <span className="text-gray-400 block text-[9px] uppercase font-bold">Potassium (K)</span>
                        <strong className="text-amber-700">{crop.potassium ?? 20} kg/ha</strong>
                      </div>
                      <div className="bg-gray-50 px-2.5 py-1.5 rounded border border-gray-100">
                        <span className="text-gray-400 block text-[9px] uppercase font-bold">pH & Moisture</span>
                        <strong className="text-gray-700">{crop.ph ?? 6.5} pH • {crop.moisture ?? 30}%</strong>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* TAB 2: PAST HARVESTS SECTION */}
      {activeTab === 'harvested' && (
        <div className="space-y-4">
          
          {/* Important Accounting Notice (As Specified) */}
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 text-xs flex items-start gap-3">
            <DollarSign size={18} className="text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold uppercase tracking-wider block">Gross Revenue Accounting Note</span>
              <p className="mt-0.5 text-amber-800 leading-relaxed">
                Total Revenue is calculated as <strong>Yield (Quintals) × Selling Price per Quintal</strong> (Gross Realization). Net profit is not computed because individual agricultural operational expenses (seeds, fertilizer inputs, labor) are not collected.
              </p>
            </div>
          </div>

          {filteredHarvestedCrops.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-12 text-center">
              <Award size={48} className="text-gray-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-gray-700">No harvested crops recorded yet</h3>
              <p className="text-xs text-gray-500 mt-1">
                When you harvest an active crop, its yield and gross revenue will appear here in your permanent farm ledger.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Crop & Commodity</th>
                      <th className="py-3 px-4">Season & Area</th>
                      <th className="py-3 px-4">Sown Date</th>
                      <th className="py-3 px-4">Harvest Date</th>
                      <th className="py-3 px-4">Yield (Quintals)</th>
                      <th className="py-3 px-4">Price / Quintal</th>
                      <th className="py-3 px-4">Gross Revenue</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredHarvestedCrops.map((c) => {
                      const harvest = c.harvest || {};
                      const cropId = c.crop_id || c.id;
                      return (
                        <tr key={cropId} className="hover:bg-gray-50/60 transition-colors">
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-gray-900 block">{c.crop_name || c.name}</span>
                            <span className="text-[11px] text-gray-500">{c.commodity} {c.variety && `• ${c.variety}`}</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-gray-800 block">{c.season || 'Rabi'}</span>
                            <span className="text-[11px] text-gray-500">{c.area} {c.area_unit || 'Acres'}</span>
                          </td>
                          <td className="py-3.5 px-4 text-gray-600">{c.sowing_date || 'N/A'}</td>
                          <td className="py-3.5 px-4 font-semibold text-gray-900">{harvest.actual_harvest_date || c.actual_harvest_date || 'N/A'}</td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                              {harvest.yield_quintals} Q
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-gray-800">
                            ₹{harvest.selling_price_per_quintal?.toLocaleString('en-IN')} / Q
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-extrabold text-brand-green bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              ₹{harvest.total_revenue?.toLocaleString('en-IN')}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => handleOpenHistoryModal(c)}
                              className="text-brand-green hover:underline font-bold text-xs cursor-pointer"
                            >
                              History & Diagnostics →
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 1: ADD NEW CROP                                     */}
      {/* ======================================================== */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-100 text-brand-green rounded-lg">
                  <Plus size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Register New Field Crop</h3>
                  <p className="text-xs text-gray-500">Track cultivation parameters and growth stages</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1 rounded"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddCropSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 uppercase mb-1">
                  Crop / Plot Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. North Plot Mustard, Block B Basmati"
                  value={cropFormData.crop_name}
                  onChange={(e) => setCropFormData({ ...cropFormData, crop_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Commodity <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={cropFormData.commodity}
                    onChange={(e) => setCropFormData({ ...cropFormData, commodity: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green bg-white"
                  >
                    {COMMODITIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Variety / Hybrid
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. HD-3086, Pusa 1121"
                    value={cropFormData.variety}
                    onChange={(e) => setCropFormData({ ...cropFormData, variety: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Cultivated Area <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={cropFormData.area}
                    onChange={(e) => setCropFormData({ ...cropFormData, area: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Area Unit
                  </label>
                  <select
                    value={cropFormData.area_unit}
                    onChange={(e) => setCropFormData({ ...cropFormData, area_unit: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green bg-white"
                  >
                    <option value="Acres">Acres (एकड़)</option>
                    <option value="Hectares">Hectares (हेक्टेयर)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">Season</label>
                  <select
                    value={cropFormData.season}
                    onChange={(e) => setCropFormData({ ...cropFormData, season: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green bg-white"
                  >
                    {SEASONS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">Sowing Date</label>
                  <input
                    type="date"
                    required
                    value={cropFormData.sowing_date}
                    onChange={(e) => setCropFormData({ ...cropFormData, sowing_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">Expected Harvest</label>
                  <input
                    type="date"
                    value={cropFormData.expected_harvest_date}
                    onChange={(e) => setCropFormData({ ...cropFormData, expected_harvest_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 uppercase mb-1">Growth Stage</label>
                <select
                  value={cropFormData.current_stage}
                  onChange={(e) => setCropFormData({ ...cropFormData, current_stage: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green bg-white"
                >
                  {GROWTH_STAGES.map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>

              {/* Soil Telemetry */}
              <div className="pt-3 border-t border-gray-100">
                <span className="block font-bold text-gray-500 uppercase tracking-wider mb-2">Plot Soil & Nutrients</span>
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-gray-600 mb-0.5">N (kg/ha)</label>
                    <input
                      type="number"
                      value={cropFormData.nitrogen}
                      onChange={(e) => setCropFormData({ ...cropFormData, nitrogen: parseFloat(e.target.value) || 0 })}
                      className="w-full p-1.5 border border-gray-200 rounded text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-0.5">P (kg/ha)</label>
                    <input
                      type="number"
                      value={cropFormData.phosphorus}
                      onChange={(e) => setCropFormData({ ...cropFormData, phosphorus: parseFloat(e.target.value) || 0 })}
                      className="w-full p-1.5 border border-gray-200 rounded text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-0.5">K (kg/ha)</label>
                    <input
                      type="number"
                      value={cropFormData.potassium}
                      onChange={(e) => setCropFormData({ ...cropFormData, potassium: parseFloat(e.target.value) || 0 })}
                      className="w-full p-1.5 border border-gray-200 rounded text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-0.5">pH</label>
                    <input
                      type="number"
                      step="0.1"
                      value={cropFormData.ph}
                      onChange={(e) => setCropFormData({ ...cropFormData, ph: parseFloat(e.target.value) || 6.5 })}
                      className="w-full p-1.5 border border-gray-200 rounded text-center"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 py-2 font-bold border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 font-bold bg-brand-green hover:bg-[#008f5a] text-white rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'Adding...' : 'Save & Track Plot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: EDIT CROP                                        */}
      {/* ======================================================== */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                  <Edit3 size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Edit Crop Details</h3>
                  <p className="text-xs text-gray-500">Update parameters for {cropFormData.crop_name}</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1 rounded"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditCropSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 uppercase mb-1">Crop Name</label>
                <input
                  type="text"
                  required
                  value={cropFormData.crop_name}
                  onChange={(e) => setCropFormData({ ...cropFormData, crop_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">Variety</label>
                  <input
                    type="text"
                    value={cropFormData.variety}
                    onChange={(e) => setCropFormData({ ...cropFormData, variety: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">Cultivated Area</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={cropFormData.area}
                    onChange={(e) => setCropFormData({ ...cropFormData, area: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">Growth Stage</label>
                  <select
                    value={cropFormData.current_stage}
                    onChange={(e) => setCropFormData({ ...cropFormData, current_stage: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green bg-white"
                  >
                    {GROWTH_STAGES.map(st => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">Expected Harvest Date</label>
                  <input
                    type="date"
                    value={cropFormData.expected_harvest_date}
                    onChange={(e) => setCropFormData({ ...cropFormData, expected_harvest_date: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="flex-1 py-2 font-bold border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 font-bold bg-brand-green hover:bg-[#008f5a] text-white rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: RECORD HARVEST                                   */}
      {/* ======================================================== */}
      {isHarvestModalOpen && targetCrop && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-amber-100 text-amber-800 rounded-lg">
                  <Award size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Record Harvest & Gross Revenue</h3>
                  <p className="text-xs text-gray-500">
                    Harvesting {targetCrop.crop_name || targetCrop.name} ({targetCrop.area} {targetCrop.area_unit || 'Acres'})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsHarvestModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1 rounded"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleHarvestSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 uppercase mb-1">
                  Actual Harvest Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={harvestFormData.actual_harvest_date}
                  onChange={(e) => setHarvestFormData({ ...harvestFormData, actual_harvest_date: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Yield Harvested (Quintals) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={harvestFormData.yield_quintals}
                    onChange={(e) => setHarvestFormData({ ...harvestFormData, yield_quintals: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green font-bold text-gray-900"
                  />
                  <span className="text-[10px] text-gray-400 mt-0.5 block">1 Quintal = 100 kg</span>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Selling Price (₹ per Quintal) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    required
                    value={harvestFormData.selling_price_per_quintal}
                    onChange={(e) => setHarvestFormData({ ...harvestFormData, selling_price_per_quintal: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-brand-green font-bold text-gray-900"
                  />
                  <span className="text-[10px] text-gray-400 mt-0.5 block">APMC or Farmgate price</span>
                </div>
              </div>

              {/* Dynamic Live Gross Revenue Calculation Banner (As Specified) */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                  Calculated Gross Revenue Preview
                </span>
                <div className="text-xl font-extrabold text-brand-green mt-1">
                  ₹{calculatedHarvestRevenue.toLocaleString('en-IN')}
                </div>
                <p className="text-[11px] text-emerald-700 mt-0.5 font-medium">
                  Formula: {harvestFormData.yield_quintals} quintals × ₹{harvestFormData.selling_price_per_quintal?.toLocaleString('en-IN')} = ₹{calculatedHarvestRevenue.toLocaleString('en-IN')}
                </p>
                <span className="text-[10px] text-gray-500 block mt-1">
                  *Gross revenue realized before input cost deductions.
                </span>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsHarvestModalOpen(false)}
                  className="flex-1 py-2 font-bold border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 font-bold bg-amber-500 hover:bg-amber-600 text-white rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'Recording Harvest...' : 'Confirm & Archive Harvest'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 4: CROP LIFECYCLE & DIAGNOSTICS HISTORY             */}
      {/* ======================================================== */}
      {isHistoryModalOpen && targetCrop && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-100 text-brand-green rounded-lg">
                  <History size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Crop Lifecycle & Disease Telemetry</h3>
                  <p className="text-xs text-gray-500">{targetCrop.crop_name || targetCrop.name} ({targetCrop.commodity})</p>
                </div>
              </div>
              <button
                onClick={() => setIsHistoryModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1 rounded"
              >
                <X size={20} />
              </button>
            </div>

            {historyLoading ? (
              <div className="py-12 text-center text-xs text-gray-500">
                <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                Loading historical crop logs...
              </div>
            ) : cropHistoryData ? (
              <div className="space-y-4 text-xs">
                {/* Crop Stats */}
                <div className="grid grid-cols-3 gap-2 bg-gray-50 p-3 rounded-xl border border-gray-100">
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Status</span>
                    <strong className="text-gray-800 uppercase">{cropHistoryData.crop?.status}</strong>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Current Stage</span>
                    <strong className="text-brand-green">{cropHistoryData.crop?.current_stage}</strong>
                  </div>
                  <div>
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Cultivated Area</span>
                    <strong className="text-gray-800">{cropHistoryData.crop?.area} {cropHistoryData.crop?.area_unit}</strong>
                  </div>
                </div>

                {/* Linked Disease Predictions */}
                <div>
                  <h4 className="font-bold text-gray-800 mb-2 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <ShieldAlert size={14} className="text-red-500" />
                    <span>Linked Vision Disease Scans ({cropHistoryData.disease_scans?.length || 0})</span>
                  </h4>

                  {(!cropHistoryData.disease_scans || cropHistoryData.disease_scans.length === 0) ? (
                    <div className="bg-gray-50 p-4 rounded-xl text-center text-gray-500 text-xs">
                      No plant disease diagnoses recorded for this crop yet.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {cropHistoryData.disease_scans.map((scan, i) => (
                        <div key={i} className="p-3 bg-red-50/50 border border-red-100 rounded-lg flex items-center justify-between">
                          <div>
                            <span className="font-bold text-gray-900 block">{scan.disease_detected || 'Healthy'}</span>
                            <span className="text-[10px] text-gray-500">
                              Confidence: {scan.confidence ? `${(scan.confidence * 100).toFixed(1)}%` : 'N/A'} • {scan.timestamp ? new Date(scan.timestamp * 1000).toLocaleDateString() : ''}
                            </span>
                          </div>
                          <span className="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-0.5 rounded">
                            {scan.crop_type || targetCrop.commodity}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => setIsHistoryModalOpen(false)}
                    className="w-full py-2 font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg cursor-pointer"
                  >
                    Close History
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-gray-500 text-xs">
                Unable to load lifecycle data.
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
