import React, { useState, useEffect, useCallback } from 'react';
import { 
  TrendingUp, Search, RotateCcw, RefreshCw, Calendar, MapPin, 
  ArrowUpDown, LayoutGrid, List, AlertCircle, CheckCircle2, Sparkles, Filter 
} from 'lucide-react';
import api from '../utils/api';
import { useGlobal } from '../context/GlobalContext';

const CROP_TO_AGMARKNET = {
  wheat: 'Wheat',
  rice: 'Rice',
  paddy: 'Rice',
  maize: 'Maize',
  corn: 'Maize',
  cotton: 'Cotton',
  sugarcane: 'Sugarcane',
  mustard: 'Mustard',
  sarson: 'Mustard',
  soybean: 'Soyabean',
  soyabean: 'Soyabean',
  potato: 'Potato',
  aloo: 'Potato',
  tomato: 'Tomato',
  tamatar: 'Tomato',
  onion: 'Onion',
  pyaz: 'Onion',
  gram: 'Gram',
  chana: 'Gram',
  chickpea: 'Gram',
  groundnut: 'Groundnut',
  moong: 'Moong',
  urad: 'Urad',
  barley: 'Barley',
  jau: 'Barley',
  bajra: 'Bajra',
  jowar: 'Jowar',
  tur: 'Arhar (Tur)',
  arhar: 'Arhar (Tur)',
  apple: 'Apple',
  banana: 'Banana',
  mango: 'Mango',
  garlic: 'Garlic',
  ginger: 'Ginger'
};

function mapCropToAgmarknet(cropName) {
  if (!cropName) return '';
  const lower = cropName.toLowerCase().trim();
  if (CROP_TO_AGMARKNET[lower]) return CROP_TO_AGMARKNET[lower];
  for (const [k, v] of Object.entries(CROP_TO_AGMARKNET)) {
    if (lower.includes(k)) return v;
  }
  return cropName.charAt(0).toUpperCase() + cropName.slice(1);
}

export default function MandiPricesSection() {
  const { location, activeCrops = [], profile, user } = useGlobal();

  // Search Filters - initialized from profile or location
  const [selectedState, setSelectedState] = useState(
    profile?.farm?.state || location?.state || user?.state || ''
  );
  const [selectedDistrict, setSelectedDistrict] = useState(
    profile?.farm?.district || location?.district || user?.district || ''
  );
  const [selectedMarket, setSelectedMarket] = useState('');
  const [selectedCommodity, setSelectedCommodity] = useState('');

  // Sync state and district when profile or location updates
  useEffect(() => {
    if (!selectedState && (profile?.farm?.state || location?.state)) {
      setSelectedState(profile?.farm?.state || location?.state || '');
    }
    if (!selectedDistrict && (profile?.farm?.district || location?.district)) {
      setSelectedDistrict(profile?.farm?.district || location?.district || '');
    }
  }, [profile, location, selectedState, selectedDistrict]);

  // Filter Options
  const [options, setOptions] = useState({
    states: [],
    districts: [],
    markets: [],
    commodities: []
  });

  // Results State
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dataSource, setDataSource] = useState('AGMARKNET / Data.gov.in');
  const [isLiveApi, setIsLiveApi] = useState(false);

  // Pagination & Sorting & View
  const [limit] = useState(12);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('modal_price');
  const [sortOrder, setSortOrder] = useState('desc');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'

  // Fetch filter options when state/district changes
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const queryParams = [];
        if (selectedState) queryParams.push(`state=${encodeURIComponent(selectedState)}`);
        if (selectedDistrict) queryParams.push(`district=${encodeURIComponent(selectedDistrict)}`);
        const qs = queryParams.length > 0 ? `?${queryParams.join('&')}` : '';

        const res = await api.get(`/market-prices/filters${qs}`);
        if (res.data?.success && res.data.options) {
          setOptions(res.data.options);
        }
      } catch (err) {
        console.error("Failed to load filter options", err);
      }
    };
    fetchOptions();
  }, [selectedState, selectedDistrict]);

  // Fetch Mandi Prices
  const fetchPrices = useCallback(async (targetPage = 1) => {
    setLoading(true);
    setError(null);
    try {
      const offset = (targetPage - 1) * limit;
      const params = {
        limit,
        offset,
      };

      if (selectedState) params.state = selectedState;
      if (selectedDistrict) params.district = selectedDistrict;
      if (selectedMarket) params.market = selectedMarket;
      if (selectedCommodity) params.commodity = selectedCommodity;
      if (sortBy) {
        params.sort_by = sortBy;
        params.sort_order = sortOrder;
      }

      const res = await api.get('/market-prices', { params });
      if (res.data && res.data.success) {
        setRecords(res.data.records || []);
        setTotal(res.data.total || 0);
        setDataSource(res.data.source || 'AGMARKNET / Data.gov.in');
        setIsLiveApi(Boolean(res.data.live_api));
      } else {
        setRecords([]);
        setTotal(0);
      }
    } catch (err) {
      console.error("Failed to fetch market prices:", err);
      setError(err.response?.data?.detail || "Unable to retrieve mandi prices. Please check network connection.");
      setRecords([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [selectedState, selectedDistrict, selectedMarket, selectedCommodity, sortBy, sortOrder, limit]);

  // Initial fetch and trigger on location / sort change
  useEffect(() => {
    fetchPrices(1);
  }, [selectedState, selectedDistrict, selectedCommodity, sortBy, sortOrder, fetchPrices]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchPrices(1);
  };

  const handleResetFilters = () => {
    setSelectedState('');
    setSelectedDistrict('');
    setSelectedMarket('');
    setSelectedCommodity('');
    setSortBy('modal_price');
    setSortOrder('desc');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage);
      fetchPrices(newPage);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* My Crops Market Watchlist */}
      {activeCrops.length > 0 && (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-green-50 rounded-xl border border-emerald-200 p-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-emerald-600 text-white rounded-lg">
                <Sparkles size={16} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-emerald-950">My Crops Market Watchlist</h4>
                <p className="text-xs text-emerald-700">Quick-filter AGMARKNET wholesale mandi prices for your active farm crops</p>
              </div>
            </div>
            {selectedCommodity && (
              <button
                type="button"
                onClick={() => setSelectedCommodity('')}
                className="text-xs text-emerald-800 hover:text-emerald-950 font-semibold underline self-start sm:self-auto cursor-pointer"
              >
                Clear Commodity Filter
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            {activeCrops.map((c) => {
              const cid = c.id || c.crop_id;
              const mappedCommodity = mapCropToAgmarknet(c.crop_name || c.commodity);
              const isSelected = selectedCommodity.toLowerCase() === mappedCommodity.toLowerCase();

              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => {
                    if (isSelected) {
                      setSelectedCommodity('');
                    } else {
                      setSelectedCommodity(mappedCommodity);
                    }
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-xs cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-700 text-white ring-2 ring-emerald-500 shadow-md'
                      : 'bg-white text-gray-800 hover:bg-emerald-100/70 border border-emerald-200'
                  }`}
                >
                  <span>🌾 {c.crop_name}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                    isSelected ? 'bg-emerald-800 text-emerald-100' : 'bg-gray-100 text-gray-600'
                  }`}>
                    AGMARKNET: {mappedCommodity}
                  </span>
                  {isSelected && <CheckCircle2 size={13} className="text-emerald-200" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Header & Source Attribution Banner */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-brand-green flex items-center justify-center shrink-0">
              <TrendingUp size={22} />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 leading-tight">
                AGMARKNET Mandi Market Price Intelligence
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Daily APMC wholesale mandi rates directly from Data.gov.in Open Government Data Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
              isLiveApi ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-blue-700 border border-blue-200'
            }`}>
              <CheckCircle2 size={13} className={isLiveApi ? 'text-emerald-600' : 'text-blue-600'} />
              <span>{dataSource}</span>
            </span>

            <button
              onClick={() => fetchPrices(page)}
              disabled={loading}
              title="Refresh Rates"
              className="p-2 border border-gray-200 rounded-lg text-gray-500 hover:text-brand-green hover:border-brand-green bg-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Search Filters Form */}
        <form onSubmit={handleSearch} className="mt-5 pt-4 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          
          {/* State Dropdown */}
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">State</label>
            <select
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setSelectedDistrict('');
                setSelectedMarket('');
              }}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white focus:outline-none focus:border-brand-green cursor-pointer"
            >
              <option value="">All States</option>
              {options.states.map((s, idx) => (
                <option key={idx} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* District Dropdown */}
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">District</label>
            <select
              value={selectedDistrict}
              onChange={(e) => {
                setSelectedDistrict(e.target.value);
                setSelectedMarket('');
              }}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white focus:outline-none focus:border-brand-green cursor-pointer"
            >
              <option value="">All Districts</option>
              {options.districts.map((d, idx) => (
                <option key={idx} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Market / Mandi Dropdown */}
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Market (Mandi)</label>
            {options.markets.length > 0 ? (
              <select
                value={selectedMarket}
                onChange={(e) => setSelectedMarket(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white focus:outline-none focus:border-brand-green cursor-pointer"
              >
                <option value="">All Markets</option>
                {options.markets.map((m, idx) => (
                  <option key={idx} value={m}>{m}</option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={selectedMarket}
                onChange={(e) => setSelectedMarket(e.target.value)}
                placeholder="e.g. Ludhiana Mandi"
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white focus:outline-none focus:border-brand-green"
              />
            )}
          </div>

          {/* Commodity Dropdown */}
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Commodity</label>
            <select
              value={selectedCommodity}
              onChange={(e) => setSelectedCommodity(e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium focus:bg-white focus:outline-none focus:border-brand-green cursor-pointer"
            >
              <option value="">All Commodities</option>
              {options.commodities.map((c, idx) => (
                <option key={idx} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Action Buttons */}
          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-brand-green hover:bg-[#008f5a] text-white py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              <Search size={14} />
              <span>Filter</span>
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              title="Reset Filters"
              className="border border-gray-200 hover:bg-gray-100 text-gray-600 py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
            </button>
          </div>

        </form>
      </div>

      {/* Control Bar: Sort, Records Count, View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-600">
        <div className="font-medium">
          Showing <span className="font-bold text-gray-900">{records.length}</span> of <span className="font-bold text-gray-900">{total}</span> mandi records
        </div>

        <div className="flex items-center gap-3">
          
          {/* Sorting Dropdown */}
          <div className="flex items-center gap-1.5 bg-white border border-gray-200 px-2.5 py-1.5 rounded-lg shadow-2xs">
            <ArrowUpDown size={13} className="text-gray-400" />
            <span className="font-semibold text-gray-500">Sort:</span>
            <select
              value={`${sortBy}_${sortOrder}`}
              onChange={(e) => {
                const [by, order] = e.target.value.split('_');
                setSortBy(by);
                setSortOrder(order);
              }}
              className="bg-transparent border-none focus:outline-none font-bold text-gray-800 cursor-pointer text-xs"
            >
              <option value="modal_price_desc">Modal Price (High to Low)</option>
              <option value="modal_price_asc">Modal Price (Low to High)</option>
              <option value="commodity_asc">Commodity (A - Z)</option>
              <option value="arrival_date_desc">Arrival Date (Latest)</option>
            </select>
          </div>

          {/* View Mode Toggle */}
          <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
            <button
              onClick={() => setViewMode('cards')}
              title="Card View"
              className={`p-1.5 rounded cursor-pointer transition-colors ${viewMode === 'cards' ? 'bg-white shadow-2xs text-brand-green font-bold' : 'text-gray-400 hover:text-gray-700'}`}
            >
              <LayoutGrid size={15} />
            </button>
            <button
              onClick={() => setViewMode('table')}
              title="Table View"
              className={`p-1.5 rounded cursor-pointer transition-colors ${viewMode === 'table' ? 'bg-white shadow-2xs text-brand-green font-bold' : 'text-gray-400 hover:text-gray-700'}`}
            >
              <List size={15} />
            </button>
          </div>

        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold flex items-start gap-2.5">
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <div className="flex-1">
            <p>{error}</p>
            <button
              onClick={() => fetchPrices(page)}
              className="mt-2 text-xs font-bold text-red-800 underline cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-1/2 mb-3"></div>
              <div className="h-3 bg-gray-100 rounded w-3/4 mb-4"></div>
              <div className="h-8 bg-emerald-50 rounded w-1/3 mb-4"></div>
              <div className="h-3 bg-gray-100 rounded w-full"></div>
            </div>
          ))}
        </div>
      ) : records.length === 0 ? (
        /* Empty State */
        <div className="bg-white rounded-xl border border-dashed border-gray-300 p-12 text-center">
          <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-400">
            <Search size={24} />
          </div>
          <h4 className="text-base font-bold text-gray-800">No Market Price Records Found</h4>
          <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
            No APMC mandi arrivals match your current filter selections. Try clearing commodity or district filters to view regional rates.
          </p>
          <button
            onClick={handleResetFilters}
            className="mt-4 px-4 py-2 bg-brand-green text-white text-xs font-bold rounded-lg hover:bg-[#008f5a] transition-colors cursor-pointer"
          >
            Reset All Filters
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        /* CARDS VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map((r, idx) => (
            <div
              key={idx}
              className="bg-white rounded-xl border border-gray-200 hover:border-brand-green/40 p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                {/* Header: Commodity & Variety */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <h4 className="font-extrabold text-base text-gray-900 leading-snug">
                      {r.commodity}
                    </h4>
                    <span className="inline-block text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded mt-0.5">
                      {r.variety || 'Standard'}
                    </span>
                  </div>
                  {r.grade && r.grade !== 'FAQ' && (
                    <span className="text-[10px] font-bold text-gray-500 border border-gray-200 px-1.5 py-0.5 rounded">
                      Grade: {r.grade}
                    </span>
                  )}
                </div>

                {/* Location Details */}
                <div className="space-y-1 my-3 text-xs text-gray-600">
                  <div className="flex items-center gap-1.5">
                    <MapPin size={14} className="text-brand-green shrink-0" />
                    <span className="font-bold text-gray-800 truncate">{r.market}</span>
                  </div>
                  <p className="text-[11px] text-gray-500 pl-5">
                    {r.district}, {r.state}
                  </p>
                </div>

                {/* Modal Price Hero */}
                <div className="bg-gradient-to-r from-emerald-50/80 to-green-50/40 border border-emerald-100 rounded-xl p-3.5 my-3 text-center">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                    Modal (Representative) Rate
                  </span>
                  <div className="flex items-baseline justify-center gap-1 mt-0.5">
                    <span className="text-2xl font-black text-emerald-900">
                      ₹{r.modal_price ? r.modal_price.toLocaleString('en-IN') : '--'}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700">/ Quintal</span>
                  </div>
                </div>

                {/* Min / Max Range */}
                <div className="grid grid-cols-2 gap-2 text-center text-xs pt-1">
                  <div className="bg-gray-50 rounded-lg p-2 border border-gray-100">
                    <span className="text-[10px] text-gray-400 font-bold uppercase">Min Price</span>
                    <p className="font-bold text-gray-800 mt-0.5">₹{r.min_price?.toLocaleString('en-IN') || '--'}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-2 border border-gray-100">
                    <span className="text-[10px] text-gray-400 font-bold uppercase">Max Price</span>
                    <p className="font-bold text-gray-800 mt-0.5">₹{r.max_price?.toLocaleString('en-IN') || '--'}</p>
                  </div>
                </div>
              </div>

              {/* Arrival Date Footer */}
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400">
                <div className="flex items-center gap-1">
                  <Calendar size={13} className="text-gray-400" />
                  <span>Arrival Date:</span>
                </div>
                <span className="font-semibold text-gray-700">{r.arrival_date || 'Recent'}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Commodity</th>
                  <th className="py-3 px-4">Variety</th>
                  <th className="py-3 px-4">Market (Mandi)</th>
                  <th className="py-3 px-4">District / State</th>
                  <th className="py-3 px-4 text-right">Min Price</th>
                  <th className="py-3 px-4 text-right">Max Price</th>
                  <th className="py-3 px-4 text-right">Modal Price</th>
                  <th className="py-3 px-4 text-center">Arrival Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {records.map((r, idx) => (
                  <tr key={idx} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 px-4 font-bold text-gray-900">{r.commodity}</td>
                    <td className="py-3 px-4 text-gray-600">{r.variety || 'Other'}</td>
                    <td className="py-3 px-4 text-gray-800 font-semibold">{r.market}</td>
                    <td className="py-3 px-4 text-gray-500">{r.district}, {r.state}</td>
                    <td className="py-3 px-4 text-right text-gray-600 font-semibold">₹{r.min_price?.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right text-gray-600 font-semibold">₹{r.max_price?.toLocaleString('en-IN')}</td>
                    <td className="py-3 px-4 text-right font-black text-emerald-800 bg-emerald-50/40">
                      ₹{r.modal_price?.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-center text-gray-500 whitespace-nowrap">{r.arrival_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shadow-2xs">
          <div className="text-gray-500">
            Page <span className="font-bold text-gray-800">{page}</span> of <span className="font-bold text-gray-800">{totalPages}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handlePageChange(page - 1)}
              disabled={page <= 1 || loading}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Previous
            </button>

            {/* Numeric Indicators */}
            {[...Array(Math.min(5, totalPages))].map((_, i) => {
              // Sliding window around active page
              let pageNum = page - 2 + i;
              if (page < 3) pageNum = i + 1;
              if (pageNum > totalPages || pageNum < 1) return null;

              return (
                <button
                  key={pageNum}
                  onClick={() => handlePageChange(pageNum)}
                  className={`w-7 h-7 rounded-lg font-bold flex items-center justify-center cursor-pointer transition-colors ${
                    pageNum === page ? 'bg-brand-green text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}

            <button
              onClick={() => handlePageChange(page + 1)}
              disabled={page >= totalPages || loading}
              className="px-3 py-1.5 border border-gray-200 rounded-lg text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
