import { EntityChanges } from '../EntityChanges.js';

const changes = (props: Partial<ConstructorParameters<typeof EntityChanges>[0]> = {}) =>
  new EntityChanges({
    sharedId: 'entity',
    title: false,
    icon: false,
    template: false,
    propertyIds: [],
    ...props,
  });

describe('EntityChanges', () => {
  describe('affectsReferencers', () => {
    const inherited = new Set(['inherited-prop']);

    it.each([
      ['the title', { title: true }],
      ['the icon', { icon: true }],
      ['the template', { template: true }],
      ['a property some template inherits', { propertyIds: ['other', 'inherited-prop'] }],
    ])('should be true when %s changed', (_case, props) => {
      expect(changes(props).affectsReferencers(inherited)).toBe(true);
    });

    it('should be false when only properties nobody inherits changed', () => {
      expect(changes({ propertyIds: ['other', 'another'] }).affectsReferencers(inherited)).toBe(
        false
      );
    });
  });

  it('should round-trip through its DTO, so it can travel in job params', () => {
    const original = changes({ title: true, propertyIds: ['a'] });

    expect(new EntityChanges(original.asDTO).asDTO).toEqual({
      sharedId: 'entity',
      title: true,
      icon: false,
      template: false,
      propertyIds: ['a'],
    });
  });
});
