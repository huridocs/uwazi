import React from 'react';
import { t } from '#app/I18N/index.js';

const SearchTipsContent = () => (
  <ul>
    <li>
      {t(
        'System',
        'Search Tips: wildcard position',
        'Use * for the missing characters in that position. e.g. juris* matches words such as jurisdiction, jurisdictional, jurists and jurisprudence, and *land matches words that end with land, such as England and Finland. On document text, * matches the stem, and common words without quotes are left out.',
        false
      )}
    </li>
    <li>
      {t(
        'System',
        'Search Tips: quoted words',
        'Quotes find the words together and in that order. e.g. "Costa Rica" gives different results from Costa Rica without quotes. One quoted word on document text still matches variants.',
        false
      )}
    </li>
    <li>
      {t(
        'System',
        'Search Tips: proximity words',
        '~ for proximity searches. e.g. "the status"~5 finds "the" and "status" within 5 words, such as "the procedural status" and "the specific legal status".',
        false
      )}
    </li>
    <li>
      {t(
        'System',
        'Search Tips: boolean words',
        'AND, OR and NOT for boolean searches. e.g. "status AND women NOT Nicaragua" matches anything containing both status and women, and not containing Nicaragua.',
        false
      )}
    </li>
  </ul>
);

export { SearchTipsContent };
