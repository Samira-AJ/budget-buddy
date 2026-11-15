
import { Component, signal } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive,
  NavigationEnd
} from '@angular/router';

import { filter } from 'rxjs';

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
export class AppComponent {

  showMenu = signal(false);

  constructor(public router: Router) {
    addIcons({
      walletOutline,
      gridOutline,
      addCircleOutline,
      trendingUpOutline,
      notificationsOutline,
      logOutOutline
    });

    // Check menu visibility when app starts
    this.updateMenuVisibility(this.router.url);

    // Update menu visibility whenever the route changes
    this.router.events
      .pipe(
        filter(
          (event): event is NavigationEnd =>
            event instanceof NavigationEnd
        )
      )
      .subscribe((event) => {
        this.updateMenuVisibility(event.urlAfterRedirects);
      });
  }

  private updateMenuVisibility(url: string): void {
    const currentPath = url.split('?')[0].split('#')[0];

    this.showMenu.set(
      !['/', '/login', '/signup'].includes(currentPath)
    );
  }
}
