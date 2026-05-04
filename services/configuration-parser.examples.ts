// Example usage of Configuration Parser and Template Printer
// This file demonstrates how to use the parser and printer in real scenarios

import { ConfigurationParser, TemplatePrinter } from '../configuration-parser'

// Example 1: Parse a valid configuration
function example1_parseValidConfig() {
  console.log('=== Example 1: Parse Valid Configuration ===')
  
  const parser = new ConfigurationParser()
  
  const config = {
    name: 'Productivity Master',
    category: 'productivity',
    colors: {
      primary: '#2196F3',
      secondary: '#FFC107',
      background: '#FFFFFF',
      text: '#212121'
    },
    contentType: 'ai_generated',
    monetization: {
      admob: {
        enabled: true,
        bannerId: 'ca-app-pub-1234567890',
        interstitialId: 'ca-app-pub-0987654321'
      }
    },
    features: {
      pushNotifications: true,
      analytics: true,
      crashReporting: true
    }
  }
  
  const result = parser.parse(config)
  
  if (result.success) {
    console.log('✓ Configuration parsed successfully')
    console.log('App Name:', result.config?.name)
    console.log('Category:', result.config?.category)
  } else {
    console.error('✗ Parsing failed:', result.errors)
  }
}

// Example 2: Handle invalid configuration
function example2_handleInvalidConfig() {
  console.log('\n=== Example 2: Handle Invalid Configuration ===')
  
  const parser = new ConfigurationParser()
  
  const invalidConfig = {
    name: '', // Empty name
    category: 'invalid-category', // Invalid category
    colors: {
      primary: 'red', // Invalid hex format
      secondary: '#33FF57',
      background: '#FFFFFF',
      text: '#000000'
    },
    contentType: 'static',
    monetization: {
      admob: {
        enabled: 'yes' // Should be boolean
      }
    },
    features: {
      pushNotifications: true,
      analytics: false,
      crashReporting: true
    }
  }
  
  const result = parser.parse(invalidConfig)
  
  if (!result.success) {
    console.log('✓ Validation correctly caught errors:')
    result.errors?.forEach(error => console.log('  -', error))
  }
}

// Example 3: Parse JSON string
function example3_parseJSON() {
  console.log('\n=== Example 3: Parse JSON String ===')
  
  const parser = new ConfigurationParser()
  
  const jsonString = `{
    "name": "Entertainment Hub",
    "category": "entertainment",
    "colors": {
      "primary": "#E91E63",
      "secondary": "#9C27B0",
      "background": "#000000",
      "text": "#FFFFFF"
    },
    "contentType": "dynamic",
    "monetization": {
      "admob": {
        "enabled": true
      }
    },
    "features": {
      "pushNotifications": false,
      "analytics": true,
      "crashReporting": true
    }
  }`
  
  const result = parser.parseJSON(jsonString)
  
  if (result.success) {
    console.log('✓ JSON parsed successfully')
    console.log('App Name:', result.config?.name)
  }
}

// Example 4: Print configuration to JSON
function example4_printToJSON() {
  console.log('\n=== Example 4: Print Configuration to JSON ===')
  
  const parser = new ConfigurationParser()
  const printer = new TemplatePrinter()
  
  const config = {
    name: 'Education App',
    category: 'education',
    colors: {
      primary: '#4CAF50',
      secondary: '#8BC34A',
      background: '#F5F5F5',
      text: '#333333'
    },
    contentType: 'static',
    monetization: {
      admob: {
        enabled: false
      }
    },
    features: {
      pushNotifications: true,
      analytics: false,
      crashReporting: false
    }
  }
  
  const parseResult = parser.parse(config)
  
  if (parseResult.success) {
    const printResult = printer.print(parseResult.config!)
    
    if (printResult.success) {
      console.log('✓ Configuration printed to JSON:')
      console.log(printResult.output)
    }
  }
}

// Example 5: Round-trip integrity test
function example5_roundTripIntegrity() {
  console.log('\n=== Example 5: Round-Trip Integrity ===')
  
  const parser = new ConfigurationParser()
  const printer = new TemplatePrinter()
  
  const original = {
    name: 'Business Suite',
    category: 'business',
    colors: {
      primary: '#607D8B',
      secondary: '#455A64',
      background: '#ECEFF1',
      text: '#263238'
    },
    contentType: 'ai_generated',
    monetization: {
      admob: {
        enabled: true,
        bannerId: 'ca-app-pub-test-banner',
        interstitialId: 'ca-app-pub-test-interstitial'
      }
    },
    features: {
      pushNotifications: true,
      analytics: true,
      crashReporting: true
    }
  }
  
  // Step 1: Parse
  const parsed1 = parser.parse(original)
  console.log('Step 1: Parse original config ✓')
  
  // Step 2: Print
  const printed = printer.print(parsed1.config!)
  console.log('Step 2: Print to JSON ✓')
  
  // Step 3: Parse again
  const parsed2 = parser.parseJSON(printed.output!)
  console.log('Step 3: Parse JSON again ✓')
  
  // Step 4: Compare
  const isEqual = JSON.stringify(parsed1.config) === JSON.stringify(parsed2.config)
  
  if (isEqual) {
    console.log('✓ Round-trip integrity maintained!')
    console.log('  Original and final configs are equivalent')
  } else {
    console.error('✗ Round-trip integrity failed')
  }
}

// Example 6: Batch processing configurations
function example6_batchProcessing() {
  console.log('\n=== Example 6: Batch Processing Configurations ===')
  
  const parser = new ConfigurationParser()
  
  const configs = [
    {
      name: 'App 1',
      category: 'productivity',
      colors: { primary: '#FF0000', secondary: '#00FF00', background: '#FFFFFF', text: '#000000' },
      contentType: 'static',
      monetization: { admob: { enabled: true } },
      features: { pushNotifications: true, analytics: false, crashReporting: true }
    },
    {
      name: 'App 2',
      category: 'entertainment',
      colors: { primary: '#0000FF', secondary: '#FFFF00', background: '#000000', text: '#FFFFFF' },
      contentType: 'dynamic',
      monetization: { admob: { enabled: false } },
      features: { pushNotifications: false, analytics: true, crashReporting: false }
    },
    {
      name: '', // Invalid - empty name
      category: 'education',
      colors: { primary: '#00FFFF', secondary: '#FF00FF', background: '#F0F0F0', text: '#333333' },
      contentType: 'ai_generated',
      monetization: { admob: { enabled: true } },
      features: { pushNotifications: true, analytics: true, crashReporting: true }
    }
  ]
  
  const results = configs.map((config, index) => {
    const result = parser.parse(config)
    return { index, success: result.success, errors: result.errors }
  })
  
  console.log('Batch processing results:')
  results.forEach(result => {
    if (result.success) {
      console.log(`  Config ${result.index + 1}: ✓ Valid`)
    } else {
      console.log(`  Config ${result.index + 1}: ✗ Invalid`)
      result.errors?.forEach(error => console.log(`    - ${error}`))
    }
  })
}

// Run all examples
if (require.main === module) {
  example1_parseValidConfig()
  example2_handleInvalidConfig()
  example3_parseJSON()
  example4_printToJSON()
  example5_roundTripIntegrity()
  example6_batchProcessing()
}

export {
  example1_parseValidConfig,
  example2_handleInvalidConfig,
  example3_parseJSON,
  example4_printToJSON,
  example5_roundTripIntegrity,
  example6_batchProcessing
}
