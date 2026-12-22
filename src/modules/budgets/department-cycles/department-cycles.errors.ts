export class DepartmentCycleDepartmentNotFoundError extends Error {
  constructor() {
    super('Department not found.');
  }
}
