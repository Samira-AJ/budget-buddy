
import {
  Component,
  signal,
  OnDestroy
} from '@angular/core';

import {
  Router,
  RouterLink,
  RouterLinkActive,
  NavigationEnd
} from '@angular/router';

import {
  filter,
  Subscription,
  timer,
  exhaustMap
} from 'rxjs';

import {
  IonApp,
  IonMenu,
  IonContent,
  IonList,
  IonItem,
  IonIcon,
  IonMenuToggle,
  IonRouterOutlet
} from '@ionic/angular';

import { addIcons } from 'ionicons';

import {
  walletOutline,
  gridOutline,
  addCircleOutline,
  trendingUpOutline,
  notificationsOutline,
  logOutOutline
} from 'ionicons/icons';

import {
  NotificationService
} from './services/notification.service';


@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: true,
  imports: [
    IonApp,
    IonMenu,
    IonContent,
    IonList,
    IonItem,
    IonIcon,
    IonMenuToggle,
    IonRouterOutlet,
    RouterLink,
    RouterLinkActive
  ]
})
export class AppComponent implements OnDestroy {

  showMenu = signal(false);

  private notificationPolling?: Subscription;
  private routeSubscription?: Subscription;


  constructor(
    public router: Router,
    public notificationService: NotificationService
  ) {

    addIcons({
      walletOutline,
      gridOutline,
      addCircleOutline,
      trendingUpOutline,
      notificationsOutline,
      logOutOutline
    });

    // Check initial route
    this.updateMenuVisibility(this.router.url);

    // Detect navigation between pages
    this.routeSubscription = this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd =>
            event instanceof NavigationEnd
        )
      )
      .subscribe(event => {

        this.updateMenuVisibility(
          event.urlAfterRedirects
        );

      });

  }


  // ======================================
  // UNREAD NOTIFICATION COUNT
  // ======================================

  get unreadCount(): number {

    return this.notificationService.unreadCount();

  }


  // ======================================
  // MENU AND NOTIFICATION BELL VISIBILITY
  // ======================================

  private updateMenuVisibility(url: string): void {

    const currentPath =
      url.split('?')[0].split('#')[0];

    const showAuthenticatedUI =
      !['/', '/login', '/signup'].includes(
        currentPath
      );

    this.showMenu.set(showAuthenticatedUI);

    this.stopNotificationPolling();

    if (showAuthenticatedUI) {

      this.startNotificationPolling();

    } else {

      this.notificationService.resetUnreadCount();

    }

  }


  // ======================================
  // AUTOMATIC NOTIFICATION REFRESH
  // ======================================

  private startNotificationPolling(): void {

    this.notificationPolling = timer(0, 10000)
      .pipe(
        exhaustMap(() =>
          this.notificationService.refreshUnreadCount()
        )
      )
      .subscribe();

  }


  private stopNotificationPolling(): void {

    this.notificationPolling?.unsubscribe();

    this.notificationPolling = undefined;

  }


  // ======================================
  // CLEANUP
  // ======================================

  ngOnDestroy(): void {

    this.stopNotificationPolling();

    this.routeSubscription?.unsubscribe();

  }

}
