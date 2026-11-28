import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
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

  // Farmer Profile State
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Location & Language
  const [location, setLocation] = useState(() => {
    if (user && user.state && user.district) {
      return { state: user.state, district: user.district };
    }
    return { state: 'Punjab', district: 'Ludhiana' };
  });
  const [language, setLanguage] = useState(() => {
    return (user && user.preferred_language) || 'en';
  });

  // Multi-Crop State
  const [crops, setCrops] = useState([]);
  const [activeCropId, setActiveCropId] = useState('all');

  // Shared Farm Parameters for AI models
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
    if (userData.preferred_language) {
      setLanguage(userData.preferred_language);
    }
  };

  const logout = () => {
    if (token) {
      api.post('/auth/logout').catch(() => {});
    }
    setToken(null);
    setUser(null);
    setProfile(null);
    setCrops([]);
    setActiveCropId('all');
    localStorage.removeItem('kisan_token');
    localStorage.removeItem('kisan_user');
  };

  // Fetch farmer profile from backend
  const refreshProfile = useCallback(async () => {
    if (!token) return null;
    setProfileLoading(true);
    try {
      const res = await api.get('/farmer/profile');
      if (res.data && res.data.profile) {
        setProfile(res.data.profile);
        if (res.data.profile.preferred_language) {
          setLanguage(res.data.profile.preferred_language);
        }
        if (res.data.profile.farm?.state && res.data.profile.farm?.district) {
          setLocation({
            state: res.data.profile.farm.state,
            district: res.data.profile.farm.district
          });
        }
        return res.data.profile;
      }
    } catch (err) {
      console.error("Error fetching farmer profile:", err);
    } finally {
      setProfileLoading(false);
    }
    return null;
  }, [token]);

  // Update farmer profile
  const updateProfile = async (updateData) => {
    try {
      const res = await api.put('/farmer/profile', updateData);
      if (res.data && res.data.profile) {
        setProfile(res.data.profile);
        if (res.data.profile.preferred_language) {
          setLanguage(res.data.profile.preferred_language);
        }
        if (res.data.profile.farm?.state && res.data.profile.farm?.district) {
          setLocation({
            state: res.data.profile.farm.state,
            district: res.data.profile.farm.district
          });
        }
        setUser(prev => {
          if (!prev) return prev;
          const updated = {
            ...prev,
            name: res.data.profile.name || prev.name,
            preferred_language: res.data.profile.preferred_language || prev.preferred_language,
            farm: res.data.profile.farm || prev.farm
          };
          localStorage.setItem('kisan_user', JSON.stringify(updated));
          return updated;
        });
        return { success: true, profile: res.data.profile, message: res.data.message };
      }
      return { success: false, error: "Failed to update profile" };
    } catch (err) {
      console.error("Error updating profile:", err);
      return { success: false, error: err.response?.data?.detail || "Failed to update profile" };
    }
  };

  // Fetch crops from backend (all statuses)
  const refreshCrops = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.get('/farmer/crops?status=all');
      if (res.data && res.data.crops) {
        setCrops(res.data.crops);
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
        const createdCrop = res.data.crop;
        setCrops(prev => [...prev, createdCrop]);
        setActiveCropId(createdCrop.id || createdCrop.crop_id);
        return { success: true, crop: createdCrop, message: res.data.message };
      }
      return { success: false, error: "Failed to add crop" };
    } catch (err) {
      console.error("Error adding crop:", err);
      return { success: false, error: err.response?.data?.detail || "Failed to add crop" };
    }
  };

  // Update an existing crop
  const updateCrop = async (cropId, updateData) => {
    try {
      const res = await api.put(`/farmer/crops/${cropId}`, updateData);
      if (res.data && res.data.crop) {
        const updated = res.data.crop;
        setCrops(prev => prev.map(c => (c.id === cropId || c.crop_id === cropId) ? updated : c));
        return { success: true, crop: updated, message: res.data.message };
      }
      return { success: false, error: "Failed to update crop" };
    } catch (err) {
      console.error("Error updating crop:", err);
      return { success: false, error: err.response?.data?.detail || "Failed to update crop" };
    }
  };

  // Harvest an active crop
  const harvestCrop = async (cropId, harvestData) => {
    try {
      const res = await api.post(`/farmer/crops/${cropId}/harvest`, harvestData);
      if (res.data && res.data.crop) {
        const harvested = res.data.crop;
        setCrops(prev => prev.map(c => (c.id === cropId || c.crop_id === cropId) ? harvested : c));

        // If the harvested crop was the active one, shift focus to another active crop
        if (activeCropId === cropId) {
          const remainingActive = crops.filter(
            c => (c.id !== cropId && c.crop_id !== cropId) && c.status === 'active'
          );
          setActiveCropId(remainingActive.length > 0 ? (remainingActive[0].id || remainingActive[0].crop_id) : 'all');
        }

        // Refresh summary stats in profile
        refreshProfile();

        return { success: true, crop: harvested, message: res.data.message };
      }
      return { success: false, error: "Failed to record harvest" };
    } catch (err) {
      console.error("Error recording harvest:", err);
      return { success: false, error: err.response?.data?.detail || "Failed to record harvest" };
    }
  };

  // Delete / Archive a crop
  const deleteCrop = async (cropId) => {
    try {
      await api.delete(`/farmer/crops/${cropId}`);
      setCrops(prev => prev.filter(c => c.id !== cropId && c.crop_id !== cropId));
      if (activeCropId === cropId) {
        setActiveCropId('all');
      }
      refreshProfile();
      return { success: true };
    } catch (err) {
      console.error("Error deleting crop:", err);
      return { success: false, error: err.response?.data?.detail || "Failed to delete crop" };
    }
  };

  // Computed subsets
  const activeCrops = useMemo(() => {
    return crops.filter(c => c.status === 'active');
  }, [crops]);

  const harvestedCrops = useMemo(() => {
    return crops.filter(c => c.status === 'harvested');
  }, [crops]);

  const activeCrop = useMemo(() => {
    if (activeCropId === 'all') return null;
    return activeCrops.find(c => c.id === activeCropId || c.crop_id === activeCropId) || null;
  }, [activeCrops, activeCropId]);

  // Select crop and automatically update farmParams for models
  const selectCrop = (cropId) => {
    setActiveCropId(cropId);
    if (cropId === 'all') return;
    const found = crops.find(c => c.id === cropId || c.crop_id === cropId);
    if (found) {
      setFarmParams(prev => ({
        ...prev,
        commodity: found.commodity || prev.commodity,
        cropType: found.crop_type || (found.commodity ? found.commodity.toLowerCase() : prev.cropType),
        nitrogen: found.nitrogen !== undefined ? found.nitrogen : prev.nitrogen,
        phosphorus: found.phosphorus !== undefined ? found.phosphorus : prev.phosphorus,
        potassium: found.potassium !== undefined ? found.potassium : prev.potassium,
        ph: found.ph !== undefined ? found.ph : prev.ph,
        moisture: found.moisture !== undefined ? found.moisture : prev.moisture,
        soilType: found.soil_type || prev.soilType
      }));
    }
  };

  // Session validation and data preloading on load
  useEffect(() => {
    if (token) {
      api.get('/auth/me')
        .then(res => {
          if (res.data && res.data.user) {
            setUser(res.data.user);
          }
        })
        .catch(() => {
          logout();
        });

      refreshProfile();
      refreshCrops();
    }
  }, [token, refreshProfile, refreshCrops]);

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
    profile,
    profileLoading,
    refreshProfile,
    updateProfile,
    location,
    setLocation,
    language,
    setLanguage,
    crops,
    activeCrops,
    harvestedCrops,
    activeCropId,
    activeCrop,
    selectCrop,
    addCrop,
    updateCrop,
    harvestCrop,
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
