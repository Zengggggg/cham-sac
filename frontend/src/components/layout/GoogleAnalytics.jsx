import { useLayoutEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Button from '../ui/Button.jsx'
import { getAnalyticsPage, isAnalyticsConfigured, updateAnalyticsPage } from '../../services/analytics.js'
import './GoogleAnalytics.css'

export default function GoogleAnalytics({ consent, onConsentChange }) {
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    updateAnalyticsPage(getAnalyticsPage(pathname), consent)
  }, [pathname, consent])

  const page = getAnalyticsPage(pathname)
  if (!isAnalyticsConfigured || consent || !page || page.path === '/privacy-policy') return null

  return (
    <aside className="analytics-consent" aria-label="Lựa chọn đo lường truy cập">
      <p>
        Google Analytics giúp chúng mình hiểu cách bạn sử dụng website.{' '}
        <Link to="/privacy-policy">Chính sách bảo mật</Link>
      </p>
      <div className="analytics-consent__actions">
        <Button variant="secondary" onClick={() => onConsentChange('denied')}>Từ chối</Button>
        <Button variant="secondary" onClick={() => onConsentChange('granted')}>Cho phép</Button>
      </div>
    </aside>
  )
}
