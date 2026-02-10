import { defineConfig, presetAttributify, presetIcons, presetUno } from 'unocss';

export default defineConfig({
  presets: [
    presetUno(),
    presetAttributify(),
    presetIcons({
      scale: 1.2,
      warn: true,
    }),
  ],
  shortcuts: {
    'flex-center': 'flex items-center justify-center',
    'flex-between': 'flex items-center justify-between',
    'gradient-text': 'bg-gradient-to-br from-primary to-secondary bg-clip-text text-transparent',
    'card': 'bg-white/80 backdrop-blur-sm border border-gray-200/50 rounded-3xl shadow-xl',
  },
  theme: {
    colors: {
      primary: '#667eea',
      secondary: '#764ba2',
    },
    animation: {
      'fade-in': 'fadeIn 0.3s ease-in',
    },
  },
});
