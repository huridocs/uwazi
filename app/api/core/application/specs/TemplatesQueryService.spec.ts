import { TemplatesQueryServiceFactory } from '#api/core/infrastructure/factories/TemplatesQueryServiceFactory.js';
import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { testingTenants } from '#api/utils/testingTenants.js';
import type { DBFixture } from '#api/utils/testing_db.js';
import type { TemplateView } from '../contracts/TemplateReadModels.js';

const f = getFixturesFactory();

const UNKNOWN_ID = 'ffffffffffffffffffffffff';
const MALFORMED_ID = 'not-a-valid-id';

const commonPropertiesOf = (template: string) => [
  {
    _id: f.idString(`${template} title`),
    name: 'title',
    label: 'Title',
    type: 'text' as const,
    isCommonProperty: true,
  },
  {
    _id: f.idString(`${template} creationDate`),
    name: 'creationDate',
    label: 'Date added',
    type: 'date' as const,
    isCommonProperty: true,
  },
];

const colorProperty = (template: string) => ({
  _id: f.idString(`${template} color`),
  name: 'color',
  label: 'Color',
  type: 'select' as const,
  content: f.idString('Colors'),
});

const descriptionProperty = {
  _id: f.idString('Place description'),
  name: 'description',
  label: 'Description',
  type: 'text' as const,
};

const fixtures: DBFixture = {
  settings: [{ languages: [{ key: 'en', label: 'English', default: true }] }],
  dictionaries: [f.thesauri('Colors', [['red', 'Red']]), f.thesauri('Unused', [])],
  templates: [
    {
      _id: f.id('Document'),
      name: 'Document',
      default: true,
      color: '#ff0000',
      entityViewPage: 'page-shared-id',
      processing: { active: true, totalJobs: 4, completedJobs: 1 },
      commonProperties: commonPropertiesOf('Document'),
      properties: [colorProperty('Document')],
    },
    {
      _id: f.id('Person'),
      name: 'Person',
      commonProperties: commonPropertiesOf('Person'),
      properties: [colorProperty('Person')],
    },
    {
      _id: f.id('Place'),
      name: 'Place',
      commonProperties: commonPropertiesOf('Place'),
      properties: [descriptionProperty],
    },
  ],
};

const view: Record<string, TemplateView> = {
  Document: {
    _id: f.idString('Document'),
    name: 'Document',
    default: true,
    color: '#ff0000',
    entityViewPage: 'page-shared-id',
    processing: { active: true, totalJobs: 4, completedJobs: 1 },
    commonProperties: commonPropertiesOf('Document'),
    properties: [colorProperty('Document')],
  },
  Person: {
    _id: f.idString('Person'),
    name: 'Person',
    default: false,
    commonProperties: commonPropertiesOf('Person'),
    properties: [colorProperty('Person')],
  },
  Place: {
    _id: f.idString('Place'),
    name: 'Place',
    default: false,
    commonProperties: commonPropertiesOf('Place'),
    properties: [descriptionProperty],
  },
};

const byName = (templates: TemplateView[]) =>
  [...templates].sort((a, b) => a.name.localeCompare(b.name));

const backends = [
  { name: 'Mongo', usePostgres: false },
  { name: 'Postgres', usePostgres: true },
];

describe('TemplatesQueryService', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({}, { postgres: true });
  });

  afterAll(async () => {
    await testingEnvironment.tearDown();
  });

  describe.each(backends)('$name', ({ usePostgres }) => {
    beforeEach(async () => {
      testingTenants.changeCurrentTenant({ featureFlags: { postgresCore: usePostgres } });
      await testingEnvironment.setFixtures(fixtures);
    });

    const sut = () =>
      testingEnvironment.runWithContext(() => TemplatesQueryServiceFactory.default());

    describe('list()', () => {
      it('should return every template', async () => {
        expect(byName(await sut().list())).toEqual([view.Document, view.Person, view.Place]);
      });
    });

    describe('findById()', () => {
      it('should return the template with that id', async () => {
        expect(await sut().findById(f.idString('Person'))).toEqual(view.Person);
      });

      it.each([
        ['unknown', UNKNOWN_ID],
        ['malformed', MALFORMED_ID],
      ])('should return undefined when the id is %s', async (_label, id) => {
        expect(await sut().findById(id)).toBeUndefined();
      });
    });

    describe('countByThesaurus()', () => {
      it('should count the templates with a property using the thesaurus', async () => {
        expect(await sut().countByThesaurus(f.idString('Colors'))).toBe(2);
      });

      it('should return 0 for a thesaurus no template uses', async () => {
        expect(await sut().countByThesaurus(f.idString('Unused'))).toBe(0);
      });
    });
  });
});
