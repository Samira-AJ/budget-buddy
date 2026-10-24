
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface User {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
}

export interface AuthResponse {
    message: string;
    user: User;
}

@Injectable({
    providedIn: 'root'
})
export class AuthService {

    private apiUrl = 'http://localhost:5000/api';

    constructor(private http: HttpClient) { }

    register(data: {
        first_name: string;
        last_name: string;
        email: string;
        password: string;
        confirm_password: string;
    }): Observable<{ message: string }> {

        return this.http.post<{ message: string }>(
            `${this.apiUrl}/register`,
            data,
            { withCredentials: true }
        );
    }

    login(email: string, password: string): Observable<AuthResponse> {
        return this.http.post<AuthResponse>(
            `${this.apiUrl}/login`,
            { email, password },
            { withCredentials: true }
        );
    }

    getProfile(): Observable<{ user: User }> {
        return this.http.get<{ user: User }>(
            `${this.apiUrl}/me`,
            { withCredentials: true }
        );
    }

    logout(): Observable<{ message: string }> {
        return this.http.post<{ message: string }>(
            `${this.apiUrl}/logout`,
            {},
            { withCredentials: true }
        );
    }
}
