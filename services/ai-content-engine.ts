// AI Content Engine Service
// Responsible for generating AI-powered content

import 'openai/shims/node'
import { AppCategory } from '@/lib/types'
import OpenAI from 'openai'
import { aiLogger } from '@/lib/logger'
import { alertService } from '@/lib/alert-service'

export class AIContentEngine {
  private openai: OpenAI

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is not set')
    }
    this.openai = new OpenAI({ apiKey })
  }

  /**
   * Generate alternative app names based on category and keywords
   * Validates: Requirements 5.1
   */
  async generateAppName(category: string, keywords: string[]): Promise<string[]> {
    try {
      const prompt = `Generate 5 creative and catchy mobile app names for a ${category} app.
Keywords: ${keywords.join(', ')}

Requirements:
- Names should be short (1-3 words)
- Easy to remember and pronounce
- Relevant to the ${category} category
- Suitable for Google Play Store
- Professional and appealing

Return only the names, one per line, without numbering or explanations.`

      const completion = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a creative app naming expert specializing in mobile app branding and app store optimization.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.8,
        max_tokens: 200
      })

      const content = completion.choices[0]?.message?.content || ''
      const names = content
        .split('\n')
        .map(name => name.trim())
        .filter(name => name.length > 0)
        .slice(0, 5)

      // Fallback if AI doesn't return enough names
      if (names.length < 3) {
        return this.generateFallbackNames(category, keywords)
      }

      return names
    } catch (error) {
      aiLogger.warn('Error generating app names with OpenAI, using fallback', {
        category,
        operation: 'generateAppNames'
      })
      
      await alertService.alertAIServiceFailure('generateAppNames', error as Error)
      
      return this.generateFallbackNames(category, keywords)
    }
  }

  /**
   * Generate app description optimized for Google Play Store
   * Validates: Requirements 5.2
   */
  async generateDescription(appName: string, category: AppCategory): Promise<string> {
    try {
      const prompt = `Write a compelling Google Play Store description for a mobile app called "${appName}" in the ${category} category.

Requirements:
- 150-200 words
- Highlight key features and benefits
- Use persuasive language to encourage downloads
- Include relevant keywords naturally for ASO (App Store Optimization)
- Professional tone
- Focus on user value and problem-solving
- End with a call-to-action

Write the description directly without any meta-commentary.`

      const completion = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an expert app store copywriter specializing in Google Play Store descriptions that maximize downloads and conversions.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 400
      })

      const description = completion.choices[0]?.message?.content?.trim() || ''

      // Fallback if AI doesn't return a valid description
      if (description.length < 50) {
        return this.generateFallbackDescription(appName, category)
      }

      return description
    } catch (error) {
      aiLogger.warn('Error generating app description with OpenAI, using fallback', {
        appName,
        category,
        operation: 'generateAppDescription'
      })
      
      await alertService.alertAIServiceFailure('generateAppDescription', error as Error)
      
      return this.generateFallbackDescription(appName, category)
    }
  }

  /**
   * Generate relevant keywords for app store optimization
   * Validates: Requirements 5.3
   */
  async generateKeywords(appName: string, category: AppCategory): Promise<string[]> {
    try {
      const prompt = `Generate 10 relevant keywords for app store optimization (ASO) for a mobile app called "${appName}" in the ${category} category.

Requirements:
- Keywords should be relevant to the app and category
- Mix of broad and specific terms
- Include popular search terms users might use
- Suitable for Google Play Store
- No special characters or punctuation

Return only the keywords, one per line, without numbering or explanations.`

      const completion = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an ASO (App Store Optimization) expert specializing in keyword research for mobile apps.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.6,
        max_tokens: 200
      })

      const content = completion.choices[0]?.message?.content || ''
      const keywords = content
        .split('\n')
        .map(keyword => keyword.trim().toLowerCase())
        .filter(keyword => keyword.length > 0 && keyword.length < 30)
        .slice(0, 10)

      // Fallback if AI doesn't return enough keywords
      if (keywords.length < 5) {
        return this.generateFallbackKeywords(appName, category)
      }

      return keywords
    } catch (error) {
      aiLogger.warn('Error generating keywords with OpenAI, using fallback', {
        appName,
        category,
        operation: 'generateKeywords'
      })
      
      await alertService.alertAIServiceFailure('generateKeywords', error as Error)
      
      return this.generateFallbackKeywords(appName, category)
    }
  }

  /**
   * Fallback method for generating names when AI fails
   */
  private generateFallbackNames(category: string, keywords: string[]): string[] {
    const baseKeyword = keywords[0] || category
    return [
      `${baseKeyword} Pro`,
      `My ${baseKeyword}`,
      `${baseKeyword} Plus`,
      `Smart ${baseKeyword}`,
      `${baseKeyword} Master`
    ]
  }

  /**
   * Fallback method for generating description when AI fails
   */
  private generateFallbackDescription(appName: string, category: AppCategory): string {
    return `${appName} is a powerful ${category} app designed to enhance your mobile experience. With an intuitive interface and robust features, ${appName} helps you achieve your goals efficiently. Whether you're looking for productivity tools or entertainment options, ${appName} delivers exceptional value. Download now and discover what makes ${appName} the perfect choice for your ${category} needs.`
  }

  /**
   * Fallback method for generating keywords when AI fails
   */
  private generateFallbackKeywords(appName: string, category: AppCategory): string[] {
    const baseName = appName.toLowerCase().replace(/[^a-z0-9]/g, ' ').trim()
    return [
      category,
      baseName,
      'mobile app',
      `${category} app`,
      'android',
      'free app',
      `best ${category}`,
      'utility',
      'tools',
      'productivity'
    ]
  }
}
