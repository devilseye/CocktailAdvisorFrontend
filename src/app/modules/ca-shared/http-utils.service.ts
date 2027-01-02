import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class HttpUtilsService {

  handleError(error: HttpErrorResponse): Observable<never> {
    // Never put complete response bodies, which may later contain private data, in browser logs.
    console.error('Request failed with HTTP status:', error.status);
    return throwError(() => new Error('Something bad happened; please try again later.'));
  }
}
