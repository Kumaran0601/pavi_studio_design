import React from 'react';
import { defaultSettingsFallback } from '../../data/constants';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { WhatsAppFloat } from './WhatsAppFloat';
import { MobileCtaBar } from './MobileCtaBar';

export function PublicShell({ children, settings = defaultSettingsFallback }) {

  return (
    <div className="site-shell">
      <SiteHeader settings={settings} />
      <main>{children}</main>
      <SiteFooter settings={settings} />
      <WhatsAppFloat settings={settings} />
      <MobileCtaBar settings={settings} />
    </div>
  );
}
