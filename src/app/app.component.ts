import { Component } from '@angular/core';
import {
  Router,
  RouterLink,
  RouterLinkActive
} from '@angular/router';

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

  constructor(public router: Router) {
    addIcons({
      walletOutline,
      gridOutline,
      addCircleOutline,
      logOutOutline
    });
  }

  get showMenu(): boolean {
    return !['/login', '/signup'].includes(
      this.router.url.split('?')[0]
    );
  }
}