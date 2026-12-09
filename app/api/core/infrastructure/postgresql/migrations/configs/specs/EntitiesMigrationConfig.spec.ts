import { ObjectId } from 'mongodb';
import { EntitiesMigrationConfig } from '../EntitiesMigrationConfig.js';

describe('EntitiesMigrationConfig', () => {
  it('should map mongo entities docs to entities rows', () => {
    const id = new ObjectId();
    const template = new ObjectId();

    const mapped = EntitiesMigrationConfig.mapDocument({
      _id: id,
      template,
      sharedId: 'shared-1',
      language: 'en',
      title: 'Title',
      published: true,
      metadata: { some: 'metadata' },
    });

    expect(EntitiesMigrationConfig.mongoCollection).toBe('entities');
    expect(EntitiesMigrationConfig.pgTable).toBe('entities');
    expect(mapped).toMatchObject({
      _id: id.toHexString(),
      template: template.toHexString(),
      sharedId: 'shared-1',
      title: 'Title',
      metadata: { some: 'metadata' },
      icon: { _id: null, type: '' },
      permissions: [],
    });
  });

  it('should strip null bytes from metadata, icon, and permissions', () => {
    const mapped = EntitiesMigrationConfig.mapDocument({
      _id: new ObjectId(),
      template: new ObjectId(),
      metadata: { note: 'meta\u0000data' },
      icon: { _id: 'flag1', type: 'flag', label: 'i\u0000con' },
      permissions: [{ refId: 'r1', type: 'read', level: 'pu\u0000blic' }],
    });

    expect(mapped.metadata).toEqual({ note: 'metadata' });
    expect(mapped.icon).toEqual({ _id: 'flag1', type: 'flag', label: 'icon' });
    expect(mapped.permissions).toEqual([{ refId: 'r1', type: 'read', level: 'public' }]);
  });
});
