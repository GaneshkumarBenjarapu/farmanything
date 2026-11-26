import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../utils/api';

const GlobalContext = createContext();

export function GlobalProvider({ children }) {
  // Authentication State
  const [token, setToken] = useState(() => localStorage.getItem('kisan_token') || null);
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('kisan_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Location & Language
  const [location, setLocation] = useState(() => {
    if (user && user.state && user.district) {
      return { state: user.state, district: user.district };
    }
    return { state: 'Punjab', district: 'Ludhiana' };
  });
  const [language, setLanguage] = useState('en');

  // Multi-Crop State
  const [crops, setCrops] = useState(() => (user && user.crops) || []);
  const [activeCropId, setActiveCropId] = useState('all');

  // Shared Farm Parameters for models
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

  // Global Weather State
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Authenticate user & sync storage
  const login = (authToken, userData) => {
    setToken(authToken);
    setUser(userData);
    localStorage.setItem('kisan_token', authToken);
    localStorage.setItem('kisan_user', JSON.stringify(userData));
    if (userData.state && userData.district) {
      setLocation({ state: userData.state, district: userData.district });
    }
    if (userData.crops && userData.crops.length > 0) {
      setCrops(userData.crops);
    }
  };

  const logout = () => {
    if (token) {
      api.post('/auth/logout').catch(() => {});
    }
    setToken(null);
    setUser(null);
    setCrops([]);
    setActiveCropId('all');
    localStorage.removeItem('kisan_token');
    localStorage.removeItem('kisan_user');
  };

  // Fetch crops from backend
  const refreshCrops = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.get('/farmer/crops');
      if (res.data && res.data.crops) {
        setCrops(res.data.crops);
        // Also update stored user
        setUser(prev => {
          if (!prev) return prev;
          const updated = { ...prev, crops: res.data.crops };
          localStorage.setItem('kisan_user', JSON.stringify(updated));
          return updated;
        });
      }
    } catch (err) {
      console.error("Error fetching crops:", err);
    }
  }, [token]);

  // Add a new crop
  const addCrop = async (cropData) => {
    try {
      const res = await api.post('/farmer/crops', cropData);
      if (res.data && res.data.crop) {
        setCrops(prev => [...prev, res.data.crop]);
        setActiveCropId(res.data.crop.id);
        return { success: true, crop: res.data.crop };
      }
    } catch (err) {
      console.error("Error adding crop:", err);
      return { success: false, error: err.response?.data?.detail || "Failed to add crop" };
    }
  };

  // Update a crop
  const updateCrop = async (cropId, updateData) => {
    try {
      const res = await api.put(`/farmer/crops/${cropId}`, updateData);
      if (res.data && res.data.crop) {
        setCrops(prev => prev.map(c => c.id === cropId ? res.data.crop : c));
        return { success: true, crop: res.data.crop };
      }
    } catch (err) {
      console.error("Error updating crop:", err);
      return { success: false, error: err.response?.data?.detail || "Failed to update crop" };
    }
  };

  // Delete a crop
  const deleteCrop = async (cropId) => {
    try {
      await api.delete(`/farmer/crops/${cropId}`);
      setCrops(prev => prev.filter(c => c.id !== cropId));
      if (activeCropId === cropId) {
        setActiveCropId('all');
      }
      return { success: true };
    } catch (err) {
      console.error("Error deleting crop:", err);
      return { success: false, error: err.response?.data?.detail || "Failed to delete crop" };
    }
  };

  // Select crop and automatically update farmParams for that crop
  const selectCrop = (cropId) => {
    setActiveCropId(cropId);
    if (cropId === 'all') return;
    const found = crops.find(c => c.id === cropId);
    if (found) {
      setFarmParams(prev => ({
        ...prev,
        commodity: found.commodity || prev.commodity,
        cropType: found.crop_type || found.commodity.toLowerCase(),
        nitrogen: found.nitrogen !== undefined ? found.nitrogen : prev.nitrogen,
        phosphorus: found.phosphorus !== undefined ? found.phosphorus : prev.phosphorus,
        potassium: found.potassium !== undefined ? found.potassium : prev.potassium,
        ph: found.ph !== undefined ? found.ph : prev.ph,
        moisture: found.moisture !== undefined ? found.moisture : prev.moisture,
        soilType: found.soil_type || prev.soilType
      }));
    }
  };

  // Validate session on load
  useEffect(() => {
    if (token) {
      api.get('/auth/me')
        .then(res => {
          if (res.data && res.data.user) {
            setUser(res.data.user);
            if (res.data.user.crops) {
              setCrops(res.data.user.crops);
            }
          }
        })
        .catch(() => {
          // Token expired or invalid
          logout();
        });
    }
  }, [token]);

  // Fetch weather when location changes
  useEffect(() => {
    const fetchWeather = async () => {
      if (!location.state || !location.district) {
        setWeather(null);
        return;
      }
      
      setWeatherLoading(true);
      try {
        const res = await api.get(`/weather?district=${location.district}&state=${location.state}`);
        setWeather(res.data);
        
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
    user,
    token,
    login,
    logout,
    location,
    setLocation,
    language,
    setLanguage,
    crops,
    activeCropId,
    selectCrop,
    addCrop,
    updateCrop,
    deleteCrop,
    refreshCrops,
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
