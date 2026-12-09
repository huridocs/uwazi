import { getFixturesFactory } from '#api/utils/fixturesFactory.js';
import { DBFixture } from '#api/utils/testing_db.js';

const templateCommonProperties = [
  {
    _id: '6193bf8c86a5e87060962287',
    label: 'Title',
    name: 'title',
    isCommonProperty: true,
    type: 'text',
    prioritySorting: false,
    generatedId: false,
  },
  {
    _id: '6193bf8c86a5e87060962288',
    label: 'Date added',
    name: 'creationDate',
    isCommonProperty: true,
    type: 'date',
    prioritySorting: false,
  },
  {
    _id: '6193bf8c86a5e87060962289',
    label: 'Date modified',
    name: 'editDate',
    isCommonProperty: true,
    type: 'date',
    prioritySorting: false,
  },
];

const fixtureFactory = getFixturesFactory();

const fixtures: DBFixture = {
  settings: [
    {
      site_name: 'Uwazi',
      languages: [{ key: 'en', label: 'English', default: true }],
    },
  ],
  dictionaries: [
    fixtureFactory.thesauri('select_thesaurus', ['A']),
    fixtureFactory.thesauri('multiselect_thesaurus', ['A', 'B']),
    {
      name: 'select_thesaurus_2',
      _id: fixtureFactory.id('123456789'),
      values: [
        {
          id: 'A',
          label: 'A',
        },
      ],
    },
  ],
  templates: [
    fixtureFactory.template('template1', [], { default: true }),
    fixtureFactory.template('template2', [
      fixtureFactory.property('select_property', 'select', {
        content: fixtureFactory.id('select_thesaurus'),
      }),
      fixtureFactory.property('multiselect_property', 'multiselect', {
        content: fixtureFactory.id('multiselect_thesaurus'),
      }),
    ]),
    fixtureFactory.template('template3', [
      fixtureFactory.property('select_property', 'select', {
        content: fixtureFactory.id('select_thesaurus'),
      }),
    ]),
    fixtureFactory.template('template_without_properties', [], { default: false }),
    fixtureFactory.template('template_with_select_id', [
      fixtureFactory.property('select_property', 'select', {
        content: fixtureFactory.id('123456789').toHexString(),
      }),
    ]),
  ],
  translationsV2: [],
  relationtypes: [
    {
      _id: fixtureFactory.id('relation_type'),
      name: 'A -> B',
      __v: 0,
    },
  ],
};

export { templateCommonProperties, fixtures, fixtureFactory };
