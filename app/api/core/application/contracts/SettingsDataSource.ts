import { Settings } from '#api/core/domain/settings/Settings.js';
import { LanguageISO6391, LanguagesListSchema } from '#shared/types/commonTypes.js';
import { Settings as SettingsType } from '#shared/types/settingsType.js';

type ContactMailSettings = Pick<SettingsType, 'contactEmail' | 'senderEmail' | 'site_name'>;
type ExportFormatSettings = Pick<SettingsType, 'dateFormat' | 'site_name'>;

type SettingsUpdateOptions = {
  /**
   * The version the caller read. When given, the write happens only if the stored document is
   * still at that version, and fails with `SettingsVersionConflict` otherwise. Every write
   * increments the version, whether it was checked or not; one stored without a version is at 0.
   */
  expectedVersion?: number;
};

export interface SettingsDataSource {
  getLanguageKeys(): Promise<LanguageISO6391[]>;
  getDefaultLanguageKey(): Promise<LanguageISO6391>;
  getInstalledLanguages(): Promise<LanguagesListSchema>;
  find(): Promise<Settings | null>;
  get(): Promise<Settings>;
  update(settings: Settings, options?: SettingsUpdateOptions): Promise<Settings>;
  readPresentation(): Promise<Settings | null>;
  readLanguages(): Promise<LanguagesListSchema | undefined>;
  readOpenPublicEndpoint(): Promise<boolean>;
  readOcrServiceEnabled(): Promise<boolean>;
  readAllowedPublicTemplates(): Promise<SettingsType['allowedPublicTemplates']>;
  readContactMail(): Promise<ContactMailSettings>;
  readExportFormat(): Promise<ExportFormatSettings>;
  readPublicFormDestination(): Promise<string | undefined>;
  readMailerConfig(): Promise<string | undefined>;
  readNewRelationshipsAllowed(): Promise<boolean>;
  readFilterUnauthorizedRelated(): Promise<boolean>;
  readFeature<K extends keyof NonNullable<SettingsType['features']>>(
    name: K
  ): Promise<NonNullable<SettingsType['features']>[K] | undefined>;
  readSyncConfig(): Promise<SettingsType['sync']>;
  getNewRelationshipsConfiguration(): Promise<
    Exclude<Partial<Required<SettingsType>['features']['newRelationships']>, boolean | undefined>
  >;
}

export type { ContactMailSettings, ExportFormatSettings, SettingsUpdateOptions };
