/* eslint-disable max-statements */
import { ZodError } from 'zod';
import { Entity } from '#api/core/domain/entity/Entity.js';
import { TemplateBuilder } from '../../template/specs/TemplateBuilder.js';
import { TextProperty } from '../../template/TextProperty.js';
import { NumericProperty } from '../../template/NumericProperty.js';
import { DateProperty } from '../../template/DateProperty.js';
import { DateRangeProperty } from '../../template/DateRangeProperty.js';
import { MultiDateProperty } from '../../template/MultiDateProperty.js';
import { MultiDateRangeProperty } from '../../template/MultiDateRangeProperty.js';
import { SelectProperty } from '../../template/select/SelectProperty.js';
import { MultiSelectProperty } from '../../template/select/MultiSelectProperty.js';
import { GeolocationProperty } from '../../template/GeoLocationProperty.js';
import { LinkProperty } from '../../template/LinkProperty.js';
import { MarkdownProperty } from '../../template/MarkdownProperty.js';
import { ImageProperty } from '../../template/ImageProperty.js';
import { MediaProperty } from '../../template/MediaProperty.js';
import { PreviewProperty } from '../../template/PreviewProperty.js';
import { NestedProperty } from '../../template/NestedProperty.js';
import { V1RelationshipProperty } from '../../template/V1RelationshipProperty.js';
import { EntityTranslation } from '../EntityTranslation.js';
import {
  MissingTranslatedPropertyError,
  PropertyNotTranslatableError,
  RequiredTranslatedPropertyError,
} from '../errors.js';
import { GenerateIdProperty } from '../../template/GenerateIdProperty.js';

const createSampleTemplate = () =>
  TemplateBuilder.aTemplate({ id: 'template-123' })
    .withProperties([
      new TextProperty({
        id: 'text',
        template: 'template-123',
        label: 'Text',
      }),
      new NumericProperty({
        id: 'numeric',
        template: 'template-123',
        label: 'Numeric',
      }),
      new DateProperty({
        id: 'date',
        label: 'Date',
        template: 'template-123',
      }),
      new DateRangeProperty({
        id: 'dateRange',
        label: 'Date Range',
        template: 'template-123',
      }),
      new GeolocationProperty({
        id: 'geolocation',
        label: 'Geolocation',
        template: 'template-123',
      }),
      new ImageProperty({
        id: 'image',
        label: 'Image',
        template: 'template-123',
      }),
      new LinkProperty({
        id: 'link',
        label: 'Link',
        template: 'template-123',
      }),
      new MarkdownProperty({
        id: 'markdown',
        label: 'Markdown',
        template: 'template-123',
      }),
      new MediaProperty({
        id: 'media',
        label: 'Media',
        template: 'template-123',
      }),
      new MultiDateProperty({
        id: 'multidate',
        label: 'Multi Date',
        template: 'template-123',
      }),
      new MultiDateRangeProperty({
        id: 'multidaterange',
        label: 'Multi Date Range',
        template: 'template-123',
      }),
      new MultiSelectProperty({
        id: 'multiselect',
        label: 'Multi Select',
        template: 'template-123',
        content: 'thes-123',
      }),
      new NestedProperty({
        id: 'nested',
        label: 'Nested',
        template: 'template-123',
      }),
      new PreviewProperty({
        id: 'preview',
        label: 'Preview',
        template: 'template-123',
      }),
      V1RelationshipProperty.create({
        id: 'relationship',
        label: 'Relationship',
        relationType: 'rel-type-123',
        template: 'template-123',
      }),
      new SelectProperty({
        id: 'select',
        label: 'Select',
        template: 'template-123',
        content: 'thes-123',
      }),
      new GenerateIdProperty({
        id: 'generatedid',
        label: 'Generated ID',
        template: 'template-123',
      }),
    ])
    .build();

describe('Entity', () => {
  it('should create an Entity in multiple languages', () => {
    const template = createSampleTemplate();

    const entity = Entity.create({
      languages: ['en', 'fr', 'es'],
      template,
    });

    const entityLanguage = new EntityTranslation({
      id: undefined,
      metadata: template.createDefaultPropertyAssignments(),
      language: 'en',
    });

    expect(entity.sharedId).toEqual(expect.any(String));
    expect(entity.getTranslation('en').creationDate.value[0].value).toEqual(expect.any(Number));

    expect(entity.translations).toEqual({
      en: { ...entityLanguage, id: { value: expect.any(String) } },
      es: { ...entityLanguage, id: { value: expect.any(String) }, language: 'es' },
      fr: { ...entityLanguage, id: { value: expect.any(String) }, language: 'fr' },
    });
  });

  it('should sync values in all languages when no language is specified', () => {
    const entity = Entity.create({
      languages: ['en', 'fr', 'es'],
      template: createSampleTemplate(),
      userId: 'user-456',
    });

    entity.setPropertyAssignmentsInAllLanguages([
      entity.template.createPropertyAssignment('text', {
        value: [{ value: 'A description in multiple languages' }],
      }),

      entity.template.createPropertyAssignment('numeric', { value: [{ value: 42 }] }),

      entity.template.createPropertyAssignment('date', {
        value: [{ value: 1609459200000 }],
      }),

      entity.template.createPropertyAssignment('date_range', {
        value: [{ value: { from: 1609459200000, to: 1612137600000 } }],
      }),

      entity.template.createPropertyAssignment('geolocation_geolocation', {
        value: [{ value: { lat: 48.8566, lon: 2.3522, label: 'Paris' } }],
      }),

      entity.template.createPropertyAssignment('image', {
        value: [{ value: '/api/files/image.jpg' }],
      }),

      entity.template.createPropertyAssignment('link', {
        value: [{ value: { url: 'https://example.com', label: 'Example' } }],
      }),

      entity.template.createPropertyAssignment('markdown', {
        value: [{ value: '<p>A description in multiple languages</p>' }],
      }),

      entity.template.createPropertyAssignment('multi_date', {
        value: [{ value: 1609459200000 }, { value: 1612137600000 }],
      }),

      entity.template.createPropertyAssignment('multi_date_range', {
        value: [
          { value: { from: 1609459200000, to: 1612137600000 } },
          { value: { from: 1609459200000, to: 1612137600000 } },
        ],
      }),

      entity.template.createPropertyAssignment('multi_select', {
        value: [
          { value: 'tag1', label: 'Tag One' },
          { value: 'tag2', label: 'Tag Two' },
        ],
        language: 'en',
      }),
      entity.template.createPropertyAssignment('multi_select', {
        value: [
          { value: 'tag1', label: 'Tag Uno' },
          { value: 'tag2', label: 'Tag Dos' },
        ],
        language: 'es',
      }),
      entity.template.createPropertyAssignment('multi_select', {
        value: [
          { value: 'tag1', label: 'Tag Un' },
          { value: 'tag2', label: 'Tag Deux' },
        ],
        language: 'fr',
      }),

      entity.template.createPropertyAssignment('select', {
        value: [{ value: 'us', label: 'United States' }],
        language: 'en',
      }),

      entity.template.createPropertyAssignment('select', {
        value: [{ value: 'us', label: 'États-Unis' }],
        language: 'fr',
      }),
      entity.template.createPropertyAssignment('select', {
        value: [{ value: 'us', label: 'Estados Unidos' }],
        language: 'es',
      }),

      entity.template.createPropertyAssignment('generated_id', {
        value: [{ value: 'ADSAD-231' }],
      }),

      entity.template.createPropertyAssignment('media', {
        value: [{ value: '/api/files/media.jpg' }],
      }),

      // entity.template.createPropertyAssignment('nested', {
      //   value: [
      //     {
      //       value: {
      //         key1: [{ value: 'value1' }],
      //         key2: [{ value: 'value2' }],
      //       },
      //     },
      //   ],
      // }),
    ]);

    expect(entity.getPropertyAssignments('text').map(item => item.value)).toEqual([
      [{ value: 'A description in multiple languages' }],
      [{ value: 'A description in multiple languages' }],
      [{ value: 'A description in multiple languages' }],
    ]);

    expect(entity.getPropertyAssignments('numeric').map(item => item.value)).toEqual([
      [{ value: 42 }],
      [{ value: 42 }],
      [{ value: 42 }],
    ]);

    expect(entity.getPropertyAssignments('date').map(item => item.value)).toEqual([
      [{ value: 1609459200000 }],
      [{ value: 1609459200000 }],
      [{ value: 1609459200000 }],
    ]);

    expect(
      entity.getPropertyAssignments('geolocation_geolocation').map(item => item.value)
    ).toEqual([
      [{ value: { lat: 48.8566, lon: 2.3522, label: 'Paris' } }],
      [{ value: { lat: 48.8566, lon: 2.3522, label: 'Paris' } }],
      [{ value: { lat: 48.8566, lon: 2.3522, label: 'Paris' } }],
    ]);

    expect(entity.getPropertyAssignments('image').map(item => item.value)).toEqual([
      [{ value: '/api/files/image.jpg' }],
      [{ value: '/api/files/image.jpg' }],
      [{ value: '/api/files/image.jpg' }],
    ]);

    expect(entity.getPropertyAssignments('link').map(item => item.value)).toEqual([
      [{ value: { url: 'https://example.com', label: 'Example' } }],
      [{ value: { url: 'https://example.com', label: 'Example' } }],
      [{ value: { url: 'https://example.com', label: 'Example' } }],
    ]);

    expect(entity.getPropertyAssignments('markdown').map(item => item.value)).toEqual([
      [{ value: '<p>A description in multiple languages</p>' }],
      [{ value: '<p>A description in multiple languages</p>' }],
      [{ value: '<p>A description in multiple languages</p>' }],
    ]);

    expect(entity.getPropertyAssignments('multi_date').map(item => item.value)).toEqual([
      [{ value: 1609459200000 }, { value: 1612137600000 }],
      [{ value: 1609459200000 }, { value: 1612137600000 }],
      [{ value: 1609459200000 }, { value: 1612137600000 }],
    ]);

    expect(entity.getPropertyAssignments('multi_date_range').map(item => item.value)).toEqual([
      [
        { value: { from: 1609459200000, to: 1612137600000 } },
        { value: { from: 1609459200000, to: 1612137600000 } },
      ],
      [
        { value: { from: 1609459200000, to: 1612137600000 } },
        { value: { from: 1609459200000, to: 1612137600000 } },
      ],
      [
        { value: { from: 1609459200000, to: 1612137600000 } },
        { value: { from: 1609459200000, to: 1612137600000 } },
      ],
    ]);

    expect(entity.getPropertyAssignments('select').map(item => item.value)).toEqual([
      [{ value: 'us', label: 'United States' }],
      [{ value: 'us', label: 'États-Unis' }],
      [{ value: 'us', label: 'Estados Unidos' }],
    ]);

    expect(entity.getPropertyAssignments('multi_select').map(item => item.value)).toEqual([
      [
        { value: 'tag1', label: 'Tag One' },
        { value: 'tag2', label: 'Tag Two' },
      ],
      [
        { value: 'tag1', label: 'Tag Un' },
        { value: 'tag2', label: 'Tag Deux' },
      ],
      [
        { value: 'tag1', label: 'Tag Uno' },
        { value: 'tag2', label: 'Tag Dos' },
      ],
    ]);

    expect(entity.getPropertyAssignments('media').map(item => item.value)).toEqual([
      [{ value: '/api/files/media.jpg' }],
      [{ value: '/api/files/media.jpg' }],
      [{ value: '/api/files/media.jpg' }],
    ]);
  });

  it('should allow partial updates when setting values', () => {
    const entity = Entity.create({
      languages: ['en', 'fr', 'es'],
      template: createSampleTemplate(),
      userId: 'user-456',
    });

    entity.setPropertyAssignmentsInAllLanguages([
      entity.template.createPropertyAssignment('numeric', { value: [{ value: 42 }] }),
    ]);

    entity.setPropertyAssignmentsInAllLanguages([
      entity.template.createPropertyAssignment('text', {
        value: [{ value: 'A description in multiple languages' }],
      }),
    ]);

    const entityLanguage = new EntityTranslation({
      id: undefined,
      language: 'en',
      metadata: {
        ...entity.template.createDefaultPropertyAssignments(),
        text: entity.template.createPropertyAssignment('text', {
          value: [{ value: 'A description in multiple languages' }],
        }),
        numeric: entity.template.createPropertyAssignment('numeric', { value: [{ value: 42 }] }),
        editDate: entity.template.createPropertyAssignment('editDate', {
          value: [{ value: expect.any(Number) }],
        }),
      },
    });

    expect(entity.translations).toEqual({
      en: { ...entityLanguage, id: { value: expect.any(String) } },
      es: { ...entityLanguage, id: { value: expect.any(String) }, language: 'es' },
      fr: { ...entityLanguage, id: { value: expect.any(String) }, language: 'fr' },
    });
  });

  it('should update the editDate when setting values', async () => {
    const entity = Entity.create({
      languages: ['en', 'pt'],
      template: createSampleTemplate(),
      userId: 'user-456',
    });

    entity.setPropertyAssignments(
      [
        entity.template.createPropertyAssignment('title', {
          value: [{ value: 'A title in English' }],
        }),
      ],
      'en'
    );

    const firstEditDateEn = entity.getTranslation('en').editDate.value[0].value;
    const firstEditDatePt = entity.getTranslation('pt').editDate.value;

    // eslint-disable-next-line no-promise-executor-return
    await new Promise(resolve => setTimeout(resolve, 500));

    entity.setPropertyAssignments(
      [
        entity.template.createPropertyAssignment('title', {
          value: [{ value: 'A new title in English 2' }],
        }),
      ],
      'en'
    );

    expect(entity.getTranslation('en').editDate.value[0].value).toBeGreaterThan(firstEditDateEn);
    expect(entity.getTranslation('pt').editDate.value).toEqual(firstEditDatePt);
  });

  describe('Property synchronization across languages', () => {
    describe('Properties that SHOULD sync across all languages', () => {
      it('should sync numeric properties even when target language is specified', () => {
        const entity = Entity.create({
          languages: ['en', 'fr', 'es'],
          template: createSampleTemplate(),
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [entity.template.createPropertyAssignment('numeric', { value: [{ value: 42 }] })],
          'en'
        );

        expect(entity.getTranslation('en').metadata.numeric.value).toEqual([{ value: 42 }]);
        expect(entity.getTranslation('fr').metadata.numeric.value).toEqual([{ value: 42 }]);
        expect(entity.getTranslation('es').metadata.numeric.value).toEqual([{ value: 42 }]);
      });

      it('should sync date properties even when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new DateProperty({
              id: 'eventDate',
              name: 'eventDate',
              template: 'template-123',
              label: 'Event Date',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [template.createPropertyAssignment('eventDate', { value: [{ value: 1609459200000 }] })],
          'en'
        );

        expect(entity.getTranslation('en').metadata.eventDate.value).toEqual([
          { value: 1609459200000 },
        ]);
        expect(entity.getTranslation('fr').metadata.eventDate.value).toEqual([
          { value: 1609459200000 },
        ]);
      });

      it('should sync date range properties even when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new DateRangeProperty({
              id: 'period',
              name: 'period',
              template: 'template-123',
              label: 'Period',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('period', {
              value: [{ value: { from: 1609459200000, to: 1612137600000 } }],
            }),
          ],
          'en'
        );

        expect(entity.getTranslation('en').metadata.period.value).toEqual([
          { value: { from: 1609459200000, to: 1612137600000 } },
        ]);
        expect(entity.getTranslation('fr').metadata.period.value).toEqual([
          { value: { from: 1609459200000, to: 1612137600000 } },
        ]);
      });

      it('should sync multi date properties even when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new MultiDateProperty({
              id: 'events',
              name: 'events',
              template: 'template-123',
              label: 'Events',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('events', {
              value: [{ value: 1609459200000 }, { value: 1612137600000 }],
            }),
          ],
          'en'
        );

        expect(entity.getTranslation('en').metadata.events.value).toEqual([
          { value: 1609459200000 },
          { value: 1612137600000 },
        ]);
        expect(entity.getTranslation('fr').metadata.events.value).toEqual([
          { value: 1609459200000 },
          { value: 1612137600000 },
        ]);
      });

      it('should sync multi date range properties even when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new MultiDateRangeProperty({
              id: 'periods',
              name: 'periods',
              template: 'template-123',
              label: 'Periods',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('periods', {
              value: [
                { value: { from: 1609459200000, to: 1612137600000 } },
                { value: { from: 1614556800000, to: 1617235200000 } },
              ],
            }),
          ],
          'en'
        );

        expect(entity.getTranslation('en').metadata.periods.value).toEqual([
          { value: { from: 1609459200000, to: 1612137600000 } },
          { value: { from: 1614556800000, to: 1617235200000 } },
        ]);
        expect(entity.getTranslation('fr').metadata.periods.value).toEqual([
          { value: { from: 1609459200000, to: 1612137600000 } },
          { value: { from: 1614556800000, to: 1617235200000 } },
        ]);
      });

      it('should sync geolocation properties even when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new GeolocationProperty({
              id: 'place',
              name: 'place',
              template: 'template-123',
              label: 'Place',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('place', {
              value: [{ value: { lat: 40.7128, lon: -74.006, label: 'New York' } }],
            }),
          ],
          'en'
        );

        expect(entity.getTranslation('en').metadata.place.value).toEqual([
          { value: { lat: 40.7128, lon: -74.006, label: 'New York' } },
        ]);
        expect(entity.getTranslation('fr').metadata.place.value).toEqual([
          { value: { lat: 40.7128, lon: -74.006, label: 'New York' } },
        ]);
      });

      it('should sync nested properties even when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new NestedProperty({
              id: 'nested',
              name: 'nested',
              template: 'template-123',
              label: 'Nested',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('nested', {
              value: [
                {
                  value: {
                    key1: [{ value: 'value1' }],
                    key2: [{ value: 'value2' }],
                  },
                },
              ],
            }),
          ],
          'en'
        );

        expect(entity.getTranslation('en').metadata.nested.value).toEqual([
          {
            value: {
              key1: [{ value: 'value1' }],
              key2: [{ value: 'value2' }],
            },
          },
        ]);
        expect(entity.getTranslation('fr').metadata.nested.value).toEqual([
          {
            value: {
              key1: [{ value: 'value1' }],
              key2: [{ value: 'value2' }],
            },
          },
        ]);
      });

      it('should sync generated ID properties even when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new GenerateIdProperty({
              id: 'genId',
              name: 'genId',
              template: 'template-123',
              label: 'Generated ID',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('genId', {
              value: [{ value: 'AUTO-123' }],
            }),
          ],
          'en'
        );

        expect(entity.getTranslation('en').metadata.genId.value).toEqual([{ value: 'AUTO-123' }]);
        expect(entity.getTranslation('fr').metadata.genId.value).toEqual([{ value: 'AUTO-123' }]);
      });
    });

    describe('Properties that should NOT sync across languages', () => {
      it('should NOT sync text properties when target language is specified', () => {
        const entity = Entity.create({
          languages: ['en', 'fr', 'es'],
          template: createSampleTemplate(),
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            entity.template.createPropertyAssignment('text', {
              value: [{ value: 'Description in English' }],
            }),
          ],
          'en'
        );

        entity.setPropertyAssignments(
          [
            entity.template.createPropertyAssignment('text', {
              value: [{ value: 'Description en français' }],
            }),
          ],
          'fr'
        );

        expect(entity.getTranslation('en').metadata.text.value).toEqual([
          { value: 'Description in English' },
        ]);
        expect(entity.getTranslation('fr').metadata.text.value).toEqual([
          { value: 'Description en français' },
        ]);
        expect(entity.getTranslation('es').metadata.text.value).toEqual([]);
      });

      it('should NOT sync markdown properties when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new MarkdownProperty({
              id: 'content',
              name: 'content',
              template: 'template-123',
              label: 'Content',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('content', {
              value: [{ value: '<p>English content</p>' }],
            }),
          ],
          'en'
        );

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('content', {
              value: [{ value: '<p>Contenu en français</p>' }],
            }),
          ],
          'fr'
        );

        expect(entity.getTranslation('en').metadata.content.value).toEqual([
          { value: '<p>English content</p>' },
        ]);
        expect(entity.getTranslation('fr').metadata.content.value).toEqual([
          { value: '<p>Contenu en français</p>' },
        ]);
      });

      it('should NOT sync link properties when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new LinkProperty({
              id: 'website',
              name: 'website',
              template: 'template-123',
              label: 'Website',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('website', {
              value: [{ value: { url: 'https://example.com/en', label: 'English Site' } }],
            }),
          ],
          'en'
        );

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('website', {
              value: [{ value: { url: 'https://example.com/fr', label: 'Site en Français' } }],
            }),
          ],
          'fr'
        );

        expect(entity.getTranslation('en').metadata.website.value).toEqual([
          { value: { url: 'https://example.com/en', label: 'English Site' } },
        ]);
        expect(entity.getTranslation('fr').metadata.website.value).toEqual([
          { value: { url: 'https://example.com/fr', label: 'Site en Français' } },
        ]);
      });

      it('should NOT sync image properties when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new ImageProperty({
              id: 'photo',
              name: 'photo',
              template: 'template-123',
              label: 'Photo',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('photo', {
              value: [{ value: '/api/files/image-en.jpg' }],
            }),
          ],
          'en'
        );

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('photo', {
              value: [{ value: '/api/files/image-fr.jpg' }],
            }),
          ],
          'fr'
        );

        expect(entity.getTranslation('en').metadata.photo.value).toEqual([
          { value: '/api/files/image-en.jpg' },
        ]);
        expect(entity.getTranslation('fr').metadata.photo.value).toEqual([
          { value: '/api/files/image-fr.jpg' },
        ]);
      });

      it('should NOT sync media properties when target language is specified', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new MediaProperty({
              id: 'video',
              name: 'video',
              template: 'template-123',
              label: 'Video',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('video', {
              value: [{ value: '/api/files/video-en.mp4' }],
            }),
          ],
          'en'
        );

        entity.setPropertyAssignments(
          [
            template.createPropertyAssignment('video', {
              value: [{ value: '/api/files/video-fr.mp4' }],
            }),
          ],
          'fr'
        );

        expect(entity.getTranslation('en').metadata.video.value).toEqual([
          { value: '/api/files/video-en.mp4' },
        ]);
        expect(entity.getTranslation('fr').metadata.video.value).toEqual([
          { value: '/api/files/video-fr.mp4' },
        ]);
      });

      it('should maintain language-specific labels for Select properties', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new SelectProperty({
              id: 'fruits',
              template: 'template-123',
              label: 'select',
              content: 'thes-123',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        const selectAssignments = [
          template.createPropertyAssignment('select', {
            value: [{ value: 'apple', label: 'Apple in English' }],
            language: 'en',
          }),
          template.createPropertyAssignment('select', {
            value: [{ value: 'apple', label: 'Apple in French' }],
            language: 'fr',
          }),
        ];

        entity.setPropertyAssignments(selectAssignments, 'en');

        expect(entity.getTranslation('en').metadata.select).toEqual(selectAssignments[0]);
        expect(entity.getTranslation('fr').metadata.select).toEqual(selectAssignments[1]);
      });

      it('should maintain language-specific labels for MultiSelect properties', () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            new MultiSelectProperty({
              id: 'fruits',
              template: 'template-123',
              label: 'multiselect',
              content: 'thes-123',
            }),
          ])
          .build();

        const entity = Entity.create({
          languages: ['en', 'fr'],
          template,
          userId: 'user-456',
        });

        const multiSelectAssignments = [
          template.createPropertyAssignment('multiselect', {
            value: [
              { value: 'banana', label: 'Banana in English' },
              { value: 'orange', label: 'Orange in English' },
            ],
            language: 'en',
          }),
          template.createPropertyAssignment('multiselect', {
            value: [
              { value: 'banana', label: 'Banana in French' },
              { value: 'orange', label: 'Orange in French' },
            ],
            language: 'fr',
          }),
        ];

        entity.setPropertyAssignmentsInAllLanguages(multiSelectAssignments);

        expect(entity.getTranslation('en').metadata.multiselect).toEqual(multiSelectAssignments[0]);
        expect(entity.getTranslation('fr').metadata.multiselect).toEqual(multiSelectAssignments[1]);
      });

      it('should maintain language-specific labels for Relationship properties', async () => {
        const template = TemplateBuilder.aTemplate({ id: 'template-123' })
          .withProperties([
            V1RelationshipProperty.create({
              id: 'text_rel',
              template: 'template-123',
              label: 'text_rel',
              required: true,
              relationType: 'relationType',
              inherit: {
                type: 'text',
                property: 'text',
              },
            }),
          ])
          .build();

        const entity = Entity.create({ languages: ['en', 'fr'], template, userId: 'user-456' });

        entity.setPropertyAssignmentsInAllLanguages([
          template.createPropertyAssignment('text_rel', {
            value: [
              {
                value: 'B1',
                label: 'B1 EN',
                inheritedType: 'text',
                inheritedValue: [{ value: 'Text EN' }],
                icon: { id: 'any_id', label: 'iconB1', type: 'img' },
                type: 'entity',
              },
            ],
            language: 'en',
          }),
          template.createPropertyAssignment('text_rel', {
            value: [
              {
                value: 'B1',
                label: 'B1 FR',
                inheritedType: 'text',
                inheritedValue: [{ value: 'Text FR' }],
                icon: { id: 'any_id', label: 'iconB1', type: 'img' },
                type: 'entity',
              },
            ],
            language: 'fr',
          }),
        ]);

        expect(entity.getPropertyAssignments('text_rel')).toEqual([
          {
            name: 'text_rel',
            type: 'relationship',
            language: 'en',
            value: [
              {
                value: 'B1',
                label: 'B1 EN',
                inheritedType: 'text',
                inheritedValue: [{ value: 'Text EN' }],
                icon: { id: 'any_id', label: 'iconB1', type: 'img' },
                type: 'entity',
              },
            ],
            isTranslatable: false,
          },
          {
            name: 'text_rel',
            type: 'relationship',
            language: 'fr',
            value: [
              {
                value: 'B1',
                label: 'B1 FR',
                inheritedType: 'text',
                inheritedValue: [{ value: 'Text FR' }],
                icon: { id: 'any_id', label: 'iconB1', type: 'img' },
                type: 'entity',
              },
            ],
            isTranslatable: false,
          },
        ]);
      });
    });
  });

  describe('validate for required Properties when settings values', () => {
    it('should require Text', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-text' })
        .withProperties([
          new TextProperty({
            id: 'text',
            template: 'template-req-text',
            label: 'Text',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Text Property is required'
      );
    });

    it('should require Numeric', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-numeric' })
        .withProperties([
          new NumericProperty({
            id: 'numeric',
            template: 'template-req-numeric',
            label: 'Numeric',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Numeric Property is required'
      );
    });

    it('should require Date', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-date' })
        .withProperties([
          new DateProperty({
            id: 'date',
            template: 'template-req-date',
            label: 'Date',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Date Property is required'
      );
    });

    it('should require Date Range', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-daterange' })
        .withProperties([
          new DateRangeProperty({
            id: 'dr',
            template: 'template-req-daterange',
            label: 'DR',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Date Range Property is required'
      );
    });

    it('should require Multi Date', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-multidate' })
        .withProperties([
          new MultiDateProperty({
            id: 'md',
            template: 'template-req-multidate',
            label: 'MD',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Multi Date Property is required'
      );
    });

    it('should require Multi Date Range', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-mdr' })
        .withProperties([
          new MultiDateRangeProperty({
            id: 'mdr',
            template: 'template-req-mdr',
            label: 'MDR',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Multi Date Range Property is required'
      );
    });

    it('should require Select', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-select' })
        .withProperties([
          new SelectProperty({
            id: 'sel',
            template: 'template-req-select',
            label: 'SEL',
            required: true,
            content: 'thes-1',
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Select Property is required'
      );
    });

    it('should require MultiSelect', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-ms' })
        .withProperties([
          new MultiSelectProperty({
            id: 'ms',
            template: 'template-req-ms',
            label: 'MS',
            required: true,
            content: 'thes-1',
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Select/MultiSelect Property is required'
      );
    });

    it('should require Geolocation', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-geo' })
        .withProperties([
          new GeolocationProperty({
            id: 'geo',
            template: 'template-req-geo',
            label: 'GEO',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Geolocation Property is required'
      );
    });

    it('should require Link', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-link' })
        .withProperties([
          new LinkProperty({
            id: 'link',
            template: 'template-req-link',
            label: 'LINK',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Link Property is required'
      );
    });

    it('should require Markdown', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-md' })
        .withProperties([
          new MarkdownProperty({
            id: 'md',
            template: 'template-req-md',
            label: 'MD',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Markdown Property is required'
      );
    });

    it('should require Image', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-img' })
        .withProperties([
          new ImageProperty({
            id: 'img',
            template: 'template-req-img',
            label: 'IMG',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Image Property is required'
      );
    });

    it('should require Media', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-media' })
        .withProperties([
          new MediaProperty({
            id: 'media',
            template: 'template-req-media',
            label: 'MEDIA',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Media Property is required'
      );
    });

    it('should require Nested', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-nested' })
        .withProperties([
          new NestedProperty({
            id: 'nest',
            template: 'template-req-nested',
            label: 'NEST',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Nested Property is required'
      );
    });

    it('should require Relationship', () => {
      const template = TemplateBuilder.aTemplate({ id: 'template-req-rel' })
        .withProperties([
          V1RelationshipProperty.create({
            id: 'rel',
            name: 'rel',
            label: 'REL',
            template: 'template-req-rel',
            relationType: 'rt1',
            content: 'template-req-rel',
            required: true,
          }),
        ])
        .build();

      const entity = Entity.create({ languages: ['en'], template, userId: 'user-req' });

      expect(() => entity.setPropertyAssignmentsInAllLanguages([], true)).toThrow(
        'Relationship Property is required'
      );
    });
  });

  describe('Update method', () => {
    const sampleEntity = () =>
      Entity.create({
        template: createSampleTemplate(),
        languages: ['en'],
      });

    it('should update common fields', () => {
      const entity = sampleEntity();

      const icon = { id: 'icon-id', label: 'icon-label', type: 'emoji' };

      entity.update({ icon, generatedToc: true });

      expect(entity.icon).toEqual(icon);
      expect(entity.generatedToc).toEqual(true);

      entity.update({});

      expect(entity.icon).toEqual(icon);
      expect(entity.generatedToc).toEqual(true);

      entity.update({ generatedToc: false });

      expect(entity.icon).toEqual(icon);
      expect(entity.generatedToc).toEqual(false);

      entity.update({ icon: undefined });

      expect(entity.icon).toEqual(undefined);
      expect(entity.generatedToc).toEqual(false);
    });

    it('should update editDate for all translations when update is called', async () => {
      const entity = Entity.create({
        languages: ['en', 'pt'],
        template: createSampleTemplate(),
        userId: 'user-456',
      });

      entity.update({ icon: { id: 'icon-id', label: 'label', type: 'emoji' } });

      const firstEditDateEn = entity.getTranslation('en').editDate.value[0].value;
      const firstEditDatePt = entity.getTranslation('pt').editDate.value[0].value;

      // eslint-disable-next-line no-promise-executor-return
      await new Promise(resolve => setTimeout(resolve, 500));

      entity.update({ icon: { id: 'new-icon', label: 'label', type: 'emoji' } });

      expect(entity.getTranslation('en').editDate.value[0].value).toBeGreaterThan(firstEditDateEn);
      expect(entity.getTranslation('pt').editDate.value[0].value).toBeGreaterThan(firstEditDatePt);
    });

    it('should NOT update editDate when update is called with no changes', async () => {
      const entity = Entity.create({
        languages: ['en', 'pt'],
        template: createSampleTemplate(),
        userId: 'user-456',
      });

      const icon = { id: 'icon-id', label: 'icon-label', type: 'emoji' };
      entity.update({ icon });

      const editDateEnBefore = entity.getTranslation('en').editDate.value[0].value;
      const editDatePtBefore = entity.getTranslation('pt').editDate.value[0].value;

      // eslint-disable-next-line no-promise-executor-return
      await new Promise(resolve => setTimeout(resolve, 500));

      entity.update({ icon });

      expect(entity.getTranslation('en').editDate.value[0].value).toEqual(editDateEnBefore);
      expect(entity.getTranslation('pt').editDate.value[0].value).toEqual(editDatePtBefore);
    });
  });

  describe('Changing Template', () => {
    it('should handle metadata migration when changing templates', () => {
      const originalTemplate = TemplateBuilder.aTemplate({ id: 'old-template' })
        .withProperties([
          new TextProperty({
            id: 'common_text',
            template: 'old-template',
            label: 'Common Text',
          }),
          new NumericProperty({
            id: 'common_numeric',
            template: 'old-template',
            label: 'Common Numeric',
          }),
          new TextProperty({
            id: 'old_only_text',
            template: 'old-template',
            label: 'Old Only Text',
          }),
          new NumericProperty({
            id: 'type_change_property',
            template: 'old-template',
            label: 'Type Change Property',
          }),
        ])
        .build();

      const newTemplate = TemplateBuilder.aTemplate({ id: 'new-template' })
        .withProperties([
          new TextProperty({
            id: 'common_text',
            template: 'new-template',
            label: 'Common Text',
          }),
          new NumericProperty({
            id: 'common_numeric',
            template: 'new-template',
            label: 'Common Numeric',
          }),
          new TextProperty({
            id: 'type_change_property',
            template: 'new-template',
            label: 'Type Change Property',
          }),
          new SelectProperty({
            id: 'select_new',
            template: 'new-template',
            label: 'New Select',
            content: 'thes-1',
          }),
        ])
        .build();

      const entity = Entity.create({
        languages: ['en', 'es'],
        template: originalTemplate,
      });

      entity.setPropertyAssignmentsInAllLanguages([
        entity.template.createPropertyAssignment('title', {
          value: [{ value: 'Entity Title' }],
        }),
        entity.template.createPropertyAssignment('common_text', {
          value: [{ value: 'Common text value' }],
        }),
        entity.template.createPropertyAssignment('common_numeric', {
          value: [{ value: 42 }],
        }),
        entity.template.createPropertyAssignment('old_only_text', {
          value: [{ value: 'This will be removed' }],
        }),
        entity.template.createPropertyAssignment('type_change_property', {
          value: [{ value: 100 }],
        }),
      ]);

      entity.changeTemplate(newTemplate);

      expect(entity.translations).toEqual({
        en: {
          id: expect.any(Object),
          language: 'en',
          metadata: {
            title: {
              name: 'title',
              value: [{ value: 'Entity Title' }],
              type: 'text',
              isTranslatable: true,
            },
            creationDate: {
              name: 'creationDate',
              value: [{ value: expect.any(Number) }],
              type: 'date',
              isTranslatable: false,
            },
            editDate: {
              name: 'editDate',
              value: [{ value: expect.any(Number) }],
              type: 'date',
              isTranslatable: false,
            },
            common_text: {
              name: 'common_text',
              type: 'text',
              value: [{ value: 'Common text value' }],
              isTranslatable: true,
            },
            common_numeric: {
              name: 'common_numeric',
              value: [{ value: 42 }],
              type: 'numeric',
              isTranslatable: false,
            },
            type_change_property: {
              name: 'type_change_property',
              value: [],
              type: 'text',
              isTranslatable: true,
            },
            new_select: {
              name: 'new_select',
              type: 'select',
              language: 'n/a',
              value: [],
              isTranslatable: false,
            },
          },
        },
        es: {
          id: expect.any(Object),
          language: 'es',
          metadata: {
            title: {
              name: 'title',
              value: [{ value: 'Entity Title' }],
              type: 'text',
              isTranslatable: true,
            },
            creationDate: {
              name: 'creationDate',
              value: [{ value: expect.any(Number) }],
              type: 'date',
              isTranslatable: false,
            },
            editDate: {
              name: 'editDate',
              value: [{ value: expect.any(Number) }],
              type: 'date',
              isTranslatable: false,
            },
            common_text: {
              name: 'common_text',
              type: 'text',
              value: [{ value: 'Common text value' }],
              isTranslatable: true,
            },
            common_numeric: {
              name: 'common_numeric',
              value: [{ value: 42 }],
              type: 'numeric',
              isTranslatable: false,
            },
            type_change_property: {
              name: 'type_change_property',
              value: [],
              type: 'text',
              isTranslatable: true,
            },
            new_select: {
              name: 'new_select',
              type: 'select',
              language: 'n/a',
              value: [],
              isTranslatable: false,
            },
          },
        },
      });
    });
  });

  describe('Entity previous version', () => {
    it('should return the correct previous version of the Entity', () => {
      const entity = new Entity({
        template: createSampleTemplate(),
        icon: { id: 'id', label: 'label', type: 'emoji' },
        generatedToc: true,
        sharedId: 'sharedId',
        userId: 'userId',
        translations: [
          { language: 'en', id: 'id_1', metadata: {} },
          { language: 'es', id: 'id_1', metadata: {} },
        ],
      });

      entity.update({ icon: undefined, generatedToc: false });

      entity.setPropertyAssignments(
        [
          entity.template.createPropertyAssignment('text', {
            value: [{ value: 'New text value' }],
          }),
        ],
        'en'
      );

      expect(entity.asDTO).toMatchObject({ icon: undefined, generatedToc: false });
      expect(entity.getTranslation('en').metadata.text).toEqual({
        name: 'text',
        value: [{ value: 'New text value' }],
        type: 'text',
        isTranslatable: true,
      });

      expect(entity.previousVersion.asDTO.translations).toMatchObject([
        {
          id: 'id_1',
          language: 'en',
          metadata: {
            text: { name: 'text', value: [], type: 'text', isTranslatable: true },
          },
        },
        {
          id: 'id_1',
          language: 'es',
          metadata: {
            text: { name: 'text', value: [], type: 'text', isTranslatable: true },
          },
        },
      ]);

      expect(entity.previousVersion).toMatchObject({
        icon: { id: 'id', label: 'label', type: 'emoji' },
        generatedToc: true,
      });
    });
  });

  describe('hasChanged method', () => {
    const createTestEntity = () =>
      new Entity({
        sharedId: 'sharedId',
        template: createSampleTemplate(),
        translations: [
          {
            language: 'en',
            id: 'id_1',
            metadata: {
              text: {
                isTranslatable: true,
                name: 'text',
                type: 'text',
                value: [{ value: 'text' }],
              },
            },
          },
        ],
      });

    it('should return TRUE when a property value changes', () => {
      const entity = createTestEntity();

      expect(entity.hasChanged).toBe(false);

      entity.setPropertyAssignments(
        [entity.template.createPropertyAssignment('text', { value: [{ value: 'New text' }] })],
        'en'
      );

      expect(entity.hasChanged).toBe(true);
    });

    it('should return TRUE when icon changes', () => {
      const entity = createTestEntity();

      expect(entity.hasChanged).toBe(false);

      entity.update({ icon: { id: 'icon-123', type: 'image', label: 'Icon Label' } });

      expect(entity.hasChanged).toBe(true);
    });

    it('should return FALSE when updated with an equal icon and unchanged generatedToc', () => {
      const entity = new Entity({
        sharedId: 'sharedId',
        template: createSampleTemplate(),
        icon: { id: 'icon-123', type: 'image', label: 'Icon Label' },
        generatedToc: false,
        translations: [{ language: 'en', id: 'id_1' }],
      });

      entity.update({ icon: { id: 'icon-123', type: 'image', label: 'Icon Label' } });
      entity.update({ generatedToc: undefined });
      entity.update({ generatedToc: false });

      expect(entity.hasChanged).toBe(false);
    });

    it('should keep the previous version untouched by later changes', () => {
      const entity = new Entity({
        sharedId: 'sharedId',
        template: createSampleTemplate(),
        translations: [
          {
            language: 'en',
            id: 'id_1',
            metadata: {
              text: {
                isTranslatable: true,
                name: 'text',
                type: 'text',
                value: [{ value: 'text' }],
              },
              editDate: {
                isTranslatable: false,
                name: 'editDate',
                type: 'date',
                value: [{ value: 1 }],
              },
            },
          },
        ],
      });

      entity.setPropertyAssignments(
        [entity.template.createPropertyAssignment('text', { value: [{ value: 'New text' }] })],
        'en'
      );
      entity.update({ icon: { id: 'icon-123', type: 'image', label: 'Icon Label' } });

      const [previous] = entity.previousVersion.asDTO.translations;
      expect(previous.metadata!.text.value).toEqual([{ value: 'text' }]);
      expect(previous.metadata!.editDate.value).toEqual([{ value: 1 }]);
    });

    it('should return TRUE when generatedToc changes', () => {
      const entity = createTestEntity();

      expect(entity.hasChanged).toBe(false);

      entity.update({ generatedToc: true });

      expect(entity.hasChanged).toBe(true);
    });

    it('should return TRUE when property is cleared', () => {
      const entity = createTestEntity();

      expect(entity.hasChanged).toBe(false);

      entity.setPropertyAssignments(
        [entity.template.createPropertyAssignment('text', { value: [] })],
        'en'
      );

      expect(entity.hasChanged).toBe(true);
    });

    it('should return TRUE when template changes', () => {
      const template2 = TemplateBuilder.aTemplate({ id: 'different-template' })
        .withProperties([
          new TextProperty({
            id: 'text',
            template: 'different-template',
            label: 'Text',
          }),
        ])
        .build();

      const entity = createTestEntity();

      expect(entity.hasChanged).toBe(false);

      entity.changeTemplate(template2);

      expect(entity.hasChanged).toBe(true);
    });
  });

  describe('changes', () => {
    const createLoadedEntity = () =>
      new Entity({
        sharedId: 'sharedId',
        template: createSampleTemplate(),
        icon: { id: 'icon-1', type: 'Icons', label: 'Icon' },
        translations: [
          {
            language: 'en',
            id: 'id_en',
            metadata: {
              title: {
                isTranslatable: true,
                name: 'title',
                type: 'text',
                value: [{ value: 'Title' }],
              },
            },
          },
          { language: 'es', id: 'id_es' },
        ],
      });

    it('should report nothing when the entity is unchanged', () => {
      expect(createLoadedEntity().changes.asDTO).toEqual({
        sharedId: 'sharedId',
        title: false,
        icon: false,
        template: false,
        propertyIds: [],
      });
    });

    it('should report the ids of the properties whose value changed in any language', () => {
      const entity = createLoadedEntity();

      entity.setPropertyAssignments(
        [entity.template.createPropertyAssignment('text', { value: [{ value: 'New text' }] })],
        'es'
      );

      const { asDTO } = entity.changes;
      expect(asDTO.propertyIds).toContain('text');
      expect(asDTO.propertyIds).not.toContain('numeric');
      expect(asDTO).toMatchObject({ title: false, icon: false, template: false });
    });

    it('should report a title change', () => {
      const entity = createLoadedEntity();

      entity.setPropertyAssignments(
        [entity.template.createPropertyAssignment('title', { value: [{ value: 'New title' }] })],
        'en'
      );

      expect(entity.changes.asDTO.title).toBe(true);
    });

    it('should report an icon change', () => {
      const entity = createLoadedEntity();

      entity.update({ icon: { id: 'icon-2', type: 'Icons', label: 'Other icon' } });

      expect(entity.changes.asDTO.icon).toBe(true);
    });

    it('should not report an icon set to an equal one', () => {
      const entity = createLoadedEntity();

      entity.update({ icon: { id: 'icon-1', type: 'Icons', label: 'Icon' } });

      expect(entity.changes.asDTO.icon).toBe(false);
    });

    it('should report a template change', () => {
      const entity = createLoadedEntity();

      entity.changeTemplate(
        TemplateBuilder.aTemplate({ id: 'other-template' })
          .withProperties([
            new TextProperty({ id: 'text', template: 'other-template', label: 'Text' }),
          ])
          .build()
      );

      expect(entity.changes.asDTO.template).toBe(true);
    });
  });

  describe('changedLanguages', () => {
    const createLoadedEntity = () =>
      new Entity({
        sharedId: 'sharedId',
        template: createSampleTemplate(),
        translations: [
          { language: 'en', id: 'id_en' },
          { language: 'pt', id: 'id_pt' },
        ],
      });

    it('should be empty when nothing changed', () => {
      const entity = createLoadedEntity();

      entity.update({});

      expect(entity.changedLanguages).toEqual([]);
    });

    it('should only include the language of a changed translatable property', () => {
      const entity = createLoadedEntity();

      entity.setPropertyAssignments(
        [entity.template.createPropertyAssignment('text', { value: [{ value: 'texto' }] })],
        'pt'
      );

      expect(entity.changedLanguages).toEqual(['pt']);
    });

    it('should include every language when a language-independent property changes', () => {
      const entity = createLoadedEntity();

      entity.setPropertyAssignments(
        [entity.template.createPropertyAssignment('numeric', { value: [{ value: 42 }] })],
        'pt'
      );

      expect(entity.changedLanguages).toEqual(['en', 'pt']);
    });

    it('should ignore values set again as loaded from storage', () => {
      const entity = new Entity({
        sharedId: 'sharedId',
        template: createSampleTemplate(),
        translations: (['en', 'pt'] as const).map(language => ({
          language,
          id: `id_${language}`,
          metadata: {
            text: {
              name: 'text',
              type: 'text',
              isTranslatable: true,
              language,
              value: [{ value: 'same' }],
            },
            numeric: {
              name: 'numeric',
              type: 'numeric',
              isTranslatable: false,
              language,
              value: [{ value: 1 }],
            },
          } as any,
        })),
      });

      entity.setPropertyAssignments(
        [
          entity.template.createPropertyAssignment('text', { value: [{ value: 'same' }] }),
          entity.template.createPropertyAssignment('numeric', { value: [{ value: 1 }] }),
        ],
        'pt'
      );

      expect(entity.changedLanguages).toEqual([]);
      expect(entity.hasChanged).toBe(false);
    });

    it('should include every language when an entity-level field changes', () => {
      const entity = createLoadedEntity();

      entity.update({ icon: { id: 'icon-123', type: 'image', label: 'Icon Label' } });

      expect(entity.changedLanguages).toEqual(['en', 'pt']);
    });

    it('should include every language when the template changes', () => {
      const entity = createLoadedEntity();

      entity.changeTemplate(TemplateBuilder.aTemplate({ id: 'other-template' }).build());

      expect(entity.changedLanguages).toEqual(['en', 'pt']);
    });

    it('should ignore a change to editDate only', () => {
      const entity = createLoadedEntity();

      entity.getTranslation('pt').refreshEditDate(12345);

      expect(entity.hasChanged).toBe(true);
      expect(entity.changedLanguages).toEqual([]);
    });

    it('should only include the language whose title changed', () => {
      const entity = createLoadedEntity();

      entity.setPropertyAssignments(
        [entity.template.createPropertyAssignment('title', { value: [{ value: 'título' }] })],
        'pt'
      );

      expect(entity.changedLanguages).toEqual(['pt']);
    });

    it('should include a language added by ensureTranslations', () => {
      const entity = createLoadedEntity();

      entity.ensureTranslations(['en', 'pt', 'es'], 'en');

      expect(entity.changedLanguages).toEqual(['es']);
    });
  });

  describe('translations', () => {
    const template = () =>
      TemplateBuilder.aTemplate({ id: 'template' })
        .withProperties([
          new TextProperty({ id: 'text', template: 'template', label: 'Summary', required: true }),
          new NumericProperty({ id: 'numeric', template: 'template', label: 'Amount' }),
          new SelectProperty({
            id: 'select',
            template: 'template',
            label: 'Country',
            content: 'thesaurus',
          }),
        ])
        .build();

    const loadedEntity = () =>
      new Entity({
        sharedId: 'sharedId',
        template: template(),
        translations: [
          {
            language: 'en',
            id: 'id_en',
            metadata: {
              title: {
                name: 'title',
                type: 'text',
                isTranslatable: true,
                value: [{ value: 'Title' }],
              },
              summary: {
                name: 'summary',
                type: 'text',
                isTranslatable: true,
                value: [{ value: 'Text' }],
              },
              country: {
                name: 'country',
                type: 'select',
                isTranslatable: false,
                language: 'en',
                value: [{ value: 'fr', label: 'France' }],
              } as any,
            },
          },
          { language: 'es', id: 'id_es' },
        ],
      });

    const assignment = (entity: Entity, name: string, value: string) =>
      entity.template.createPropertyAssignment(name, { value: [{ value }] });

    describe('ensureTranslations', () => {
      it('should copy missing languages from the source language', () => {
        const entity = loadedEntity();

        entity.ensureTranslations(['en', 'es', 'pt'], 'en');

        const pt = entity.getTranslation('pt');
        expect(pt.id.value).not.toBe('id_en');
        expect(pt.title.value).toEqual([{ value: 'Title' }]);
        expect(pt.getValue('summary').value).toEqual([{ value: 'Text' }]);
        expect(pt.getValue('country')).toMatchObject({ language: 'pt' });
        expect(entity.getTranslation('es').title.value).toEqual([]);
      });

      it('should keep the copied language-scoped values editable in the new language', () => {
        const entity = loadedEntity();
        entity.ensureTranslations(['en', 'pt'], 'en');

        entity.setPropertyAssignments(
          [
            entity.template.createPropertyAssignment('country', {
              value: [{ value: 'fr', label: 'França' }],
              language: 'pt',
            }),
          ],
          'pt'
        );

        expect(entity.getTranslation('pt').getValue('country').value).toEqual([
          { value: 'fr', label: 'França' },
        ]);
      });
    });

    describe('newLanguages', () => {
      it('should list the translations added since the entity was loaded', () => {
        const entity = loadedEntity();
        expect(entity.newLanguages).toEqual([]);

        entity.ensureTranslations(['en', 'es', 'pt'], 'en');

        expect(entity.newLanguages).toEqual(['pt']);
      });
    });

    describe('setTranslatedPropertyAssignments', () => {
      it('should set translatable values only in the given language', () => {
        const entity = loadedEntity();

        entity.setTranslatedPropertyAssignments({
          language: 'es',
          assignments: [
            assignment(entity, 'title', 'Título'),
            assignment(entity, 'summary', 'Texto'),
          ],
        });

        expect(entity.getTranslation('es').getValue('summary').value).toEqual([{ value: 'Texto' }]);
        expect(entity.getTranslation('en').getValue('summary').value).toEqual([{ value: 'Text' }]);
      });

      it('should not replace properties that were not assigned', () => {
        const entity = loadedEntity();

        entity.setTranslatedPropertyAssignments({
          language: 'en',
          assignments: [
            assignment(entity, 'title', 'Updated'),
            assignment(entity, 'summary', 'Text'),
          ],
        });

        expect(entity.getTranslation('en').getValue('country').value).toEqual([
          { value: 'fr', label: 'France' },
        ]);
      });

      it('should reject language-independent properties', () => {
        const entity = loadedEntity();

        expect(() =>
          entity.setTranslatedPropertyAssignments({
            language: 'es',
            assignments: [
              assignment(entity, 'title', 'Título'),
              assignment(entity, 'summary', 'Texto'),
              entity.template.createPropertyAssignment('amount', { value: [{ value: 1 }] }),
            ],
          })
        ).toThrow(new PropertyNotTranslatableError('es', 'amount'));
      });

      it('should reject a translation missing a translatable property', () => {
        const entity = loadedEntity();

        expect(() =>
          entity.setTranslatedPropertyAssignments({
            language: 'es',
            assignments: [assignment(entity, 'title', 'Título')],
          })
        ).toThrow(new MissingTranslatedPropertyError('es', 'summary'));
      });

      it.each([
        ['the title', 'title', 'summary'],
        ['a required property', 'summary', 'title'],
      ])('should reject %s sent empty', (_case, emptyProperty, filledProperty) => {
        const entity = loadedEntity();

        expect(() =>
          entity.setTranslatedPropertyAssignments({
            language: 'es',
            assignments: [
              entity.template.createPropertyAssignment(emptyProperty, { value: [] }),
              assignment(entity, filledProperty, 'Texto'),
            ],
            partial: true,
          })
        ).toThrow(new RequiredTranslatedPropertyError('es', emptyProperty));
      });

      describe('when partial translations are allowed', () => {
        it('should set the provided values and keep the rest', () => {
          const entity = loadedEntity();
          entity.ensureTranslations(['en', 'es', 'pt'], 'en');

          entity.setTranslatedPropertyAssignments({
            language: 'pt',
            assignments: [assignment(entity, 'title', 'Título')],
            partial: true,
          });

          const pt = entity.getTranslation('pt');
          expect(pt.title.value).toEqual([{ value: 'Título' }]);
          expect(pt.getValue('summary').value).toEqual([{ value: 'Text' }]);
        });

        it('should still reject language-independent properties', () => {
          const entity = loadedEntity();

          expect(() =>
            entity.setTranslatedPropertyAssignments({
              language: 'es',
              assignments: [
                entity.template.createPropertyAssignment('amount', { value: [{ value: 1 }] }),
              ],
              partial: true,
            })
          ).toThrow(new PropertyNotTranslatableError('es', 'amount'));
        });
      });
    });

    describe('validateRequiredProperties', () => {
      it('should fail when a required property is empty in any language', () => {
        const entity = loadedEntity();

        expect(() => entity.validateRequiredProperties()).toThrow(ZodError);
      });
    });
  });
});
