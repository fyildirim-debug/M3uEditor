<template>
  <!-- Masaüstü: giriş ekranı yok; ana süreç yerel hesabı açıp sayfayı yeniler. -->
  <div v-if="isDesktop" class="auth-page desktop-connecting" role="status">
    <span class="spinner"></span>
    <p>{{ t('desktop.connecting') }}</p>
  </div>
  <div v-else class="auth-page">
    <div class="auth-bg"></div>
    <div class="auth-container">
      <div class="auth-card">
        <div class="auth-logo">
          <div class="logo-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
            </svg>
          </div>
          <h1 class="auth-title">M3U Playlist Editor</h1>
          <p class="auth-subtitle">{{ isRegister ? t('auth.subtitleRegister') : t('auth.subtitleLogin') }}</p>
        </div>

        <!-- Veritabani yoksa kayit/giris hic calismaz; nedeni ilk denemeden once soylenir (GitHub #2). -->
        <div v-if="databaseDown" class="auth-error auth-db-down" role="alert">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>
          <span>
            <strong>{{ t('auth.databaseDownTitle') }}</strong><br>
            {{ t('auth.databaseDownBody') }}
            <a href="https://github.com/fyildirim-debug/M3uEditor#running-without-docker" target="_blank" rel="noopener noreferrer">{{ t('auth.databaseDownLink') }}</a>
          </span>
        </div>

        <div v-if="error && !databaseDown" class="auth-error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          {{ error }}
        </div>

        <form @submit.prevent="handleSubmit" class="auth-form">
          <div class="form-group">
            <label for="auth-email">{{ t('auth.email') }}</label>
            <div class="input-wrapper">
              <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
              <input id="auth-email" class="input input-with-icon" type="email" v-model="email" :placeholder="t('auth.emailPlaceholder')" required autocomplete="email" />
            </div>
          </div>

          <div class="form-group">
            <label for="auth-password">{{ t('auth.password') }}</label>
            <div class="input-wrapper">
              <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <input id="auth-password" class="input input-with-icon" :type="showPass ? 'text' : 'password'" v-model="password" :placeholder="isRegister ? t('auth.passwordPlaceholder') : t('auth.password')" required :minlength="isRegister ? 10 : 1" autocomplete="current-password" />
              <button type="button" class="pass-toggle" :aria-label="showPass ? t('auth.hidePassword') : t('auth.showPassword')" @click="showPass = !showPass">
                <svg v-if="!showPass" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
              </button>
            </div>
            <div v-if="isRegister && password.length > 0" class="password-strength">
              <div class="strength-bar">
                <div class="strength-fill" :style="{ width: strengthPercent + '%' }" :class="strengthClass"></div>
              </div>
              <span class="strength-text" :class="strengthClass">{{ strengthLabel }}</span>
            </div>
          </div>

          <div v-if="isRegister" class="form-group">
            <label for="auth-password-confirm">{{ t('auth.confirmPassword') }}</label>
            <div class="input-wrapper">
              <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              <input
                class="input input-with-icon"
                id="auth-password-confirm"
                :class="{ 'input-error': confirmPassword && confirmPassword !== password }"
                :type="showPass ? 'text' : 'password'"
                v-model="confirmPassword"
                :placeholder="t('auth.confirmPlaceholder')"
                required
                minlength="10"
                autocomplete="new-password"
              />
            </div>
            <p v-if="confirmPassword && confirmPassword !== password" class="field-error">{{ t('auth.passwordMismatch') }}</p>
          </div>

          <router-link v-if="!isRegister" to="/forgot-password" style="display:block;text-align:right;font-size:12px;color:var(--accent);text-decoration:none;margin-top:-4px;margin-bottom:8px">{{ t('forgotPw.link') }}</router-link>
          <button class="btn btn-primary btn-submit" type="submit" :disabled="loading || (isRegister && (!confirmPassword || confirmPassword !== password))">
            <span v-if="loading" class="spinner" style="width:16px;height:16px;border-width:2px"></span>
            <template v-else>
              <svg v-if="!isRegister" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
              <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
            </template>
            {{ isRegister ? t('auth.createAccount') : t('auth.login') }}
          </button>
        </form>

        <p class="auth-toggle">
          {{ isRegister ? t('auth.hasAccount') : t('auth.noAccount') }}
          <button type="button" class="auth-toggle-button" @click="isRegister = !isRegister; error = ''; confirmPassword = ''">
            {{ isRegister ? t('auth.login') : t('auth.freeSignup') }}
          </button>
        </p>
      </div>
      <p class="auth-footer">M3U Playlist Editor &copy; {{ currentYear }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, inject, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useI18n } from '../langs/useI18n'
import { apiErrorMessage, apiErrorCode } from '../utils/apiError'
import { isDesktop } from '../desktop'

const { t } = useI18n()
const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const toast = inject('toast')

const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const isRegister = ref(false)
const databaseDown = ref(false)

// Sunucu ayakta ama veritabani yoksa /health 503 + database: unavailable doner.
onMounted(async () => {
  if (isDesktop) return
  try {
    const response = await fetch('/health', { cache: 'no-store' })
    if (response.status === 503) {
      const body = await response.json().catch(() => ({}))
      databaseDown.value = body?.database === 'unavailable'
    }
  } catch { /* sunucuya hic ulasilamiyor: form hatasi bunu soyler */ }
})
const loading = ref(false)
const error = ref('')
const showPass = ref(false)
const currentYear = new Date().getFullYear()

const strengthPercent = computed(() => {
  const p = password.value
  if (!p) return 0
  let score = 0
  if (p.length >= 6) score += 25
  if (p.length >= 10) score += 25
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score += 25
  if (/[0-9]/.test(p) || /[^A-Za-z0-9]/.test(p)) score += 25
  return score
})

const strengthClass = computed(() => {
  if (strengthPercent.value <= 25) return 'weak'
  if (strengthPercent.value <= 50) return 'fair'
  if (strengthPercent.value <= 75) return 'good'
  return 'strong'
})

const strengthLabel = computed(() => {
  if (strengthPercent.value <= 25) return t('passwordStrength.weak')
  if (strengthPercent.value <= 50) return t('passwordStrength.fair')
  if (strengthPercent.value <= 75) return t('passwordStrength.good')
  return t('passwordStrength.strong')
})

async function handleSubmit() {
  if (isRegister.value && password.value !== confirmPassword.value) {
    error.value = t('auth.passwordMismatch')
    return
  }
  loading.value = true
  error.value = ''
  try {
    if (isRegister.value) {
      await auth.register(email.value, password.value)
      toast(t('toast.accountCreated'), 'success')
    } else {
      await auth.login(email.value, password.value)
    }
    router.push(typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard')
  } catch (err) {
    if (apiErrorCode(err) === 'DATABASE_UNAVAILABLE') databaseDown.value = true
    error.value = apiErrorMessage(err, t, 'toast.genericError')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.auth-error.auth-db-down { align-items: flex-start; line-height: 1.5; background: var(--warning-soft, rgba(245,158,11,0.12)); border-color: rgba(245,158,11,0.35); color: var(--text-primary); }
.auth-error.auth-db-down svg { color: var(--warning, #f59e0b); margin-top: 2px; }
.auth-error.auth-db-down strong { color: var(--warning, #d97706); }
.auth-error.auth-db-down a { color: inherit; text-decoration: underline; }
.desktop-connecting { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; min-height: 60vh; color: var(--text-secondary); font-size: 14px; }
.auth-page {
  min-height: 100vh; display: flex; align-items: center; justify-content: center;
  padding: 20px; position: relative; overflow: hidden;
}
.auth-bg {
  position: absolute; inset: 0;
  background:
    radial-gradient(ellipse at 20% 50%, rgba(99,102,241,0.08) 0%, transparent 50%),
    radial-gradient(ellipse at 80% 20%, rgba(124,58,237,0.06) 0%, transparent 50%),
    radial-gradient(ellipse at 50% 80%, rgba(16,185,129,0.04) 0%, transparent 50%),
    var(--bg-primary);
}
.auth-container {
  position: relative; z-index: 1; width: 100%; max-width: 420px;
  display: flex; flex-direction: column; align-items: center;
}
.auth-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-xl); padding: 40px 36px;
  width: 100%; box-shadow: var(--shadow-lg);
  animation: fadeInScale 0.4s ease;
  backdrop-filter: blur(20px);
}
.auth-logo { text-align: center; margin-bottom: 32px; }
.logo-icon {
  width: 56px; height: 56px; margin: 0 auto 16px;
  background: var(--accent);
  border-radius: 16px; display: flex; align-items: center; justify-content: center;
  color: white; box-shadow: 0 4px 20px rgba(99,102,241,0.3);
}
.auth-title { font-size: 22px; font-weight: 700; letter-spacing: -0.3px; }
.auth-subtitle { color: var(--text-secondary); font-size: 13px; margin-top: 6px; }
.auth-form { display: flex; flex-direction: column; gap: 18px; }
.form-group { display: flex; flex-direction: column; gap: 6px; }
.form-group label { font-size: 12px; font-weight: 600; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.5px; }
.input-wrapper { position: relative; display: flex; align-items: center; }
.input-icon { position: absolute; left: 12px; color: var(--text-muted); pointer-events: none; }
.input-with-icon { padding-left: 38px; }
.pass-toggle {
  position: absolute; right: 10px; background: none; border: none;
  color: var(--text-muted); cursor: pointer; padding: 4px;
  transition: color var(--transition);
}
.pass-toggle:hover { color: var(--text-primary); }
.password-strength { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
.strength-bar { flex: 1; height: 3px; background: var(--bg-hover); border-radius: 2px; overflow: hidden; }
.strength-fill { height: 100%; border-radius: 2px; }
.strength-fill.weak { background: var(--danger); }
.strength-fill.fair { background: var(--warning); }
.strength-fill.good { background: #3b82f6; }
.strength-fill.strong { background: var(--success); }
.strength-text { font-size: 11px; font-weight: 500; white-space: nowrap; }
.strength-text.weak { color: var(--danger); }
.strength-text.fair { color: var(--warning); }
.strength-text.good { color: #3b82f6; }
.strength-text.strong { color: var(--success); }
.field-error { font-size: 11px; color: var(--danger); margin-top: 2px; }
.btn-submit { width: 100%; padding: 12px; font-size: 14px; font-weight: 600; margin-top: 4px; }
.auth-divider {
  display: flex; align-items: center; gap: 12px; margin: 24px 0;
  color: var(--text-muted); font-size: 12px;
}
.auth-divider::before, .auth-divider::after {
  content: ''; flex: 1; height: 1px; background: var(--border);
}
.auth-toggle { text-align: center; font-size: 13px; color: var(--text-secondary); }
.auth-toggle-button {
  color: var(--accent-hover); cursor: pointer; font-weight: 500;
  background: none; border: 0; padding: 6px;
  transition: color var(--transition);
}
.auth-toggle-button:hover { color: var(--text-primary); }
.auth-error {
  display: flex; align-items: center; gap: 8px;
  background: var(--danger-soft); border: 1px solid rgba(239,68,68,0.2);
  color: var(--danger); padding: 12px 14px; border-radius: var(--radius);
  font-size: 13px; margin-bottom: 8px; animation: fadeIn 0.2s ease;
}
.auth-error svg { flex-shrink: 0; }
.auth-footer { color: var(--text-muted); font-size: 11px; margin-top: 24px; }
</style>
