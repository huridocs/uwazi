import {
  _Object,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  NotFound,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { config } from '#api/config.js';
import { BaseFile } from '#api/core/domain/files/BaseFile.js';
import {
  FileWithContent,
  FileStorage,
  FileLocation,
} from '../../application/contracts/FileStorage.js';
import { FileContentsIO } from '#api/core/infrastructure/files/FileContentIO.js';
import { S3Call } from '#api/files/S3Call.js';
import { S3Error } from '#api/files/S3Error.js';
import { Tenant } from '#api/tenants/tenantContext.js';
import path from 'path';
import { Readable } from 'stream';
import { FileAttachment } from '../../domain/files/FileAttachment.js';
import { CustomUpload } from '../../domain/files/CustomUpload.js';
import { FileContents } from '../../domain/files/FileContents.js';
import { StoredFile } from './StoredFile.js';
import { URLAttachment } from '../../domain/files/URLAttachment.js';
import { PathManager } from './PathManager.js';

export class S3FileStorage implements FileStorage {
  private bucket = config.s3.bucket;

  private s3Client: S3Client;

  private tenant: Tenant;

  private pathManager: PathManager;

  private fileIO: FileContentsIO;

  constructor(s3Client: S3Client, fileIO: FileContentsIO, tenant: Tenant) {
    this.s3Client = s3Client;
    this.tenant = tenant;
    this.fileIO = fileIO;
    this.pathManager = new PathManager({ tenant });
  }

  async storeContent(content: FileContents, location: FileLocation): Promise<void> {
    await S3Call.run(async () =>
      this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: this.pathManager.createPath(location),
          Body: (await this.fileIO.toBuffer(content)).getDataOrThrow(),
        })
      )
    );
  }

  async storeFile(file: FileWithContent) {
    await S3Call.run(async () =>
      this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: this.pathManager.createPath(file),
          Body: (await this.fileIO.toBuffer(file.content)).getDataOrThrow(),
        })
      )
    );
  }

  async removeFile(file: FileWithContent) {
    await S3Call.run(async () =>
      this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: this.pathManager.createPath(file),
        })
      )
    );
  }

  async removeContent(filePath: string) {
    await S3Call.run(async () =>
      this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: filePath,
        })
      )
    );
  }

  getFile(input: FileLocation): FileContents {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: this.pathManager.createPath(input),
    });

    const client = this.s3Client;

    const fileContents = new FileContents(async function* streamCallback() {
      const stream = (await S3Call.run(async () => client.send(command))).Body as Readable;

      yield* stream;
    });

    return fileContents;
  }

  async getFiles(inputs: FileLocation[]) {
    const promises = inputs.map(async input => this.getFile(input));

    return Promise.all(promises);
  }

  async fileExists(target: BaseFile | FileLocation) {
    return this.keyExists(this.pathManager.createPath(target));
  }

  private async keyExists(key: string) {
    try {
      await S3Call.run(async () =>
        this.s3Client.send(
          new HeadObjectCommand({
            Bucket: this.bucket,
            Key: key,
          })
        )
      );
    } catch (e) {
      if (e instanceof S3Error && e.originalError instanceof NotFound) {
        return false;
      }
      throw e;
    }
    return true;
  }

  getPath(file: BaseFile): string {
    if (file instanceof FileAttachment) {
      return path.join(this.tenant.attachments, file.filename);
    }
    if (file instanceof CustomUpload) {
      return path.join(this.tenant.customUploads, file.filename);
    }
    if (file instanceof URLAttachment) {
      return 'not implemented';
    }
    return path.join(this.tenant.uploadedDocuments, file.filename);
  }

  async list() {
    const objects: _Object[] = [];
    const requestNext = async (token?: string) => {
      const response = await S3Call.run(async () =>
        this.s3Client.send(
          new ListObjectsV2Command({
            Bucket: config.s3.bucket,
            Prefix: `${this.tenant.name}/`,
            ContinuationToken: token,
            MaxKeys: config.s3.batchSize,
          })
        )
      );
      objects.push(...(response.Contents || []));
      return response.NextContinuationToken;
    };

    let continuationToken = await requestNext();
    while (continuationToken) {
      // eslint-disable-next-line no-await-in-loop
      continuationToken = await requestNext(continuationToken);
    }

    return objects.map(c => new StoredFile(c.Key!, c.LastModified, c.ETag!));
  }
}
