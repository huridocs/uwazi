This example shows a basic approach at deploying a working Uwazi.

## First one-time setup

Ensure that all [Uwazi dependencies](https://github.com/huridocs/uwazi#dependencies) are installed, correctly configured an running.

During the first time installation, create a basic folder structure with folders for potential uploaded files, files created by Uwazi and the production-build code for Uwazi.
To create this folder structure run:

```
mkdir -p uwazi/log uwazi/uploaded_documents uwazi/custom_uploads uwazi/temporal_files
.
├── /xxxx/yyyy/uwazi
│   ├── log/
│   ├── uploaded_documents/
│   ├── custom_uploads/
│   ├── temporal_files/
```

- From within the `uwazi` folder, download a release `.tar` file, replacing `<VERSION>` with the release version (e.g. `1.229.350`):

`wget https://github.com/huridocs/uwazi/releases/download/<VERSION>/uwazi.tgz`

- Unpack the file. This will create a `prod` folder with the latest Uwazi production code:

`tar xvf uwazi.tgz`

- Rename the `prod` folder to `latest` and delete the .tar file:

`mv prod latest && rm uwazi.tgz`

- you should have now

```
.
├── uwazi
│   ├── latest/
│   ├── log/
│   ├── uploaded_documents/
│   ├── custom_uploads/
│   ├── temporal_files/
```

- From within `uwazi/latest`, create a blank state with the desired database name. The platform deafults to `uwazi_development` if you don't define any name.

`NODE_ENV=production yarn blank-state my_db_name`

## Update Uwazi to a new release

- Rename or delete previous `latest` folder
- From within `uwazi` folder, download a release `.tar` file (replacing `<VERSION>` with the release version), unpack, rename to `latest` and remove the previous `.tar` file.

```
wget https://github.com/huridocs/uwazi/releases/download/<VERSION>/uwazi.tgz
tar xvf uwazi.tgz
mv prod latest && rm uwazi.tgz
```

- From within `uwazi/latest` run any migrations needed since your previous version and reindex the Elastic Search index:

`NODE_ENV=production DATABASE_NAME=my_db_name INDEX_NAME=my_db_name FILES_ROOT_PATH=/xxxx/yyyy/uwazi/ yarn migrate`
`NODE_ENV=production DATABASE_NAME=my_db_name INDEX_NAME=my_db_name FILES_ROOT_PATH=/xxxx/yyyy/uwazi/ yarn reindex`

## Migrate from MongoDB to PostgreSQL

This release still runs on MongoDB and ships the command that moves your data to PostgreSQL. Run it
before upgrading to the next release, which removes MongoDB support.

1. Stop the Uwazi backend and all its queue workers, so nothing writes to MongoDB while the data
   is copied.
2. From within `uwazi/latest`, run:

   `NODE_ENV=production DATABASE_NAME=my_db_name INDEX_NAME=my_db_name FILES_ROOT_PATH=/xxxx/yyyy/uwazi/ yarn uwazi cutover-to-postgres`

   The command copies every tenant's collections, the queue jobs, the sessions and the tenant
   registry into PostgreSQL. With the backend and workers stopped nothing writes to Mongo, and
   `--settle-seconds` defaults to 0, so the quiet wait is skipped. The command reports which
   tenants moved and which failed; see `apps/cli/docs/migration.md` for the flags and output.
3. Start the Uwazi backend and its queue workers again.

Once it succeeds, stop MongoDB but keep its data volume for one release as a safety net. There is
no downgrade path after the cutover. The next release removes MongoDB support entirely.

## Run Uwazi

You should now be able to run an Uwazi instance in production mode:

`DATABASE_NAME=my_db_name INDEX_NAME=my_db_name NODE_ENV=production FILES_ROOT_PATH=/xxxx/yyyy/uwazi/ node server.js`

By default, Uwazi runs on `localhost` port 3000, so point your browser to http://localhost:3000 and authenticate yourself with the default username "admin" and password "change this password now".

It is advisable to create your own system service configuration. Check out the user guide for [more configuration options](https://github.com/huridocs/uwazi/wiki/Install-Uwazi-on-your-server).

## How to upgrade from a previous install.sh installation

_Note_ This is only required if you have a previous installation made with the now deprecated `install.sh` script.

Previous installations with `install.sh` created the `uploaded_documents` and other folders inside the build folder, which made updating the package a complex process. The current folder structure is more friendly for upgrading processes. In order to migrate to the new structure and use the release that we publish just move the file folders from the previous installation path:

```
mv old_uwazi_path/uwazi-production/uploaded_documents /xxxx/yyyy/uwazi
mv old_uwazi_path/uwazi-production/custom_uploads /xxxx/yyyy/uwazi
mv old_uwazi_path/uwazi-production/temporal_files /xxxx/yyyy/uwazi
mv old_uwazi_path/uwazi-production/log /xxxx/yyyy/uwazi
```

After this, [Update to the next release](#update-uwazi-to-a-new-release). Keep in mind that, probably, your system was configured with the default database name and elastic index `uwazi_development`. If that is the case, you can omit DATABASE_NAME and INDEX_NAME from all the commands you run, it will default to `uwzai_development` as expected.
