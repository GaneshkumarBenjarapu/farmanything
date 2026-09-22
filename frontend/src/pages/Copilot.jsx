import React, { useState } from 'react';
import axios from 'axios';
import { Send, User, Bot, Leaf } from 'lucide-react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';

export default function Copilot() {
  const { location, language, farmParams } = useGlobal();
  const [messages, setMessages] = useState([{ role: 'assistant', content: t("Hello! I am Kisan AI Sahayak. How can I help you with your farm today?", language) }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setInput('');
    setLoading(true);

    try {
      const res = await axios.post(
        'http://localhost:8000/api/v1/chat', 
        {
          conversation_id: "demo_session",
          message: { role: "user", content: userMsg },
          context_override: {
            district: location.district || undefined,
            state: location.state || undefined,
            crop: farmParams.commodity || undefined
          }
        },
        {
          headers: {
            'X-Language': language === 'hi' ? 'hi-IN' : 'en-US'
          }
        }
      );
      
      setMessages(prev => [...prev, { role: 'assistant', content: res.data.data.response.content, sources: res.data.data.response.sources }]);
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'assistant', content: t("Sorry, I encountered an error connecting to the AI models.", language) }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm" style={{ height: 'calc(100vh - 120px)' }}>
      {/* Chat Header */}
      <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-brand-light-green rounded-t-xl">
        <div className="flex items-center gap-3">
          <div className="bg-brand-green text-white p-2 rounded-lg">
            <Leaf size={20} />
          </div>
          <div>
            <h2 className="font-bold text-brand-green">{t("Kisan AI Copilot", language)}</h2>
            <p className="text-xs text-brand-green/80 font-medium">Powered by Sampurn Kisan Intelligence</p>
          </div>
        </div>
        {location.state && (
          <div className="text-xs font-bold text-brand-green border border-brand-green/30 bg-white px-3 py-1.5 rounded-full hidden md:block">
            📍 {location.district}, {location.state} • 🌾 {farmParams.commodity}
          </div>
        )}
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

      {/* Chat Input */}
      <div className="p-4 bg-white border-t border-gray-100 rounded-b-xl">
        <form onSubmit={sendMessage} className="relative flex items-center">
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
            className="absolute right-2 p-2 bg-brand-green hover:bg-[#008f5a] disabled:bg-gray-300 text-white rounded-lg transition-colors"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
