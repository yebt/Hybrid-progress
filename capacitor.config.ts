import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.yebt.hybridprogress',
  appName: 'Hybrid Progress',
  webDir: 'dist',
  plugins: {
    SystemBars: { insetsHandling: 'css', style: 'LIGHT' },
  },
}

export default config
