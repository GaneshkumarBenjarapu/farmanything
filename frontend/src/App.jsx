import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { 
  LayoutDashboard, Leaf, Droplets, TrendingUp, CloudRain, 
  GraduationCap, MessageSquare, MapPin, FileSpreadsheet, 
  LogOut, ScanLine, Sprout, User 
} from 'lucide-react';
import Dashboard from './pages/Dashboard';
import CropRec from './pages/CropRec';
import FertilizerAdvisor from './pages/FertilizerAdvisor';
import CropDisease from './pages/CropDisease';
import MarketPrices from './pages/MarketPrices';
import Weather from './pages/Weather';
import SoilHealth from './pages/SoilHealth';
import Satellite from './pages/Satellite';
import GovtSchemes from './pages/GovtSchemes';
import Copilot from './pages/Copilot';
import Login from './pages/Login';
import Register from './pages/Register';
import FarmerProfile from './pages/FarmerProfile';
import CropManagement from './pages/CropManagement';
import { GlobalProvider, useGlobal } from './context/GlobalContext';
import { t } from './utils/translations';
import { SUPPORTED_LOCATIONS } from './utils/locations';

function SidebarLink({ to, icon: Icon, label }) {
  const location = useLocation();
  const isActive = location.pathname === to;
  
  return (
    <Link 
      to={to} 
      className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
        isActive 
          ? 'bg-brand-light-green text-brand-green border-l-4 border-brand-green' 
          : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
      }`}
    >
      <Icon size={18} className={isActive ? 'text-brand-green' : 'text-gray-400'} />
      {label}
    </Link>
  );
}

function SidebarSection({ title, children }) {
  return (
    <div className="mb-6">
      <h3 className="px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">{title}</h3>
      <div className="space-y-1">
        {children}
      </div>
    </div>
  );
}

function ProtectedLayout() {
  const { 
    token, 
    user, 
    logout, 
    location, 
    setLocation, 
    language, 
    setLanguage, 
    activeCrops, 
    activeCropId, 
    selectCrop 
  } = useGlobal();

  const handleLocationChange = (e) => {
    const val = e.target.value;
    if (!val) {
      setLocation({ state: '', district: '' });
      return;
    }
    const [state, district] = val.split('|');
    setLocation({ state, district });
  };

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen bg-[#f8faf9] font-sans">
      
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-full overflow-y-auto shrink-0">
        <div className="p-5 border-b border-gray-100 flex items-center gap-3">
          <div className="bg-brand-green text-white p-1.5 rounded-lg">
            <Leaf size={24} />
          </div>
          <div>
            <h1 className="font-bold text-gray-900 text-sm tracking-tight leading-tight">KISAN AI SAHAYAK</h1>
            <span className="text-[10px] text-gray-500 font-medium">SAMPURN KISAN AI ASSISTANT</span>
          </div>
        </div>
        
        <div className="flex-1 py-6 px-3">
          <SidebarSection title={t("OVERVIEW", language)}>
            <SidebarLink to="/" icon={LayoutDashboard} label={t("Dashboard", language)} />
          </SidebarSection>

          <SidebarSection title={t("SMART FARMING", language)}>
            <SidebarLink to="/crop" icon={Leaf} label={t("Crop Recommendation", language)} />
            <SidebarLink to="/crops" icon={Sprout} label={t("Manage Crops", language)} />
            <SidebarLink to="/fertilizer" icon={Droplets} label={t("Fertilizer Advisor", language)} />
            <SidebarLink to="/disease" icon={ScanLine} label={t("Crop Disease Doctor", language)} />
            <SidebarLink to="/weather" icon={CloudRain} label={t("Weather & Spray", language)} />
          </SidebarSection>
          
          <SidebarSection title={t("MARKET", language)}>
            <SidebarLink to="/market" icon={TrendingUp} label={t("Mandi Prices", language)} />
          </SidebarSection>

          <SidebarSection title={t("RESOURCES", language)}>
            <SidebarLink to="/soil" icon={FileSpreadsheet} label={t("Soil Card Extractor", language)} />
            <SidebarLink to="/schemes" icon={GraduationCap} label={t("Government Schemes", language)} />
          </SidebarSection>

          <SidebarSection title={t("INTELLIGENCE", language)}>
            <SidebarLink to="/copilot" icon={MessageSquare} label={t("Kisan AI Copilot", language)} />
          </SidebarSection>

          <SidebarSection title={t("ACCOUNT", language)}>
            <SidebarLink to="/profile" icon={User} label={t("Farmer Profile", language)} />
          </SidebarSection>
        </div>

        {/* Sidebar Farmer Profile Link & Logout */}
        <div className="p-3 border-t border-gray-100 bg-gray-50/70">
          <div className="flex items-center justify-between">
            <Link 
              to="/profile" 
              className="flex items-center gap-2 overflow-hidden hover:opacity-80 transition-opacity flex-1 group"
              title="View & Edit Farmer Profile"
            >
              <div className="w-8 h-8 rounded-full bg-emerald-100 text-brand-green flex items-center justify-center font-bold text-xs shrink-0 group-hover:ring-2 group-hover:ring-emerald-400 transition-all">
                {user?.name ? user.name.charAt(0).toUpperCase() : 'K'}
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-gray-800 truncate group-hover:text-brand-green transition-colors">
                  {user?.name || "Farmer"}
                </p>
                <p className="text-[10px] text-gray-500 truncate">{user?.email}</p>
              </div>
            </Link>
            <button
              onClick={logout}
              title="Sign Out"
              className="text-gray-400 hover:text-red-600 p-1.5 rounded hover:bg-white transition-colors cursor-pointer shrink-0 ml-1"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shrink-0 z-10">
          <div>
             <h2 className="text-lg font-bold text-gray-800">{t("Dashboard Overview", language)}</h2>
             <p className="text-xs text-gray-500">Real-Time Agricultural Intelligence & Telemetry</p>
          </div>
          
          <div className="flex items-center gap-4">
            
            {/* Active Crop Quick Selector (Excludes harvested crops) */}
            {activeCrops.length > 0 && (
              <div className="hidden lg:flex items-center gap-1.5 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 rounded-full font-medium">
                <Leaf size={14} className="text-brand-green" />
                <span>Crop:</span>
                <select
                  value={activeCropId}
                  onChange={(e) => selectCrop(e.target.value)}
                  className="bg-transparent font-bold text-emerald-900 border-none focus:outline-none cursor-pointer"
                >
                  <option value="all">🌟 All Crops ({activeCrops.length})</option>
                  {activeCrops.map(c => {
                    const id = c.id || c.crop_id;
                    const name = c.crop_name || c.name;
                    return (
                      <option key={id} value={id}>
                        {name} ({c.commodity})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}
            
            {/* Location Selector */}
            <div className="flex items-center gap-2 text-sm border border-gray-200 px-3 py-1.5 rounded-full bg-white font-medium text-gray-700">
              <MapPin size={16} className="text-brand-green" />
              <select 
                value={location.district ? `${location.state}|${location.district}` : ""} 
                onChange={handleLocationChange}
                className="bg-transparent border-none focus:outline-none cursor-pointer w-32 md:w-auto truncate"
              >
                <option value="">{t("Select Location", language)}</option>
                {SUPPORTED_LOCATIONS.map((loc, idx) => (
                  <option key={idx} value={`${loc.state}|${loc.district}`}>
                    {loc.district}, {loc.state}
                  </option>
                ))}
              </select>
            </div>

            {/* Language Toggle */}
            <div className="flex gap-2 bg-gray-100 rounded p-1">
              <button 
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 text-xs font-bold rounded ${language === 'en' ? 'bg-white shadow text-brand-green' : 'text-gray-500 hover:text-gray-800'}`}>
                EN
              </button>
              <button 
                onClick={() => setLanguage('hi')}
                className={`px-2 py-1 text-xs font-bold rounded ${language === 'hi' ? 'bg-white shadow text-brand-green' : 'text-gray-500 hover:text-gray-800'}`}>
                हिंदी
              </button>
            </div>

            <Link to="/copilot" className="bg-gray-900 text-white px-4 py-2 rounded-full text-sm font-medium flex items-center gap-2 hover:bg-black transition-colors">
               <MessageSquare size={16} /> <span className="hidden md:inline">{t("Ask Kisan AI", language)}</span>
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto bg-[#f8faf9] p-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/profile" element={<FarmerProfile />} />
            <Route path="/crops" element={<CropManagement />} />
            <Route path="/crop" element={<CropRec />} />
            <Route path="/fertilizer" element={<FertilizerAdvisor />} />
            <Route path="/disease" element={<CropDisease />} />
            <Route path="/market" element={<MarketPrices />} />
            <Route path="/weather" element={<Weather />} />
            <Route path="/soil" element={<SoilHealth />} />
            <Route path="/satellite" element={<Satellite />} />
            <Route path="/schemes" element={<GovtSchemes />} />
            <Route path="/copilot" element={<Copilot />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router>
      <GlobalProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/*" element={<ProtectedLayout />} />
        </Routes>
      </GlobalProvider>
    </Router>
  );
}

export default App;
