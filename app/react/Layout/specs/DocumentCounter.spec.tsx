import { shallow, ShallowWrapper } from 'enzyme';
import React from 'react';
import { enzymeProps } from '#app/utils/enzymeNode.js';
import { DocumentCounter, EntityCounterProps } from '#app/Layout/DocumentCounter.js';

describe('DocumentCounter', () => {
  let component: ShallowWrapper<typeof DocumentCounter>;
  let props: EntityCounterProps;

  beforeEach(() => {
    props = {
      selectedEntitiesCount: 1,
      entityListCount: 5,
      entityTotal: 100,
      totalConnectionsCount: 3,
      hitsTotalRelation: 'eq',
    };
  });

  const render = () => {
    // eslint-disable-next-line react/jsx-props-no-spreading
    component = shallow(<DocumentCounter {...props} />);
  };

  describe('relationships content', () => {
    it('should show the relationships count', () => {
      render();
      const translate = enzymeProps(component.children().get(0));
      expect(translate.children).toBe(
        '**{{relationships}}** relationships, **{{entities}}** entities'
      );
      expect(translate.params).toEqual({ relationships: 3, entities: '100' });
    });
  });

  describe('entities content', () => {
    it('should show the number of selected, shown and total entities', () => {
      delete props.totalConnectionsCount;
      render();
      const translate = enzymeProps(component.children().get(0));
      expect(translate.children).toBe(
        '**{{selected}}** selected of **{{shown}}** shown of **{{total}}** entities'
      );
      expect(translate.params).toEqual({ selected: 1, shown: 5, total: '100' });
    });

    it('should not show the selected count when there is no selection', () => {
      delete props.totalConnectionsCount;
      props.selectedEntitiesCount = 0;
      render();
      const translate = enzymeProps(component.children().get(0));
      expect(translate.children).toBe('**{{shown}}** shown of **{{total}}** entities');
      expect(translate.params).toEqual({ shown: 5, total: '100' });
    });

    it('should show a + sign next to the total entities when hitsTotalRelation has the gte flag', () => {
      props.hitsTotalRelation = 'gte';
      render();
      expect(enzymeProps(component.children().get(0)).params).toMatchObject({ entities: '100+' });

      delete props.totalConnectionsCount;
      render();
      expect(enzymeProps(component.children().get(0)).params).toMatchObject({ total: '100+' });
    });
  });
});
