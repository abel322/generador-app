# Configuration Parser and Template Printer

## Overview

The Configuration Parser and Template Printer provide robust parsing, validation, and formatting capabilities for app configurations in the App Factory Pro system.

## Components

### ConfigurationParser

Parses configuration files/objects into validated `AppConfig` objects.

**Features:**
- Comprehensive validation of all required fields
- Descriptive error messages for invalid configurations
- Support for both object and JSON string inputs
- Type checking for all fields

**Usage:**

```typescript
import { ConfigurationParser } from './configuration-parser'

const parser = new ConfigurationParser()

// Parse an object
const result = parser.parse({
  name: 'My App',
  category: 'productivity',
  colors: {
    primary: '#FF5733',
    secondary: '#33FF57',
    background: '#FFFFFF',
    text: '#000000'
  },
  contentType: 'static',
  monetization: {
    admob: {
      enabled: true,
      bannerId: 'ca-app-pub-123'
    }
  },
  features: {
    pushNotifications: true,
    analytics: false,
    crashReporting: true
  }
})

if (result.success) {
  console.log('Parsed config:', result.config)
} else {
  console.error('Validation errors:', result.errors)
}

// Parse a JSON string
const jsonResult = parser.parseJSON(jsonString)
```

### TemplatePrinter

Formats `AppConfig` objects back into valid configuration files.

**Features:**
- Converts AppConfig objects to JSON strings
- Omits undefined optional fields
- Maintains consistent formatting
- Supports both JSON string and object output

**Usage:**

```typescript
import { TemplatePrinter } from './configuration-parser'

const printer = new TemplatePrinter()

// Print to JSON string
const result = printer.print(config)
if (result.success) {
  console.log(result.output)
}

// Print to object
const obj = printer.printObject(config)
```

## Round-Trip Integrity

The system ensures that parsing, printing, and parsing again produces an equivalent object:

```typescript
const parser = new ConfigurationParser()
const printer = new TemplatePrinter()

// Original configuration
const original = { /* ... */ }

// Parse -> Print -> Parse
const parsed1 = parser.parse(original)
const printed = printer.print(parsed1.config!)
const parsed2 = parser.parseJSON(printed.output!)

// parsed1.config === parsed2.config
```

## Validation Rules

### Required Fields

- `name`: String, 1-50 characters
- `category`: One of: productivity, entertainment, education, lifestyle, business
- `colors.primary`: Hex color (#RRGGBB)
- `colors.secondary`: Hex color (#RRGGBB)
- `colors.background`: Hex color (#RRGGBB)
- `colors.text`: Hex color (#RRGGBB)
- `contentType`: One of: static, dynamic, ai_generated
- `monetization.admob.enabled`: Boolean
- `features.pushNotifications`: Boolean
- `features.analytics`: Boolean
- `features.crashReporting`: Boolean

### Optional Fields

- `monetization.admob.bannerId`: String
- `monetization.admob.interstitialId`: String

## Error Handling

The parser returns descriptive errors for all validation failures:

```typescript
{
  success: false,
  errors: [
    'Missing required field: name',
    'Field "colors.primary" must be a valid hex color (e.g., #FF5733)',
    'Field "category" must be one of: productivity, entertainment, education, lifestyle, business'
  ]
}
```

## Requirements Validation

- **Requirement 13.1**: Configuration Parser parses configurations into AppConfig objects ✓
- **Requirement 13.2**: Returns descriptive errors for invalid configurations ✓
- **Requirement 13.3**: Template Printer formats AppConfig objects back into valid configuration files ✓
- **Requirement 13.4**: Round-trip integrity (parse → print → parse produces equivalent object) ✓

## Testing

The implementation includes comprehensive unit tests covering:
- Valid configuration parsing
- All validation rules
- Edge cases (null, empty, invalid types)
- JSON parsing
- Template printing
- Round-trip integrity

Run tests:
```bash
npm test -- services/__tests__/configuration-parser.test.ts
```
