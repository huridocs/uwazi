import { V1RelationshipProperty } from '#api/core/domain/template/V1RelationshipProperty.js';
import { PropertyInheritedTypeMismatchError, PropertyTypeMismatchError } from '../errors.js';
import { TextProperty } from '../TextProperty.js';

describe('V1RelationshipProperty', () => {
  it('should set defaults values if not provided', () => {
    const property = V1RelationshipProperty.create({
      id: 'any',
      label: 'any',
      relationType: 'any',
      template: 'any',
    });

    expect(property).toMatchObject({
      type: 'relationship',
    });
  });

  it('should set properties correctly', () => {
    expect(
      V1RelationshipProperty.create({
        id: 'id',
        label: 'label',
        relationType: 'relationType',
        template: 'template',
      })
    ).toEqual({
      compatibleTypes: [],
      _name: {
        value: 'label',
      },
      id: 'id',
      label: 'label',
      relationType: 'relationType',
      type: 'relationship',

      content: '',
      inherit: undefined,
      inheritedPropertyId: undefined,

      noLabel: false,
      required: false,
      showInCard: false,
      template: 'template',

      defaultfilter: false,
      filter: false,
      prioritySorting: false,
    });

    expect(
      V1RelationshipProperty.create({
        id: 'id',
        label: 'label',
        relationType: 'relationType',
        template: 'template',
        content: 'content',
        inherit: { property: 'property', type: 'date' },
      })
    ).toEqual({
      compatibleTypes: [],
      _name: {
        value: 'label',
      },
      id: 'id',
      label: 'label',
      relationType: 'relationType',
      type: 'relationship',
      template: 'template',

      content: 'content',
      inherit: { property: 'property', type: 'date' },
      inheritedPropertyId: 'property',

      noLabel: false,
      required: false,
      showInCard: false,

      defaultfilter: false,
      filter: false,
      prioritySorting: false,
    });
  });

  it('should throw a type mismatch error when property types are inconsistent', () => {
    const wrongRelationship = V1RelationshipProperty.create({
      id: '',
      label: 'label',
      template: '',
      relationType: 'relationType',
    });
    (wrongRelationship as any).type = 'date';

    const relationship = V1RelationshipProperty.create({
      id: '',
      label: 'label',
      template: '',
      relationType: 'relationType',
    });

    expect(() => relationship.ensurePropertyIsConsistent(wrongRelationship)).toThrow(
      new PropertyTypeMismatchError(relationship, wrongRelationship)
    );
  });

  it('should throw a inherit type mismatch error when property inherit type are inconsistent', () => {
    const wrongRelationship = V1RelationshipProperty.create({
      id: '',
      label: 'label',
      template: '',
      content: 'content',
      relationType: 'relationType',
      inherit: {
        type: 'date',
        property: 'any_wrong',
      },
    });

    const relationship = V1RelationshipProperty.create({
      id: '',
      label: 'label',
      template: '',
      content: 'content',
      relationType: 'relationType',
      inherit: {
        type: 'text',
        property: 'any_wrong',
      },
    });

    expect(() => relationship.ensurePropertyIsConsistent(wrongRelationship)).toThrow(
      new PropertyInheritedTypeMismatchError(relationship, wrongRelationship)
    );

    expect(() => relationship.ensurePropertyIsConsistent(relationship)).not.toThrow();
  });

  describe('conflictsWith()', () => {
    const build = (inherit?: { type: 'text' | 'date'; property: string }) =>
      V1RelationshipProperty.create({
        id: '',
        label: 'label',
        template: '',
        content: 'content',
        relationType: 'relationType',
        inherit,
      });

    it('should report an inheritType conflict when inherited types differ', () => {
      const relationship = build({ type: 'text', property: 'prop' });
      const other = build({ type: 'date', property: 'prop' });

      expect(relationship.conflictsWith(other)).toEqual(['inheritType']);
    });

    it('should report no conflicts when inherited types match', () => {
      const relationship = build({ type: 'text', property: 'prop' });
      const other = build({ type: 'text', property: 'other_prop' });

      expect(relationship.conflictsWith(other)).toEqual([]);
    });

    it('should report only a type conflict against a same-name non-relationship property', () => {
      const relationship = build({ type: 'text', property: 'prop' });
      const text = new TextProperty({ id: '', label: 'label', template: '' });

      expect(relationship.conflictsWith(text)).toEqual(['type']);
    });
  });

  describe('createPropertyAssignment()', () => {
    it('should normalize, trim, and deduplicate values', () => {
      const relationship = V1RelationshipProperty.create({
        id: 'id',
        label: 'label',
        relationType: 'relationType',
        template: 'template',
      });

      const assignment = relationship.createPropertyAssignment({
        value: [
          { value: 'A', label: '', type: 'entity' },
          { value: 'A', label: '', type: 'entity' },
          { value: '', label: 'Label C', type: 'entity' },
          {
            value: 'B',
            label: 'Label B',
            inheritedType: 'text',
            inheritedValue: [{ value: 'valueB' }],
            icon: { id: 'any', label: 'iconB', type: 'img' },
            type: 'entity',
          },
        ],
        language: 'en',
      });

      expect(assignment).toEqual({
        language: 'en',
        name: relationship.name,
        type: relationship.type,
        isTranslatable: false,
        value: [
          {
            value: 'A',
            type: 'entity',
            label: '',
            inheritedValue: undefined,
            inheritedType: undefined,
            icon: undefined,
          },
          {
            value: 'B',
            label: 'Label B',
            inheritedValue: [{ value: 'valueB' }],
            inheritedType: 'text',
            icon: { id: 'any', label: 'iconB', type: 'img' },
            type: 'entity',
          },
        ],
      });
    });

    it('should allow empty value when not required', () => {
      const relationship = V1RelationshipProperty.create({
        id: 'id',
        label: 'label',
        relationType: 'relationType',
        template: 'template',
      });

      const assignment = relationship.createPropertyAssignment({ value: [], language: 'en' });

      expect(assignment).toEqual({
        language: 'en',
        name: relationship.name,
        type: relationship.type,
        isTranslatable: false,
        value: [],
      });
    });

    it('should keep attributes, including on a blank value', () => {
      const relationship = V1RelationshipProperty.create({
        id: 'id',
        label: 'label',
        relationType: 'relationType',
        template: 'template',
      });

      const assignment = relationship.createPropertyAssignment({
        value: [
          { value: 'shared-1', label: 'One', type: 'entity', attributes: ['sync_off'] },
          { value: '', label: '', type: 'entity', attributes: [] },
          { value: '', label: '', type: 'entity' },
        ],
        language: 'en',
      });

      expect(assignment.value).toEqual([
        { value: 'shared-1', label: 'One', type: 'entity', attributes: ['sync_off'] },
        { value: '', label: '', type: 'entity', attributes: [] },
      ]);
    });

    it('should throw if required and no value is provided', () => {
      const relationship = V1RelationshipProperty.create({
        id: 'id',
        label: 'label',
        relationType: 'relationType',
        template: 'template',
        required: true,
      });

      expect(() =>
        relationship.createPropertyAssignment({ value: [], language: 'en' }, true)
      ).toThrow('Relationship Property is required');
    });
  });
});
