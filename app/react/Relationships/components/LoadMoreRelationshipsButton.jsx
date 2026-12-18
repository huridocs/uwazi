import PropTypes from 'prop-types';
import React from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';

import { t, Translate } from '#app/I18N/index.js';

import { loadMoreReferences } from '../../ConnectionsList/actions/actions.js';

const LoadMoreRelationshipsButton = ({ totalHubs, requestedHubs, action, loadMoreAmmount }) => {
  if (requestedHubs < totalHubs) {
    const actionFunction = () => {
      action(requestedHubs + loadMoreAmmount);
    };

    let loadMoreAmmountDisplay = loadMoreAmmount;

    const hubsLeft = totalHubs - requestedHubs;
    if (hubsLeft < loadMoreAmmount) {
      loadMoreAmmountDisplay = hubsLeft;
    }

    return (
      <div className="text-center">
        <p className="col-sm-12 text-center documents-counter">
          <Translate params={{ current: requestedHubs, total: totalHubs }}>
            {'**{{current}}** of **{{total}}** hubs'}
          </Translate>
        </p>
        <button onClick={actionFunction} className="btn btn-default btn-load-more">
          {`${loadMoreAmmountDisplay}`} {t('System', 'x more')}
        </button>
      </div>
    );
  }

  return null;
};

LoadMoreRelationshipsButton.propTypes = {
  totalHubs: PropTypes.number,
  requestedHubs: PropTypes.number,
  loadMoreAmmount: PropTypes.number,
  action: PropTypes.func,
};

export const mapStateToProps = ({ relationships }) => ({
  totalHubs: relationships.list.searchResults.get('totalHubs'),
  requestedHubs: relationships.list.searchResults.get('requestedHubs'),
  loadMoreAmmount: 10,
});

function mapDispatchToProps(dispatch) {
  return bindActionCreators(
    {
      action: loadMoreReferences,
    },
    dispatch
  );
}

const LoadMoreRelationshipsButtonConnected = connect(
  mapStateToProps,
  mapDispatchToProps
)(LoadMoreRelationshipsButton);
export { LoadMoreRelationshipsButtonConnected as LoadMoreRelationshipsButton };
