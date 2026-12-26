import Script from "next/script";
import { GA_MEASUREMENT_ID, loadAnalytics } from "@/lib/analytics";
import { SITE } from "@/lib/site";

/**
 * Loads Google Analytics 4 in production builds (see lib/analytics.ts). Data is only
 * sent from the live domain, so local previews and preview deployments are not counted.
 */
export function Analytics() {
  if (!loadAnalytics) return null;
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="lazyOnload"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
var host = location.hostname.replace(/^www\\./, '');
if (host === '${SITE.domain}') {
  gtag('config', '${GA_MEASUREMENT_ID}');
  // One listener records every click towards a lead: phone, email and contact-page links.
  document.addEventListener('click', function (event) {
    var link = event.target instanceof Element && event.target.closest('a[href]');
    if (!link) return;
    var href = link.getAttribute('href') || '';
    var path = href.split(/[?#]/, 1)[0];
    var name = /^tel:/.test(href) ? 'phone_click' : /^mailto:/.test(href) ? 'email_click'
      : (path === '/contact' || path === '/contact/') ? 'contact_cta_click' : '';
    if (name) gtag('event', name, { page_path: location.pathname });
  }, true);
}`}
      </Script>
    </>
  );
}
