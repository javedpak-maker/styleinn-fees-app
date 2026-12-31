import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'uk.co.styleinn.fees',
  appName: 'StyleInn Fees',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#FAF8F5',
    allowMixedContent: false,
  },
};

export default config;
