
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonMenuButton,
  IonButton,
  IonIcon,
  IonBadge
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

type NotificationType = 'budget' | 'spending' | 'activity' | 'insight';
type NotificationFilter = 'all' | 'unread' | 'budget' | 'activity';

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
    IonBadge
  ]
})
export class NotificationsPage {

  activeFilter: NotificationFilter = 'all';

  filters: { label: string; value: NotificationFilter }[] = [
    { label: 'All', value: 'all' },
    { label: 'Unread', value: 'unread' },
    { label: 'Budget Alerts', value: 'budget' },
    { label: 'Activity', value: 'activity' }
  ];

  // Sample notifications for UI development.
  // These will later be retrieved from the Flask backend.
  notifications: BudgetNotification[] = [
    {
      id: 1,
      title: 'Budget Warning',
      message: "You've used 80% of your Food & Dining budget this month.",
      type: 'budget',
      date: 'Today · 10:30 AM',
      icon: 'warning-outline',
      isRead: false
    },
    {
      id: 2,
      title: 'Spending Alert',
      message: 'Your transportation spending is higher than usual this month.',
      type: 'spending',
      date: 'Today · 9:15 AM',
      icon: 'trending-up-outline',
      isRead: false
    },
    {
      id: 3,
      title: 'Expense Recorded',
      message: 'Your grocery expense of $85.00 has been successfully recorded.',
      type: 'activity',
      date: 'Yesterday · 4:45 PM',
      icon: 'checkmark-circle-outline',
      isRead: false
    },
    {
      id: 4,
      title: 'Monthly Spending Insight',
      message: 'Your estimated spending for next month is $1,450 based on your recent activity.',
      type: 'insight',
      date: 'Oct 22 · 2:00 PM',
      icon: 'sparkles-outline',
      isRead: true
    },
    {
      id: 5,
      title: 'Budget Update',
      message: 'Your Entertainment budget has been updated successfully.',
      type: 'activity',
      date: 'Oct 20 · 11:20 AM',
      icon: 'checkmark-circle-outline',
      isRead: true
    }
  ];

  constructor() {
    addIcons({
      warningOutline,
      trendingUpOutline,
      checkmarkCircleOutline,
      sparklesOutline,
      notificationsOutline,
      checkmarkDoneOutline
    });
  }

  get unreadCount(): number {
    return this.notifications.filter(item => !item.isRead).length;
  }

  get filteredNotifications(): BudgetNotification[] {
    switch (this.activeFilter) {
      case 'unread':
        return this.notifications.filter(item => !item.isRead);

      case 'budget':
        return this.notifications.filter(
          item => item.type === 'budget' || item.type === 'spending'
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

  markAsRead(notification: BudgetNotification): void {
    notification.isRead = true;
  }

  markAllAsRead(): void {
    this.notifications.forEach(item => {
      item.isRead = true;
    });
  }

  trackById(index: number, item: BudgetNotification): number {
    return item.id;
  }
}

