/* ═══════════════════════════════════════════════════════════
   TABLEAU VERT — Firebase Sync
   Principe :
   - localStorage = cache local (lecture synchrone, toujours dispo)
   - Firebase     = source de vérité (sync entre devices)
   
   Au chargement  → Firebase → localStorage → render
   À chaque write → localStorage + Firebase simultanément
   Changement distant → Firebase → localStorage → re-render auto
═══════════════════════════════════════════════════════════ */

// ── Config Firebase ──────────────────────────────────────
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAsMOAcD5YX9FNRD0BnGk1KRKqM6cnom2s",
  authDomain: "tableau-vert.firebaseapp.com",
  databaseURL: "https://tableau-vert-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "tableau-vert",
  storageBucket: "tableau-vert.firebasestorage.app",
  messagingSenderId: "256011766055",
  appId: "1:256011766055:web:b5171fc6327c724b5d4102"
}

// ── Init Firebase (SDK compat mode — pas besoin de bundler) ──
let _db = null
let _ready = false
let _onReadyCallbacks = []

function _onReady(fn) {
  if (_ready) fn()
  else _onReadyCallbacks.push(fn)
}

// Charge le SDK Firebase depuis CDN
;(function loadSDK() {
  const s1 = document.createElement('script')
  s1.src = 'https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js'
  s1.onload = () => {
    const s2 = document.createElement('script')
    s2.src = 'https://www.gstatic.com/firebasejs/9.22.0/firebase-database-compat.js'
    s2.onload = () => {
      firebase.initializeApp(FIREBASE_CONFIG)
      _db = firebase.database()
      _ready = true
      _onReadyCallbacks.forEach(fn => fn())
      _onReadyCallbacks = []
      console.log('[TV] Firebase connecté')
    }
    document.head.appendChild(s2)
  }
  document.head.appendChild(s1)
})()

// ── API publique ─────────────────────────────────────────
window.TV_DB = {

  // Convertit une clé localStorage en chemin Firebase
  // ex: "tv_cn_entries_vert" → "tv_cn/entries_vert"
  _path(key) {
    const parts = key.split('_')
    // Cherche le préfixe (tv_XX_)
    if (parts.length >= 3 && parts[0] === 'tv') {
      const prefix = parts[0] + '_' + parts[1]
      const rest   = parts.slice(2).join('_')
      return prefix + '/' + rest
    }
    return 'misc/' + key.replace(/[.#$\[\]]/g, '_')
  },

  // Écrit dans localStorage ET Firebase
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value))
    _onReady(() => {
      _db.ref(this._path(key)).set(value)
        .catch(e => console.warn('[TV] Firebase write error:', e))
    })
  },

  // Lit depuis localStorage (synchrone, toujours dispo)
  get(key) {
    try { return JSON.parse(localStorage.getItem(key)) }
    catch { return null }
  },

  // Supprime
  remove(key) {
    localStorage.removeItem(key)
    _onReady(() => {
      _db.ref(this._path(key)).remove()
        .catch(e => console.warn('[TV] Firebase remove error:', e))
    })
  },

  // Sync initiale : tire toutes les données Firebase → localStorage
  // puis appelle onSync() pour re-render la page
  syncFrom(prefix, onSync) {
    const fbPrefix = prefix.replace(/[_]$/, '').replace('tv_', 'tv_')
    // Le préfixe Firebase est ex: "tv_cn"
    const fbKey = prefix.replace(/[_]$/, '') // "tv_cn"

    _onReady(() => {
      _db.ref(fbKey).once('value', snapshot => {
        const data = snapshot.val()
        if (data) {
          Object.entries(data).forEach(([k, v]) => {
            const lsKey = prefix + k
            localStorage.setItem(lsKey, JSON.stringify(v))
          })
        }
        onSync()

        // Écoute les changements distants en temps réel
        _db.ref(fbKey).on('value', snap => {
          const d = snap.val()
          if (d) {
            Object.entries(d).forEach(([k, v]) => {
              localStorage.setItem(prefix + k, JSON.stringify(v))
            })
            onSync() // re-render la page
          }
        })
      })
    })
  },

  // Indicateur visuel de connexion
  showStatus() {
    const el = document.createElement('div')
    el.id = 'tv-sync-status'
    el.style.cssText = `
      position:fixed; bottom:16px; right:16px; z-index:9999;
      font-size:.7rem; padding:4px 10px; border-radius:12px;
      background:rgba(255,255,255,0.7); backdrop-filter:blur(8px);
      border:1px solid rgba(80,110,78,0.2); color:#5A7858;
      font-family:system-ui,sans-serif; transition:opacity .3s;
    `
    document.body.appendChild(el)

    _onReady(() => {
      _db.ref('.info/connected').on('value', snap => {
        el.textContent = snap.val() ? '● sync' : '○ hors ligne'
        el.style.color  = snap.val() ? '#3A7850' : '#A03030'
      })
    })
  }
}
