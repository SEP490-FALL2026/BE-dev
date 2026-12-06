/** Bootstrap data belongs only to installation; organization steps never reuse this department or employee. */
export const INSTALLATION = {
  organizationName: 'Công ty Cổ phần Công nghệ Sao Việt',
  timeZone: 'Asia/Ho_Chi_Minh',
  reportingCurrency: 'VND',
  departmentCode: 'ADMIN',
  departmentName: 'Quản trị hệ thống',
  loginEmail: 'system.admin@saoviet.example',
  superAdmin: {
    employeeCode: 'NV-SA',
    fullName: 'Quản trị hệ thống',
    workEmail: 'system.admin@saoviet.example',
    employmentType: 'STAFF',
    hireDate: '2020-01-01',
  },
};

/**
 * What the demo-dataset command alone passes to the installation (an exception of the demo data to `FR-8.7`, Owner 02/12/2026): the Super Admin is placed
 * in no department. The starting department `ADMIN` is made all the same and the seed then retires it. `ops:bootstrap` has no such option.
 */
export const INSTALLATION_OPTIONS = { superAdminUnplaced: true } as const;

/**
 * The installation of the fixture with the Super Admin's address chosen by the operator (`--super-admin-email`, Owner
 * 04/11/2026): it is both the work email of the employee and the login email of the account. Everything else stays fixed.
 */
export function installationWith(superAdminEmail: string = INSTALLATION.loginEmail) {
  return {
    ...INSTALLATION,
    loginEmail: superAdminEmail,
    superAdmin: { ...INSTALLATION.superAdmin, workEmail: superAdminEmail },
  };
}
