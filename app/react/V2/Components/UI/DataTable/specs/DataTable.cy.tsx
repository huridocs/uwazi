import React, { useState } from 'react';
import { mount } from 'cypress/react';
import { DataTable } from '../DataTable.js';

type Place = { rowId: string; name: string; country: string; year: string };

const places: Place[] = Array.from({ length: 30 }, (_, index) => ({
  rowId: String(index),
  name: `Place ${index}`,
  country: `Country ${index}`,
  year: String(2000 + index),
}));

const columns = [
  { id: 'name', header: 'Name', cell: (row: Place) => row.name, width: 'minmax(8rem, 1fr)' },
  { id: 'country', header: 'Country', cell: (row: Place) => row.country, width: '8rem' },
  { id: 'year', header: 'Year', cell: (row: Place) => row.year, width: '6rem' },
];

const ResizableTable = () => {
  const [widths, setWidths] = useState<Record<string, number>>({});
  return (
    <div className="tw-content" style={{ width: 560, height: 240 }}>
      <DataTable
        columns={columns}
        data={places}
        stickyHeader
        columnResize={{ widths, onChange: setWidths }}
      />
    </div>
  );
};

const headerCell = (index: number) => cy.get('.sticky > div').eq(index);
const firstRowCell = (index: number) => cy.get('.group.grid').first().children().eq(index);
const width = ($element: JQuery<HTMLElement>) => $element[0].getBoundingClientRect().width;
const left = ($element: JQuery<HTMLElement>) => $element[0].getBoundingClientRect().left;

const dragHandle = (index: number, deltaX: number) =>
  cy
    .get('[role="separator"]')
    .eq(index)
    .then($handle => {
      const { left: startX } = $handle[0].getBoundingClientRect();
      cy.wrap($handle).trigger('mousedown', { button: 0, clientX: startX });
      cy.document().trigger('mousemove', { clientX: startX + deltaX });
      cy.document().trigger('mouseup', { clientX: startX + deltaX });
    });

describe('DataTable column resize', () => {
  beforeEach(() => {
    cy.viewport(800, 600);
    mount(<ResizableTable />);
  });

  it('widens a flexible column by the dragged distance and keeps rows aligned', () => {
    headerCell(0).then($before => {
      const startWidth = width($before);
      dragHandle(0, 150);
      headerCell(0).should($after => {
        expect(width($after)).to.be.closeTo(startWidth + 150, 2);
      });
      headerCell(0).then($header => {
        firstRowCell(0).should($cell => expect(width($cell)).to.be.closeTo(width($header), 1));
      });
    });
  });

  it('scrolls horizontally with the header pinned and aligned to the rows', () => {
    dragHandle(0, 400);
    cy.get('.h-full.overflow-auto').should($scroller => {
      expect($scroller[0].scrollWidth).to.be.greaterThan($scroller[0].clientWidth);
    });
    cy.get('.h-full.overflow-auto').scrollTo(200, 300);
    cy.get('.sticky').then($header => {
      cy.get('.h-full.overflow-auto').then($scroller => {
        expect($header[0].getBoundingClientRect().top).to.be.closeTo(
          $scroller[0].getBoundingClientRect().top,
          1
        );
      });
    });
    headerCell(1).then($header => {
      cy.contains('.group.grid', 'Place 10')
        .children()
        .eq(1)
        .should($cell => expect(left($cell)).to.be.closeTo(left($header), 1));
    });
  });

  it('restores the original width on double click', () => {
    headerCell(1).then($before => {
      const startWidth = width($before);
      dragHandle(1, 80);
      headerCell(1).should($after => expect(width($after)).to.be.closeTo(startWidth + 80, 2));
      cy.get('[role="separator"]').eq(1).dblclick();
      headerCell(1).should($after => expect(width($after)).to.be.closeTo(startWidth, 1));
    });
  });
});
