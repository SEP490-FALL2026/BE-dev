import { Injectable } from '@nestjs/common';
import type { BusinessDate } from '../../../core/business-date';
import { DevicesApi } from '../../devices/public/devices.api';
import { IdentityAccessProfileApi } from '../../identity-access/public/identity-access-profile.api';
import { LicensingDeviceActivationApi } from '../../licensing/public/licensing-device-activation.api';
import { LicensingUsageApi } from '../../licensing/public/licensing-usage.api';
import type { PersonalRight } from '../../licensing/public/licensing-usage.types';
import { OrganizationHistoryApi } from '../../organization/public/organization-history.api';
import { OrganizationReadApi } from '../../organization/public/organization-read.api';
import type { EmploymentType, PersonalPlacement } from '../../organization/public/organization.types';
import { RequestsApi } from '../../requests/public/requests.api';
import type { PersonalRequest } from '../../requests/public/requests.types';
import { UsageEvidenceApi } from '../../usage/public/usage-evidence.api';
import type { PersonalUsageDay, PersonalVendorUsage } from '../../usage/public/usage-evidence.types';
import { PersonalDataUnavailableError } from './personal-data.errors';

export interface PersonalDataPayload {
  profile: {
    employeeCode: string;
    fullName: string;
    workEmail: string | null;
    employmentType: EmploymentType;
    hireDate: BusinessDate;
    contractEndDate: BusinessDate | null;
    jobTitle: string | null;
    workPhone: string | null;
    avatar: { contentType: string; base64: string } | null;
    avatarUnavailable: boolean;
  };
  departments: PersonalPlacement[];
  rights: PersonalRight[];
  deviceRights: Array<{
    applicationName: string;
    planName: string;
    deviceHostname: string;
    bindingKind: 'DEVICE_KEY' | 'DEVICE_BUNDLED';
    activatedOn: BusinessDate;
  }>;
  requests: PersonalRequest[];
  devices: Array<{
    hostname: string;
    os: string;
    validFrom: BusinessDate;
    validUntil: BusinessDate | null;
  }>;
  usageDays: PersonalUsageDay[];
  vendorUsage: PersonalVendorUsage[];
}

/** Gathers the eight allow-listed personal-data sections across source module facades. */
@Injectable()
export class PersonalDataFactsService {
  constructor(
    private readonly organizationReads: OrganizationReadApi,
    private readonly organizationHistory: OrganizationHistoryApi,
    private readonly profiles: IdentityAccessProfileApi,
    private readonly licensingUsage: LicensingUsageApi,
    private readonly deviceActivations: LicensingDeviceActivationApi,
    private readonly requests: RequestsApi,
    private readonly devices: DevicesApi,
    private readonly usage: UsageEvidenceApi,
  ) {}

  async readFor(
    appUserId: string,
    employeeId: string,
  ): Promise<{ organizationId: string; employeeCode: string; data: PersonalDataPayload }> {
    const [employee, today] = await Promise.all([
      this.organizationReads.getEmployee(employeeId),
      this.organizationReads.businessToday(),
    ]);
    if (!employee) throw new PersonalDataUnavailableError('Employee record was not found for personal data export.');

    const [profile, departments, rights, requests, deviceRows, usageDays, vendorUsage] = await Promise.all([
      this.profiles.selfServiceProfileOf(appUserId),
      this.organizationHistory.placementsOf(employeeId),
      this.licensingUsage.rightsOf(employeeId),
      this.requests.requestsConcerning(employeeId),
      this.devices.registrationsOf(employeeId),
      this.usage.collectedDaysOf(employeeId),
      this.usage.vendorUsageOf(employeeId, today),
    ]);

    const heldDevices = deviceRows.filter((row) => row.validUntil === null);
    const heldDeviceIds = [...new Set(heldDevices.map((row) => row.deviceId))];
    const hostnameById = new Map(heldDevices.map((row) => [row.deviceId, row.hostname]));
    const openDeviceRights =
      heldDeviceIds.length > 0 ? await this.deviceActivations.openRightsOfDevices(heldDeviceIds) : [];

    return {
      organizationId: employee.organizationId,
      employeeCode: employee.employeeCode,
      data: {
        profile: {
          employeeCode: employee.employeeCode,
          fullName: employee.fullName,
          workEmail: employee.workEmail,
          employmentType: employee.employmentType,
          hireDate: employee.hireDate,
          contractEndDate: employee.contractEndDate ?? null,
          jobTitle: employee.jobTitle ?? null,
          workPhone: profile.workPhone,
          avatar: profile.avatar,
          avatarUnavailable: profile.avatarUnavailable,
        },
        departments,
        rights,
        deviceRights: openDeviceRights.map((item) => ({
          applicationName: item.applicationName,
          planName: item.planName,
          deviceHostname: hostnameById.get(item.deviceId) ?? '',
          bindingKind: item.bindingKind,
          activatedOn: item.activatedOn,
        })),
        requests,
        devices: deviceRows.map((row) => ({
          hostname: row.hostname,
          os: row.os,
          validFrom: row.validFrom,
          validUntil: row.validUntil,
        })),
        usageDays: maskColleagueEmails(usageDays),
        vendorUsage,
      },
    };
  }
}

function maskColleagueEmails(usageDays: PersonalDataPayload['usageDays']): PersonalDataPayload['usageDays'] {
  return usageDays.map((day) => ({
    ...day,
    accounts: day.accounts.map((account) => ({
      group: account.group,
      email: account.group === 'COLLEAGUE' ? null : account.email,
      responses: account.responses,
      totalTokens: account.totalTokens,
    })),
  }));
}
