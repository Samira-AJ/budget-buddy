
import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';

import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonMenuButton,
  IonButton,
  IonIcon,
  IonBadge,
  IonSpinner
} from '@ionic/angular';

import { addIcons } from 'ionicons';

import {
  warningOutline,
  trendingUpOutline,
  checkmarkCircleOutline,
  sparklesOutline,
  notificationsOutline,
  checkmarkDoneOutline
} from 'ionicons/icons';

import {
  NotificationService,
  NotificationType
} from '../../services/notification.service';


type NotificationFilter =
  'all' | 'unread' | 'budget' | 'activity';

interface BudgetNotification {
  id: number;
  title: string;
  message: string;
  type: NotificationType;
  date: string;
  icon: string;
  isRead: boolean;
}


@Component({
  selector: 'app-notifications',
  templateUrl: './notifications.page.html',
  styleUrls: ['./notifications.page.scss'],
  standalone: true,
  imports: [
    CommonModule,
    IonContent,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonMenuButton,
    IonButton,
    IonIcon,
    IonBadge,
    IonSpinner
  ]
})
export class NotificationsPage {

  activeFilter: NotificationFilter = 'all';

  isLoading = false;
  isUpdating = false;
  errorMessage = '';

  filters: {
    label: string;
    value: NotificationFilter
  }[] = [
      { label: 'All', value: 'all' },
      { label: 'Unread', value: 'unread' },
      { label: 'Budget Alerts', value: 'budget' },
      { label: 'Activity', value: 'activity' }
    ];

  // Real notifications retrieved from MySQL
  notifications: BudgetNotification[] = [];


  constructor(
    private notificationService: NotificationService,
    private cdr: ChangeDetectorRef
  ) {

    addIcons({
      warningOutline,
      trendingUpOutline,
      checkmarkCircleOutline,
      sparklesOutline,
      notificationsOutline,
      checkmarkDoneOutline
    });

  }


  // ==========================================
  // LOAD NOTIFICATIONS WHEN PAGE OPENS
  // ==========================================

  ionViewWillEnter(): void {
    this.activeFilter = 'all';
    this.loadNotifications();
  }


  // ==========================================
  // RETRIEVE NOTIFICATIONS
  // ==========================================

  async loadNotifications(): Promise<void> {

    if (this.isLoading) return;

    this.isLoading = true;
    this.errorMessage = '';
    this.notifications = [];

    try {

      const response = await firstValueFrom(
        this.notificationService.getNotifications()
      );

      this.notifications = response.notifications.map(
        item => ({
          id: item.id,
          title: item.title,
          message: item.message,
          type: item.type,
          date: this.formatDate(item.created_at),
          icon: this.getNotificationIcon(item.type),
          isRead: item.is_read
        })
      );

    } catch (error) {

      console.error(
        'Failed to load notifications:',
        error
      );

      this.errorMessage =
        'Unable to load notifications. Please try again.';

    } finally {

      this.isLoading = false;
      this.cdr.detectChanges();

    }
  }


  // ==========================================
  // UNREAD NOTIFICATION COUNT
  // ==========================================

  get unreadCount(): number {

    return this.notifications.filter(
      item => !item.isRead
    ).length;

  }


  // ==========================================
  // NOTIFICATION FILTERS
  // ==========================================

  get filteredNotifications(): BudgetNotification[] {

    switch (this.activeFilter) {

      case 'unread':

        return this.notifications.filter(
          item => !item.isRead
        );

      case 'budget':

        return this.notifications.filter(
          item =>
            item.type === 'budget' ||
            item.type === 'spending'
        );

      case 'activity':

        return this.notifications.filter(
          item => item.type === 'activity'
        );

      default:

        return this.notifications;

    }
  }


  setFilter(filter: NotificationFilter): void {
    this.activeFilter = filter;
  }


  // ==========================================
  // MARK INDIVIDUAL NOTIFICATION AS READ
  // ==========================================

  async markAsRead(
    notification: BudgetNotification
  ): Promise<void> {

    if (
      notification.isRead ||
      this.isUpdating ||
      this.isLoading
    ) return;

    this.isUpdating = true;
    this.errorMessage = '';

    try {

      await firstValueFrom(
        this.notificationService.markAsRead(
          notification.id
        )
      );

      this.notifications = this.notifications.map(
        item => item.id === notification.id
          ? { ...item, isRead: true }
          : item
      );

    } catch (error) {

      console.error(
        'Failed to update notification:',
        error
      );

      this.errorMessage =
        'Unable to mark notification as read.';

    } finally {

      this.isUpdating = false;
      this.cdr.detectChanges();

    }
  }


  // ==========================================
  // MARK ALL NOTIFICATIONS AS READ
  // ==========================================

  async markAllAsRead(): Promise<void> {

    if (
      this.unreadCount === 0 ||
      this.isUpdating ||
      this.isLoading
    ) return;

    this.isUpdating = true;
    this.errorMessage = '';

    try {

      await firstValueFrom(
        this.notificationService.markAllAsRead()
      );

      this.notifications = this.notifications.map(
        item => ({
          ...item,
          isRead: true
        })
      );

    } catch (error) {

      console.error(
        'Failed to mark notifications as read:',
        error
      );

      this.errorMessage =
        'Unable to mark all notifications as read.';

    } finally {

      this.isUpdating = false;
      this.cdr.detectChanges();

    }
  }


  // ==========================================
  // NOTIFICATION ICONS
  // ==========================================

  private getNotificationIcon(
    type: NotificationType
  ): string {

    switch (type) {

      case 'budget':
        return 'warning-outline';

      case 'spending':
        return 'trending-up-outline';

      case 'activity':
        return 'checkmark-circle-outline';

      case 'insight':
        return 'sparkles-outline';

      default:
        return 'notifications-outline';

    }
  }


  // ==========================================
  // FORMAT NOTIFICATION DATE
  // ==========================================

  private formatDate(dateString: string): string {

    const notificationDate = new Date(dateString);

    if (Number.isNaN(notificationDate.getTime())) {
      return dateString;
    }

    const today = new Date();

    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const time = notificationDate.toLocaleTimeString(
      'en-CA',
      {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }
    );

    if (
      notificationDate.toDateString() ===
      today.toDateString()
    ) {
      return `Today · ${time}`;
    }

    if (
      notificationDate.toDateString() ===
      yesterday.toDateString()
    ) {
      return `Yesterday · ${time}`;
    }

    const formattedDate =
      notificationDate.toLocaleDateString(
        'en-CA',
        {
          month: 'short',
          day: 'numeric',
          ...(notificationDate.getFullYear() !==
            today.getFullYear()
            ? { year: 'numeric' as const }
            : {})
        }
      );

    return `${formattedDate} · ${time}`;

  }


  trackById(
    index: number,
    item: BudgetNotification
  ): number {

    return item.id;

  }

}
