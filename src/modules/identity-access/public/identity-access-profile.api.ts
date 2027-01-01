import { Inject, Injectable, Logger } from '@nestjs/common';
import { OBJECT_STORAGE, type ObjectStoragePort } from '../../../infrastructure/object-storage/object-storage.port';
import { describeForOperator } from '../../../infrastructure/observability/operator-error';
import { ProfileRepo } from '../profile/profile.repo';
import type { PersonalSelfServiceProfile } from './identity-access.types';

/** Reads the caller's self-service profile bytes for personal-data export without exposing storage keys outside identity-access. */
@Injectable()
export class IdentityAccessProfileApi {
  private readonly logger = new Logger(IdentityAccessProfileApi.name);

  constructor(
    private readonly profiles: ProfileRepo,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort,
  ) {}

  async selfServiceProfileOf(appUserId: string): Promise<PersonalSelfServiceProfile> {
    const record = await this.profiles.profileOf(appUserId);
    if (!record) return { workPhone: null, avatar: null, avatarUnavailable: false };
    if (!record.avatarObjectKey || !record.avatarContentType) {
      return { workPhone: record.workPhone, avatar: null, avatarUnavailable: false };
    }
    try {
      const bytes = await this.storage.readObject(record.avatarObjectKey);
      return {
        workPhone: record.workPhone,
        avatar: { contentType: record.avatarContentType, base64: Buffer.from(bytes).toString('base64') },
        avatarUnavailable: false,
      };
    } catch (error) {
      this.logger.warn(`Failed to read avatar object for personal data export: ${describeForOperator(error)}`);
      return { workPhone: record.workPhone, avatar: null, avatarUnavailable: true };
    }
  }
}
