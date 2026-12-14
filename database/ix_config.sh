#!/bin/bash

# Phase 3 defaults the app to Postgres; the e2e suite still runs against Mongo,
# so force the Mongo backends for the `uwazi` CLI step below.
export FEATURE_FLAG_POSTGRES_CORE=false
export SESSIONS_BACKEND=mongo
export TENANTS_BACKEND=mongo
export QUEUE_BACKEND=mongo
export SYSTEM_JOBS_BACKEND=mongo

DB=${1:-${DATABASE_NAME:-uwazi_development}}
HOST=${2:-${DBHOST:-127.0.0.1}}
echo -e "\n\nSetting default IX configuration"
mongosh --quiet -host $HOST $DB --eval 'db.settings.updateOne({},{$set : {"features":{
    "paragraphExtraction": true,
    "metadata-extraction": true,
    "metadataExtraction" :{"url":"http://127.0.0.1:5056"},
    "segmentation":{"url":"http://127.0.0.1:5051/async_extraction"}}}},{upsert:false,multi:true})'

# Segmentation no longer scans for unsegmented PDFs: request the idle ones it was switched on over.
echo -e "\nRequesting idle segmentations"
DATABASE_NAME=$DB DBHOST=$HOST yarn uwazi segmentation queue-idle --tenant default
