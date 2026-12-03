import { ObjectId } from 'mongodb';
import request from 'supertest';

import { SettingsQueryServiceFactory } from '#api/core/infrastructure/factories/SettingsQueryServiceFactory.js';
import { getSharedConnection } from '#api/core/infrastructure/mongodb/common/getConnectionForCurrentTenant.js';
import { testingEnvironment } from '#api/utils/testingEnvironment.js';
import { setUpApp } from '#api/utils/testingRoutes.js';
import { testingTenants } from '#api/utils/testingTenants.js';
import { DBFixture } from '#api/utils/testing_db.js';
import { UserRole } from '#shared/types/userSchema.js';
import { UserSchema } from '#shared/types/userType.js';
import {
  expectedLinks,
  linkFixtures,
  newLinks,
} from '../../../../application/settings/specs/fixtures.js';
import {
  clearJobs,
  ensureBroadcastSettingsChangedRegistered,
  expectSettingsChangedJob,
} from '../../../../application/settings/specs/settingsChangedJob.js';
import { settingsRoutes } from '../routes.js';

const testConfigs = [
  { name: 'Mongo', postgresCore: false },
  { name: 'Postgres', postgresCore: true },
];

let currentUser: UserSchema;

const adminUser = {
  _id: new ObjectId(),
  username: 'admin',
  role: UserRole.ADMIN,
  email: 'user@test.com',
};

const editor = {
  _id: new ObjectId(),
  username: 'editor',
  role: UserRole.EDITOR,
  email: 'editor@test.com',
};

const collaborator = {
  _id: new ObjectId(),
  username: 'collaborator',
  role: UserRole.COLLABORATOR,
  email: 'collab@test.com',
};

function getUser() {
  return currentUser;
}

const app = setUpApp(settingsRoutes, (req, _res, next) => {
  req.user = getUser();
  next();
});

const fixtures: DBFixture = {
  ...linkFixtures,
  users: [adminUser, editor, collaborator],
};

describe('api/settings/links', () => {
  beforeAll(async () => {
    await testingEnvironment.setUp({}, { postgres: true });
  });

  afterAll(async () => testingEnvironment.tearDown());

  describe.each(testConfigs)('$name', ({ postgresCore }) => {
    beforeEach(async () => {
      await testingEnvironment.setUp(fixtures, {
        postgres: true,
        postgresMirror: postgresCore ? ['settings'] : [],
      });
      if (postgresCore) {
        testingTenants.changeCurrentTenant({
          ...testingTenants.current(),
          featureFlags: { postgresCore: true },
        });
      }
      ensureBroadcastSettingsChangedRegistered();
    });
    describe('GET', () => {
      it('should respond with links', async () => {
        const response = await request(app).get('/api/settings/links').expect(200);
        expect(response.body).toEqual(expectedLinks);
      });
    });

    describe('POST', () => {
      it.each([editor, collaborator])('$username should not be able save links', async user => {
        currentUser = user;
        const response = await request(app).post('/api/settings/links');
        expect(response.status).toEqual(401);
        expect(response.body).toEqual({ error: 'Unauthorized', message: 'Unauthorized' });
      });

      it('should overwrite links with new links', async () => {
        currentUser = adminUser;
        const response = await request(app).post('/api/settings/links').send(newLinks);
        expect(response.status).toEqual(200);
        // Command returns void; HTTP must re-read via QueryService (same as POST /api/settings).
        expect(response.body.links).toEqual(
          expect.arrayContaining(
            newLinks.map(link =>
              expect.objectContaining({
                title: link.title,
                type: link.type,
                id: expect.any(String),
              })
            )
          )
        );
        expect(response.body.links).toHaveLength(newLinks.length);
        const storedLinks =
          (
            await testingEnvironment.runWithContext(
              async () => SettingsQueryServiceFactory.default().forBroadcast(),
              postgresCore
                ? {
                    tenant: {
                      ...testingTenants.current(),
                      featureFlags: { postgresCore: true },
                    },
                  }
                : undefined
            )
          ).links || [];
        const serialize = (value: unknown) => JSON.parse(JSON.stringify(value));
        const asPersistedMenuItem = (link: {
          _id?: unknown;
          sublinks?: Record<string, unknown>[];
          [key: string]: unknown;
        }) => {
          const { _id, sublinks, ...rest } = link;
          return {
            ...rest,
            id: String(_id),
            ...(sublinks
              ? {
                  sublinks: sublinks.map(sublink => {
                    const { _id: subId, ...subRest } = sublink;
                    return {
                      ...subRest,
                      id: subId ? String(subId) : expect.any(String),
                    };
                  }),
                }
              : {}),
          };
        };
        expect(serialize(storedLinks)).toEqual(serialize(newLinks).map(asPersistedMenuItem));
      });

      it('should enqueue BroadcastSettingsChanged after save', async () => {
        currentUser = adminUser;
        await clearJobs(getSharedConnection());

        await request(app).post('/api/settings/links').send(newLinks).expect(200);

        await expectSettingsChangedJob({ postgresCore, db: getSharedConnection() });
      });

      it.each([
        {
          case: 'missing title',
          getInput: () => {
            const { title, ...rest } = newLinks[0];
            return [rest];
          },
          expectedFirstMessage: 'Required',
          expectedPath: '/links/0/title',
        },
        {
          case: 'missing type',
          getInput: () => {
            const { type, ...rest } = newLinks[0];
            return [rest];
          },
          expectedFirstMessage: 'Required',
          expectedPath: '/links/0/type',
        },
        {
          case: 'unexpected type',
          getInput: () => {
            const { type, ...rest } = newLinks[0];
            return [{ ...rest, type: 'unexpected' }];
          },
          expectedFirstMessage:
            "Invalid enum value. Expected 'link' | 'group', received 'unexpected'",
          expectedPath: '/links/0/type',
        },
        {
          case: 'that links have url',
          getInput: () => {
            const { url, ...rest } = newLinks[0];
            return [{ ...rest }];
          },
          expectedFirstMessage: 'Links of type link should have url',
          expectedPath: '/links/0',
        },
        {
          case: "that groups don't have url",
          getInput: () => [{ ...newLinks[1], url: 'unexpected' }],
          expectedFirstMessage: 'Links of type group should not have url',
          expectedPath: '/links/0',
        },
        {
          case: "that links don't have sublinks",
          getInput: () => [
            {
              ...newLinks[0],
              sublinks: [
                {
                  title: 'unexpected',
                  url: 'page/unexpectedid/unexpected',
                  type: 'link',
                  localId: 'unexpectedLocalId1Id',
                },
              ],
            },
          ],
          expectedFirstMessage: 'Links of type link should not have sublinks',
          expectedPath: '/links/0',
        },
        {
          case: 'that groups have sublinks',
          getInput: () => {
            const { sublinks, ...rest } = newLinks[1];
            return [rest];
          },
          expectedFirstMessage: 'Links of type group should have sublinks',
          expectedPath: '/links/0',
        },
        {
          case: 'missing sublink title',
          getInput: () => {
            const { sublinks, ...rest } = newLinks[1];
            const { title, ...sublink } = sublinks![0];
            return [{ ...rest, sublinks: [{ ...sublink }] }];
          },
          expectedFirstMessage: 'Required',
          expectedPath: '/links/0/sublinks/0/title',
        },
        {
          case: 'missing sublink url',
          getInput: () => {
            const { sublinks, ...rest } = newLinks[1];
            const { url, ...sublink } = sublinks![0];
            return [{ ...rest, sublinks: [{ ...sublink }] }];
          },
          expectedFirstMessage: 'Required',
          expectedPath: '/links/0/sublinks/0/url',
        },
        {
          case: 'missing sublink type',
          getInput: () => {
            const { sublinks, ...rest } = newLinks[1];
            const { type, ...sublink } = sublinks![0];
            return [{ ...rest, sublinks: [{ ...sublink }] }];
          },
          expectedFirstMessage: 'Invalid literal value, expected "link"',
          expectedPath: '/links/0/sublinks/0/type',
        },
        {
          case: 'unexpected sublink type',
          getInput: () => {
            const { sublinks, ...rest } = newLinks[1];
            const { type, ...sublink } = sublinks![0];
            return [{ ...rest, sublinks: [{ ...sublink, type: 'unexpected' }] }];
          },
          expectedFirstMessage: 'Invalid literal value, expected "link"',
          expectedPath: '/links/0/sublinks/0/type',
        },
      ])('should validate $case', async ({ getInput, expectedFirstMessage, expectedPath }) => {
        currentUser = adminUser;
        const input = getInput();
        const response = await request(app).post('/api/settings/links').send(input);
        expect(response.body.validations[0].message).toEqual(expectedFirstMessage);
        expect(response.body.validations[0].instancePath).toEqual(expectedPath);
        expect(response.status).toEqual(422);
      });
    });
  });
});
