export class FormValidationError extends Error {
  issues: Array<{ path: string; message: string }>;
  constructor(issues: Array<{ path: string; message: string }>) {
    super([...new Set(issues.map((issue) => issue.message))].join(' '));
    this.issues = issues;
  }
}
