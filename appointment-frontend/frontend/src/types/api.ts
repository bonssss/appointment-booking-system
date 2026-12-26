export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface UserDto {
  id: number;
  name: string;
  email: string;
  phoneNumber?: string | null;
  photoUrl?: string | null;
  role: string;
  isActive: boolean;
  createdAtUtc: string;
}

export const APPOINTMENT_STATUSES = [
  "Pending",
  "Confirmed",
  "Rejected",
  "Completed",
  "CancelledByCustomer",
  "CancelledByProvider",
  "CancelledByAdmin",
  "NoShow",
  "Rescheduled",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export interface RegisterResponse {
  message: string;
  user: UserDto;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresAtUtc: string;
  user: UserDto;
  isNewUser: boolean;
}

export interface ProviderProfileDto {
  id: number;
  userId: number;
  displayName: string;
  description?: string | null;
  phoneNumber?: string | null;
  address?: string | null;
  photoUrl?: string | null;
  timeZoneId: string;
  /** Free minutes the provider keeps between appointments. */
  bufferMinutes: number;
  /** Hours before a confirmed appointment when customer changes close. */
  cancellationNoticeHours: number;
  isApproved: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
  averageRating: number;
  reviewCount: number;
}

export interface ServiceCategoryDto {
  id: number;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface ServiceDto {
  id: number;
  providerProfileId: number;
  providerDisplayName: string;
  serviceCategoryId: number;
  categoryName: string;
  name: string;
  description?: string | null;
  durationMinutes: number;
  price?: number | null;
  imageUrl?: string | null;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface WeeklyAvailabilityDto {
  id: number;
  providerProfileId: number;
  dayOfWeek: number;
  startLocalTime: string;
  endLocalTime: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
}

export interface BlockedTimeDto {
  id: number;
  providerProfileId: number;
  startAtUtc: string;
  endAtUtc: string;
  reason?: string | null;
  createdAtUtc: string;
}

export interface ProviderScheduleDto {
  providerProfileId: number;
  timeZoneId: string;
  weeklyAvailability: WeeklyAvailabilityDto[];
  blockedTimes: BlockedTimeDto[];
}

export interface AvailableSlotDto {
  startAtUtc: string;
  endAtUtc: string;
  startLocal: string;
  endLocal: string;
}

export interface AvailableSlotsResponse {
  providerProfileId: number;
  serviceId: number;
  durationMinutes: number;
  timeZoneId: string;
  date: string;
  slots: AvailableSlotDto[];
}

export interface AvailabilitySummaryResponse {
  providerProfileId: number;
  serviceId: number;
  timeZoneId: string;
  days: { date: string; openSlots: number }[];
  nextAvailable?: AvailableSlotDto | null;
}

export interface AppointmentStatusHistoryDto {
  id: number;
  oldStatus?: string | null;
  newStatus: string;
  changedByUserId: number;
  changedAtUtc: string;
  reason?: string | null;
}

export interface AppointmentDto {
  id: number;
  publicReference: string;
  customerUserId: number;
  customerName: string;
  customerPhotoUrl?: string | null;
  providerProfileId: number;
  providerDisplayName: string;
  providerPhotoUrl?: string | null;
  serviceId: number;
  serviceNameSnapshot: string;
  durationMinutesSnapshot: number;
  priceSnapshot?: number | null;
  startAtUtc: string;
  endAtUtc: string;
  status: string;
  customerNote?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  providerTimeZoneId: string;
  /** Until when the customer can cancel or move it once it is confirmed. */
  customerChangeDeadlineUtc: string;
  hasReview: boolean;
  statusHistory?: AppointmentStatusHistoryDto[] | null;
}

export interface ReviewDto {
  id: number;
  appointmentId: number;
  customerUserId: number;
  customerName: string;
  customerPhotoUrl?: string | null;
  providerProfileId: number;
  rating: number;
  comment?: string | null;
  createdAtUtc: string;
}

export interface ProviderReviewsResponse extends PagedResponse<ReviewDto> {
  providerProfileId: number;
  averageRating: number;
}

export interface AdminReviewDto {
  id: number;
  customerName: string;
  customerPhotoUrl?: string | null;
  providerProfileId: number;
  providerDisplayName: string;
  rating: number;
  comment?: string | null;
  isVisible: boolean;
  createdAtUtc: string;
}

export interface AuditEntryDto {
  id: number;
  adminName: string;
  action: string;
  targetType: string;
  targetId: number;
  targetName: string;
  details?: string | null;
  createdAtUtc: string;
}

export interface NotificationDto {
  id: number;
  type: string;
  title: string;
  message: string;
  relatedEntityId?: number | null;
  isRead: boolean;
  createdAtUtc: string;
  readAtUtc?: string | null;
}

export interface AiSuggestedSlotDto {
  providerProfileId: number;
  providerDisplayName: string;
  serviceId: number;
  serviceName: string;
  durationMinutes: number;
  price?: number | null;
  startAtUtc?: string | null;
  endAtUtc?: string | null;
  timeZoneId?: string | null;
}

export interface AiMessageResponse {
  conversationId: number;
  messageId: number;
  reply: string;
  suggestions: AiSuggestedSlotDto[];
  usedFallback: boolean;
}

export interface AiChatMessageDto {
  id: number;
  role: string;
  content: string;
  createdAtUtc: string;
}

export interface AiConversationDto {
  id: number;
  userId: number;
  title?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  messages: AiChatMessageDto[];
}
