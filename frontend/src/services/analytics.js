const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim() || ''
export const isAnalyticsConfigured = /^G-[A-Z0-9]+$/.test(measurementId)
export const analyticsConsentKey = 'cham-sac-analytics-consent'

const disabledKey = `ga-disable-${measurementId}`
const advertisingConsent = {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
}
const pageTitles = new Map([
  ['/', 'Trang chủ'],
  ['/about-us', 'Về chúng mình'],
  ['/contact-us', 'Liên hệ'],
  ['/faq', 'Câu hỏi thường gặp'],
  ['/products', 'Sản phẩm'],
  ['/introduce-hlw26', 'Sản phẩm'],
  ['/cart', 'Giỏ hàng'],
  ['/checkout', 'Đặt hàng'],
  ['/payment', 'Thanh toán'],
  ['/payment/success', 'Trở về từ thanh toán'],
  ['/payment/cancel', 'Hủy thanh toán'],
  ['/ar', 'Trải nghiệm WebAR'],
  ['/questions', 'Câu hỏi'],
  ['/login', 'Đăng nhập'],
  ['/register', 'Đăng ký'],
  ['/data-policy', 'Chính sách dữ liệu'],
  ['/privacy-policy', 'Chính sách bảo mật'],
  ['/terms-of-use', 'Điều khoản sử dụng'],
])

let initialized = false
let analyticsGranted = false
let currentPage = null
let previousLocation = ''
const queuedPurchases = new Set()

export function readAnalyticsConsent() {
  if (!isAnalyticsConfigured) return null
  try {
    const consent = window.localStorage.getItem(analyticsConsentKey)
    return consent === 'granted' || consent === 'denied' ? consent : null
  } catch {
    return null
  }
}

export function storeAnalyticsConsent(consent) {
  try {
    window.localStorage.setItem(analyticsConsentKey, consent)
  } catch {
    // The current tab can still apply the choice when browser storage is blocked.
  }
}

export function getAnalyticsPage(pathname) {
  const path = pathname.replace(/\/+$/, '').toLowerCase() || '/'
  const title = pageTitles.get(path)
  if (title) return { path, title }
  if (/^\/products\/[a-f\d]{24}$/.test(path)) return { path, title: 'Chi tiết sản phẩm' }
  return null
}

function getInitialReferrer() {
  if (!document.referrer) return ''
  const referrer = new URL(document.referrer)
  if (referrer.origin !== window.location.origin) {
    return ['https:', 'http:'].includes(referrer.protocol) ? `${referrer.origin}/` : ''
  }
  const page = getAnalyticsPage(referrer.pathname)
  return page ? `${referrer.origin}${page.path}` : ''
}

function loadGoogleTag(page) {
  window.dataLayer ||= []
  window.gtag ||= function gtag() {
    window.dataLayer.push(arguments)
  }

  window.gtag('consent', 'default', { ...advertisingConsent, analytics_storage: 'denied' })
  window.gtag('consent', 'update', { analytics_storage: 'granted' })
  window.gtag('js', new Date())
  window.gtag('config', measurementId, {
    ...page,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    ...(import.meta.env.DEV ? { debug_mode: true } : {}),
  })

  const script = document.createElement('script')
  script.async = true
  script.referrerPolicy = 'no-referrer'
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
  document.head.append(script)
  initialized = true
  analyticsGranted = true
}

export function updateAnalyticsPage(page, consent) {
  if (!isAnalyticsConfigured) return

  if (consent !== 'granted' || !page) {
    currentPage = null
    if (!initialized) return
    window[disabledKey] = true
    if (consent !== 'granted' && analyticsGranted) {
      window.gtag('consent', 'update', { analytics_storage: 'denied' })
      analyticsGranted = false
      previousLocation = ''
    }
    return
  }

  const pageLocation = `${window.location.origin}${page.path}`
  if (currentPage?.page_location === pageLocation) return

  window[disabledKey] = false
  currentPage = {
    page_location: pageLocation,
    page_referrer: previousLocation || getInitialReferrer(),
    page_title: `${page.title} | Chạm Sắc Việt`,
  }
  previousLocation = pageLocation

  if (!initialized) {
    loadGoogleTag(currentPage)
  } else {
    if (!analyticsGranted) {
      window.gtag('consent', 'update', { analytics_storage: 'granted' })
      analyticsGranted = true
    }
    window.gtag('config', measurementId, { ...currentPage, update: true })
  }

  trackAnalyticsEvent('page_view')
}

export function trackAnalyticsEvent(name, parameters = {}) {
  if (!currentPage) return false

  window.gtag('event', name, { ...parameters, ...currentPage, send_to: measurementId })
  return true
}

export function trackEcommerceEvent(name, orderItems, details = {}) {
  if (!currentPage || orderItems.length === 0) return false

  const items = orderItems.map(({ productId, productName, unitPrice, quantity }) => ({
    item_id: String(productId),
    item_name: productName,
    price: Number(unitPrice),
    quantity: Number(quantity),
  }))
  const value = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  return trackAnalyticsEvent(name, { currency: 'VND', value, items, ...details })
}

export function trackPurchase(order, transactionId) {
  if (!transactionId || queuedPurchases.has(transactionId)) return

  const queued = trackEcommerceEvent('purchase', order.items || [], {
    transaction_id: transactionId,
    shipping: Number(order.shippingFee) || 0,
  })
  if (queued) queuedPurchases.add(transactionId)
}
