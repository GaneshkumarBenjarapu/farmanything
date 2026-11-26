import React from 'react';
import { CloudRain, Droplet, Sun, AlertTriangle } from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function Weather() {
  const { location, language, weather, weatherLoading } = useGlobal();

  if (!location.state) {
    return (
      <div className="max-w-5xl mx-auto flex items-center justify-center py-20 text-center">
        <div>
          <h2 className="text-xl font-bold text-gray-700">{t("Select Location", language)}</h2>
          <p className="text-sm text-gray-500 mt-2">Please select your location from the top menu.</p>
        </div>
      </div>
    );
  }

  // Derive simple advisory based on actual data
  let advisoryTitle = "Normal Conditions";
  let advisoryText = `Current weather conditions in ${location.district} are stable.`;
  let advisoryIcon = <Sun className="text-brand-green" size={24} />;
  let advisoryBg = "bg-brand-light-green border-brand-green/20";
  
  if (weather) {
    const alertValue = weather.Weather_Alert || '';
    if (alertValue && alertValue !== 'No Alert' && alertValue !== 'No_Alert' && alertValue !== 'Normal') {
      advisoryTitle = "Weather Alert";
      advisoryText = `IMD Alert: ${alertValue.replace('_', ' ')}. Please take necessary precautions for your field operations.`;
      advisoryIcon = <AlertTriangle className="text-red-500" size={24} />;
      advisoryBg = "bg-red-50 border-red-200";
    } else if (weather.Rainfall > 20) {
      advisoryTitle = "Heavy Rainfall Expected";
      advisoryText = `Significant rainfall (${weather.Rainfall} mm) detected. Delay spraying and ensure proper drainage.`;
      advisoryIcon = <CloudRain className="text-blue-500" size={24} />;
      advisoryBg = "bg-blue-50 border-blue-200";
    } else if (weather.Temperature > 35) {
      advisoryTitle = "High Temperature";
      advisoryText = `Heat stress possible for crops. Consider irrigation if soil moisture is low.`;
      advisoryIcon = <Sun className="text-orange-500" size={24} />;
      advisoryBg = "bg-orange-50 border-orange-200";
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-200">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{t("Weather & Field Advisory", language)}</h2>
          <p className="text-xs text-gray-500 mt-0.5">Live IMD Telemetry & Agricultural Spraying Advisory</p>
        </div>
      </div>

      {/* Weather Information & Field Advisory */}
      <div className="space-y-6">
        <div className="bg-gradient-to-br from-blue-500 to-blue-700 rounded-2xl p-8 text-white shadow-md relative overflow-hidden">
          <CloudRain size={160} className="absolute -right-10 -top-10 opacity-10" />
          
          <div className="relative z-10 flex flex-col md:flex-row justify-between md:items-end gap-6">
            <div>
              <p className="text-blue-100 font-medium tracking-wide uppercase text-sm mb-1">{location.district}, {location.state}</p>
              <h3 className="text-5xl font-black mb-2">
                {weatherLoading ? '...' : (weather?.Temperature || '--')}°C
              </h3>
              <p className="text-xl font-medium text-blue-100">
                {weather?.Weather_Alert && weather.Weather_Alert !== 'No Alert' && weather.Weather_Alert !== 'No_Alert' && weather.Weather_Alert !== 'Normal' ? weather.Weather_Alert.replace('_', ' ') : 'Current Condition'}
              </p>
            </div>
            
            <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 flex gap-8">
              <div className="flex flex-col items-center">
                <Droplet size={24} className="mb-2 text-blue-200" />
                <span className="text-sm font-bold">{weatherLoading ? '...' : (weather?.Humidity || '--')}%</span>
                <span className="text-[10px] text-blue-200 uppercase">Humidity</span>
              </div>
              <div className="flex flex-col items-center">
                <CloudRain size={24} className="mb-2 text-blue-200" />
                <span className="text-sm font-bold">{weatherLoading ? '...' : (weather?.Rainfall || '--')} mm</span>
                <span className="text-[10px] text-blue-200 uppercase">Rain</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h3 className="font-bold text-gray-900 mb-4">🌾 Field Advisory</h3>
          
          {weatherLoading ? (
            <p className="text-gray-500 text-sm">Loading advisories...</p>
          ) : (
            <div className={`flex items-start gap-4 p-4 border rounded-lg ${advisoryBg}`}>
              <div className="mt-1">{advisoryIcon}</div>
              <div>
                <p className="font-bold text-gray-900">{advisoryTitle}</p>
                <p className="text-sm text-gray-700 mt-1">{advisoryText}</p>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
