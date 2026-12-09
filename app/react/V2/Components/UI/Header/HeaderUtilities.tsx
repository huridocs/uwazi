import React, { type ReactNode } from 'react';
import { I18NLink } from '#app/I18N/I18NLinkV2.js';
import { t, Translate } from '#app/I18N/index.js';
import { AskBertButton } from '#V2/Components/AIAssistant/AskBertButton.js';
import { RequestStatus } from '../Notifications/RequestStatus.js';
import { LanguageDropdown } from './LanguageDropdown.js';
import { HeaderIcon, headerChipClass, headerIconButtonClass } from './headerIcons.js';
import type { MobileMenuAction } from './MobileMenuDropdown.js';

type HeaderUtilitiesProps = {
  isMobile: boolean;
  shouldShowLibrary: boolean;
  authenticatedUser: boolean;
  libraryUrl: string;
  barAction?: MobileMenuAction;
  optionsMenu: ReactNode;
  openLibrary: () => void;
};

const HeaderUtilities = ({
  isMobile,
  shouldShowLibrary,
  authenticatedUser,
  libraryUrl,
  barAction,
  optionsMenu,
  openLibrary,
}: HeaderUtilitiesProps) => (
  <div className="relative z-40 flex shrink-0 items-center gap-2 overflow-visible">
    <RequestStatus />
    {isMobile ? (
      <>
        <AskBertButton />
        {barAction ? (
          <I18NLink
            to={barAction.to}
            onClick={barAction.onClick}
            className={headerIconButtonClass}
            activeClassname="header-bar-button-active"
            aria-label={t('System', barAction.label, null, false)}
          >
            <HeaderIcon name={barAction.id === 'library' ? 'book-open' : 'log-in'} />
          </I18NLink>
        ) : null}
        {optionsMenu}
      </>
    ) : (
      <div data-testid="header-tools" className="flex items-center gap-2">
        <LanguageDropdown />
        <div className="header-bar-separator h-8 w-px shrink-0" aria-hidden="true" />
        <AskBertButton />
        {shouldShowLibrary ? (
          <I18NLink
            to={libraryUrl}
            onClick={openLibrary}
            className={headerChipClass}
            activeClassname="header-bar-button-active"
            aria-label={t('System', 'Library', null, false)}
          >
            <HeaderIcon name="book-open" />
            <Translate>Library</Translate>
          </I18NLink>
        ) : null}
        {authenticatedUser ? (
          <I18NLink
            to="/settings/account"
            className={headerChipClass}
            activeClassname="header-bar-button-active"
            aria-label={t('System', 'Settings', null, false)}
          >
            <HeaderIcon name="settings" />
            <Translate>Settings</Translate>
          </I18NLink>
        ) : (
          <I18NLink
            to="/login"
            className={headerChipClass}
            activeClassname="header-bar-button-active"
          >
            <HeaderIcon name="log-in" />
            <Translate>Sign in</Translate>
          </I18NLink>
        )}
      </div>
    )}
  </div>
);

export { HeaderUtilities };
