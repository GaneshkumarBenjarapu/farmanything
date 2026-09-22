import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const GlobalContext = createContext();

export function GlobalProvider({ children }) {
  // Global State: default to null as requested
  const [location, setLocation] = useState({ state: '', district: '' });
  const [language, setLanguage] = useState('en');
  
  // Shared Farm Parameters
  // Defaults represent a blank/initial slate for forms
  const [farmParams, setFarmParams] = useState({
    nitrogen: 40,
    phosphorus: 20,
    potassium: 20,
    ph: 6.5,
    rainfall: 0,
    temperature: 0,
    humidity: 0,
    moisture: 30,
    commodity: 'Wheat',
    soilType: 'Loamy',
    cropType: 'wheat'
  });

  // Global Weather State (Single source of truth)
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Fetch weather whenever location district changes and is valid
  useEffect(() => {
    const fetchWeather = async () => {
      if (!location.state || !location.district) {
        setWeather(null);
        return;
      }
      
      setWeatherLoading(true);
      try {
        const res = await axios.get(`http://localhost:8000/api/v1/weather?district=${location.district}&state=${location.state}`);
        setWeather(res.data);
        
        // Also update farm params with new weather if available so ML models get right context
        if (res.data && res.data.Temperature !== undefined) {
          setFarmParams(prev => ({
            ...prev,
            temperature: res.data.Temperature || prev.temperature,
            humidity: res.data.Humidity || prev.humidity,
            rainfall: res.data.Rainfall || prev.rainfall
          }));
        }
      } catch (err) {
        console.error("Weather fetch error", err);
        setWeather(null);
      }
      setWeatherLoading(false);
    };
    fetchWeather();
  }, [location.district, location.state]);

  const value = {
    location,
    setLocation,
    language,
    setLanguage,
    farmParams,
    setFarmParams,
    weather,
    weatherLoading
  };

  return (
    <GlobalContext.Provider value={value}>
      {children}
    </GlobalContext.Provider>
  );
}

export function useGlobal() {
  return useContext(GlobalContext);
}
