import type { PlaceCategory, TasteFeeling, TasteMarkVisibility } from '@foodmap/shared'
export type { TasteFeeling, TasteMarkVisibility }
export type { PlaceCategory }

export type PublicUser = {
  id: string
  email: string
  displayName: string
  role: 'user' | 'moderator' | 'admin'
  status: 'active' | 'restricted' | 'banned'
  warningCount: number
  restrictedUntil: string | null
}

export type PlaceSummary = {
  id: string
  name: string
  category: PlaceCategory
  address: string
  description: string
  longitude: number
  latitude: number
  rating: number
  reviewCount: number
  source: string
  coverUrl: string | null
}

export type ReviewImage = {
  id: string
  publicUrl: string
  sortOrder: number
}

export type PlaceReview = {
  id: string
  rating: number
  content: string
  avgPrice: number | null
  recommendedDishes: string[]
  createdAt: string
  updatedAt: string
  user: { id: string; displayName: string }
  images: ReviewImage[]
}

export type PlaceComment = {
  id: string
  content: string
  parentId: string | null
  createdAt: string
  user: { id: string; displayName: string }
}

export type TasteMark = {
  id: string
  feeling: TasteFeeling
  tasteTags: string[]
  memory: string
  visibility: TasteMarkVisibility
  status: string
  photoUrl: string | null
  createdAt?: string
  updatedAt: string
}

export type PlaceTasteMark = TasteMark & {
  user: { id: string; displayName: string }
}

export type FoodieSummary = {
  id: string
  displayName: string
  markCount: number
  placeCount: number
  topTags: Array<{ tag: string; count: number }>
  latestMark: {
    feeling: TasteFeeling
    memory: string
    placeName: string
    photoUrl: string | null
  }
}

export type FoodieMark = TasteMark & {
  placeId: string
  placeName: string
  category: PlaceCategory
  address: string
  longitude: number
  latitude: number
}

export type FoodieProfile = {
  id: string
  displayName: string
  createdAt: string
  markCount: number
  placeCount: number
  topTags: Array<{ tag: string; count: number }>
  publicMarks: FoodieMark[]
}

export type MyTasteMark = TasteMark & {
  placeId: string
  placeName: string
  category: PlaceCategory
  address: string
  longitude: number
  latitude: number
}

export type MyTasteMap = {
  markCount: number
  topTags: Array<{ tag: string; count: number }>
  marks: MyTasteMark[]
}

export type PlaceDetail = PlaceSummary & {
  amapPoiId: string | null
  createdAt: string
  isFavorite: boolean
  publicTasteMarks: PlaceTasteMark[]
  myTasteMark: TasteMark | null
  reviews: PlaceReview[]
  comments: PlaceComment[]
}

export type PoiResult = {
  id: string
  name: string
  address: string
  longitude: number
  latitude: number
  category?: string
}

export type ContributionPlace = {
  id: string
  name: string
  category: PlaceCategory
  address: string
  status: string
  createdAt: string
}

export type ContributionReview = {
  id: string
  placeId: string
  placeName: string
  rating: number
  content: string
  status: string
  moderationReason: string | null
  createdAt: string
}

export type ContributionComment = {
  id: string
  placeId: string
  placeName: string
  content: string
  status: string
  moderationReason: string | null
  createdAt: string
}

export type WarningRecord = {
  id: string
  type: string
  reason: string
  startsAt: string
  endsAt: string | null
  createdAt: string
}

export type AppealRecord = {
  id: string
  targetType: 'place' | 'review' | 'comment'
  targetId: string
  reason: string
  status: string
  createdAt: string
  reviewedAt: string | null
}

export type Contributions = {
  places: ContributionPlace[]
  reviews: ContributionReview[]
  comments: ContributionComment[]
  warnings: WarningRecord[]
  appeals: AppealRecord[]
}

export type AdminQueue = {
  places: Array<{
    id: string
    name: string
    category: PlaceCategory
    address: string
    description: string
    status: string
    createdAt: string
    userName: string | null
  }>
  reviews: Array<{
    id: string
    placeId: string
    placeName: string
    rating: number
    content: string
    status: string
    moderationReason: string | null
    createdAt: string
    userName: string
  }>
  comments: Array<{
    id: string
    placeId: string
    placeName: string
    content: string
    status: string
    moderationReason: string | null
    createdAt: string
    userName: string
  }>
  tasteMarks: Array<{
    id: string
    placeId: string
    placeName: string
    feeling: TasteFeeling
    tasteTags: string[]
    memory: string
    visibility: TasteMarkVisibility
    status: string
    moderationReason: string | null
    createdAt: string
    userName: string
  }>
  tasteMarkPhotos: Array<{
    id: string
    placeName: string
    photoUrl: string
    photoStatus: string
    photoModerationReason: string | null
    createdAt: string
    userName: string
  }>
  images: Array<{
    id: string
    reviewId: string
    publicUrl: string
    status: string
    moderationReason: string | null
    createdAt: string
    placeName: string
    userName: string
  }>
  appeals: Array<{
    id: string
    targetType: string
    targetId: string
    reason: string
    status: string
    createdAt: string
    userName: string
  }>
  reports: Array<{
    id: string
    targetType: string
    targetId: string
    reason: string
    details: string
    status: string
    createdAt: string
    reporterName: string | null
  }>
}
