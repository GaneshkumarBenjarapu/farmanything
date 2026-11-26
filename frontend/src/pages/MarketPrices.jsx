import React from 'react';
import { useGlobal } from '../context/GlobalContext';
import { t } from '../utils/translations';
import MandiPricesSection from '../components/MandiPricesSection';

export default function MarketPrices() {
  const { language } = useGlobal();

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-2 border-b border-gray-200">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{t("Mandi Prices", language)}</h2>
          <p className="text-xs text-gray-500 mt-0.5">Agricultural Produce Market Committee (APMC) Real-Time Terminal</p>
        </div>
      </div>

      {/* Embed AGMARKNET Mandi Live Terminal */}
      <MandiPricesSection />
    </div>
  );
}
