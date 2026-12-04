"use client";

import * as React from "react";

export type AppLanguage = "en" | "hi";

const DICTIONARY = {
  en: {
    brandSubtitle: "Real Estate Lead Desk",
    quickAddLead: "Quick Add Lead",
    searchShortcut: "Search leads... (Ctrl+K)",
    signOut: "Sign Out",
    realtimeActive: "Realtime Active",
    more: "More",
    nav_today: "Today",
    nav_dashboard: "Dashboard",
    nav_leads: "Leads",
    nav_pipeline: "Pipeline",
    nav_inventory: "Inventory",
    nav_visits: "Site Visits",
    nav_deals: "Deals & Comm.",
    nav_tools: "Calculators",
    nav_agents: "Agents",
    nav_leaderboard: "Leaderboard",
    nav_import: "Import",
    nav_meta: "Meta Ads",
    nav_settings: "Settings",
    sec_core: "Daily Desk",
    sec_sales: "Inventory & Deals",
    sec_growth: "Growth & Admin",
    shortcuts: "Shortcuts (?)",
  },
  hi: {
    brandSubtitle: "रियल एस्टेट लीड डेस्क",
    quickAddLead: "नई लीड जोड़ें",
    searchShortcut: "लीड खोजें... (Ctrl+K)",
    signOut: "साइन आउट",
    realtimeActive: "लाइव सिंक चालू",
    more: "अधिक",
    nav_today: "आज का डाइजेस्ट",
    nav_dashboard: "डैशबोर्ड",
    nav_leads: "लीड्स",
    nav_pipeline: "पाइपलाइन",
    nav_inventory: "इन्वेंटरी",
    nav_visits: "साइट विज़िट",
    nav_deals: "डील्स व कमीशन",
    nav_tools: "कैलकुलेटर",
    nav_agents: "एजेंट्स",
    nav_leaderboard: "लीडरबोर्ड",
    nav_import: "इम्पोर्ट",
    nav_meta: "मेटा विज्ञापन",
    nav_settings: "सेटिंग्स",
    sec_core: "दैनिक कार्य",
    sec_sales: "इन्वेंटरी और डील्स",
    sec_growth: "ग्रोथ व सेटिंग्स",
    shortcuts: "शॉर्टकट (?)",
  },
} as const;

export type TranslationKey = keyof typeof DICTIONARY.en;

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = React.createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: (key) => DICTIONARY.en[key],
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = React.useState<AppLanguage>("en");

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem("propflow-lang");
      if (saved === "hi" || saved === "en") setLangState(saved);
    } catch {
      // ignore
    }
  }, []);

  const setLang = React.useCallback((next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem("propflow-lang", next);
    } catch {
      // ignore
    }
  }, []);

  const t = React.useCallback(
    (key: TranslationKey) => DICTIONARY[lang][key] ?? DICTIONARY.en[key],
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return React.useContext(LanguageContext);
}
