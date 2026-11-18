
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
    Observable,
    tap,
    switchMap,
    map,
    catchError,
    of
} from 'rxjs';

export type NotificationType =
    'budget' | 'spending' | 'activity' | 'insight';

export interface ApiNotification {
    id: number;
    title: string;
    message: string;
    type: NotificationType;
    is_read: boolean;
    created_at: string;
}

export interface NotificationsResponse {
    notifications: ApiNotification[];
    unread_count: number;
}

@Injectable({
    providedIn: 'root'
})
export class NotificationService {

    private apiUrl =
        'http://localhost:5000/api/notifications';

    // Shared unread notification counter
    private unreadCountState = signal(0);

    readonly unreadCount =
        this.unreadCountState.asReadonly();

    constructor(private http: HttpClient) { }


    // Retrieve all notifications
    getNotifications(): Observable<NotificationsResponse> {

        return this.http.get<NotificationsResponse>(
            this.apiUrl,
            { withCredentials: true }
        ).pipe(
            tap(response => {

                this.unreadCountState.set(
                    response.unread_count
                );

            })
        );

    }


    // Refresh the global unread counter
    refreshUnreadCount(): Observable<number> {

        return this.getNotifications().pipe(
            map(response => response.unread_count),
            catchError(error => {

                console.error(
                    'Unable to refresh unread count:',
                    error
                );

                return of(this.unreadCountState());

            })
        );

    }


    // Mark one notification as read
    markAsRead(id: number): Observable<any> {

        return this.http.put(
            `${this.apiUrl}/${id}/read`,
            {},
            { withCredentials: true }
        ).pipe(
            switchMap(response =>
                this.refreshUnreadCount().pipe(
                    map(() => response)
                )
            )
        );

    }


    // Mark all notifications as read
    markAllAsRead(): Observable<any> {

        return this.http.put(
            `${this.apiUrl}/read-all`,
            {},
            { withCredentials: true }
        ).pipe(
            switchMap(response =>
                this.refreshUnreadCount().pipe(
                    map(() => response)
                )
            )
        );

    }


    // Reset notification counter on logout
    resetUnreadCount(): void {

        this.unreadCountState.set(0);

    }

}
