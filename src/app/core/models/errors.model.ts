// Generic Errors model used across the app
// Supports both general error messages and field-specific validation errors

export interface Errors {
  // General errors (non-field specific)
  errors?: string[];

  // Validation errors per field
  // Example: { "name": ["Name is required"], "description": ["Max length is 400"] }
  validationErrors?: Record<string, string[]>;
}
