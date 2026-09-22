import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { GraduationCap, ArrowRight, Search, MapPin } from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function GovtSchemes() {
  const { location, language } = useGlobal();
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('All');

  useEffect(() => {
    const fetchSchemes = async () => {
      setLoading(true);
      try {
        const stateParam = location.state ? `?state=${location.state}` : '';
        const res = await axios.get(`http://localhost:8000/api/v1/schemes${stateParam}`);
        setSchemes(res.data.schemes || []);
      } catch (err) {
        console.error(err);
      }
      setLoading(false);
    };
    fetchSchemes();
  }, [location.state]);

  const filteredSchemes = schemes.filter(s => {
    if (filterType !== 'All' && s.Scheme_Type !== filterType) return false;
    if (searchTerm && !s.Scheme?.toLowerCase().includes(searchTerm.toLowerCase()) && !s.Eligibility?.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <GraduationCap className="text-brand-green"/> {t("Government Schemes", language)}
          </h2>
          <p className="text-sm text-gray-500 mt-1">Find schemes relevant to your farm</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
             <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">State</label>
             <input type="text" readOnly value={location.state || 'All States'} className="w-full px-4 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-600" />
          </div>
          <div className="space-y-1.5">
             <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Category</label>
             <select 
               value={filterType}
               onChange={(e) => setFilterType(e.target.value)}
               className="w-full px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-700 focus:outline-none focus:border-brand-green"
             >
               <option value="All">All Types</option>
               <option value="Central">Central</option>
               <option value="State">State</option>
             </select>
          </div>
          <div className="space-y-1.5">
             <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Search</label>
             <div className="relative">
               <input 
                 type="text" 
                 placeholder="Search schemes..."
                 value={searchTerm}
                 onChange={(e) => setSearchTerm(e.target.value)}
                 className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-700 focus:outline-none focus:border-brand-green"
               />
               <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
             </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {loading ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500 shadow-sm">
             Loading schemes database...
          </div>
        ) : filteredSchemes.length > 0 ? filteredSchemes.map((scheme, i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm hover:border-brand-green/50 transition-colors group">
            <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-4">
              <div className="flex-1">
                 <div className="flex flex-wrap items-center gap-2 mb-3">
                   <span className="text-[10px] font-bold text-brand-green bg-brand-light-green px-2 py-0.5 rounded uppercase tracking-wider">Active</span>
                   <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1"><MapPin size={10} /> {scheme.State}</span>
                   <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded uppercase tracking-wider">{scheme.Scheme_Type}</span>
                 </div>
                 <h3 className="text-xl font-bold text-gray-900 mb-2">{scheme.Scheme || 'Agricultural Scheme'}</h3>
                 <p className="text-sm font-semibold text-gray-700 mb-1">Target Crop: <span className="font-normal">{scheme.Crop}</span></p>
                 <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg border border-gray-100 mt-2">
                   <span className="font-semibold text-gray-800">Eligibility:</span> {scheme.Eligibility}
                 </div>
              </div>
              <button className="shrink-0 whitespace-nowrap self-start md:self-center mt-4 md:mt-0 bg-white border border-gray-200 text-gray-600 font-bold px-4 py-2 rounded-full text-sm group-hover:bg-brand-green group-hover:text-white group-hover:border-brand-green transition-colors flex items-center gap-2">
                 View Details <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )) : (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500 shadow-sm">
             No schemes found for the selected criteria.
          </div>
        )}
      </div>
    </div>
  );
}
