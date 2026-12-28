import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow-condensed/latin-600.css'
import '@fontsource/barlow-condensed/latin-700.css'
import { createApp } from 'vue'
import App from './App.vue'
import { installFirebase } from './data/firebase'
import { router } from './router'
import './style.css'

const app = createApp(App)
installFirebase(app)
app.use(router).mount('#app')
