import { createRouter, createWebHashHistory } from 'vue-router'
import { readLocal } from './data/local'
import HomeView from './views/HomeView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { tab: true } },
    { path: '/intervalos', name: 'intervals', component: () => import('./views/IntervalsView.vue'), meta: { tab: true } },
    { path: '/intervalos/:id', name: 'interval', component: () => import('./views/IntervalView.vue') },
    { path: '/intervalos/:id/editar', name: 'interval-edit', component: () => import('./views/IntervalEditView.vue') },
    { path: '/fuerza/:id', name: 'strength', component: () => import('./views/StrengthView.vue') },
    { path: '/entrenando', name: 'timer', component: () => import('./views/TimerView.vue') },
    { path: '/sesion/:id', name: 'session', component: () => import('./views/SessionView.vue') },
    { path: '/progreso', name: 'progress', component: () => import('./views/ProgressView.vue'), meta: { tab: true } },
    { path: '/ajustes', name: 'settings', component: () => import('./views/SettingsView.vue'), meta: { tab: true } },
    { path: '/inicio', name: 'setup', component: () => import('./views/SetupView.vue') },
    { path: '/:rest(.*)', redirect: '/' },
  ],
})

export const SETUP_DONE = 'hp.setup'
router.beforeEach((to) => (to.name === 'setup' || readLocal(SETUP_DONE, false) ? true : { name: 'setup' }))
