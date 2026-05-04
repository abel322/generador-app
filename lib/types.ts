// Core type definitions for App Factory Pro

export type SubscriptionPlan = 'free' | 'pro' | 'premium'
export type AppCategory = 'productivity' | 'entertainment' | 'education' | 'lifestyle' | 'business'
export type ContentType = 'static' | 'dynamic' | 'ai_generated'
export type MonetizationMode = 'admob' | 'premium' | 'freemium'

export interface AppConfig {
  name: string
  category: AppCategory
  colors: {
    primary: string
    secondary: string
    background: string
    text: string
  }
  contentType: ContentType
  monetization: {
    admob: {
      enabled: boolean
      bannerId?: string
      interstitialId?: string
    }
  }
  features: {
    pushNotifications: boolean
    analytics: boolean
    crashReporting: boolean
  }
}

export interface AIGeneratedContent {
  alternativeNames: string[]
  description: string
  keywords: string[]
  content?: any
}

export interface User {
  id: string
  googleId: string
  email: string
  name: string
  avatarUrl?: string
  subscriptionPlan: SubscriptionPlan
  appLimit: number
}

export interface GeneratedApp {
  id: string
  userId: string
  name: string
  packageName: string
  category: AppCategory
  status: string
  config: AppConfig
  aiGeneratedContent?: AIGeneratedContent
  createdAt: Date
  updatedAt: Date
}
