import React, { useState } from 'react';
import api from '../utils/api';
import { Send, User, Bot, Leaf, Sparkles, AlertCircle } from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function Copilot() {
  const { location, language, farmParams, activeCrop, activeCrops = [], profile, user } = useGlobal();

  // Dynamic session isolation per user login
  const [conversationId] = useState(() => {
    const uid = user?.id || user?.user_id || 'farmer';
    return `sess_${uid}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  });

  const [messages, setMessages] = useState([
    { 
      role: 'assistant', 
      content: t("Hello! I am Kisan AI Sahayak. How can I help you with your crops, soil, market prices, or weather advisories today?", language) 
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessageWithText = async (textToSend) => {
    if (!textToSend.trim()) return;

    const userMsg = textToSend.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setInput('');
    setLoading(true);

    const activeCropName = activeCrop ? (activeCrop.crop_name || activeCrop.commodity) : farmParams.commodity;
    const activeCropId = activeCrop ? (activeCrop.id || activeCrop.crop_id) : undefined;
    const soilType = activeCrop?.soil_type || profile?.soil_type || profile?.farm?.soil_type || farmParams.soilType;

    try {
      const res = await api.post(
        '/chat', 
        {
          conversation_id: conversationId,
          message: { role: "user", content: userMsg },
          context_override: {
            district: location.district || undefined,
            state: location.state || undefined,
            crop: activeCropName || undefined,
            crop_id: activeCropId || undefined,
            soil_type: soilType || undefined,
            growth_stage: activeCrop?.growth_stage || undefined,
            area_acres: activeCrop?.area_acres || undefined
          }
        },
        {
          headers: {
            'X-Language': language === 'hi' ? 'hi-IN' : 'en-US'
          }
        }
      );
      
      if (res.data?.data?.response) {
        setMessages(prev => [
          ...prev, 
          { 
            role: 'assistant', 
            content: res.data.data.response.content, 
            sources: res.data.data.response.sources 
          }
        ]);
      } else {
        throw new Error("No response content");
      }
    } catch (err) {
      console.error(err);
      setMessages(prev => [
        ...prev, 
        { 
          role: 'assistant', 
          content: t("Sorry, I encountered an error connecting to the AI models.", language) 
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessageWithText(input);
  };

  const handleChipClick = (chipText) => {
    if (!loading) {
      sendMessageWithText(chipText);
    }
  };

  const currentCropName = activeCrop?.crop_name || farmParams.commodity || 'Wheat';

  return (
    <div className="max-w-4xl mx-auto flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm" style={{ height: 'calc(100vh - 120px)' }}>
      {/* Chat Header */}
      <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between bg-brand-light-green rounded-t-xl">
        <div className="flex items-center gap-3">
          <div className="bg-brand-green text-white p-2 rounded-lg">
            <Leaf size={20} />
          </div>
          <div>
            <h2 className="font-bold text-brand-green">{t("Kisan AI Copilot", language)}</h2>
            <p className="text-xs text-brand-green/80 font-medium">Context-Aware Agricultural Intelligence</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {activeCrop && (
            <span className="text-xs font-bold text-brand-green border border-brand-green/30 bg-white px-3 py-1 rounded-full hidden sm:inline-flex items-center gap-1">
              🌾 {activeCrop.crop_name} ({activeCrop.growth_stage || 'Active'})
            </span>
          )}
          {location.state && (
            <div className="text-xs font-bold text-brand-green border border-brand-green/30 bg-white px-3 py-1 rounded-full hidden md:block">
              📍 {location.district}, {location.state}
            </div>
          )}
        </div>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 p-6 overflow-y-auto flex flex-col gap-6 bg-gray-50/50">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'self-end flex-row-reverse' : 'self-start'}`}>
            
            {msg.role === 'assistant' ? (
              <div className="shrink-0 w-8 h-8 bg-brand-light-green text-brand-green rounded-full flex items-center justify-center border border-brand-green/20">
                <Bot size={16} />
              </div>
            ) : (
              <div className="shrink-0 w-8 h-8 bg-gray-900 text-white rounded-full flex items-center justify-center">
                <User size={16} />
              </div>
            )}
            
            <div className={`p-4 rounded-2xl ${msg.role === 'user' ? 'bg-gray-900 text-white rounded-tr-none' : 'bg-white border border-gray-200 text-gray-800 rounded-tl-none shadow-sm'}`}>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-4 pt-3 border-t border-gray-100">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Sources Referenced</p>
                  <ul className="space-y-1">
                    {msg.sources.map((s, idx) => (
                       <li key={idx} className="text-xs text-brand-green flex items-center gap-1.5">
                         <span className="w-1 h-1 bg-brand-green rounded-full"></span> {s.title}
                       </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            
          </div>
        ))}
        {loading && (
           <div className="self-start flex gap-3 max-w-[85%]">
              <div className="shrink-0 w-8 h-8 bg-brand-light-green text-brand-green rounded-full flex items-center justify-center border border-brand-green/20">
                <Bot size={16} />
              </div>
              <div className="p-4 rounded-2xl rounded-tl-none bg-white border border-gray-200 shadow-sm flex items-center gap-1">
                 <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></span>
                 <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-75"></span>
                 <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-150"></span>
              </div>
           </div>
        )}
      </div>

      {/* Suggested Quick Prompt Chips */}
      <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 flex items-center gap-2 overflow-x-auto text-xs">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
          <Sparkles size={12} className="text-brand-green" /> Quick Ask:
        </span>
        <button
          type="button"
          onClick={() => handleChipClick(`What fertilizer should I apply for my ${currentCropName}?`)}
          className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-gray-700 hover:text-emerald-800 border border-gray-200 rounded-lg whitespace-nowrap transition cursor-pointer"
        >
          Fertilizer for {currentCropName}
        </button>
        <button
          type="button"
          onClick={() => handleChipClick(`Is today suitable for spraying my ${currentCropName}?`)}
          className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-gray-700 hover:text-emerald-800 border border-gray-200 rounded-lg whitespace-nowrap transition cursor-pointer"
        >
          Spray Weather Check
        </button>
        <button
          type="button"
          onClick={() => handleChipClick(`What are the current mandi prices for ${currentCropName} in ${location.district}?`)}
          className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-gray-700 hover:text-emerald-800 border border-gray-200 rounded-lg whitespace-nowrap transition cursor-pointer"
        >
          Mandi Rate for {currentCropName}
        </button>
      </div>

      {/* Chat Input */}
      <div className="p-4 bg-white border-t border-gray-100 rounded-b-xl">
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <input 
            type="text" 
            value={input} 
            onChange={(e) => setInput(e.target.value)} 
            placeholder={t("Search crops, mandis, advisories...", language)} 
            className="w-full pl-5 pr-14 py-3.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-brand-green focus:bg-white transition-colors text-sm"
            disabled={loading}
          />
          <button 
            type="submit" 
            disabled={loading || !input.trim()} 
            className="absolute right-2 p-2 bg-brand-green hover:bg-[#008f5a] disabled:bg-gray-300 text-white rounded-lg transition-colors cursor-pointer"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
