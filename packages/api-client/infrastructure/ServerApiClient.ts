import { ControllerInvoker } from './ControllerInvoker.js';
import { ActivityLogClient } from './resources/ActivityLogClient.js';
import { DatavizClient } from './resources/DatavizClient.js';
import { EntitiesClient } from './resources/EntitiesClient.js';
import { LanguagesClient } from './resources/LanguagesClient.js';
import { PagesClient } from './resources/PagesClient.js';
import { ParagraphExtractionClient } from './resources/ParagraphExtractionClient.js';
import { RelationshipsClient } from './resources/RelationshipsClient.js';
import { RelationshipTypesClient } from './resources/RelationshipTypesClient.js';
import { SettingsClient } from './resources/SettingsClient.js';
import { TemplatesClient } from './resources/TemplatesClient.js';
import { ThesauriClient } from './resources/ThesauriClient.js';
import { TranslationsClient } from './resources/TranslationsClient.js';
import { UserGroupsClient } from './resources/UserGroupsClient.js';
import { UsersClient } from './resources/UsersClient.js';

/**
 * Typed, resource-grouped access to the API from server-side rendering. Every method answers what
 * the matching GET endpoint would send over HTTP, as the user of the page in scope (see
 * PageRequestScope), and rejects with a ServerApiError whenever that endpoint would answer with an
 * error status.
 */
class ServerApiClient {
  private static readonly invoker = new ControllerInvoker();

  readonly settings = new SettingsClient(ServerApiClient.invoker);

  readonly templates = new TemplatesClient(ServerApiClient.invoker);

  readonly thesauri = new ThesauriClient(ServerApiClient.invoker);

  readonly relationshipTypes = new RelationshipTypesClient(ServerApiClient.invoker);

  readonly translations = new TranslationsClient(ServerApiClient.invoker);

  readonly users = new UsersClient(ServerApiClient.invoker);

  readonly userGroups = new UserGroupsClient(ServerApiClient.invoker);

  readonly entities = new EntitiesClient(ServerApiClient.invoker);

  readonly relationships = new RelationshipsClient(ServerApiClient.invoker);

  readonly pages = new PagesClient(ServerApiClient.invoker);

  readonly dataviz = new DatavizClient(ServerApiClient.invoker);

  readonly paragraphExtraction = new ParagraphExtractionClient(ServerApiClient.invoker);

  readonly activityLog = new ActivityLogClient(ServerApiClient.invoker);

  readonly languages = new LanguagesClient(ServerApiClient.invoker);
}

/** The one client the server uses: it holds no per-request state. */
const serverApiClient = new ServerApiClient();

export { ServerApiClient, serverApiClient };
