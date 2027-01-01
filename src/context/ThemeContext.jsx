import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const THEME_TEMPLATES = [
  {
    id: 'fluenta-dark',
    name: 'Fluenta Dark',
    subtitle: 'Deep space & frosted indigo glass',
    swatches: ['#100e1b', '#1d1c2c', '#6366f1']
  },
  {
    id: 'ios-glass',
    name: 'iOS Liquid Glass',
    subtitle: 'OLED depth, smoked glass & specular rims',
    swatches: ['#030408', '#1c1c22', '#0a84ff']
  },
  {
    id: 'fuji-night',
    name: 'Fuji Night',
    subtitle: 'Twilight indigo, sakura mist & warm amber',
    swatches: ['#12142b', '#1e2246', '#f59e0b']
  },
  {
    id: 'fluenta-light',
    name: 'Fluenta Light',
    subtitle: 'Crisp studio white & cool slate',
    swatches: ['#f4f5fa', '#ffffff', '#19181d']
  },
  {
    id: 'paper-planner',
    name: 'Paper Planner',
    subtitle: 'Warm parchment, ink & calm minimalism',
    swatches: ['#f6f4ef', '#fbfaf7', '#2f2b26']
  },
  {
    id: 'notes',
    name: 'Notes',
    subtitle: 'Espresso leather sidebar & tactile cream cards',
    swatches: ['#2b1d17', '#ebe5dc', '#faf6f0']
  }
];

const DARK_TEMPLATES = new Set(['fluenta-dark', 'ios-glass', 'fuji-night']);

export const ThemeProvider = ({ children }) => {
  const themeMode = 'fluenta';

  const [themeTemplate, setThemeTemplateState] = useState(() => {
    const savedTemplate = localStorage.getItem('app_theme_template');
    if (savedTemplate && THEME_TEMPLATES.some((t) => t.id === savedTemplate)) {
      return savedTemplate;
    }
    const legacy = localStorage.getItem('app_fluenta_theme') || 'dark';
    return legacy === 'light' ? 'fluenta-light' : 'fluenta-dark';
  });

  const [lastLightTemplate, setLastLightTemplate] = useState(() => {
    const saved = localStorage.getItem('app_last_light_template');
    return saved === 'paper-planner' || saved === 'notes' ? saved : 'fluenta-light';
  });

  const setThemeTemplate = (nextId) => {
    if (!THEME_TEMPLATES.some((t) => t.id === nextId)) return;
    setThemeTemplateState(nextId);
    localStorage.setItem('app_theme_template', nextId);
    if (!DARK_TEMPLATES.has(nextId)) {
      setLastLightTemplate(nextId);
      localStorage.setItem('app_last_light_template', nextId);
      localStorage.setItem('app_fluenta_theme', 'light');
    } else {
      localStorage.setItem('app_fluenta_theme', 'dark');
    }
  };

  useEffect(() => {
    localStorage.setItem('app_theme_mode', 'fluenta');
    const root = document.documentElement;
    root.classList.remove('theme-ember');
    root.classList.add('theme-fluenta');
    root.setAttribute('data-theme-template', themeTemplate);

    if (DARK_TEMPLATES.has(themeTemplate)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [themeTemplate]);

  const toggleFluentaDark = () => {
    setThemeTemplate(DARK_TEMPLATES.has(themeTemplate) ? lastLightTemplate : 'fluenta-dark');
  };

  const isDark = DARK_TEMPLATES.has(themeTemplate);
  const fluentaTheme = isDark ? 'dark' : 'light';

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        setThemeMode: () => {},
        fluentaTheme,
        themeTemplate,
        setThemeTemplate,
        themeTemplates: THEME_TEMPLATES,
        toggleFluentaDark,
        isDark
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
